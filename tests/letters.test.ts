import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bend, enter, type Entrance } from '../engine/letters.ts'
import { World } from '../engine/world.ts'
import { face } from '../tools/fonts.ts'

function title(style: Entrance, spread = 0, sense = 1) {
  const character = { arrive: 0.4, bounce: 0.12, front: 0.5, irregular: 0.22, mass: 0.1, phase: 1, ambient: 0 }
  const w = new World({ duration: 4, fps: 60, seed: 'orbit', format: '16:9', character, ground: '#ffffff', beats: [], downbeats: [] }, new Map([['display', face('archivo')]]))
  const line = w.text('One two', { font: 'display', size: 100, tracking: -0.025 })
  enter(line, style, 1, 0.5, spread, sense)
  return line.glyphs.parts
}

test('letters accelerate to the baseline and rebound less than one twentieth of an em', () => {
  const [letter] = title('fall')
  const y = (t: number) => letter.num('y', t)
  assert.ok(y(1) < -65)
  assert.ok(y(1.2) - y(1.1) > 2 * (y(1.1) - y(1)))
  assert.ok(y(1.37) > 0 && y(1.37) < 5)
})

test('fold rotates whole words about their bottom edge', () => {
  const [a, b, c, d] = title('fold', 0.2)
  const t = 1.14
  assert.equal(a.num('rx', t), b.num('rx', t))
  assert.equal(a.num('rx', t), c.num('rx', t))
  assert.ok(a.num('rx', t) < d.num('rx', t))
  const angle = a.num('rx', t) * Math.PI / 180
  assert.ok(Math.abs(a.num('y', t) + a.seat.h / 2 * Math.cos(angle) - a.seat.h / 2) < 1e-8)
  assert.ok(Math.abs(a.num('z', t) + a.seat.h / 2 * Math.sin(angle)) < 1e-8)
})

test('roll reverses its travel and fan opens from the middle', () => {
  const [left] = title('roll')
  const [right] = title('roll', 0, -1)
  for (const axis of ['x', 'rz']) {
    assert.ok(left.num(axis, 1.1) < 0)
    assert.equal(left.num(axis, 1.1), -right.num(axis, 1.1))
  }
  const fan = title('fan', 0.2)
  assert.ok(fan[2].num('scale', 1.15) > fan[0].num('scale', 1.15))
  assert.ok(fan[0].num('ry', 1.15) * fan.at(-1)!.num('ry', 1.15) < 0)
})

test('every entrance restores the fitted letters and lets the next motion take over', () => {
  for (const style of ['fall', 'fold', 'roll', 'fan'] as const) {
    for (const letter of title(style, 0.25)) {
      assert.equal(letter.num('opacity', 0.5), 0)
      for (const key of ['x', 'y', 'z', 'rx', 'ry', 'rz', 'scale', 'opacity']) {
        assert.ok(Math.abs(letter.num(key, 1.75) - Number(letter.rests[key])) < 0.001, `${style} leaves ${key} displaced`)
      }
      letter.to({ y: -50 }, { at: 1.8, time: 0.4 })
      assert.ok(letter.num('y', 2) < -30)
    }
  }
})

test('type rotates with the traveling baseline and returns to its shaped position', () => {
  const character = { arrive: 0.4, bounce: 0.12, front: 0.5, irregular: 0.22, mass: 0.1, phase: 1, ambient: 0 }
  const w = new World({ duration: 4, fps: 60, seed: 'bend', format: '16:9', character, ground: '#ffffff', beats: [], downbeats: [] }, new Map([['display', face('archivo')]]))
  const line = w.text('flow', { font: 'display', size: 180, tracking: -0.04 })
  bend(line, { at: 2, span: 0.7, height: 0.34, travel: 3 })
  const k = 2 * Math.PI / line.size(2)[0]
  for (const letter of line.glyphs.parts) {
    const angle = letter.num('rz', 2) * Math.PI / 180
    assert.ok(Math.abs(Math.tan(angle) - k * 180 * 0.34 * Math.cos(k * letter.seat.x)) < 1e-6)
    assert.notEqual(letter.num('y', 1.8), letter.num('y', 2.2))
    for (const t of [0, 3]) {
      assert.equal(letter.num('y', t), 0)
      assert.equal(letter.num('rz', t), 0)
    }
  }
})
