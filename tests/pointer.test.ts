import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pointer, press } from '../engine/pointer.ts'
import { viewport } from '../engine/ui.ts'
import { Shape, World } from '../engine/world.ts'

const character = { arrive: 0.4, bounce: 0, front: 0.5, irregular: 0, mass: 0, phase: 1, ambient: 0 }
const world = () => new World({ duration: 3, fps: 60, seed: 'cursor', character, ground: '#ffffff', format: '16:9', beats: [], downbeats: [] }, new Map())

for (const kind of ['hand', 'arrow'] as const) {
  test(`${kind} keeps the contact point through pressure, drag, scale and rotation`, () => {
    const w = world()
    const parent = w.group({ x: 40, y: 10, ry: 22, rz: 10, scale: 1.5 })
    const tip = pointer(w, { id: 'cursor', kind, size: 160, x: 30, parent, elev: 10 })
    const [body] = tip.children
    assert.ok(body instanceof Shape)
    const ys = Array.from({ length: body.contours[0].count }, (_, i) => body.num(`p${i}y`, 0))
    assert.equal(Math.min(...ys) - body.num('radius', 0), 0)
    assert.equal(Math.max(...ys) + body.num('radius', 0), 160)
    assert.ok(Math.abs(body.num(`p${ys.indexOf(Math.min(...ys))}x`, 0)) < 1e-6)
    tip.set({ pressure: 1 }, 0.2).to({ x: 300, rz: -33, scale: 0.7 }, { at: 0.3, time: 0.55 }).set({ pressure: 0 }, 1)
    assert.deepEqual(tip.place(0), body.place(0.2))
    assert.notDeepEqual(tip.place(0), body.place(0.8))
    for (const t of [0.6, 1, 0.2, 0.8, 0.6]) assert.deepEqual(tip.place(t), body.place(t))
    assert.equal(body.num('elev', 0.8), 2)
    assert.equal(body.num('sy', 0.8), 0.84)
    assert.equal(body.num('sy', 1), 1)
  })
}

test('continuous pressure inherits the parent clock and clamps spring overshoot', () => {
  const w = world()
  const parent = w.group({ clock: w.clock(() => 0.5) })
  const tip = pointer(w, { id: 'finger', kind: 'hand', size: 80, parent, pressure: t => t })
  const [body] = tip.children
  assert.ok(Math.abs(body.num('sy', 1) - 0.92) < 1e-6)
  assert.equal(body.num('sy', 2.5), 0.84)
  assert.throws(() => pointer(w, { id: 'bad', kind: 'arrow', size: 0 }), /positive size/)
  assert.throws(() => pointer(w, { id: 'bad', kind: 'arrow', size: 40, strokeWidth: 20 }), /stroke width/)
})

test('a curved approach follows a moving control across clocks and parents until release, then retargets', () => {
  const w = world()
  const panel = w.group({ x: 80, scale: 1.4, ry: 12, clock: w.clock(() => 0.76) })
  const knob = w.shape({ parent: panel, x: 65, y: 32, rz: 45 }).glide({ x: 120, y: -60 }, { at: 0.3, by: 1.8 })
  const hotspot = w.group({ parent: knob, x: 5, y: -2 })
  const rig = w.group({ ry: -21, x: -25, scale: 2, clock: w.clock(() => 1.25) })
  const hand = pointer(w, { id: 'press', parent: rig, kind: 'arrow', size: 30, y: -150 })
  hand.reach(knob, { at: 0.1, by: 0.6, until: 1.4, offset: [5, -2], bias: 0.7, arc: { y: -30 } })
    .glide({ pressure: 1 }, { at: 0.55, by: 0.63 }).glide({ pressure: 0 }, { at: 1.31, by: 1.4 })
    .reach(knob, { at: 1.6, by: 2 })
  for (const t of [0.61, 1.34, 0.6, 1.02, 1.4, 1.5, 2, 1.2]) {
    const aim = t === 2 ? knob.place(t) : hotspot.place(Math.min(1.4, t))
    hand.place(t).forEach((x, i) => assert.ok(Math.abs(x - aim[i]) < 1e-7))
  }
  assert.throws(() => hand.reach(knob, { at: 0, by: 1, until: 0.5 }), /release/)
})

test('viewport keeps a moving app point on the chosen origin through perspective and zoom', () => {
  const w = world()
  const x = (t: number) => t * 135 - 72
  const mount = w.group({ y: 55, ry: -22 })
  const { frame, content } = viewport(w, { id: 'crop', parent: mount, x, y: -42, zoom: t => 5 - t })
  frame.set({ x: -90, rx: 34, rz: -11 }, 0)
  const point = w.shape({ parent: content, y: -42, w: 10, h: 10 }).add({ x })
  for (const t of [0, .82, 2, .3]) {
    point.place(t).forEach((v, i) => assert.ok(Math.abs(v - frame.place(t)[i]) < 1e-7))
    assert.equal(frame.num('scale', t), 5 - t)
  }
})

test('press synchronises pressure, scale, grip and sound across clocks, then hands off the tip', () => {
  const w = world()
  const page = w.group({ scale: 1.7, rz: 15, clock: w.clock(() => .65) })
  const button = w.shape({ parent: page, w: 120, h: 32, scale: 1.2 }).add({ x: t => t * 65 })
  const spot = w.group({ parent: button, x: -7, y: 6 })
  const tip = pointer(w, { id: 'hand', kind: 'hand', size: 24, x: 180, clock: w.clock(() => 1.25) })
  const hit = press(button, { at: .7, from: .1, hold: .88, tip, offset: [-7, 6], arc: { x: 14 }, scale: .9, sound: 'click-mouse-firm', gain: -5 })
  const next = w.shape({ w: 20, h: 20, x: 120 })
  press(next, { at: 2.2, from: hit.end, tip })
  assert.deepEqual(w.cues, [{ t: .7, sound: 'click-mouse-firm', on: button, gain: -5, rate: 1 }])
  for (const t of [hit.land, hit.at, 1.1, hit.lift, hit.end, 1.3]) {
    tip.place(t).forEach((v, i) => assert.ok(Math.abs(v - spot.place(t)[i]) < 1e-6))
    assert.ok(Math.abs(tip.num('pressure', t) - hit.pressure(t)) < 1e-7)
    assert.ok(Math.abs(button.num('scale', t) - 1.2 * (1 - .1 * hit.pressure(t))) < 1e-7)
  }
  assert.equal(hit.pressure(1.21), 1)
  assert.equal(hit.pressure(1.74), 0)
  assert.deepEqual(tip.place(2.2), next.place(2.2))
})

test('touch pressure can enlarge a handle and drive a separate highlight without a mouse', () => {
  const w = world()
  const thumb = w.shape({ w: 30, h: 30 })
  const hit = press(thumb, { at: .4, scale: 1.06 })
  const glow = w.shape({ opacity: 0 }).add({ opacity: .35 }, hit.pressure)
  assert.equal(thumb.num('scale', .4), 1.06)
  assert.equal(glow.num('opacity', .4), .35)
  assert.equal(glow.num('opacity', .71), 0)
  assert.equal(w.cues.length, 0)
  assert.throws(() => press(thumb, { at: 1, hold: -1 }), /hold/)
  assert.throws(() => press(thumb, { at: 1, attack: 0 }), /increasing/)
})
