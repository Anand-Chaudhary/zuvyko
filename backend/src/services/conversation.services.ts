import prisma, { SwapStatus } from '../lib/prisma'
import { publishConversationMessage } from '../lib/chat-ws'
import { ApiError } from '../utils/error'
import { sendPushToUser } from './push.services'
import { structuredLog } from '../utils/logger'

const MESSAGE_MAX_LENGTH = 2000
const RATE_LIMIT_WINDOW_MS = 60_000
const MESSAGE_RATE_LIMIT = 20
const messageTimestamps = new Map<number, number[]>()

const conversationInclude = {
  swapRequest: {
    select: {
      id: true,
      status: true,
      requesterId: true,
      ownerId: true,
      requester: { select: { id: true, firstName: true, lastName: true, address: true } },
      owner: { select: { id: true, firstName: true, lastName: true, address: true } },
      requestedBook: { select: { id: true, title: true, author: true, imageUrl: true } },
      offeredBook: { select: { id: true, title: true, author: true, imageUrl: true } },
    },
  },
} as const

const messageInclude = {
  sender: { select: { id: true, firstName: true, lastName: true } },
  replyTo: {
    select: {
      id: true,
      senderId: true,
      body: true,
      deletedAt: true,
      sender: { select: { id: true, firstName: true, lastName: true } },
    },
  },
} as const

async function requireConversationParticipant(userId: number, conversationId: number) {
  const conversation = await prisma.conversation.findFirst({
    where: {
      id: conversationId,
      swapRequest: {
        OR: [{ requesterId: userId }, { ownerId: userId }],
      },
    },
    include: conversationInclude,
  })
  if (!conversation) {
    throw new ApiError(404, 'Conversation not found')
  }
  return conversation
}

function assertCanSend(status: SwapStatus) {
  if (status !== SwapStatus.ACCEPTED && status !== SwapStatus.COMPLETED) {
    throw new ApiError(409, 'Messages are unavailable for this swap')
  }
}

async function assertUsersAreNotBlocked(requesterId: number, ownerId: number) {
  const block = await prisma.block.findFirst({
    where: {
      OR: [
        { blockerId: requesterId, blockedId: ownerId },
        { blockerId: ownerId, blockedId: requesterId },
      ],
    },
    select: { id: true },
  })
  if (block) {
    throw new ApiError(403, 'Messaging is unavailable between these users')
  }
}

function checkMessageRateLimit(userId: number) {
  const now = Date.now()
  const timestamps = (messageTimestamps.get(userId) ?? [])
    .filter((timestamp) => now - timestamp < RATE_LIMIT_WINDOW_MS)
  if (timestamps.length >= MESSAGE_RATE_LIMIT) {
    throw new ApiError(429, 'You are sending messages too quickly')
  }
  timestamps.push(now)
  messageTimestamps.set(userId, timestamps)
}

export async function getConversations(userId: number) {
  const conversations = await prisma.conversation.findMany({
    where: {
      swapRequest: {
        OR: [{ requesterId: userId }, { ownerId: userId }],
      },
    },
    include: {
      ...conversationInclude,
      messages: {
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 1,
        select: {
          id: true,
          senderId: true,
          body: true,
          createdAt: true,
          readAt: true,
          deletedAt: true,
        },
      },
    },
    orderBy: { updatedAt: 'desc' },
  })

  return Promise.all(conversations.map(async (conversation) => {
    const swap = conversation.swapRequest
    const requesterAddress = swap.requester.address
    const ownerAddress = swap.owner.address
    const requester = {
      id: swap.requester.id,
      firstName: swap.requester.firstName,
      lastName: swap.requester.lastName,
    }
    const owner = {
      id: swap.owner.id,
      firstName: swap.owner.firstName,
      lastName: swap.owner.lastName,
    }
    return {
      id: conversation.id,
      swapRequest: {
        ...swap,
        requester,
        owner,
        ...(swap.status === SwapStatus.ACCEPTED
          ? {
              meetingDetails: {
                address: userId === swap.requesterId ? ownerAddress : requesterAddress,
              },
            }
          : {}),
      },
      lastMessage: conversation.messages[0] ?? null,
      unreadCount: await prisma.message.count({
        where: {
          conversationId: conversation.id,
          senderId: { not: userId },
          readAt: null,
        },
      }),
    }
  }))
}

export async function getConversationMessages(
  userId: number,
  conversationId: number,
  query: { cursor?: unknown; limit?: unknown },
) {
  await requireConversationParticipant(userId, conversationId)
  const limit = query.limit === undefined ? 30 : Number(query.limit)
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw new ApiError(400, 'Limit must be a whole number between 1 and 50')
  }

  const cursor = query.cursor === undefined ? undefined : Number(query.cursor)
  if (
    query.cursor !== undefined &&
    (!Number.isSafeInteger(cursor) || cursor === undefined || cursor <= 0)
  ) {
    throw new ApiError(400, 'Invalid message cursor')
  }

  const rows = await prisma.message.findMany({
    where: {
      conversationId,
      ...(cursor ? { id: { lt: cursor } } : {}),
    },
    include: messageInclude,
    orderBy: [{ id: 'desc' }],
    take: limit + 1,
  })
  const hasMore = rows.length > limit
  const page = rows.slice(0, limit)
  page.reverse()
  return {
    messages: page,
    nextCursor: hasMore ? page[0]?.id ?? null : null,
  }
}

export async function sendConversationMessage(userId: number, conversationId: number, input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ApiError(400, 'A request body is required')
  }
  const request = input as Record<string, unknown>
  const body = request.body
  if (typeof body !== 'string' || !body.trim()) {
    throw new ApiError(400, 'Message body is required')
  }
  const normalizedBody = body.trim()
  if (normalizedBody.length > MESSAGE_MAX_LENGTH) {
    throw new ApiError(400, `Message must be ${MESSAGE_MAX_LENGTH} characters or fewer`)
  }

  const conversation = await requireConversationParticipant(userId, conversationId)
  assertCanSend(conversation.swapRequest.status)
  await assertUsersAreNotBlocked(
    conversation.swapRequest.requesterId,
    conversation.swapRequest.ownerId,
  )
  checkMessageRateLimit(userId)

  let replyToId: number | undefined
  if (request.replyToId !== undefined && request.replyToId !== null) {
    if (
      typeof request.replyToId !== 'number' ||
      !Number.isSafeInteger(request.replyToId) ||
      request.replyToId <= 0
    ) {
      throw new ApiError(400, 'Invalid message to reply to')
    }
    replyToId = request.replyToId
    const replyTarget = await prisma.message.findFirst({
      where: { id: replyToId, conversationId, deletedAt: null },
      select: { id: true },
    })
    if (!replyTarget) {
      throw new ApiError(404, 'Message to reply to not found')
    }
  }

  const recipientId =
    conversation.swapRequest.requesterId === userId
      ? conversation.swapRequest.ownerId
      : conversation.swapRequest.requesterId
  const message = await prisma.$transaction(async (tx) => {
    const created = await tx.message.create({
      data: {
        conversationId,
        senderId: userId,
        body: normalizedBody,
        ...(replyToId === undefined ? {} : { replyToId }),
      },
      include: messageInclude,
    })
    await tx.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    })
    await tx.notification.create({
      data: {
        userId: recipientId,
        type: 'new_message',
        title: 'New message',
        body: 'You received a new message in your swap chat.',
        data: { conversationId, swapId: conversation.swapRequest.id },
      },
    })
    return created
  })
  publishConversationMessage(conversationId, message)
  await sendPushToUser(
    recipientId,
    'New message',
    'You received a new message in Zuvyko.',
    { type: 'new_message', conversationId },
  )
  structuredLog('info', 'chat', 'message_sent', {
    conversationId,
    messageId: message.id,
    senderId: userId,
  })
  return message
}

export async function editConversationMessage(
  userId: number,
  conversationId: number,
  messageId: number,
  input: unknown,
) {
  await requireConversationParticipant(userId, conversationId)
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ApiError(400, 'A request body is required')
  }
  const body = (input as Record<string, unknown>).body
  if (typeof body !== 'string' || !body.trim()) {
    throw new ApiError(400, 'Message body is required')
  }
  const normalizedBody = body.trim()
  if (normalizedBody.length > MESSAGE_MAX_LENGTH) {
    throw new ApiError(400, `Message must be ${MESSAGE_MAX_LENGTH} characters or fewer`)
  }

  const message = await prisma.$transaction(async (tx) => {
    const updated = await tx.message.updateMany({
      where: { id: messageId, conversationId, senderId: userId, deletedAt: null },
      data: { body: normalizedBody, editedAt: new Date() },
    })
    if (updated.count === 0) {
      throw new ApiError(404, 'Message not found')
    }
    const result = await tx.message.findUnique({
      where: { id: messageId },
      include: messageInclude,
    })
    if (!result) {
      throw new ApiError(404, 'Message not found')
    }
    await tx.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    })
    return result
  })

  publishConversationMessage(conversationId, message, 'message.updated')
  structuredLog('info', 'chat', 'message_edited', {
    conversationId,
    messageId,
    senderId: userId,
  })
  return message
}

export async function deleteConversationMessage(
  userId: number,
  conversationId: number,
  messageId: number,
) {
  await requireConversationParticipant(userId, conversationId)

  const message = await prisma.$transaction(async (tx) => {
    const deletedAt = new Date()
    const deleted = await tx.message.updateMany({
      where: { id: messageId, conversationId, senderId: userId, deletedAt: null },
      data: { body: '', deletedAt },
    })
    if (deleted.count === 0) {
      throw new ApiError(404, 'Message not found')
    }
    const result = await tx.message.findUnique({
      where: { id: messageId },
      include: messageInclude,
    })
    if (!result) {
      throw new ApiError(404, 'Message not found')
    }
    await tx.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: deletedAt },
    })
    return result
  })

  publishConversationMessage(conversationId, message, 'message.deleted')
  structuredLog('info', 'chat', 'message_deleted', {
    conversationId,
    messageId,
    senderId: userId,
  })
  return message
}

export async function markConversationRead(userId: number, conversationId: number) {
  await requireConversationParticipant(userId, conversationId)
  return prisma.message.updateMany({
    where: {
      conversationId,
      senderId: { not: userId },
      readAt: null,
    },
    data: { readAt: new Date() },
  })
}

