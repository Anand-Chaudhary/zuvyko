import assert from 'node:assert/strict'
import test from 'node:test'
import { BookStatus } from '../generated/prisma'

test('book status has the three canonical values', () => {
  assert.deepEqual(Object.values(BookStatus), ['AVAILABLE', 'RESERVED', 'SWAPPED'])
})
