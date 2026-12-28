import assert from 'node:assert/strict'
import { test } from 'node:test'
import { alike, roundedOutline } from '../engine/path.ts'

test('outlines of different make come back with the same points', () => {
  const ring = [roundedOutline(400, 400, 200), roundedOutline(200, 200, 100).toReversed()]
  const [a, b, c] = alike(ring, [roundedOutline(600, 300, 40)], [roundedOutline(100, 100, 0)])
  assert.deepEqual(a.map((r) => r.length), b.map((r) => r.length))
  assert.deepEqual(a.map((r) => r.length), c.map((r) => r.length))
  assert.ok(a.flat().length <= 320)
})

test('a hole that is not in the next shape closes to a point', () => {
  const [, b] = alike([roundedOutline(400, 400, 200), roundedOutline(200, 200, 100)], [roundedOutline(600, 300, 40)])
  assert.equal(new Set(b[1].map(String)).size, 1)
})

test('sharp corners stay sharp', () => {
  const [a] = alike([[[0, 0], [300, 0], [300, 200], [0, 200]]])
  for (const [x, y] of [[0, 0], [300, 0], [300, 200], [0, 200]]) assert.ok(a[0].some((p) => Math.hypot(p[0] - x, p[1] - y) < 1.5))
})
