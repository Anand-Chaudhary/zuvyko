import prisma, {
  BookStatus,
  Prisma,
  SwapStatus,
} from '../lib/prisma'
import { ApiError } from '../utils/error'
import { sendPushToUser } from './push.services'
import { structuredLog } from '../utils/logger'

const REQUEST_EXPIRY_DAYS = 7
const MAX_MESSAGE_LENGTH = 1000
const OPEN_STATUSES = [SwapStatus.PENDING, SwapStatus.ACCEPTED]

const swapInclude = {
  requester: {
    select: { id: true, firstName: true, lastName: true, address: true },
  },
  owner: {
    select: { id: true, firstName: true, lastName: true, address: true },
  },
  requestedBook: {
    select: {
      id: true,
      title: true,
      author: true,
      genre: true,
      condition: true,
      imageUrl: true,
      status: true,
    },
  },
  offeredBook: {
    select: {
      id: true,
      title: true,
      author: true,
      genre: true,
      condition: true,
      imageUrl: true,
      status: true,
    },
  },
  conversation: {
    select: { id: true },
  },
} satisfies Prisma.SwapRequestInclude

type SwapWithRelations = Prisma.SwapRequestGetPayload<{ include: typeof swapInclude }>
type Transaction = Prisma.TransactionClient

function sanitizeSwapForUser(request: SwapWithRelations, userId: number) {
  const requester = request.requester
  const owner = request.owner
  const requesterAddress = requester.address
  const ownerAddress = owner.address

  const sanitizedRequester = {
    id: requester.id,
    firstName: requester.firstName,
    lastName: requester.lastName,
  }
  const sanitizedOwner = {
    id: owner.id,
    firstName: owner.firstName,
    lastName: owner.lastName,
  }

  const { requester: _requester, owner: _owner, ...swap } = request as typeof request & {
    requester: typeof requester
    owner: typeof owner
  }
  return {
    ...swap,
    requester: sanitizedRequester,
    owner: sanitizedOwner,
    ...(request.status === SwapStatus.ACCEPTED
      ? {
          meetingDetails: {
            address: userId === request.requesterId ? ownerAddress : requesterAddress,
          },
        }
      : {}),
  }
}

export interface ListSwapRequestsInput {
  box: unknown
  status?: unknown
}

interface CreateSwapRequestInput {
  requestedBookId: number
  offeredBookId: number | null
  message: string | null
}

function parseCreateInput(value: unknown): CreateSwapRequestInput {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ApiError(400, 'A request body is required')
  }

  const body = value as Record<string, unknown>
  const requestedBookId = body.requestedBookId
  if (!Number.isSafeInteger(requestedBookId) || Number(requestedBookId) <= 0) {
    throw new ApiError(400, 'A valid requestedBookId is required')
  }

  let offeredBookId: number | null = null
  if (body.offeredBookId !== undefined && body.offeredBookId !== null) {
    if (!Number.isSafeInteger(body.offeredBookId) || Number(body.offeredBookId) <= 0) {
      throw new ApiError(400, 'offeredBookId must be a positive integer')
    }
    offeredBookId = Number(body.offeredBookId)
  }

  let message: string | null = null
  if (body.message !== undefined && body.message !== null) {
    if (typeof body.message !== 'string') {
      throw new ApiError(400, 'Message must be a string')
    }
    message = body.message.trim() || null
    if (message && message.length > MAX_MESSAGE_LENGTH) {
      throw new ApiError(400, `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer`)
    }
  }

  return {
    requestedBookId: Number(requestedBookId),
    offeredBookId,
    message,
  }
}

function parseListQuery(input: ListSwapRequestsInput) {
  if (input.box !== 'incoming' && input.box !== 'outgoing') {
    throw new ApiError(400, 'box must be either incoming or outgoing')
  }

  let status: SwapStatus | undefined
  if (input.status !== undefined) {
    if (
      typeof input.status !== 'string' ||
      !Object.values(SwapStatus).includes(input.status as SwapStatus)
    ) {
      throw new ApiError(400, 'Invalid swap status')
    }
    status = input.status as SwapStatus
  }

  return { box: input.box, status }
}

async function lockSwap(tx: Transaction, id: number) {
  await tx.$queryRaw<Array<{ id: number }>>(
    Prisma.sql`SELECT id FROM swap_requests WHERE id = ${id} FOR UPDATE`,
  )
}

async function getAcceptLockSet(userId: number, id: number) {
  const request = await prisma.swapRequest.findUnique({
    where: { id },
    select: {
      id: true,
      ownerId: true,
      status: true,
      requestedBookId: true,
      offeredBookId: true,
    },
  })
  if (!request) {
    throw new ApiError(404, 'Swap request not found')
  }
  if (request.ownerId !== userId) {
    throw new ApiError(403, 'Only the book owner can accept this request')
  }

  const bookIds = [
    request.requestedBookId,
    ...(request.offeredBookId ? [request.offeredBookId] : []),
  ]
  const relatedRequests =
    request.status === SwapStatus.PENDING
      ? await prisma.swapRequest.findMany({
          where: {
            id: { not: id },
            status: SwapStatus.PENDING,
            OR: [
              { requestedBookId: { in: bookIds } },
              { offeredBookId: { in: bookIds } },
            ],
          },
          select: { id: true },
        })
      : []

  return {
    bookIds,
    swapIds: [...new Set([id, ...relatedRequests.map(({ id: relatedId }) => relatedId)])]
      .sort((left, right) => left - right),
  }
}

async function lockBooks(tx: Transaction, bookIds: number[]) {
  const uniqueIds = [...new Set(bookIds)].sort((left, right) => left - right)
  for (const id of uniqueIds) {
    await tx.$queryRaw<Array<{ id: number }>>(
      Prisma.sql`SELECT id FROM books WHERE id = ${id} FOR UPDATE`,
    )
  }
}

async function getSwapForUpdate(tx: Transaction, id: number): Promise<SwapWithRelations> {
  const request = await tx.swapRequest.findUnique({
    where: { id },
    include: swapInclude,
  })

  if (!request) {
    throw new ApiError(404, 'Swap request not found')
  }
  return request
}

async function markExpired(tx: Transaction, id: number, now: Date) {
  await tx.swapRequest.updateMany({
    where: {
      id,
      status: SwapStatus.PENDING,
      expiresAt: { lte: now },
    },
    data: { status: SwapStatus.EXPIRED },
  })
}

async function reserveBook(
  tx: Transaction,
  bookId: number,
  ownerId: number,
): Promise<void> {
  const result = await tx.book.updateMany({
    where: {
      id: bookId,
      userId: ownerId,
      status: BookStatus.AVAILABLE,
    },
    data: { status: BookStatus.RESERVED },
  })

  if (result.count !== 1) {
    throw new ApiError(409, 'One of the books is no longer available')
  }
}

async function releaseBook(tx: Transaction, bookId: number): Promise<void> {
  const result = await tx.book.updateMany({
    where: { id: bookId, status: BookStatus.RESERVED },
    data: { status: BookStatus.AVAILABLE },
  })

  if (result.count !== 1) {
    throw new ApiError(409, 'A reserved book could not be released')
  }
}

export async function createSwapRequest(userId: number, input: unknown) {
  const data = parseCreateInput(input)

  const created = await prisma.$transaction(async (tx) => {
    await lockBooks(
      tx,
      [data.requestedBookId, ...(data.offeredBookId ? [data.offeredBookId] : [])],
    )

    const requestedBook = await tx.book.findUnique({
      where: { id: data.requestedBookId },
      select: { id: true, title: true, userId: true, status: true },
    })
    if (!requestedBook) {
      throw new ApiError(404, 'Requested book not found')
    }
    if (requestedBook.userId === userId) {
      throw new ApiError(400, 'You cannot request your own book')
    }
    if (requestedBook.status !== BookStatus.AVAILABLE) {
      throw new ApiError(409, 'This book is no longer available')
    }
    const block = await tx.block.findFirst({
      where: {
        OR: [
          { blockerId: userId, blockedId: requestedBook.userId },
          { blockerId: requestedBook.userId, blockedId: userId },
        ],
      },
      select: { id: true },
    })
    if (block) {
      throw new ApiError(403, 'You cannot send a swap request to this user')
    }

    if (data.offeredBookId !== null) {
      if (data.offeredBookId === data.requestedBookId) {
        throw new ApiError(400, 'The requested book cannot also be your offer')
      }

      const offeredBook = await tx.book.findUnique({
        where: { id: data.offeredBookId },
        select: { id: true, userId: true, status: true },
      })
      if (!offeredBook || offeredBook.userId !== userId) {
        throw new ApiError(400, 'The offered book must belong to you')
      }
      if (offeredBook.status !== BookStatus.AVAILABLE) {
        throw new ApiError(409, 'Your offered book is no longer available')
      }
    }

    const duplicate = await tx.swapRequest.findFirst({
      where: {
        requesterId: userId,
        requestedBookId: data.requestedBookId,
        status: { in: OPEN_STATUSES },
      },
      select: { id: true },
    })
    if (duplicate) {
      throw new ApiError(409, 'You already have an open request for this book')
    }

    const now = new Date()
    const created = await tx.swapRequest.create({
      data: {
        requesterId: userId,
        ownerId: requestedBook.userId,
        requestedBookId: data.requestedBookId,
        offeredBookId: data.offeredBookId,
        message: data.message,
        expiresAt: new Date(now.getTime() + REQUEST_EXPIRY_DAYS * 24 * 60 * 60 * 1000),
      },
      include: swapInclude,
    })
    await tx.notification.create({
      data: {
        userId: requestedBook.userId,
        type: 'swap_request',
        title: 'New swap request',
        body: `Someone wants to swap for "${requestedBook.title}".`,
        data: { swapId: created.id, box: 'incoming' },
      },
    })
    return created
  })

  await sendPushToUser(
    created.ownerId,
    'New swap request',
    'Someone wants to swap a book with you.',
    { type: 'swap_request', swapId: created.id },
  )
  structuredLog('info', 'swap', 'swap_request_created', { swapId: created.id, userId })
  return sanitizeSwapForUser(created, userId)
}

export async function getSwapRequests(userId: number, input: ListSwapRequestsInput) {
  const { box, status } = parseListQuery(input)
  await expirePendingSwapRequests()

  const requests = await prisma.swapRequest.findMany({
    where: {
      ...(box === 'incoming' ? { ownerId: userId } : { requesterId: userId }),
      ...(status ? { status } : {}),
    },
    include: swapInclude,
    orderBy: { createdAt: 'desc' },
  })
  return requests.map((request) => sanitizeSwapForUser(request, userId))
}

export async function getSwapRequestById(userId: number, id: number) {
  const request = await prisma.swapRequest.findFirst({
    where: {
      id,
      OR: [{ requesterId: userId }, { ownerId: userId }],
    },
    include: swapInclude,
  })

  if (!request) {
    throw new ApiError(404, 'Swap request not found')
  }
  return sanitizeSwapForUser(request, userId)
}

export async function acceptSwapRequest(userId: number, id: number) {
  const { bookIds, swapIds } = await getAcceptLockSet(userId, id)
  const result = await prisma.$transaction(async (tx) => {
    for (const swapId of swapIds) {
      await lockSwap(tx, swapId)
    }

    const request = await getSwapForUpdate(tx, id)
    if (request.ownerId !== userId) {
      throw new ApiError(403, 'Only the book owner can accept this request')
    }
    if (request.status !== SwapStatus.PENDING) {
      throw new ApiError(409, 'Only pending requests can be accepted')
    }

    const now = new Date()
    if (request.expiresAt <= now) {
      await markExpired(tx, id, now)
      return null
    }

    await lockBooks(tx, bookIds)
    await reserveBook(tx, request.requestedBookId, request.ownerId)
    if (request.offeredBookId !== null) {
      await reserveBook(tx, request.offeredBookId, request.requesterId)
    }

    const accepted = await tx.swapRequest.updateMany({
      where: {
        id,
        status: SwapStatus.PENDING,
        expiresAt: { gt: now },
      },
      data: { status: SwapStatus.ACCEPTED },
    })
    if (accepted.count !== 1) {
      throw new ApiError(409, 'This request is no longer pending')
    }

    const conversation = await tx.conversation.create({
      data: { swapRequestId: id },
    })
    await tx.notification.create({
      data: {
        userId: request.requesterId,
        type: 'swap_accepted',
        title: 'Swap request accepted',
        body: 'Your request was accepted. You can now chat with the book owner.',
        data: { swapId: request.id, conversationId: conversation.id, box: 'outgoing' },
      },
    })

    const overlappingRequests = await tx.swapRequest.findMany({
      where: {
        id: { in: swapIds, not: id },
        status: SwapStatus.PENDING,
      },
      select: { id: true, requesterId: true },
    })
    await tx.swapRequest.updateMany({
      where: {
        id: { not: id },
        status: SwapStatus.PENDING,
        OR: [
          { requestedBookId: { in: bookIds } },
          { offeredBookId: { in: bookIds } },
        ],
      },
      data: { status: SwapStatus.DECLINED },
    })
    await Promise.all(
      overlappingRequests.map((overlap) =>
        tx.notification.create({
          data: {
            userId: overlap.requesterId,
            type: 'swap_declined',
            title: 'Swap request declined',
            body: 'This request was closed because another swap was accepted for the same book.',
            data: { swapId: overlap.id, box: 'outgoing' },
          },
        }),
      ),
    )

    return {
      swap: await getSwapForUpdate(tx, id),
      declinedRequests: overlappingRequests,
    }
  })

  if (!result) {
    throw new ApiError(409, 'This request has expired')
  }
  await Promise.all([
    sendPushToUser(
      result.swap.requesterId,
      'Swap request accepted',
      'A swap request has been accepted. You can now chat.',
      { type: 'swap_accepted', swapId: result.swap.id },
    ),
    ...result.declinedRequests.map((request) =>
      sendPushToUser(
        request.requesterId,
        'Swap request declined',
        'Another swap was accepted for the same book.',
        { type: 'swap_declined', swapId: request.id },
      ),
    ),
  ])
  structuredLog('info', 'swap', 'swap_request_accepted', {
    swapId: result.swap.id,
    userId,
    declinedCount: result.declinedRequests.length,
  })
  return sanitizeSwapForUser(result.swap, userId)
}

export async function declineSwapRequest(userId: number, id: number) {
  const result = await prisma.$transaction(async (tx) => {
    await lockSwap(tx, id)
    const request = await getSwapForUpdate(tx, id)
    if (request.ownerId !== userId) {
      throw new ApiError(403, 'Only the book owner can decline this request')
    }
    if (request.status !== SwapStatus.PENDING) {
      throw new ApiError(409, 'Only pending requests can be declined')
    }

    const now = new Date()
    if (request.expiresAt <= now) {
      await markExpired(tx, id, now)
      return null
    }

    const updated = await tx.swapRequest.updateMany({
      where: { id, status: SwapStatus.PENDING },
      data: { status: SwapStatus.DECLINED },
    })
    if (updated.count !== 1) {
      throw new ApiError(409, 'This request is no longer pending')
    }
    await tx.notification.create({
      data: {
        userId: request.requesterId,
        type: 'swap_declined',
        title: 'Swap request declined',
        body: 'The book owner declined your swap request.',
        data: { swapId: request.id, box: 'outgoing' },
      },
    })
    return getSwapForUpdate(tx, id)
  })

  if (!result) {
    throw new ApiError(409, 'This request has expired')
  }
  await sendPushToUser(
    result.requesterId,
    'Swap request declined',
    'A swap request has been declined.',
    { type: 'swap_declined', swapId: result.id },
  )
  structuredLog('info', 'swap', 'swap_request_declined', { swapId: result.id, userId })
  return sanitizeSwapForUser(result, userId)
}

export async function cancelSwapRequest(userId: number, id: number) {
  const result = await prisma.$transaction(async (tx) => {
    await lockSwap(tx, id)
    const request = await getSwapForUpdate(tx, id)

    const isRequester = request.requesterId === userId
    const isOwner = request.ownerId === userId
    if (!isRequester && !isOwner) {
      throw new ApiError(403, 'You are not a participant in this swap')
    }
    if (request.status !== SwapStatus.PENDING && request.status !== SwapStatus.ACCEPTED) {
      throw new ApiError(409, 'This swap can no longer be cancelled')
    }
    if (request.status === SwapStatus.PENDING && !isRequester) {
      throw new ApiError(403, 'Only the requester can cancel a pending request')
    }

    const now = new Date()
    if (request.status === SwapStatus.PENDING && request.expiresAt <= now) {
      await markExpired(tx, id, now)
      return null
    }

    if (request.status === SwapStatus.ACCEPTED) {
      const bookIds = [
        request.requestedBookId,
        ...(request.offeredBookId ? [request.offeredBookId] : []),
      ]
      await lockBooks(tx, bookIds)
      await releaseBook(tx, request.requestedBookId)
      if (request.offeredBookId !== null) {
        await releaseBook(tx, request.offeredBookId)
      }
    }

    const updated = await tx.swapRequest.updateMany({
      where: { id, status: request.status },
      data: { status: SwapStatus.CANCELLED },
    })
    if (updated.count !== 1) {
      throw new ApiError(409, 'This swap has already changed')
    }

    const recipientId = isRequester ? request.ownerId : request.requesterId
    await tx.notification.create({
      data: {
        userId: recipientId,
        type: 'swap_cancelled',
        title: 'Swap cancelled',
        body: 'The other reader cancelled this swap.',
        data: {
          swapId: request.id,
          box: recipientId === request.ownerId ? 'incoming' : 'outgoing',
        },
      },
    })
    return getSwapForUpdate(tx, id)
  })

  if (!result) {
    throw new ApiError(409, 'This request has expired')
  }
  const recipientId =
    result.requesterId === userId ? result.ownerId : result.requesterId
  await sendPushToUser(
    recipientId,
    'Swap cancelled',
    'The other reader cancelled this swap.',
    { type: 'swap_cancelled', swapId: result.id },
  )
  structuredLog('info', 'swap', 'swap_request_cancelled', { swapId: result.id, userId })
  return sanitizeSwapForUser(result, userId)
}

export async function completeSwapRequest(userId: number, id: number) {
  const completion = await prisma.$transaction(async (tx) => {
    await lockSwap(tx, id)
    const request = await getSwapForUpdate(tx, id)
    const isRequester = request.requesterId === userId
    const isOwner = request.ownerId === userId
    if (!isRequester && !isOwner) {
      throw new ApiError(403, 'You are not a participant in this swap')
    }
    if (request.status !== SwapStatus.ACCEPTED) {
      throw new ApiError(409, 'Only accepted swaps can be marked complete')
    }

    const bookIds = [
      request.requestedBookId,
      ...(request.offeredBookId ? [request.offeredBookId] : []),
    ]
    await lockBooks(tx, bookIds)

    const now = new Date()
    const alreadyConfirmed = isRequester
      ? request.requesterDoneAt !== null
      : request.ownerDoneAt !== null
    const requesterDoneAt = isRequester ? request.requesterDoneAt ?? now : request.requesterDoneAt
    const ownerDoneAt = isOwner ? request.ownerDoneAt ?? now : request.ownerDoneAt
    const isComplete = requesterDoneAt !== null && ownerDoneAt !== null

    if (isComplete) {
      const requestedUpdate = await tx.book.updateMany({
        where: {
          id: request.requestedBookId,
          status: BookStatus.RESERVED,
        },
        data: { status: BookStatus.SWAPPED },
      })
      if (requestedUpdate.count !== 1) {
        throw new ApiError(409, 'The requested book is no longer reserved for this swap')
      }

      if (request.offeredBookId !== null) {
        const offeredUpdate = await tx.book.updateMany({
          where: {
            id: request.offeredBookId,
            status: BookStatus.RESERVED,
          },
          data: { status: BookStatus.SWAPPED },
        })
        if (offeredUpdate.count !== 1) {
          throw new ApiError(409, 'The offered book is no longer reserved for this swap')
        }
      }
    }

    const swap = await tx.swapRequest.update({
      where: { id },
      data: {
        requesterDoneAt,
        ownerDoneAt,
        ...(isComplete ? { status: SwapStatus.COMPLETED } : {}),
      },
      include: swapInclude,
    })
    if (!alreadyConfirmed) {
      const recipientId =
        request.requesterId === userId ? request.ownerId : request.requesterId
      await tx.notification.create({
        data: {
          userId: recipientId,
          type: isComplete ? 'swap_completed' : 'swap_completion_pending',
          title: isComplete ? 'Swap completed' : 'Swap completion confirmed',
          body: isComplete
            ? 'Both readers confirmed the exchange.'
            : 'The other reader marked the exchange complete. Confirm when you are ready.',
          data: {
            swapId: request.id,
            box: recipientId === request.ownerId ? 'incoming' : 'outgoing',
          },
        },
      })
    }
    return { swap, alreadyConfirmed }
  })
  const result = completion.swap
  if (!completion.alreadyConfirmed) {
    await sendPushToUser(
      result.requesterId === userId ? result.ownerId : result.requesterId,
      result.status === SwapStatus.COMPLETED
        ? 'Swap completed'
        : 'Swap completion confirmed',
      result.status === SwapStatus.COMPLETED
        ? 'Both readers confirmed the exchange.'
        : 'The other reader marked the exchange complete.',
      {
        type:
          result.status === SwapStatus.COMPLETED
            ? 'swap_completed'
            : 'swap_completion_pending',
        swapId: result.id,
      },
    )
  }
  structuredLog(
    'info',
    'swap',
    result.status === SwapStatus.COMPLETED ? 'swap_completed' : 'swap_completion_recorded',
    { swapId: result.id, userId, status: result.status },
  )
  return sanitizeSwapForUser(result, userId)
}

export async function expirePendingSwapRequests(now = new Date()) {
  const result = await prisma.swapRequest.updateMany({
    where: {
      status: SwapStatus.PENDING,
      expiresAt: { lte: now },
    },
    data: { status: SwapStatus.EXPIRED },
  })
  if (result.count > 0) {
    structuredLog('info', 'swap', 'swap_requests_expired', { count: result.count })
  }
  return result.count
}
