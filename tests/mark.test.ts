import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mark, trace, underline } from '../engine/mark.ts'
import { roundedOutline } from '../engine/path.ts'
import { World, type WorldSpec } from '../engine/world.ts'
import { face } from '../tools/fonts.ts'

const character = { arrive: 0.4, bounce: 0, front: 0.5, irregular: 0, mass: 0, phase: 1, ambient: 0 }
const spec: WorldSpec = { duration: 4, fps: 60, seed: 's', format: '16:9', character, ground: '#ffffff', beats: [], downbeats: [] }

test('a travelling outline wraps in either direction while keeping its length across the seam', () => {
  const w = new World(spec, new Map())
  const panel = w.shape({ w: 400, h: 250, ry: 20 })
  const path = roundedOutline(400, 250, 24)
  const opts = { path, phase: (t: number) => t - 1, width: 2, span: .25, color: '#3377ff' }
  const rim = trace(panel, opts)
  assert.equal(rim.parent, panel)
  assert.deepEqual(rim.contours, [{ count: 2 * path.length + 1, open: true }])
  for (const t of [1.95, .95, .01, 2, 1.2, .65]) {
    const from = rim.num('trimFrom', t), to = rim.num('trimTo', t)
    assert.ok(from >= 0 && to <= 1)
    assert.ok(Math.abs(2 * (to - from) - opts.span) < 1e-7)
  }
  assert.ok(rim.num('trimTo', .95) > .5)
  assert.equal(rim.num('trimFrom', 1), 0)
  assert.throws(() => trace(panel, { ...opts, span: 1.1 }), /span/)
})

test('ink follows its parent, bows between the endpoints and thins as the tail catches up', () => {
  const w = new World(spec, new Map())
  const parent = w.group()
  const ink = mark(w, parent, {
    from: [10, 90], to: [210, 50], bend: 12, width: 6, color: '#21ab77',
    draw: { at: 0.5, time: 0.3, bounce: 0 },
    erase: { at: 2, time: 0.4, bounce: 0 },
  })
  assert.equal(ink.parent, parent)
  const [{ count, open }] = ink.contours
  assert.ok(open)
  const point = (i: number) => [ink.num(`p${i}x`, 1), ink.num(`p${i}y`, 1)]
  assert.deepEqual(point(0), [10, 90])
  assert.deepEqual(point(count - 1), [210, 50])
  assert.ok(point(Math.floor(count / 2))[1] < 59)
  assert.equal(ink.num('trimTo', 0), 0)
  assert.ok(ink.num('trimTo', 1.5) > 0.99)
  assert.equal(ink.num('trimFrom', 1.5), 0)
  assert.equal(ink.num('strokeWidth', 1.5), 6)
  assert.ok(ink.num('trimFrom', 3) > 0.99)
  assert.ok(ink.num('strokeWidth', 3) < 0.01)
})

test('a word underline uses the wrapped ink bounds and clears the descending stroke', () => {
  const w = new World(spec, new Map([['display', face('archivo')]]))
  const line = w.text('Start  now Pay', { font: 'display', size: 100, wrap: 460, align: 'right', tracking: -0.03, leading: 1.2 })
  line.set({ scale: 0.5 }, 0)
  const opts = { word: 2, bend: 0.05, width: 0.045, color: '#2164ef', draw: 1, erase: 2, time: 0.35 }
  const stroke = underline(line, opts, true)
  const layout = line.layout(0)
  assert.equal(layout.lines.length, 2)
  assert.equal(stroke.parent, line)
  const [p, , y] = layout.glyphs.slice(-3)
  const left = stroke.num('p0x', 0)
  assert.ok(left > (p.x - layout.width) * 100 && left < (p.x - layout.width + p.advance) * 100)
  const [{ count }] = stroke.contours
  const right = stroke.num(`p${count - 1}x`, 0)
  assert.ok(right > (y.x - layout.width) * 100 && right < (y.x - layout.width + y.advance + 0.08) * 100)
  const bottom = (layout.height / 2 + 0.1) * 100
  for (let i = 0; i < count; i++) assert.ok(stroke.num(`p${i}y`, 0) - 2.25 > bottom)
  assert.equal(stroke.num('trimTo', 0), 1)
  assert.equal(stroke.num('strokeWidth', 3), 4.5)
  const animated = underline(line, opts, false)
  assert.equal(animated.num('trimTo', 0.9), 0)
  assert.ok(animated.num('trimTo', 1.9) > 0.99)
  assert.ok(animated.num('trimFrom', 3) > 0.99)
  assert.throws(() => underline(line, { ...opts, word: 3 }, true), /no word 3/)
})
