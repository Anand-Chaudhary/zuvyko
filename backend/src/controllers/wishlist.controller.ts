import { NextFunction, Request, Response } from 'express'
import { ApiError } from '../utils/error'
import * as wishlistService from '../services/wishlist.services'

function requireUserId(req: Request) {
  if (!req.user?.id) throw new ApiError(401, 'Unauthorized')
  return req.user.id
}

function parseWishlistId(req: Request) {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) throw new ApiError(400, 'Invalid wishlist item ID')
  return id
}

export async function getWishlist(req: Request, res: Response, next: NextFunction) {
  try {
    const items = await wishlistService.getWishlist(requireUserId(req))
    return res.success({
      success: true,
      message: 'Wishlist retrieved successfully',
      status: 200,
      data: { items },
    })
  } catch (error) {
    next(error)
  }
}

export async function createWishlistItem(req: Request, res: Response, next: NextFunction) {
  try {
    const item = await wishlistService.createWishlistItem(requireUserId(req), req.body)
    return res.success({
      success: true,
      message: 'Wishlist item created successfully',
      status: 201,
      data: { item },
    })
  } catch (error) {
    next(error)
  }
}

export async function updateWishlistItem(req: Request, res: Response, next: NextFunction) {
  try {
    const item = await wishlistService.updateWishlistItem(
      requireUserId(req),
      parseWishlistId(req),
      req.body,
    )
    return res.success({
      success: true,
      message: 'Wishlist item updated successfully',
      status: 200,
      data: { item },
    })
  } catch (error) {
    next(error)
  }
}

export async function deleteWishlistItem(req: Request, res: Response, next: NextFunction) {
  try {
    await wishlistService.deleteWishlistItem(requireUserId(req), parseWishlistId(req))
    return res.success({
      success: true,
      message: 'Wishlist item deleted successfully',
      status: 200,
      data: null,
    })
  } catch (error) {
    next(error)
  }
}
