import { NextFunction, Request, Response } from 'express'
import { ApiError } from '../utils/error'
import { getMatches } from '../services/match.services'

export async function getMatchesController(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user?.id) throw new ApiError(401, 'Unauthorized')
    const result = await getMatches(req.user.id, req.query)
    return res.success({
      success: true,
      message: 'Matches retrieved successfully',
      status: 200,
      data: result,
    })
  } catch (error) {
    next(error)
  }
}
