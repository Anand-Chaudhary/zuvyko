import prisma from '../lib/prisma'
import { ApiError } from '../utils/error'

export interface WishlistInput {
  title?: string | null
  author?: string | null
  genre?: string | null
  note?: string | null
}

const MAX_ITEMS = 50
const MAX_NOTE_LENGTH = 1000

function normalizeOptionalText(value: unknown, fieldName: string, maxLength = 191): string | null {
  if (value === undefined || value === null) return null
  if (typeof value !== 'string') throw new ApiError(400, `${fieldName} must be a string`)

  const normalized = value.trim()
  if (normalized.length > maxLength) {
    throw new ApiError(400, `${fieldName} must be ${maxLength} characters or fewer`)
  }
  return normalized || null
}

export function normalizeWishlistInput(data: WishlistInput = {}) {
  return {
    title: normalizeOptionalText(data.title, 'Title'),
    author: normalizeOptionalText(data.author, 'Author'),
    genre: normalizeOptionalText(data.genre, 'Genre'),
    note: normalizeOptionalText(data.note, 'Note', MAX_NOTE_LENGTH),
  }
}

export function validateWishlistInput(data: WishlistInput) {
  const normalized = normalizeWishlistInput(data)
  if (!normalized.title && !normalized.author && !normalized.genre) {
    throw new ApiError(400, 'At least one of title, author or genre is required')
  }
  return normalized
}

export async function getWishlist(userId: number) {
  return prisma.wishlistItem.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  })
}

export async function createWishlistItem(userId: number, data: WishlistInput) {
  const normalized = validateWishlistInput(data)
  const count = await prisma.wishlistItem.count({ where: { userId } })
  if (count >= MAX_ITEMS) {
    throw new ApiError(409, `Wishlist limit of ${MAX_ITEMS} items reached`)
  }

  return prisma.wishlistItem.create({
    data: { ...normalized, userId },
  })
}

export async function updateWishlistItem(userId: number, id: number, data: WishlistInput) {
  const existing = await prisma.wishlistItem.findFirst({
    where: { id, userId },
  })
  if (!existing) {
    throw new ApiError(404, 'Wishlist item not found')
  }

  const inputHasField =
    data.title !== undefined || data.author !== undefined || data.genre !== undefined || data.note !== undefined
  if (!inputHasField) {
    throw new ApiError(400, 'At least one wishlist field is required')
  }

  const normalized = normalizeWishlistInput({
    title: data.title !== undefined ? data.title : existing.title,
    author: data.author !== undefined ? data.author : existing.author,
    genre: data.genre !== undefined ? data.genre : existing.genre,
    note: data.note !== undefined ? data.note : existing.note,
  })

  if (!normalized.title && !normalized.author && !normalized.genre) {
    throw new ApiError(400, 'At least one of title, author or genre is required')
  }

  return prisma.wishlistItem.update({
    where: { id: existing.id },
    data: normalized,
  })
}

export async function deleteWishlistItem(userId: number, id: number) {
  const existing = await prisma.wishlistItem.findFirst({
    where: { id, userId },
  })
  if (!existing) {
    throw new ApiError(404, 'Wishlist item not found')
  }

  return prisma.wishlistItem.delete({
    where: { id: existing.id },
  })
}
