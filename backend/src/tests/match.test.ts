import assert from 'node:assert/strict'
import test from 'node:test'
import prisma, { BookStatus } from '../lib/prisma'
import {
  findMatchingBooks,
  getMatches,
  wishlistMatchesBook,
} from '../services/match.services'

test('wishlist matching is case-insensitive across title, author and genre', () => {
  assert.equal(
    wishlistMatchesBook(
      { title: 'dune', author: null, genre: null },
      { id: 1, title: 'Dune', author: 'Frank Herbert' },
    ),
    true,
  )
  assert.equal(
    findMatchingBooks(
      [{ genre: 'Science Fiction' }],
      [
        { id: 1, title: 'Dune', author: 'Frank Herbert', genre: 'science fiction' },
        { id: 2, title: 'The Hobbit', author: 'JRR Tolkien', genre: 'Fantasy' },
      ],
    ).length,
    1,
  )
})

test('getMatches excludes unavailable and blocked users and distinguishes match types', async () => {
  const client = prisma as any
  const originals = {
    userFindUnique: client.user.findUnique,
    queryRaw: client.$queryRaw,
    wishlistFindMany: client.wishlistItem.findMany,
    bookFindMany: client.book.findMany,
    blockFindMany: client.block.findMany,
  }

  client.user.findUnique = async () => ({ latitude: 27.7172, longitude: 85.324 })
  client.$queryRaw = async () => [
    {
      id: 101,
      title: 'Dune',
      author: 'Frank Herbert',
      genre: 'Science Fiction',
      status: BookStatus.AVAILABLE,
      user_id: 2,
      distance_km: 3.2,
      owner_id: 2,
      owner_first_name: 'Maya',
      owner_last_name: 'Reader',
    },
    {
      id: 102,
      title: 'The Hobbit',
      author: 'JRR Tolkien',
      genre: 'Fantasy',
      status: BookStatus.AVAILABLE,
      user_id: 3,
      distance_km: 4.1,
      owner_id: 3,
      owner_first_name: 'Blocked',
      owner_last_name: 'User',
    },
  ]
  client.wishlistItem.findMany = async ({ where }: any) => {
    if (where.userId === 1) return [{ title: 'Dune', author: null, genre: null }]
    if (where.userId === 2) return [{ title: 'The Alchemist', author: null, genre: null }]
    return []
  }
  client.book.findMany = async () => [
    { id: 201, title: 'The Alchemist', author: 'Paulo Coelho', genre: 'Fiction', status: BookStatus.AVAILABLE, userId: 1 },
  ]
  client.block.findMany = async () => [{ blockerId: 1, blockedId: 3 }]

  try {
    const result = await getMatches(1, { radius: '5' })
    assert.equal(result.matches.length, 1)
    assert.equal(result.matches[0].user.id, 2)
    assert.equal(result.matches[0].type, 'DIRECT')
  } finally {
    client.user.findUnique = originals.userFindUnique
    client.$queryRaw = originals.queryRaw
    client.wishlistItem.findMany = originals.wishlistFindMany
    client.book.findMany = originals.bookFindMany
    client.block.findMany = originals.blockFindMany
  }
})
