import prisma from '../lib/prisma'
import { ApiError } from '../utils/error'

export interface CreateBookDTO {
  title: string
  author: string
  description?: string
  genre?: string
  condition?: string
  exchangePreferences?: string
  imageUrl?: string
}

export interface GetAllBooksQuery {
  search?: string
  genre?: string
  condition?: string
  status?: string
}

export async function createBook(userId: number, data: CreateBookDTO, file?: Express.Multer.File) {
  if (!data.title?.trim()) {
    throw new ApiError(400, 'Book title is required')
  }

  if (!data.author?.trim()) {
    throw new ApiError(400, 'Book author is required')
  }

  let finalImageUrl: string | null = null
  if (file?.filename) {
    finalImageUrl = `/uploads/books/${file.filename}`
  } else if (data.imageUrl?.trim()) {
    finalImageUrl = data.imageUrl.trim()
  }

  const book = await prisma.book.create({
    data: {
      title: data.title.trim(),
      author: data.author.trim(),
      description: data.description?.trim() || null,
      genre: data.genre?.trim() || null,
      condition: data.condition?.trim() || null,
      exchangePreferences: data.exchangePreferences?.trim() || null,
      imageUrl: finalImageUrl,
      userId,
    },
    include: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          address: true,
          latitude: true,
          longitude: true,
        },
      },
    },
  })

  return book
}

export async function getAllBooks(query: GetAllBooksQuery = {}) {
  const where: any = {}

  if (query.status) {
    where.status = query.status
  } else {
    where.status = 'AVAILABLE'
  }

  if (query.genre) {
    where.genre = { contains: query.genre }
  }

  if (query.condition) {
    where.condition = query.condition
  }

  if (query.search?.trim()) {
    const term = query.search.trim()
    where.OR = [
      { title: { contains: term } },
      { author: { contains: term } },
      { description: { contains: term } },
    ]
  }

  const books = await prisma.book.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          address: true,
          latitude: true,
          longitude: true,
        },
      },
    },
  })

  return books
}

export async function getMyBooks(userId: number) {
  const books = await prisma.book.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  })

  return books
}

export async function getBookById(id: number) {
  const book = await prisma.book.findUnique({
    where: { id },
    include: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          address: true,
          latitude: true,
          longitude: true,
        },
      },
    },
  })

  if (!book) {
    throw new ApiError(404, 'Book not found')
  }

  return book
}
