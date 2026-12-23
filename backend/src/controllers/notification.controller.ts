import { NextFunction, Request, Response } from 'express'
import { ApiError } from '../utils/error'
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notification.services'

function requireUserId(req: Request) {
  if (!req.user?.id) throw new ApiError(401, 'Unauthorized')
  return req.user.id
}

function parseNotificationId(req: Request) {
  const id = Number(req.params.id)
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new ApiError(400, 'Invalid notification ID')
  }
  return id
}

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await getNotifications(requireUserId(req))
    return res.success({
      success: true,
      message: 'Notifications retrieved successfully',
      status: 200,
      data,
    })
  } catch (error) {
    next(error)
  }
}

export async function markRead(req: Request, res: Response, next: NextFunction) {
  try {
    await markNotificationRead(requireUserId(req), parseNotificationId(req))
    return res.success({
      success: true,
      message: 'Notification marked as read',
      status: 200,
      data: null,
    })
  } catch (error) {
    next(error)
  }
}

export async function markAllRead(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await markAllNotificationsRead(requireUserId(req))
    return res.success({
      success: true,
      message: 'Notifications marked as read',
      status: 200,
      data,
    })
  } catch (error) {
    next(error)
  }
}
