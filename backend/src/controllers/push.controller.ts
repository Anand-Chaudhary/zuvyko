import { NextFunction, Request, Response } from 'express'
import { ApiError } from '../utils/error'
import {
  getPushSetting,
  registerPushToken,
  removePushToken,
  setPushEnabled,
} from '../services/push.services'

function requireUserId(req: Request) {
  if (!req.user?.id) throw new ApiError(401, 'Unauthorized')
  return req.user.id
}

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const pushToken = await registerPushToken(requireUserId(req), req.body)
    return res.success({
      success: true,
      message: 'Push token registered',
      status: 201,
      data: { pushToken },
    })
  } catch (error) {
    next(error)
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.params.token ?? req.body?.token
    const result = await removePushToken(requireUserId(req), token)
    return res.success({
      success: true,
      message: 'Push token removed',
      status: 200,
      data: { removedCount: result.count },
    })
  } catch (error) {
    next(error)
  }
}

export async function getSetting(req: Request, res: Response, next: NextFunction) {
  try {
    const setting = await getPushSetting(requireUserId(req))
    return res.success({
      success: true,
      message: 'Push setting retrieved',
      status: 200,
      data: setting,
    })
  } catch (error) {
    next(error)
  }
}

export async function updateSetting(req: Request, res: Response, next: NextFunction) {
  try {
    const setting = await setPushEnabled(requireUserId(req), req.body?.enabled)
    return res.success({
      success: true,
      message: 'Push setting updated',
      status: 200,
      data: setting,
    })
  } catch (error) {
    next(error)
  }
}
