import prisma, { BookStatus, Prisma } from '../lib/prisma'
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

export interface UpdateBookDTO {
  title?: string
  author?: string
  description?: string
  genre?: string
  condition?: string
  exchangePreferences?: string
  imageUrl?: string
  status?: BookStatus
}

export interface GetAllBooksQuery {
  search?: string
  genre?: string
  condition?: string
  status?: BookStatus
}

export interface GetNearbyBooksQuery {
  radius?: string
  q?: string
  genre?: string
  cursor?: string
  limit?: string
}

export function getBookSearchTerms(query: string): string[] {
  return [...new Set(query.trim().toLowerCase().split(/\s+/).filter(Boolean))]
}

export function escapeBookSearchTerm(term: string): string {
  return term.replace(/[!%_]/g, '!$&')
}

export function getBoundingBox(latitude: number, longitude: number, radiusKm: number) {
  const latDelta = radiusKm / 111
  const lngDelta = radiusKm / (111 * Math.cos(latitude * Math.PI / 180))
  return {
    minLat: Math.max(-90, latitude - latDelta),
    maxLat: Math.min(90, latitude + latDelta),
    minLng: longitude - lngDelta,
    maxLng: longitude + lngDelta,
  }
}

export function roundDistance(distanceKm: number): number {
  return Math.round(distanceKm * 2) / 2
}

export async function getNearbyBooks(userId: number, query: GetNearbyBooksQuery = {}) {
  const requester = await prisma.user.findUnique({
    where: { id: userId },
    select: { latitude: true, longitude: true },
  })

  if (requester?.latitude == null || requester?.longitude == null) {
    throw new ApiError(400, 'Set your location before discovering nearby books')
  }

  const radius = query.radius === undefined ? 5 : Number(query.radius)
  if (!Number.isInteger(radius) || radius < 1 || radius > 50) {
    throw new ApiError(400, 'Radius must be a whole number between 1 and 50 km')
  }

  const limit = query.limit === undefined ? 20 : Number(query.limit)
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw new ApiError(400, 'Limit must be a whole number between 1 and 50')
  }

  const cursor = query.cursor ? Number(query.cursor) : null
  if (query.cursor && (!Number.isInteger(cursor) || cursor === null || cursor <= 0)) {
    throw new ApiError(400, 'Invalid cursor')
  }

  const box = getBoundingBox(requester.latitude, requester.longitude, radius)
  const search = query.q?.trim()
  if (search && search.length > 100) {
    throw new ApiError(400, 'Search query must be 100 characters or fewer')
  }
  const searchTerms = search ? getBookSearchTerms(search) : []
  const genre = query.genre?.trim()

  let longitudeFilter: Prisma.Sql
  if (box.minLng >= -180 && box.maxLng <= 180) {
    longitudeFilter = Prisma.sql`u.longitude BETWEEN ${box.minLng} AND ${box.maxLng}`
  } else if (box.maxLng > 180) {
    longitudeFilter = Prisma.sql`(
      u.longitude BETWEEN ${box.minLng} AND 180
      OR u.longitude BETWEEN -180 AND ${box.maxLng - 360}
    )`
  } else {
    longitudeFilter = Prisma.sql`(
      u.longitude BETWEEN -180 AND ${box.maxLng}
      OR u.longitude BETWEEN ${box.minLng + 360} AND 180
    )`
  }

  const cursorFilter = cursor
    ? Prisma.sql`AND b.id < ${cursor}`
    : Prisma.empty
  const blocks = await prisma.block.findMany({
    where: {
      OR: [{ blockerId: userId }, { blockedId: userId }],
    },
    select: { blockerId: true, blockedId: true },
  })
  const blockedIds = [...new Set(blocks.map((block) =>
    block.blockerId === userId ? block.blockedId : block.blockerId,
  ))]
  const blockFilter = blockedIds.length > 0
    ? Prisma.sql`AND u.id NOT IN (${Prisma.join(blockedIds)})`
    : Prisma.empty
  const searchFilter = searchTerms.length > 0
    ? Prisma.sql`AND ${Prisma.join(
        searchTerms.map((term) => {
          const pattern = `%${escapeBookSearchTerm(term)}%`
          return Prisma.sql`(
            LOWER(b.title) LIKE ${pattern} ESCAPE '!'
            OR LOWER(b.author) LIKE ${pattern} ESCAPE '!'
            OR LOWER(COALESCE(b.description, '')) LIKE ${pattern} ESCAPE '!'
            OR LOWER(COALESCE(b.genre, '')) LIKE ${pattern} ESCAPE '!'
          )`
        }),
        ' AND ',
      )}`
    : Prisma.empty
  const genreFilter = genre
    ? Prisma.sql`AND b.genre LIKE ${`%${genre}%`}`
    : Prisma.empty

  const rows = await prisma.$queryRaw<Array<{
    id: number
    title: string
    author: string
    description: string | null
    genre: string | null
    condition: string | null
    image_url: string | null
    exchange_preferences: string | null
    status: string
    user_id: number
    created_at: Date
    updated_at: Date
    distance_km: number
    owner_id: number
    owner_first_name: string
    owner_last_name: string
  }>>(Prisma.sql`
    SELECT b.id, b.title, b.author, b.description, b.genre, b.condition,
           b.image_url, b.exchange_preferences, b.status, b.user_id,
           b.created_at, b.updated_at,
           ST_Distance_Sphere(
             POINT(u.longitude, u.latitude),
             POINT(${requester.longitude}, ${requester.latitude})
           ) / 1000 AS distance_km,
           u.id AS owner_id, u.first_name AS owner_first_name, u.last_name AS owner_last_name
    FROM books b
    JOIN users u ON u.id = b.user_id
    WHERE b.status = ${BookStatus.AVAILABLE}
      AND b.user_id <> ${userId}
      AND u.latitude IS NOT NULL
      AND u.longitude IS NOT NULL
      ${blockFilter}
      AND u.latitude BETWEEN ${box.minLat} AND ${box.maxLat}
      AND ${longitudeFilter}
      ${searchFilter}
      ${genreFilter}
      ${cursorFilter}
    HAVING distance_km <= ${radius}
    ORDER BY distance_km ASC, b.id DESC
    LIMIT ${limit}
  `)

  const books = rows.map((row) => ({
    id: Number(row.id),
    title: row.title,
    author: row.author,
    description: row.description,
    genre: row.genre,
    condition: row.condition,
    imageUrl: row.image_url,
    exchangePreferences: row.exchange_preferences,
    status: row.status,
    userId: Number(row.user_id),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    distanceKm: roundDistance(Number(row.distance_km)),
    user: {
      id: Number(row.owner_id),
      firstName: row.owner_first_name,
      lastName: row.owner_last_name,
    },
  }))

  const nextCursor = books.length === limit ? books[books.length - 1].id : null
  return { books, nextCursor }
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
    where.status = BookStatus.AVAILABLE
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
        },
      },
    },
  })

  if (!book) {
    throw new ApiError(404, 'Book not found')
  }

  return book
}

export async function updateBook(
  id: number,
  userId: number,
  data: UpdateBookDTO,
  file?: Express.Multer.File,
) {
  const existingBook = await prisma.book.findFirst({
    where: { id, userId },
    select: { id: true },
  })

  if (!existingBook) {
    throw new ApiError(404, 'Book not found')
  }

  if (data.title !== undefined && !data.title.trim()) {
    throw new ApiError(400, 'Book title cannot be empty')
  }

  if (data.author !== undefined && !data.author.trim()) {
    throw new ApiError(400, 'Book author cannot be empty')
  }

  const updateData: Prisma.BookUpdateInput = {}
  if (data.title !== undefined) updateData.title = data.title.trim()
  if (data.author !== undefined) updateData.author = data.author.trim()
  if (data.description !== undefined) updateData.description = data.description.trim() || null
  if (data.genre !== undefined) updateData.genre = data.genre.trim() || null
  if (data.condition !== undefined) updateData.condition = data.condition.trim() || null
  if (data.exchangePreferences !== undefined) {
    updateData.exchangePreferences = data.exchangePreferences.trim() || null
  }
  if (data.status !== undefined) updateData.status = data.status

  if (file?.filename) {
    updateData.imageUrl = `/uploads/books/${file.filename}`
  } else if (data.imageUrl !== undefined) {
    updateData.imageUrl = data.imageUrl.trim() || null
  }

  return prisma.book.update({
    where: { id },
    data: updateData,
    include: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
        },
      },
    },
  })
}

export async function deleteBook(id: number, userId: number) {
  const existingBook = await prisma.book.findFirst({
    where: { id, userId },
  })

  if (!existingBook) {
    throw new ApiError(404, 'Book not found')
  }

  const linkedSwap = await prisma.swapRequest.findFirst({
    where: {
      OR: [{ requestedBookId: id }, { offeredBookId: id }],
    },
    select: { id: true },
  })
  if (linkedSwap) {
    throw new ApiError(409, 'This book is linked to a swap request and cannot be deleted')
  }

  return prisma.book.delete({
    where: { id },
  })
}
