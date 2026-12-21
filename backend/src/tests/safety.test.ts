import assert from 'node:assert/strict'
import test from 'node:test'
import prisma from '../lib/prisma'
import { ApiError } from '../utils/error'
import { blockUser, createReport, unblockUser } from '../services/safety.services'

test('blocking and reporting are scoped and validated', async () => {
  const client = prisma as any
  const originals = {
    userFindUnique: client.user.findUnique,
    blockUpsert: client.block.upsert,
    blockDeleteMany: client.block.deleteMany,
    reportCreate: client.report.create,
  }

  client.user.findUnique = async ({ where }: any) => (
    where.id === 2 ? { id: 2 } : null
  )
  client.block.upsert = async ({ create }: any) => ({ id: 1, ...create })
  client.block.deleteMany = async () => ({ count: 1 })
  client.reportCreate = undefined

  try {
    await assert.rejects(
      () => blockUser(1, 1),
      (error: unknown) => error instanceof ApiError && error.status === 400,
    )
    await assert.rejects(
      () => blockUser(1, 99),
      (error: unknown) => error instanceof ApiError && error.status === 404,
    )
    const block = await blockUser(1, 2)
    assert.equal(block.blockedId, 2)
    assert.equal((await unblockUser(1, 2)).count, 1)

    await assert.rejects(
      () => createReport(1, { targetUserId: 2 }),
      (error: unknown) => error instanceof ApiError && error.status === 400,
    )
  } finally {
    client.user.findUnique = originals.userFindUnique
    client.block.upsert = originals.blockUpsert
    client.block.deleteMany = originals.blockDeleteMany
  }
})
