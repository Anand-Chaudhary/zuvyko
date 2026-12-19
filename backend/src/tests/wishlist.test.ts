import assert from 'node:assert/strict'
import test from 'node:test'
import prisma from '../lib/prisma'
import { ApiError } from '../utils/error'
import {
  createWishlistItem,
  deleteWishlistItem,
  getWishlist,
  updateWishlistItem,
  validateWishlistInput,
} from '../services/wishlist.services'

test('wishlist validation requires title, author or genre', () => {
  assert.throws(
    () => validateWishlistInput({ note: 'Looking for it' }),
    (error: unknown) => error instanceof ApiError && error.status === 400,
  )

  assert.deepEqual(
    validateWishlistInput({ title: '  The Alchemist  ', author: '', genre: null }),
    { title: 'The Alchemist', author: null, genre: null, note: null },
  )
})

test('wishlist CRUD stays scoped to the signed-in user', async () => {
  const wishlistApi = prisma.wishlistItem as any
  const original = {
    findMany: wishlistApi.findMany,
    count: wishlistApi.count,
    create: wishlistApi.create,
    findFirst: wishlistApi.findFirst,
    update: wishlistApi.update,
    delete: wishlistApi.delete,
  }

  const items = [
    { id: 12, userId: 7, title: 'Dune', author: null, genre: null, note: null },
  ]
  wishlistApi.findMany = async (args: any) => args.where.userId === 7 ? items : []
  wishlistApi.count = async (args: any) => args.where.userId === 7 ? 1 : 0
  wishlistApi.create = async (args: any) => ({ id: 13, ...args.data })
  wishlistApi.findFirst = async (args: any) =>
    args.where.userId === 7 && args.where.id === 12 ? items[0] : null
  wishlistApi.update = async (args: any) => ({ ...items[0], ...args.data })
  wishlistApi.delete = async (args: any) => items[0]

  try {
    assert.equal((await getWishlist(7)).length, 1)
    assert.equal((await getWishlist(8)).length, 0)

    const created = await createWishlistItem(7, { author: 'Frank Herbert' })
    assert.equal(created.userId, 7)
    assert.equal(created.author, 'Frank Herbert')

    const updated = await updateWishlistItem(7, 12, { genre: 'Science fiction' })
    assert.equal(updated.genre, 'Science fiction')

    await assert.rejects(
      () => updateWishlistItem(8, 12, { genre: 'Fantasy' }),
      (error: unknown) => error instanceof ApiError && error.status === 404,
    )
    await assert.rejects(
      () => deleteWishlistItem(8, 12),
      (error: unknown) => error instanceof ApiError && error.status === 404,
    )

    await deleteWishlistItem(7, 12)
  } finally {
    Object.assign(wishlistApi, original)
  }
})

test('wishlist rejects an item beyond the 50-item cap', async () => {
  const wishlistApi = prisma.wishlistItem as any
  const originalCount = wishlistApi.count
  wishlistApi.count = async () => 50

  try {
    await assert.rejects(
      () => createWishlistItem(7, { title: 'One more book' }),
      (error: unknown) => error instanceof ApiError && error.status === 409,
    )
  } finally {
    wishlistApi.count = originalCount
  }
})
