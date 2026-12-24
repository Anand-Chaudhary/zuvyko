import assert from 'node:assert/strict'
import test from 'node:test'
import prisma from '../lib/prisma'
import { deleteUserAccount } from '../services/account-deletion.services'
import { ApiError } from '../utils/error'

test('account deletion archives related records before removing active data', async () => {
  const client = prisma as any
  const originalTransaction = client.$transaction
  const events: string[] = []
  const snapshot = {
    id: 7,
    email: 'reader@example.com',
    books: [{ id: 12 }],
    incomingSwapRequests: [{ id: 20, conversation: { messages: [{ id: 31 }] } }],
  }
  let findArgs: any
  let archivedData: any
  let swapDeleteWhere: any

  const transaction = {
    user: {
      findUnique: async (args: any) => {
        findArgs = args
        return snapshot
      },
      delete: async () => {
        events.push('delete-user')
      },
    },
    archivedUser: {
      create: async (args: any) => {
        events.push('archive-user')
        archivedData = args.data.data
        return { id: 9 }
      },
    },
    swapRequest: {
      deleteMany: async (args: any) => {
        events.push('delete-swaps')
        swapDeleteWhere = args.where
      },
    },
  }

  client.$transaction = async (callback: (tx: typeof transaction) => unknown) =>
    callback(transaction)

  try {
    const result = await deleteUserAccount(7)

    assert.deepEqual(result, { archiveId: 9, cleanupComplete: true })
    assert.deepEqual(archivedData, snapshot)
    assert.deepEqual(events, ['archive-user', 'delete-swaps', 'delete-user'])
    assert.ok(findArgs.include.books.include.requestedSwapRequests)
    assert.ok(findArgs.include.incomingSwapRequests.include.conversation.include.messages)
    assert.deepEqual(swapDeleteWhere.OR, [
      { requesterId: 7 },
      { ownerId: 7 },
      { requestedBook: { is: { userId: 7 } } },
    ])
  } finally {
    client.$transaction = originalTransaction
  }
})

test('account deletion does not archive or delete when the user is missing', async () => {
  const client = prisma as any
  const originalTransaction = client.$transaction
  let archiveAttempted = false
  let deleteAttempted = false

  const transaction = {
    user: {
      findUnique: async () => null,
      delete: async () => {
        deleteAttempted = true
      },
    },
    archivedUser: {
      create: async () => {
        archiveAttempted = true
      },
    },
    swapRequest: { deleteMany: async () => undefined },
  }

  client.$transaction = async (callback: (tx: typeof transaction) => unknown) =>
    callback(transaction)

  try {
    await assert.rejects(
      () => deleteUserAccount(999),
      (error: unknown) => error instanceof ApiError && error.status === 404,
    )
    assert.equal(archiveAttempted, false)
    assert.equal(deleteAttempted, false)
  } finally {
    client.$transaction = originalTransaction
  }
})
