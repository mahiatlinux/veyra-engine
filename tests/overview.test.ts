import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Overview, World } from '../engine/world.ts'

const character = { arrive: 0.4, bounce: 0, front: 0.5, irregular: 0, mass: 0, phase: 1, ambient: 0 }

test('the view from above holds everything the camera sees on its way', () => {
  const w = new World({ duration: 4, fps: 60, seed: 's', format: '16:9', character, ground: '#ffffff', beats: [], downbeats: [] }, new Map())
  w.camera.to({ x: 900, y: 4000, zoom: 0.6, rz: 20 }, { at: 0.5, time: 1 })
  const overview = new Overview(w)
  for (const t of [0, 1, 2, 4])
    for (const p of overview.window(t)) {
      const [x, y] = overview.seen(p, t)
      assert.ok(x > 0 && x < 1920 && y > 0 && y < 1080, `${x}, ${y} at ${t} s`)
    }
})
