import { NextFunction, Request, Response } from 'express'
import { ApiError } from '../utils/error'
import {
  blockUser,
  createReport,
  getBlockedUsers,
  unblockUser,
} from '../services/safety.services'

function requireUserId(req: Request) {
  if (!req.user?.id) throw new ApiError(401, 'Unauthorized')
  return req.user.id
}

function parseUserId(value: unknown) {
  const id = Number(value)
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new ApiError(400, 'Invalid user ID')
  }
  return id
}

export async function listBlocks(req: Request, res: Response, next: NextFunction) {
  try {
    const blocks = await getBlockedUsers(requireUserId(req))
    return res.success({
      success: true,
      message: 'Blocked users retrieved successfully',
      status: 200,
      data: { blocks },
    })
  } catch (error) {
    next(error)
  }
}

export async function addBlock(req: Request, res: Response, next: NextFunction) {
  try {
    const block = await blockUser(requireUserId(req), parseUserId(req.params.userId))
    return res.success({
      success: true,
      message: 'User blocked successfully',
      status: 201,
      data: { block },
    })
  } catch (error) {
    next(error)
  }
}

export async function removeBlock(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await unblockUser(requireUserId(req), parseUserId(req.params.userId))
    return res.success({
      success: true,
      message: 'User unblocked successfully',
      status: 200,
      data: { removedCount: result.count },
    })
  } catch (error) {
    next(error)
  }
}

export async function addReport(req: Request, res: Response, next: NextFunction) {
  try {
    const report = await createReport(requireUserId(req), req.body)
    return res.success({
      success: true,
      message: 'Report submitted successfully',
      status: 201,
      data: { report },
    })
  } catch (error) {
    next(error)
  }
}
