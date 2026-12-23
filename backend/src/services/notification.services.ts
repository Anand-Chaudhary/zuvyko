import prisma from '../lib/prisma'
import { ApiError } from '../utils/error'

const NOTIFICATION_LIMIT = 50

export async function getNotifications(userId: number) {
  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: NOTIFICATION_LIMIT,
    }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ])
  return { notifications, unreadCount }
}

export async function markNotificationRead(userId: number, id: number) {
  const result = await prisma.notification.updateMany({
    where: { id, userId, readAt: null },
    data: { readAt: new Date() },
  })
  if (result.count === 0) {
    const notification = await prisma.notification.findFirst({
      where: { id, userId },
      select: { id: true },
    })
    if (!notification) throw new ApiError(404, 'Notification not found')
  }
}

export async function markAllNotificationsRead(userId: number) {
  const result = await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  })
  return { updatedCount: result.count }
}
