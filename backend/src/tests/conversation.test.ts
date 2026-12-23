import assert from 'node:assert/strict'
import test from 'node:test'
import prisma, { SwapStatus } from '../lib/prisma'
import { ApiError } from '../utils/error'
import {
  getConversationMessages,
  deleteConversationMessage,
  editConversationMessage,
  markConversationRead,
  sendConversationMessage,
} from '../services/conversation.services'

function installConversationMock() {
  const client = prisma as any
  const baseConversation = {
    id: 44,
    swapRequest: {
      id: 21,
      status: SwapStatus.ACCEPTED as SwapStatus,
      requesterId: 7,
      ownerId: 8,
      requester: { id: 7, firstName: 'Alex', lastName: 'Reader' },
      owner: { id: 8, firstName: 'Sam', lastName: 'Reader' },
      requestedBook: { id: 31, title: 'Dune', author: 'Frank Herbert', imageUrl: null },
      offeredBook: null,
    },
  }
  const messages = [1, 2, 3, 4].map((id) => ({
    id,
    conversationId: 44,
    senderId: id % 2 ? 7 : 8,
    body: `message ${id}`,
    createdAt: new Date(id * 1000),
    replyToId: null,
    editedAt: null,
    deletedAt: null,
    readAt: null,
    replyTo: null,
    sender: {
      id: id % 2 ? 7 : 8,
      firstName: id % 2 ? 'Alex' : 'Sam',
      lastName: 'Reader',
    },
  }))
  const notifications: Array<Record<string, unknown>> = []
  const originals = {
    conversationFindFirst: client.conversation.findFirst,
    transaction: client.$transaction,
    messageFindMany: client.message.findMany,
    messageFindFirst: client.message.findFirst,
    messageFindUnique: client.message.findUnique,
    messageCreate: client.message.create,
    messageUpdateMany: client.message.updateMany,
    blockFindFirst: client.block.findFirst,
    conversationUpdate: client.conversation.update,
    notificationCreate: client.notification.create,
  }
  let blocked = false
  client.conversation.findFirst = async ({ where }: any) => {
    if (where.id !== 44) return null
    const participants = where.swapRequest.OR
    return participants.some((item: any) =>
      item.requesterId === 7 || item.ownerId === 7 || item.requesterId === 8 || item.ownerId === 8,
    )
      ? baseConversation
      : null
  }
  client.$transaction = async (callback: (tx: unknown) => Promise<unknown>) =>
    callback(client)
  client.message.findMany = async ({ where, take }: any) =>
    messages
      .filter((message) =>
        message.conversationId === where.conversationId &&
        (where.id?.lt === undefined || message.id < where.id.lt),
      )
      .sort((left, right) => right.id - left.id)
      .slice(0, take)
  client.message.findFirst = async ({ where }: any) =>
    messages.find((message) =>
      message.id === where.id &&
      message.conversationId === where.conversationId &&
      (where.deletedAt === undefined || message.deletedAt === where.deletedAt),
    ) ?? null
  client.message.findUnique = async ({ where }: any) =>
    messages.find((message) => message.id === where.id) ?? null
  client.message.create = async ({ data, include }: any) => {
    const message = {
      id: Math.max(...messages.map((item) => item.id)) + 1,
      ...data,
      createdAt: new Date(),
      replyToId: data.replyToId ?? null,
      editedAt: null,
      deletedAt: null,
      readAt: null,
      replyTo: data.replyToId
        ? messages.find((item) => item.id === data.replyToId) ?? null
        : null,
      sender: { id: data.senderId, firstName: 'Alex', lastName: 'Reader' },
    }
    messages.push(message)
    return message
  }
  client.message.updateMany = async ({ where, data }: any) => {
    if (where.readAt !== undefined) {
      return {
        count: messages.filter((message) =>
          message.conversationId === where.conversationId &&
          message.senderId !== where.senderId.not &&
          message.readAt === where.readAt,
        ).length,
      }
    }

    const message = messages.find((item) =>
      item.id === where.id &&
      item.conversationId === where.conversationId &&
      item.senderId === where.senderId &&
      item.deletedAt === where.deletedAt,
    )
    if (!message) return { count: 0 }
    Object.assign(message, data)
    return { count: 1 }
  }
  client.block.findFirst = async () => blocked ? { id: 1 } : null
  client.conversation.update = async () => baseConversation
  client.notification.create = async ({ data }: { data: Record<string, unknown> }) => {
    const notification = { id: notifications.length + 1, ...data }
    notifications.push(notification)
    return notification
  }

  return {
    messages,
    notifications,
    setBlocked(value: boolean) {
      blocked = value
    },
    setStatus(status: SwapStatus) {
      baseConversation.swapRequest.status = status
    },
    restore() {
      client.conversation.findFirst = originals.conversationFindFirst
      client.$transaction = originals.transaction
      client.message.findMany = originals.messageFindMany
      client.message.findFirst = originals.messageFindFirst
      client.message.findUnique = originals.messageFindUnique
      client.message.create = originals.messageCreate
      client.message.updateMany = originals.messageUpdateMany
      client.block.findFirst = originals.blockFindFirst
      client.conversation.update = originals.conversationUpdate
      client.notification.create = originals.notificationCreate
    },
  }
}

test('message history is participant-only and uses descending ID cursors', async () => {
  const mock = installConversationMock()
  try {
    await assert.rejects(
      () => getConversationMessages(99, 44, {}),
      (error: unknown) => error instanceof ApiError && error.status === 404,
    )

    const firstPage = await getConversationMessages(7, 44, { limit: '2' })
    assert.deepEqual(firstPage.messages.map((message) => message.id), [3, 4])
    assert.equal(firstPage.nextCursor, 3)

    const earlierPage = await getConversationMessages(7, 44, {
      limit: '2',
      cursor: firstPage.nextCursor,
    })
    assert.deepEqual(earlierPage.messages.map((message) => message.id), [1, 2])
    assert.equal(earlierPage.nextCursor, null)
  } finally {
    mock.restore()
  }
})

test('message sends validate content, swap state, and block status', async () => {
  const mock = installConversationMock()
  try {
    await assert.rejects(
      () => sendConversationMessage(99, 44, { body: 'Hello' }),
      (error: unknown) => error instanceof ApiError && error.status === 404,
    )
    await assert.rejects(
      () => sendConversationMessage(7, 44, { body: '  ' }),
      (error: unknown) => error instanceof ApiError && error.status === 400,
    )
    await assert.rejects(
      () => sendConversationMessage(7, 44, { body: 'x'.repeat(2001) }),
      (error: unknown) => error instanceof ApiError && error.status === 400,
    )

    mock.setStatus(SwapStatus.CANCELLED)
    await assert.rejects(
      () => sendConversationMessage(7, 44, { body: 'Hello' }),
      (error: unknown) => error instanceof ApiError && error.status === 409,
    )
    mock.setStatus(SwapStatus.ACCEPTED)
    mock.setBlocked(true)
    await assert.rejects(
      () => sendConversationMessage(7, 44, { body: 'Hello' }),
      (error: unknown) => error instanceof ApiError && error.status === 403,
    )
    mock.setBlocked(false)

    const sent = await sendConversationMessage(7, 44, { body: '  Hello  ' })
    assert.equal(sent.body, 'Hello')
    assert.equal(sent.senderId, 7)
    assert.equal(mock.notifications[0]?.userId, 8)
    assert.equal(mock.notifications[0]?.type, 'new_message')
  } finally {
    mock.restore()
  }
})

test('marking a conversation read is restricted to participants', async () => {
  const mock = installConversationMock()
  try {
    await assert.rejects(
      () => markConversationRead(99, 44),
      (error: unknown) => error instanceof ApiError && error.status === 404,
    )
    const result = await markConversationRead(8, 44)
    assert.equal(result.count, 2)
  } finally {
    mock.restore()
  }
})

test('message sends are rate-limited per user', async () => {
  const mock = installConversationMock()
  try {
    for (let index = 0; index < 20; index += 1) {
      await sendConversationMessage(8, 44, { body: `message ${index}` })
    }
    await assert.rejects(
      () => sendConversationMessage(8, 44, { body: 'one more' }),
      (error: unknown) => error instanceof ApiError && error.status === 429,
    )
  } finally {
    mock.restore()
  }
})

test('message replies must reference an undeleted message in the same conversation', async () => {
  const mock = installConversationMock()
  try {
    const sent = await sendConversationMessage(7, 44, {
      body: 'A reply',
      replyToId: 2,
    })
    assert.equal(sent.replyToId, 2)

    await assert.rejects(
      () => sendConversationMessage(7, 44, { body: 'Bad reply', replyToId: 99 }),
      (error: unknown) => error instanceof ApiError && error.status === 404,
    )
    await assert.rejects(
      () => sendConversationMessage(7, 44, { body: 'Bad reply', replyToId: 1.5 }),
      (error: unknown) => error instanceof ApiError && error.status === 400,
    )
  } finally {
    mock.restore()
  }
})

test('only the author can edit or delete an undeleted message', async () => {
  const mock = installConversationMock()
  try {
    const edited = await editConversationMessage(7, 44, 1, { body: '  corrected  ' })
    assert.equal(edited.body, 'corrected')
    assert.ok(edited.editedAt)

    await assert.rejects(
      () => editConversationMessage(8, 44, 1, { body: 'not mine' }),
      (error: unknown) => error instanceof ApiError && error.status === 404,
    )

    const deleted = await deleteConversationMessage(7, 44, 1)
    assert.equal(deleted.body, '')
    assert.ok(deleted.deletedAt)
    await assert.rejects(
      () => editConversationMessage(7, 44, 1, { body: 'after delete' }),
      (error: unknown) => error instanceof ApiError && error.status === 404,
    )
  } finally {
    mock.restore()
  }
})
