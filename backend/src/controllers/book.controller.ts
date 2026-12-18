import { Request, Response, NextFunction } from 'express'
import * as bookService from '../services/book.services'
import { ApiError } from '../utils/error'

function extractFile(req: Request): Express.Multer.File | undefined {
  if (req.file) {
    return req.file
  }

  if (req.files) {
    const files = req.files as Record<string, Express.Multer.File[]>
    if (files.image && files.image[0]) {
      return files.image[0]
    }
    if (files.coverImage && files.coverImage[0]) {
      return files.coverImage[0]
    }
  }

  return undefined
}

export async function getAllBooks(req: Request, res: Response, next: NextFunction) {
  try {
    const books = await bookService.getAllBooks(req.query)

    return res.success({
      success: true,
      message: 'Books retrieved successfully',
      status: 200,
      data: { books },
    })
  } catch (error) {
    next(error)
  }
}

export async function getNearbyBooks(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user?.id) {
      throw new ApiError(401, 'Unauthorized')
    }

    const result = await bookService.getNearbyBooks(req.user.id, req.query)
    return res.success({
      success: true,
      message: 'Nearby books retrieved successfully',
      status: 200,
      data: result,
    })
  } catch (error) {
    next(error)
  }
}

export async function createBook(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user?.id) {
      throw new ApiError(401, 'Unauthorized')
    }

    const file = extractFile(req)
    const book = await bookService.createBook(req.user.id, req.body, file)

    return res.success({
      success: true,
      message: 'Book listed for exchange successfully',
      status: 201,
      data: { book },
    })
  } catch (error) {
    next(error)
  }
}

export async function getMyBooks(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user?.id) {
      throw new ApiError(401, 'Unauthorized')
    }

    const books = await bookService.getMyBooks(req.user.id)

    return res.success({
      success: true,
      message: 'My listed books retrieved successfully',
      status: 200,
      data: { books },
    })
  } catch (error) {
    next(error)
  }
}

export async function getBookById(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id)
    if (isNaN(id) || id <= 0) {
      throw new ApiError(400, 'Invalid book ID')
    }

    const book = await bookService.getBookById(id)

    return res.success({
      success: true,
      message: 'Book retrieved successfully',
      status: 200,
      data: { book },
    })
  } catch (error) {
    next(error)
  }
}

export async function updateBook(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user?.id) {
      throw new ApiError(401, 'Unauthorized')
    }

    const id = Number(req.params.id)
    if (isNaN(id) || id <= 0) {
      throw new ApiError(400, 'Invalid book ID')
    }

    const book = await bookService.updateBook(id, req.user.id, req.body, extractFile(req))

    return res.success({
      success: true,
      message: 'Book updated successfully',
      status: 200,
      data: { book },
    })
  } catch (error) {
    next(error)
  }
}

export async function deleteBook(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user?.id) {
      throw new ApiError(401, 'Unauthorized')
    }

    const id = Number(req.params.id)
    if (isNaN(id) || id <= 0) {
      throw new ApiError(400, 'Invalid book ID')
    }

    const book = await bookService.deleteBook(id, req.user.id)

    return res.success({
      success: true,
      message: 'Book deleted successfully',
      status: 200,
      data: { book },
    })
  } catch (error) {
    next(error)
  }
}
