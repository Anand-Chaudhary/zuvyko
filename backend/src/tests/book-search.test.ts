import assert from 'node:assert/strict'
import test from 'node:test'
import prisma, { Prisma } from '../lib/prisma'
import {
  escapeBookSearchTerm,
  getBookSearchTerms,
  getNearbyBooks,
} from '../services/book.services'

test('book search normalizes multiple terms and escapes LIKE wildcards', () => {
  assert.deepEqual(getBookSearchTerms('  Tolkien   Hobbit '), ['tolkien', 'hobbit'])
  assert.equal(escapeBookSearchTerm('50%_off!'), '50!%!_off!!')
})

test('nearby search checks every term across book text fields', async () => {
  const client = prisma as any
  const originals = {
    userFindUnique: client.user.findUnique,
    blockFindMany: client.block.findMany,
    queryRaw: client.$queryRaw,
  }
  let query: Prisma.Sql | undefined

  client.user.findUnique = async () => ({ latitude: 27.7, longitude: 85.3 })
  client.block.findMany = async () => []
  client.$queryRaw = async (input: Prisma.Sql) => {
    query = input
    return []
  }

  try {
    await getNearbyBooks(1, { q: 'Dune Herbert' })

    assert.ok(query)
    assert.match(query.sql, /LOWER\(b\.title\)/)
    assert.match(query.sql, /LOWER\(b\.author\)/)
    assert.match(query.sql, /LOWER\(COALESCE\(b\.description/)
    assert.match(query.sql, /LOWER\(COALESCE\(b\.genre/)
    assert.ok(query.values.includes('%dune%'))
    assert.ok(query.values.includes('%herbert%'))
  } finally {
    client.user.findUnique = originals.userFindUnique
    client.block.findMany = originals.blockFindMany
    client.$queryRaw = originals.queryRaw
  }
})
