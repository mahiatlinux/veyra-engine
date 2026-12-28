import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { World } from '../engine/world.ts'

await RAPIER.init()

const character = { arrive: 0.4, bounce: 0, front: 0.5, irregular: 0, mass: 0, phase: 1, ambient: 0 }
const empty = () => new World({ duration: 4, fps: 60, seed: 's', format: '16:9', character, ground: '#ffffff', beats: [0, 1, 2, 3], downbeats: [0] }, new Map())

function fall(w: World) {
  const floor = w.shape({ id: 'floor', w: 4000, h: 4000, rx: 90, y: 300 })
  const ball = w.solid({ id: 'ball', geometry: { type: 'sphere', r: 50 }, y: -300 })
  const room = w.room().hard(floor).drop(ball, { at: 0.5 })
  return { ball, hits: room.hits(ball) }
}

test('a dropped ball falls, lands and rests on the floor', () => {
  const { ball, hits } = fall(empty())
  assert.equal(ball.place(0.4)[1], -300)
  assert.ok(Math.abs(hits[0].t - (0.5 + Math.sqrt((2 * 550) / 3600))) < 0.03)
  assert.ok(Math.abs(ball.place(3.9)[1] - 250) < 2)
})

test('the same drop twice is the same fall', () => {
  assert.deepEqual(fall(empty()).hits, fall(empty()).hits)
})

test('slow time makes the fall take longer and moves the beats', () => {
  const w = empty()
  w.time = w.clock(() => 0.5)
  const { hits } = fall(w)
  assert.ok(Math.abs(hits[0].t - (0.5 + 2 * Math.sqrt((2 * 550) / 3600))) < 0.05)
  assert.ok(Math.abs(w.beat(1) - 2) < 1e-6)
})

test('a thing with its own clock keeps its own speed', () => {
  const w = empty()
  w.time = w.clock(() => 0.25)
  const mine = w.shape({ id: 'mine', clock: w.clock(() => 1) }).add({ x: (t) => 100 * t })
  const other = w.shape({ id: 'other' }).add({ x: (t) => 100 * t })
  assert.ok(Math.abs(mine.num('x', 2) - 200) < 1e-6)
  assert.ok(Math.abs(other.num('x', 2) - 50) < 1e-6)
})
