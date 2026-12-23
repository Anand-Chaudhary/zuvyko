import assert from 'node:assert/strict'
import test from 'node:test'
import prisma, { BookStatus, SwapStatus } from '../lib/prisma'
import { ApiError } from '../utils/error'
import {
  acceptSwapRequest,
  cancelSwapRequest,
  completeSwapRequest,
  createSwapRequest,
  declineSwapRequest,
  expirePendingSwapRequests,
  getSwapRequestById,
  getSwapRequests,
} from '../services/swap.services'

type TestBook = {
  id: number
  userId: number
  status: BookStatus
  title: string
  author: string
  genre: string | null
  condition: string | null
  imageUrl: string | null
}

type TestSwap = {
  id: number
  requesterId: number
  ownerId: number
  requestedBookId: number
  offeredBookId: number | null
  message: string | null
  status: SwapStatus
  expiresAt: Date
  requesterDoneAt: Date | null
  ownerDoneAt: Date | null
  createdAt: Date
  updatedAt: Date
}

function installPrismaMock(books: TestBook[], swaps: TestSwap[] = []) {
  const bookRows = new Map(books.map((book) => [book.id, { ...book }]))
  const swapRows = new Map(swaps.map((swap) => [swap.id, { ...swap }]))
  const conversations = new Map<number, { id: number; swapRequestId: number }>()
  const lockQueries: Array<{ sql: string; values: unknown[] }> = []
  const notifications: Array<Record<string, unknown>> = []
  let nextId = Math.max(100, ...swaps.map((swap) => swap.id + 1))
  let nextConversationId = 1
  let transactionTail = Promise.resolve()
  const client = prisma as any

  const originals = {
    transaction: client.$transaction,
    queryRaw: client.$queryRaw,
    bookFindUnique: client.book.findUnique,
    bookUpdateMany: client.book.updateMany,
    swapFindUnique: client.swapRequest.findUnique,
    swapFindFirst: client.swapRequest.findFirst,
    swapFindMany: client.swapRequest.findMany,
    swapCreate: client.swapRequest.create,
    swapUpdate: client.swapRequest.update,
    swapUpdateMany: client.swapRequest.updateMany,
    conversationCreate: client.conversation.create,
    notificationCreate: client.notification.create,
    blockFindFirst: client.block.findFirst,
  }

  const matchesCondition = (value: unknown, condition: unknown): boolean => {
    if (
      condition &&
      typeof condition === 'object' &&
      !(condition instanceof Date) &&
      !Array.isArray(condition)
    ) {
      const filters = condition as Record<string, unknown>
      if (filters.in && !(filters.in as unknown[]).includes(value)) return false
      if (filters.not !== undefined && value === filters.not) return false
      if (filters.lte instanceof Date && (!(value instanceof Date) || value > filters.lte)) return false
      if (filters.gt instanceof Date && (!(value instanceof Date) || value <= filters.gt)) return false
      return true
    }
    return value === condition
  }

  const matches = (record: Record<string, unknown>, where: Record<string, unknown>): boolean => {
    for (const [field, condition] of Object.entries(where)) {
      if (field === 'OR') {
        if (!(condition as Record<string, unknown>[]).some((item) => matches(record, item))) return false
        continue
      }
      if (field === 'AND') {
        if (!(condition as Record<string, unknown>[]).every((item) => matches(record, item))) return false
        continue
      }
      if (!matchesCondition(record[field], condition)) return false
    }
    return true
  }

  const hydrate = (swap: TestSwap) => {
    const requestedBook = bookRows.get(swap.requestedBookId)
    const offeredBook = swap.offeredBookId === null ? null : bookRows.get(swap.offeredBookId) ?? null
    return {
      ...swap,
      requester: { id: swap.requesterId, firstName: `User ${swap.requesterId}`, lastName: 'Reader', address: `Address ${swap.requesterId}` },
      owner: { id: swap.ownerId, firstName: `User ${swap.ownerId}`, lastName: 'Reader', address: `Address ${swap.ownerId}` },
      requestedBook: requestedBook ? { ...requestedBook } : null,
      offeredBook: offeredBook ? { ...offeredBook } : null,
      conversation: conversations.has(swap.id)
        ? { id: conversations.get(swap.id)?.id }
        : null,
    }
  }

  client.$transaction = async (callback: (tx: unknown) => Promise<unknown>) => {
    let release!: () => void
    const previous = transactionTail
    transactionTail = new Promise<void>((resolve) => {
      release = resolve
    })
    await previous

    const booksBefore = new Map([...bookRows].map(([id, row]) => [id, { ...row }]))
    const swapsBefore = new Map([...swapRows].map(([id, row]) => [id, { ...row }]))
    const notificationsBefore = notifications.length
    try {
      return await callback(client)
    } catch (error) {
      bookRows.clear()
      swapRows.clear()
      swapsBefore.forEach((row, id) => swapRows.set(id, row))
      booksBefore.forEach((row, id) => bookRows.set(id, row))
      notifications.splice(notificationsBefore)
      throw error
    } finally {
      release()
    }
  }
  client.$queryRaw = async (query: { sql?: string; values?: unknown[] }) => {
    lockQueries.push({ sql: query.sql ?? '', values: query.values ?? [] })
    return []
  }
  client.book.findUnique = async ({ where }: { where: { id: number } }) => {
    const book = bookRows.get(where.id)
    return book
      ? { id: book.id, title: book.title, userId: book.userId, status: book.status }
      : null
  }
  client.book.updateMany = async ({
    where,
    data,
  }: {
    where: Record<string, unknown>
    data: Partial<TestBook>
  }) => {
    let count = 0
    for (const book of bookRows.values()) {
      if (matches(book as unknown as Record<string, unknown>, where)) {
        Object.assign(book, data)
        count += 1
      }
    }
    return { count }
  }
  client.swapRequest.findUnique = async ({ where }: { where: { id: number } }) => {
    const swap = swapRows.get(where.id)
    return swap ? hydrate(swap) : null
  }
  client.swapRequest.findFirst = async ({ where }: { where: Record<string, unknown> }) => {
    const swap = [...swapRows.values()].find((row) =>
      matches(row as unknown as Record<string, unknown>, where),
    )
    return swap ? hydrate(swap) : null
  }
  client.swapRequest.findMany = async ({ where }: { where: Record<string, unknown> }) =>
    [...swapRows.values()]
      .filter((row) => matches(row as unknown as Record<string, unknown>, where))
      .map(hydrate)
  client.swapRequest.create = async ({
    data,
  }: {
    data: Omit<TestSwap, 'id' | 'status' | 'requesterDoneAt' | 'ownerDoneAt' | 'createdAt' | 'updatedAt'>
  }) => {
    const now = new Date()
    const swap: TestSwap = {
      ...data,
      id: nextId++,
      status: SwapStatus.PENDING,
      requesterDoneAt: null,
      ownerDoneAt: null,
      createdAt: now,
      updatedAt: now,
    }
    swapRows.set(swap.id, swap)
    return hydrate(swap)
  }
  client.swapRequest.update = async ({
    where,
    data,
  }: {
    where: { id: number }
    data: Partial<TestSwap>
  }) => {
    const swap = swapRows.get(where.id)
    if (!swap) throw new Error('Mock swap not found')
    Object.assign(swap, data, { updatedAt: new Date() })
    return hydrate(swap)
  }
  client.swapRequest.updateMany = async ({
    where,
    data,
  }: {
    where: Record<string, unknown>
    data: Partial<TestSwap>
  }) => {
    let count = 0
    for (const swap of swapRows.values()) {
      if (matches(swap as unknown as Record<string, unknown>, where)) {
        Object.assign(swap, data, { updatedAt: new Date() })
        count += 1
      }
    }
    return { count }
  }
  client.conversation.create = async ({ data }: { data: { swapRequestId: number } }) => {
    const conversation = { id: nextConversationId++, swapRequestId: data.swapRequestId }
    conversations.set(data.swapRequestId, conversation)
    return conversation
  }
  client.notification.create = async ({ data }: { data: Record<string, unknown> }) => {
    const notification = { id: notifications.length + 1, ...data }
    notifications.push(notification)
    return notification
  }
  client.block.findFirst = async () => null

  return {
    books: bookRows,
    swaps: swapRows,
    notifications,
    lockQueries,
    restore() {
      client.$transaction = originals.transaction
      client.$queryRaw = originals.queryRaw
      client.book.findUnique = originals.bookFindUnique
      client.book.updateMany = originals.bookUpdateMany
      client.swapRequest.findUnique = originals.swapFindUnique
      client.swapRequest.findFirst = originals.swapFindFirst
      client.swapRequest.findMany = originals.swapFindMany
      client.swapRequest.create = originals.swapCreate
      client.swapRequest.update = originals.swapUpdate
      client.swapRequest.updateMany = originals.swapUpdateMany
      client.conversation.create = originals.conversationCreate
      client.notification.create = originals.notificationCreate
      client.block.findFirst = originals.blockFindFirst
    },
  }
}

function book(
  id: number,
  userId: number,
  status: BookStatus = BookStatus.AVAILABLE,
): TestBook {
  return {
    id,
    userId,
    status,
    title: `Book ${id}`,
    author: `Author ${id}`,
    genre: 'Fiction',
    condition: 'Good',
    imageUrl: null,
  }
}

function swap(
  id: number,
  requesterId: number,
  ownerId: number,
  requestedBookId: number,
  offeredBookId: number | null = null,
  status: SwapStatus = SwapStatus.PENDING,
  expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000),
): TestSwap {
  const now = new Date()
  return {
    id,
    requesterId,
    ownerId,
    requestedBookId,
    offeredBookId,
    message: null,
    status,
    expiresAt,
    requesterDoneAt: null,
    ownerDoneAt: null,
    createdAt: now,
    updatedAt: now,
  }
}

test('swap creation validates ownership, availability, message, and open duplicates', async () => {
  const db = installPrismaMock([book(1, 2), book(2, 1), book(3, 1, BookStatus.RESERVED)])
  try {
    const created = await createSwapRequest(1, {
      requestedBookId: 1,
      offeredBookId: 2,
      message: '  I would love this book.  ',
    })
    assert.equal(created.status, SwapStatus.PENDING)
    assert.equal(created.ownerId, 2)
    assert.equal(created.message, 'I would love this book.')
    assert.ok(created.expiresAt.getTime() > Date.now() + 6 * 24 * 60 * 60 * 1000)
    assert.equal(db.notifications[0]?.userId, 2)
    assert.equal(db.notifications[0]?.type, 'swap_request')

    await assert.rejects(
      () => createSwapRequest(1, { requestedBookId: 1 }),
      (error: unknown) => error instanceof ApiError && error.status === 409,
    )
    await assert.rejects(
      () => createSwapRequest(2, { requestedBookId: 1 }),
      (error: unknown) => error instanceof ApiError && error.status === 400,
    )
    await assert.rejects(
      () => createSwapRequest(1, { requestedBookId: 1, offeredBookId: 3 }),
      (error: unknown) => error instanceof ApiError && error.status === 409,
    )
    await assert.rejects(
      () => createSwapRequest(1, { requestedBookId: 999 }),
      (error: unknown) => error instanceof ApiError && error.status === 404,
    )
    await assert.rejects(
      () => createSwapRequest(1, { requestedBookId: 1, message: 'x'.repeat(1001) }),
      (error: unknown) => error instanceof ApiError && error.status === 400,
    )
  } finally {
    db.restore()
  }
})

test('only participants can read swap request details and lists are scoped', async () => {
  const db = installPrismaMock(
    [book(1, 2)],
    [swap(10, 1, 2, 1)],
  )
  try {
    const detail = await getSwapRequestById(1, 10)
    assert.equal(detail.requestedBook.title, 'Book 1')
    assert.equal('email' in detail.owner, false)
    assert.equal('address' in detail.owner, false)
    assert.equal(detail.meetingDetails, undefined)
    assert.equal((await getSwapRequests(1, { box: 'outgoing' })).length, 1)
    assert.equal((await getSwapRequests(1, { box: 'incoming' })).length, 0)
    await assert.rejects(
      () => getSwapRequestById(3, 10),
      (error: unknown) => error instanceof ApiError && error.status === 404,
    )
    await assert.rejects(
      () => acceptSwapRequest(3, 10),
      (error: unknown) => error instanceof ApiError && error.status === 403,
    )
    assert.equal(db.lockQueries.length, 0)
    await assert.rejects(
      () => getSwapRequests(1, { box: 'sideways' }),
      (error: unknown) => error instanceof ApiError && error.status === 400,
    )
    await assert.rejects(
      () => getSwapRequests(1, { box: 'incoming', status: 'UNKNOWN' }),
      (error: unknown) => error instanceof ApiError && error.status === 400,
    )
  } finally {
    db.restore()
  }
})

test('accept reserves both books and declines other pending requests sharing either book', async () => {
  const db = installPrismaMock(
    [book(1, 2), book(2, 1), book(3, 4)],
    [
      swap(10, 1, 2, 1, 2),
      swap(11, 3, 2, 1),
      swap(12, 4, 5, 3, 2),
    ],
  )
  try {
    const accepted = await acceptSwapRequest(2, 10)
    assert.equal(accepted.status, SwapStatus.ACCEPTED)
    assert.equal(accepted.meetingDetails?.address, 'Address 1')
    assert.equal(db.books.get(1)?.status, BookStatus.RESERVED)
    assert.equal(db.books.get(2)?.status, BookStatus.RESERVED)
    assert.equal(db.swaps.get(11)?.status, SwapStatus.DECLINED)
    assert.equal(db.swaps.get(12)?.status, SwapStatus.DECLINED)
    assert.equal(accepted.conversation?.id, 1)
    assert.deepEqual(
      db.notifications.map(({ type }) => type),
      ['swap_accepted', 'swap_declined', 'swap_declined'],
    )
  } finally {
    db.restore()
  }
})

test('double accept cannot reserve the same requested book twice', async () => {
  const db = installPrismaMock([book(1, 2)], [swap(10, 1, 2, 1)])
  try {
    const results = await Promise.allSettled([
      acceptSwapRequest(2, 10),
      acceptSwapRequest(2, 10),
    ])
    assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1)
    assert.equal(db.swaps.get(10)?.status, SwapStatus.ACCEPTED)
    assert.equal(db.books.get(1)?.status, BookStatus.RESERVED)
  } finally {
    db.restore()
  }
})

test('accept locks overlapping pending requests in a stable order', async () => {
  const db = installPrismaMock(
    [book(1, 2), book(2, 1)],
    [
      swap(10, 1, 2, 1, 2, SwapStatus.PENDING),
      swap(11, 3, 2, 1, null, SwapStatus.PENDING),
    ],
  )
  try {
    await acceptSwapRequest(2, 10)
    const locks = db.lockQueries.map(({ sql, values }) => ({
      table: sql.includes('swap_requests') ? 'swap_requests' : 'books',
      id: values[0],
    }))
    assert.deepEqual(locks, [
      { table: 'swap_requests', id: 10 },
      { table: 'swap_requests', id: 11 },
      { table: 'books', id: 1 },
      { table: 'books', id: 2 },
    ])
  } finally {
    db.restore()
  }
})

test('accept rolls back all reservations when the offered book is unavailable', async () => {
  const db = installPrismaMock(
    [book(1, 2), book(2, 1, BookStatus.RESERVED)],
    [swap(10, 1, 2, 1, 2)],
  )
  try {
    await assert.rejects(
      () => acceptSwapRequest(2, 10),
      (error: unknown) => error instanceof ApiError && error.status === 409,
    )
    assert.equal(db.books.get(1)?.status, BookStatus.AVAILABLE)
    assert.equal(db.books.get(2)?.status, BookStatus.RESERVED)
    assert.equal(db.swaps.get(10)?.status, SwapStatus.PENDING)
  } finally {
    db.restore()
  }
})

test('decline and requester cancellation transition pending requests; other actors are rejected', async () => {
  const db = installPrismaMock(
    [book(1, 2), book(2, 2)],
    [swap(10, 1, 2, 1), swap(11, 1, 2, 2)],
  )
  try {
    await assert.rejects(
      () => acceptSwapRequest(1, 10),
      (error: unknown) => error instanceof ApiError && error.status === 403,
    )
    await assert.rejects(
      () => declineSwapRequest(1, 10),
      (error: unknown) => error instanceof ApiError && error.status === 403,
    )
    await assert.rejects(
      () => cancelSwapRequest(2, 11),
      (error: unknown) => error instanceof ApiError && error.status === 403,
    )

    assert.equal((await declineSwapRequest(2, 10)).status, SwapStatus.DECLINED)
    assert.equal((await cancelSwapRequest(1, 11)).status, SwapStatus.CANCELLED)
    await assert.rejects(
      () => declineSwapRequest(2, 10),
      (error: unknown) => error instanceof ApiError && error.status === 409,
    )
  } finally {
    db.restore()
  }
})

test('cancelling an overdue pending request commits its expired status', async () => {
  const db = installPrismaMock(
    [book(1, 2)],
    [swap(10, 1, 2, 1, null, SwapStatus.PENDING, new Date(Date.now() - 1000))],
  )
  try {
    await assert.rejects(
      () => cancelSwapRequest(1, 10),
      (error: unknown) => error instanceof ApiError && error.status === 409,
    )
    assert.equal(db.swaps.get(10)?.status, SwapStatus.EXPIRED)
  } finally {
    db.restore()
  }
})

test('cancelling an accepted swap releases its reserved books', async () => {
  const db = installPrismaMock(
    [book(1, 2, BookStatus.RESERVED), book(2, 1, BookStatus.RESERVED)],
    [swap(10, 1, 2, 1, 2, SwapStatus.ACCEPTED)],
  )
  try {
    await assert.rejects(
      () => declineSwapRequest(2, 10),
      (error: unknown) => error instanceof ApiError && error.status === 409,
    )
    const cancelled = await cancelSwapRequest(2, 10)
    assert.equal(cancelled.status, SwapStatus.CANCELLED)
    assert.equal(db.notifications[0]?.userId, 1)
    assert.equal(db.notifications[0]?.type, 'swap_cancelled')
    assert.equal(db.books.get(1)?.status, BookStatus.AVAILABLE)
    assert.equal(db.books.get(2)?.status, BookStatus.AVAILABLE)
  } finally {
    db.restore()
  }
})

test('terminal statuses reject accept, decline, cancel, and complete transitions', async () => {
  const db = installPrismaMock(
    [
      book(1, 2),
      book(2, 1),
      book(3, 4),
      book(4, 3),
      book(5, 6),
      book(6, 5),
      book(7, 8, BookStatus.SWAPPED),
      book(8, 7, BookStatus.SWAPPED),
    ],
    [
      swap(10, 1, 2, 1, 2, SwapStatus.DECLINED),
      swap(11, 3, 4, 3, 4, SwapStatus.CANCELLED),
      swap(12, 5, 6, 5, 6, SwapStatus.EXPIRED),
      swap(13, 7, 8, 7, 8, SwapStatus.COMPLETED),
    ],
  )
  try {
    for (const [id, ownerId, requesterId] of [
      [10, 2, 1],
      [11, 4, 3],
      [12, 6, 5],
      [13, 8, 7],
    ]) {
      await assert.rejects(
        () => acceptSwapRequest(ownerId, id),
        (error: unknown) => error instanceof ApiError && error.status === 409,
      )
      await assert.rejects(
        () => declineSwapRequest(ownerId, id),
        (error: unknown) => error instanceof ApiError && error.status === 409,
      )
      await assert.rejects(
        () => cancelSwapRequest(requesterId, id),
        (error: unknown) => error instanceof ApiError && error.status === 409,
      )
      await assert.rejects(
        () => completeSwapRequest(requesterId, id),
        (error: unknown) => error instanceof ApiError && error.status === 409,
      )
    }
  } finally {
    db.restore()
  }
})

test('both participants must confirm completion before books become swapped', async () => {
  const db = installPrismaMock(
    [book(1, 2, BookStatus.RESERVED), book(2, 1, BookStatus.RESERVED)],
    [swap(10, 1, 2, 1, 2, SwapStatus.ACCEPTED)],
  )
  try {
    const firstConfirmation = await completeSwapRequest(1, 10)
    assert.equal(firstConfirmation.status, SwapStatus.ACCEPTED)
    assert.ok(firstConfirmation.requesterDoneAt)
    assert.equal(db.books.get(1)?.status, BookStatus.RESERVED)

    const completed = await completeSwapRequest(2, 10)
    assert.equal(completed.status, SwapStatus.COMPLETED)
    assert.ok(completed.ownerDoneAt)
    assert.equal(db.books.get(1)?.status, BookStatus.SWAPPED)
    assert.equal(db.books.get(2)?.status, BookStatus.SWAPPED)
    assert.deepEqual(
      db.notifications.map(({ type }) => type),
      ['swap_completion_pending', 'swap_completed'],
    )
    await assert.rejects(
      () => cancelSwapRequest(1, 10),
      (error: unknown) => error instanceof ApiError && error.status === 409,
    )
  } finally {
    db.restore()
  }
})

test('expiry marks only overdue pending requests and accepting an expired request conflicts', async () => {
  const db = installPrismaMock(
    [book(1, 2), book(2, 4), book(3, 6)],
    [
      swap(10, 1, 2, 1, null, SwapStatus.PENDING, new Date(Date.now() - 1000)),
      swap(11, 3, 4, 2, null, SwapStatus.PENDING, new Date(Date.now() + 60_000)),
      swap(12, 5, 6, 3, null, SwapStatus.PENDING, new Date(Date.now() - 1000)),
    ],
  )
  try {
    await assert.rejects(
      () => acceptSwapRequest(6, 12),
      (error: unknown) => error instanceof ApiError && error.status === 409,
    )
    assert.equal(db.swaps.get(12)?.status, SwapStatus.EXPIRED)
    assert.equal(await expirePendingSwapRequests(), 1)
    assert.equal(db.swaps.get(10)?.status, SwapStatus.EXPIRED)
    assert.equal(db.swaps.get(11)?.status, SwapStatus.PENDING)
    await assert.rejects(
      () => acceptSwapRequest(2, 10),
      (error: unknown) => error instanceof ApiError && error.status === 409,
    )
  } finally {
    db.restore()
  }
})
