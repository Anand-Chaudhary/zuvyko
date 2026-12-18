import assert from 'node:assert/strict'
import test from 'node:test'
import { getBoundingBox, roundDistance } from '../services/book.services'

test('bounding box expands around a latitude and longitude', () => {
  const box = getBoundingBox(27.7172, 85.324, 5)
  assert.ok(box.minLat < 27.7172)
  assert.ok(box.maxLat > 27.7172)
  assert.ok(box.minLng < 85.324)
  assert.ok(box.maxLng > 85.324)
})

test('distance is rounded to the nearest half kilometre', () => {
  assert.equal(roundDistance(4.21), 4)
  assert.equal(roundDistance(4.26), 4.5)
  assert.equal(roundDistance(9.75), 10)
})
