import { NextFunction, Request, Response } from 'express'
import { ApiError } from '../utils/error'
import * as swapService from '../services/swap.services'

function requireUserId(req: Request) {
  if (!req.user?.id) {
    throw new ApiError(401, 'Unauthorized')
  }
  return req.user.id
}

function parseSwapId(req: Request) {
  const id = Number(req.params.id)
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new ApiError(400, 'Invalid swap request ID')
  }
  return id
}

export async function createSwapRequest(req: Request, res: Response, next: NextFunction) {
  try {
    const swap = await swapService.createSwapRequest(requireUserId(req), req.body)
    return res.success({
      success: true,
      message: 'Swap request sent successfully',
      status: 201,
      data: { swap },
    })
  } catch (error) {
    next(error)
  }
}

export async function getSwapRequests(req: Request, res: Response, next: NextFunction) {
  try {
    const swaps = await swapService.getSwapRequests(requireUserId(req), {
      box: req.query.box,
      status: req.query.status,
    })
    return res.success({
      success: true,
      message: 'Swap requests retrieved successfully',
      status: 200,
      data: { swaps },
    })
  } catch (error) {
    next(error)
  }
}

export async function getSwapRequestById(req: Request, res: Response, next: NextFunction) {
  try {
    const swap = await swapService.getSwapRequestById(requireUserId(req), parseSwapId(req))
    return res.success({
      success: true,
      message: 'Swap request retrieved successfully',
      status: 200,
      data: { swap },
    })
  } catch (error) {
    next(error)
  }
}

export async function acceptSwapRequest(req: Request, res: Response, next: NextFunction) {
  try {
    const swap = await swapService.acceptSwapRequest(requireUserId(req), parseSwapId(req))
    return res.success({
      success: true,
      message: 'Swap request accepted',
      status: 200,
      data: { swap },
    })
  } catch (error) {
    next(error)
  }
}

export async function declineSwapRequest(req: Request, res: Response, next: NextFunction) {
  try {
    const swap = await swapService.declineSwapRequest(requireUserId(req), parseSwapId(req))
    return res.success({
      success: true,
      message: 'Swap request declined',
      status: 200,
      data: { swap },
    })
  } catch (error) {
    next(error)
  }
}

export async function cancelSwapRequest(req: Request, res: Response, next: NextFunction) {
  try {
    const swap = await swapService.cancelSwapRequest(requireUserId(req), parseSwapId(req))
    return res.success({
      success: true,
      message: 'Swap request cancelled',
      status: 200,
      data: { swap },
    })
  } catch (error) {
    next(error)
  }
}

export async function completeSwapRequest(req: Request, res: Response, next: NextFunction) {
  try {
    const swap = await swapService.completeSwapRequest(requireUserId(req), parseSwapId(req))
    return res.success({
      success: true,
      message: 'Swap completion recorded',
      status: 200,
      data: { swap },
    })
  } catch (error) {
    next(error)
  }
}
