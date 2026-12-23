import assert from 'node:assert/strict'
import test from 'node:test'
import prisma from '../lib/prisma'
import { ApiError } from '../utils/error'
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notification.services'

function installNotificationMock() {
  const client = prisma as any
  const records = [
    { id: 1, userId: 7, type: 'new_message', readAt: null },
    { id: 2, userId: 8, type: 'swap_request', readAt: null },
    { id: 3, userId: 7, type: 'swap_accepted', readAt: new Date() },
  ]
  const originals = {
    findMany: client.notification.findMany,
    count: client.notification.count,
    updateMany: client.notification.updateMany,
    findFirst: client.notification.findFirst,
  }

  client.notification.findMany = async ({ where }: any) =>
    records
      .filter((record) => record.userId === where.userId)
      .sort((left, right) => right.id - left.id)
  client.notification.count = async ({ where }: any) =>
    records.filter(
      (record) => record.userId === where.userId && record.readAt === null,
    ).length
  client.notification.updateMany = async ({ where, data }: any) => {
    let count = 0
    for (const record of records) {
      if (
        record.userId === where.userId &&
        (where.id === undefined || record.id === where.id) &&
        (where.readAt === undefined || record.readAt === where.readAt)
      ) {
        Object.assign(record, data)
        count += 1
      }
    }
    return { count }
  }
  client.notification.findFirst = async ({ where }: any) =>
    records.find(
      (record) => record.id === where.id && record.userId === where.userId,
    ) ?? null

  return {
    records,
    restore() {
      client.notification.findMany = originals.findMany
      client.notification.count = originals.count
      client.notification.updateMany = originals.updateMany
      client.notification.findFirst = originals.findFirst
    },
  }
}

test('notification feed and read actions are scoped to the signed-in user', async () => {
  const mock = installNotificationMock()
  try {
    const feed = await getNotifications(7)
    assert.deepEqual(feed.notifications.map(({ id }) => id), [3, 1])
    assert.equal(feed.unreadCount, 1)

    await assert.rejects(
      () => markNotificationRead(7, 2),
      (error: unknown) => error instanceof ApiError && error.status === 404,
    )
    await markNotificationRead(7, 1)
    assert.ok(mock.records.find(({ id }) => id === 1)?.readAt)

    const result = await markAllNotificationsRead(7)
    assert.equal(result.updatedCount, 0)
    assert.equal(mock.records.find(({ id }) => id === 2)?.readAt, null)
  } finally {
    mock.restore()
  }
})
