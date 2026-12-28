import assert from 'node:assert/strict'
import { test } from 'node:test'
import { reel } from '../engine/ui.ts'
import { curve, ease, envelope, flight, sweep } from '../engine/motion/signals.ts'
import { arrange } from '../engine/letters.ts'
import { World, type Actor, type Format } from '../engine/world.ts'
import { face } from '../tools/fonts.ts'

const character = { arrive: 0.4, bounce: 0, front: 0.5, irregular: 0, mass: 0, phase: 1, ambient: 0 }
function world(format: Format) {
  return new World({ duration: 4, fps: 60, seed: 'fit', format, character, ground: '#ffffff', beats: [], downbeats: [] }, new Map([['title', face('launchsans500')]]))
}

function near(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} differs from ${expected}`)
}

test('a route crosses distant moving targets, can brake and releases the lens to later edits', () => {
  for (const format of ['16:9', '9:16', '1:1'] as const) {
    const w = world(format)
    const start = w.shape({ x: -3600, w: 1200, h: 710 })
    const line = w.text('Move', { font: 'title', size: 140 }).glide({ x: 390 }, { at: .2, by: 2.3 })
    const end = w.shape({ x: 4000, w: 810, h: 420, z: -280 })
    const mark = { at: 1, on: line, fill: .63, roll: -8, anchor: [.37,.62] as const }
    w.camera.route({ at: .25, on: start, fill: 1.3 }, mark, { at: 2, on: end, fill: .88, stop: true }, { at: 3, on: end, fill: 1.3 })
    const goal = w.frameOn(line, 1, mark.fill, mark)
    for (const key of ['x', 'y', 'z', 'zoom', 'rz'] as const) near(w.camera.num(key, 1), goal[key])
    near(w.camera.num('x', .1), 0)
    assert.ok(w.camera.vel('x', 1) > 1000)
    assert.ok(Math.abs(w.camera.vel('zoom', 2)) < .01)
    w.camera.glide({ x: 67 }, { at: 3.1, by: 3.6 })
    near(w.camera.num('x', 3.6), 67)
    assert.throws(() => w.camera.route(mark, mark), /times must increase/)
  }
})

test('word centres follow independent arcs, preserve spacing and return to the original layout', () => {
  const w = world('16:9')
  const line = w.text('A   new\nword', {font:'title', size:110})
  const cells = line.glyphs.parts
  const before = cells.map(g => g.place(0))
  arrange(line, [{x:120,y:60}, {x:300,y:100,z:22,rz:90,scale:2}, {x:0,y:-60}], envelope(1,1.5,2), .1)
  near(cells[0].place(1.5)[0], 120)
  for (const g of cells.slice(1,4)) {
    const [x,,z] = g.place(1.6)
    near(x,300)
    near(z,22)
  }
  near(cells[2].place(1.6)[1]-cells[1].place(1.6)[1], (before[2][0]-before[1][0])*2)
  assert.deepEqual(cells.map(g => g.place(2.3)), before)
  assert.throws(() => arrange(line, [], () => 1), /3 word positions/)
})

test('a sweep shares a clock across sparse channels and layers onto existing travel', () => {
  const w = world('16:9')
  const a = w.shape({scale:.5,x:50}).glide({x:60}, {at:.2,by:.9})
  const b = w.shape({scale:2,x:90})
  sweep(w.all(a,b), [[0,{x:0,scale:1}],[1,{x:e=>10+e.i}],[2,{x:20,scale:2}]], e => e.u*.5)
  near(a.num('x', 1),70)
  near(b.num('x', 1.5),101)
  near(a.num('scale', 1),.75)
  near(b.num('scale', 2.5),4)
  assert.throws(() => sweep(b, [[1,{x:0}],[1,{x:1}]]),/increase/)
  assert.throws(() => sweep(b, [[1,{x:0}],[2,{y:1}]]),/two values/)
})

test('flying letters cross timed contacts at speed and keep their own baseline and delay', () => {
  const w = world('16:9')
  const line = w.text('Go', { font:'title', size:200 })
  const [a,b] = line.glyphs.parts
  b.set({ y:20 }, 0)
  flight(line.glyphs, [[1,-400,0],[1.5,0,0],[1.75,e=>200+e.i,0]], e=>3200+e.i*800, e=>.1*e.u)
  near(a.num('x',0),-400)
  near(a.num('y',1.25),-100)
  near(a.vel('x',1.5),800)
  near(a.vel('y',1.49),768)
  near(a.vel('y',1.51),-368)
  near(b.num('y',1.35),-105)
  near(b.num('y',1.6),20)
  near(b.num('x',2),201)
  assert.throws(() => flight(a, [[0,0,0],[0,10,5]], 10), /increase/)
  assert.throws(() => flight(a, [[0,0,0],[1,10,5]], NaN), /finite/)
})

test('inertia resists acceleration, catches up at speed and follows through a stop in any sample order', () => {
  const w = world('16:9')
  const body = w.shape({x:500})
  const offset = body.track('x').inertia({at:1,time:.3,bounce:.6})
  assert.equal(offset(1.04), 0)
  flight(body, [[1,0,0],[2,1000,0]], 0)
  const release = offset(2.04)
  assert.ok(release > 10)
  assert.ok(Math.abs(offset(1.9)) < .01)
  assert.ok(offset(1.04) < -10)
  near(offset(1), 0)
  near(offset(2.04), release)
  const part = w.shape({parent:body}).add({x:offset})
  near(part.place(2.04)[0], 1500+release)
  assert.ok(Math.abs(offset(3)) < .001)
  assert.throws(() => body.track('x').inertia({at:NaN,time:.3,bounce:0}), /finite/)
})

test('a staggered weight changes multiple tracks during travel and releases each one exactly', () => {
  const w = world('16:9')
  const parts = w.all(w.shape(), w.shape(), w.shape())
  const press = envelope(1, 1.125, 1.5, 2, 0.5)
  const travel = ease(0, 2)
  parts.add({ y: 200 }, travel).add({ y: 24, rz: (_t, e) => (e.u - .5) * 30 }, (t, e) => press(t - .5 * Math.abs(e.u - .5)))
  const [left, middle, right] = parts.parts
  near(middle.num('y', 1.125), 200 * travel(1.125) + 24)
  near(left.num('y', 1.125), 200 * travel(1.125))
  near(left.num('rz', 1.375), -15)
  near(right.num('rz', 1.375), 15)
  assert.ok(press(1.0625) < 0.5 && press(1.3125) < 0.5)
  for (const part of parts.parts) near(part.num('y', 1.75), 200 * travel(1.75))
  assert.throws(() => envelope(1, 1, 2), /increasing times/)
  assert.throws(() => envelope(0, 1, 2, 1, -1), /positive bias/)
})

function aim(actor: Actor, t: number, fill: number) {
  const w = actor.world
  const target = w.frameOn(actor, t, fill)
  w.camera.set(target, t)
  const points = w.corners(actor, t)
  const fractions = w.frame.map((length, i) => {
    const values = points.map(p => p[i])
    const lo = Math.min(...values), hi = Math.max(...values)
    near(hi + lo, 0)
    return (hi - lo) / length
  })
  near(Math.max(...fractions), fill)
  return target
}

for (const format of ['16:9', '9:16', '1:1'] as const) {
  test(`frameOn cuts from an entire screen into a nested anchored control and back in ${format}`, () => {
    const w = world(format)
    const screen = w.group({ w: 2560, h: 1440, x: -380, y: 470, z: 190, scale: 1.25 })
    const panel = w.group({ parent: screen, x: 210, y: -280, z: 42, sx: 0.8, sy: 1.2 })
    const knob = w.shape({ parent: panel, image: 'console', region: [150, 75, 36, 30], scale: 0.8, ax: 0, ay: 1, x: 92, y: 8 })
    knob.set({ x: 224 }, 1)
    const wide = aim(screen, 0, 0.85)
    const detail = aim(knob, 1, 0.72)
    near(detail.x, -380 + 1.25 * (210 + 0.8 * (224 + 0.8 * 18)))
    near(detail.y, 470 + 1.25 * (-280 + 1.2 * (8 - 0.8 * 15)))
    near(detail.z, 190 + 1.25 * 42)
    assert.ok(detail.zoom > 40 * wide.zoom)
    aim(knob, 1.25, 1.5)
    assert.deepEqual(aim(screen, 2, 0.85), wide)
  })

  test(`frameOn balances the two projected extremes of a tilted plane in ${format}`, () => {
    const w = world(format)
    const panel = w.group({ x: 810, y: 671, z: -100, ry: 37, rz: 22, sx: 1.9, sy: 0.7 })
    const pad = w.shape({ parent: panel, w: 630, h: 540, x: -280, y: 19, z: 180, rx: 23, rz: -28, ax: 0.2 })
    w.camera.set({ fov: 47 }, 0)
    const expected = w.frameOn(pad, 1, 0.89)
    w.camera.set({ x: 900, y: 800, z: 1200, rx: -3, ry: 21, rz: 27, zoom: 42 }, 0)
    assert.deepEqual(aim(pad, 1, 0.89), expected)
    assert.equal(w.camera.num('fov', 1), 47)
  })
}

test('frameOn respects alignment and reads the text that exists at the cut', () => {
  const w = world('16:9')
  for (const [align, offset] of [['left', 0.5], ['center', 0], ['right', -0.5]] as const) {
    const line = w.text('Go', { x: 300, font: 'title', size: 88, align }).say(1, 'Go live')
    near(aim(line, 1.5, 0.8).x, 300 + offset * line.size(1.5)[0])
  }
})

test('frameOn rejects an empty target, a collapsed plane and impossible fills', () => {
  const w = world('1:1')
  const box = w.shape()
  assert.throws(() => w.frameOn(w.group(), 0, 1), /positive width and height/)
  assert.throws(() => w.frameOn(w.shape({ sx: 0 }), 0, 1), /area/)
  assert.throws(() => w.frameOn(w.shape({ ry: 90 }), 0, 1), /area/)
  for (const fill of [0, -1, NaN, Infinity]) assert.throws(() => w.frameOn(box, 0, fill), /finite fill/)
  for (const fill of [1e6, 0.00001]) assert.throws(() => w.frameOn(box, 0, fill), /clip planes/)
  assert.throws(() => w.frameOn(world('1:1').shape(), 1, 1), /different world/)
})

test('the lens can frame a moving suffix or a selection across different planes', () => {
  for (const format of ['16:9','9:16','1:1'] as const) {
    const w = world(format)
    const line = w.text('In focus', {font:'title',size:96,x:545,rz:8})
    const word = line.glyphs.filter(e => e.word === 1)
    arrange(line, [{x:-115,y:0}, {x:200,y:-130,scale:1.5,rz:-15,z:120}], ease(.1,.6))
    const dot = w.shape({x:1350,y:-342,z:-200,w:60,h:60})
    const pair = w.all(word,dot)
    w.camera.route({at:0,on:line,fill:.8}, {at:.6,on:word,fill:.71}, {at:1,on:pair,fill:.8})
    for (const [t, selection, fill] of [[.6,word,.71],[1,pair,.8]] as const) {
      const pts = selection.parts.flatMap(p => w.corners(p,t))
      const [x,y] = [0,1].map(axis => {
        const v = pts.map(pt => pt[axis])
        near(Math.min(...v),-Math.max(...v))
        return (Math.max(...v)-Math.min(...v))/w.frame[axis]
      })
      near(Math.max(x,y),fill)
    }
    assert.throws(() => w.frameOn(w.all(),1,.8),/empty selection/)
    assert.throws(() => w.frameOn(pair,1,.8,{region:[0,0,1,1]}),/single target/)
  }
})

test('a push to a tiny control keeps its centre in view and lands on the press', () => {
  const w = world('16:9')
  const button = w.shape({ x: 700, y: 350, w: 36, h: 30 })
  const frame = w.shape({ w: 1920, h: 1080 })
  w.camera.moveTo(button, { at: 1.64, by: 2, fill: 0.8 }).moveTo(frame, { at: 2.2, by: 2.6, fill: 1 })
  let previous = 701
  for (let k = 0; k <= 36; k++) {
    const t = 1.64 + k / 100
    const [x, y] = w.project(button.place(t), t)
    near(x, y * 2)
    assert.ok(x <= previous && x >= -1e-7)
    previous = x
  }
  for (const t of [2.13, 2, 2.2]) {
    const [x, y] = w.project(button.place(t), t)
    near(x, 0)
    near(y, 0)
    near(w.camera.num('zoom', t), 28.8)
  }
  near(w.camera.num('zoom', 2.6), 1)
  near(w.camera.num('x', 2.6), 0)
  near(w.camera.num('zoom', 1.82), Math.sqrt(28.8))
  near(w.camera.num('zoom', 2.4), Math.sqrt(28.8))
})

test('travel respects the clock, equal zoom, independent accents and a cut mid-pan', () => {
  const w = world('1:1')
  w.time = w.clock(() => 0.5)
  const box = w.shape({ x: 400, w: 108, h: 108 })
  w.camera.moveTo(box, { at: 1, by: 2, fill: 0.1 }).add({ y: () => 5 })
  near(w.camera.num('x', 1.5), 200)
  near(w.camera.num('y', 1.5), 5)
  near(w.camera.num('x', 2), 400)
  w.camera.set({ x: -300 }, 1.6)
  near(w.camera.num('x', 1.6), -300)
  near(w.camera.num('x', 1.5), 200)
  near(w.camera.num('x', 2.5), -300)
  assert.throws(() => w.camera.moveTo(box, { at: 2, by: 1, fill: 1 }), /later arrival/)
})

for (const format of ['16:9', '9:16', '1:1'] as const) {
  test(`a rolling push lands on a moving subregion off centre in ${format}`, () => {
    const w = world(format)
    const parent = w.group({ x: 340, y: 125, rz: 12, ry: 24, sx: 1.7, sy: 1.2 })
    const panel = w.shape({ parent, w: 440, h: 130, ax: 0, ay: 1, rx: -8, z: 60 })
    const region = [320, 54, 72, 36] as const
    const control = w.shape({ parent: panel, x: 356, y: -58, w: 72, h: 36 })
    const anchor = [0.38, 0.58] as const
    panel.glide({ x: -80, y: 14 }, { at: 0.44, by: 1, arc: { y: 55 } })
    w.camera.moveTo(panel, { at: 0.62, by: 1, fill: 0.67, bias: 0.55, region, anchor, roll: -7 })
    for (const t of [1.2, 1, 2.1]) {
      const points = w.corners(control, t)
      const sub = w.corners(panel, t, region)
      points.forEach((p, k) => p.forEach((v, i) => near(v, sub[k][i])))
      const fractions = w.frame.map((length, i) => {
        const edges = points.map(p => p[i])
        near((Math.max(...edges) + Math.min(...edges)) / (2 * length) + 0.5, anchor[i])
        return (Math.max(...edges) - Math.min(...edges)) / length
      })
      near(Math.max(...fractions), 0.67)
      near(w.camera.num('rz', t), -7)
    }
    assert.throws(() => w.frameOn(panel, 1, 1, { region: [396, 5, 50, 10] }), /outside/)
    assert.throws(() => w.corners(panel, 1, [2, 5, 0, 10]), /positive dimensions/)
    assert.throws(() => w.frameOn(panel, 1, 1, { anchor: [0, NaN] }), /anchor/)
  })
}

test('an arc lands on a local clock and two opposing accents ride over a moving parent', () => {
  const w = world('1:1')
  w.time = w.clock(() => 0.5)
  const pack = w.group({ x: 120, y: 140 }).glide({ x: 0, y: 0 }, { at: 0, by: 2, bias: 0.5, arc: { y: -50 } })
  const pull = ease(0.4, 1.1)
  const a = w.shape({ parent: pack }).add({ x: -130, rz: 10 }, pull)
  const b = w.shape({ parent: pack }).add({ x: 130 }, pull)
  near(pack.num('x', 2 / 3), 60)
  near(pack.num('y', 2 / 3), 20)
  near(b.place(1.5)[0] - a.place(1.5)[0], 130)
  near(a.num('rz', 1.5), 5)
  near(pack.num('x', 2), 0)
  near(pack.num('y', 2), 0)
  near(a.place(2.4)[0], -130)
  near(b.place(2.4)[0], 130)
  assert.throws(() => pack.glide({ x: 1 }, { at: 1, by: 1 }), /increasing/)
  assert.throws(() => pack.glide({ x: 1 }, { at: 0, by: 1, bias: 0 }), /positive bias/)
  assert.throws(() => pack.glide({ x: 1 }, { at: 0, by: 1, arc: { x: Infinity } }), /finite arc/)
})

test('a replacement object follows the shaped letter through opposing stagger and rotation', () => {
  const w = world('16:9')
  const word = w.text('ONE', { font: 'title', size: 320, tracking: -0.03, rz: -7 })
  const o = word.cells[0].set({ opacity: 0 }, 0)
  const plate = w.shape({ parent: o, w: 192, h: 192 })
  word.glyphs.set({ x: e => 80 * (1 - e.u), ry: 70, y: 120 }, 0)
    .glide({ x: 0, ry: 0, y: 0 }, { at: e => e.u * 0.25, by: e => 0.5 + e.u * 0.25, arc: { y: e => -40 * (1 - e.u) } })
  near(o.num('y', 0.25), 20)
  near(word.cells[2].num('y', 0.25), 120)
  near(o.num('ry', 0.5), 0)
  for (const t of [0, 0.11, 0.25, 1]) assert.deepEqual(plate.matrix(t), o.matrix(t))
  assert.equal(plate.parent, word)
  assert.equal(plate.num('opacity', 0), 1)
})

test('timing derivatives match the curve on both sides of its fastest point', () => {
  for (const bias of [0.37, 1, 2.4]) {
    const f = ease(1, 1.5, bias)
    for (const t of [0, 1.02, 1.17, 1.4, 1.49, 2]) near(f.speed(t), (f(t + 1e-6) - f(t - 1e-6)) / 2e-6)
    near(f.speed(1), 0)
    near(f.speed(1.5), 0)
  }
})

test('the reel moves content through an independently changing aperture without a gap', () => {
  const w = world('9:16')
  for (const horizontal of [true, false]) {
    const { root, gate, strip, cells } = reel(w, { w: 900, h: 1440, frames: 3, horizontal, rz: 12 })
    gate.glide({ w: 185, h: 185, radius: 92.5 }, { at: 0, by: 1 })
    strip.glide({ index: 2 }, { at: 0.1, by: 1.3, bias: 0.75 })
    const axis = horizontal ? 'x' : 'y'
    assert.equal(strip.clip, gate)
    assert.equal(strip.parent, root)
    for (const t of [0.87, 0.2, 0.51, 0.78, 1.3]) {
      const [a, b, c] = cells.map(cell => cell.num(axis, t))
      const span = gate.size(t)[horizontal ? 0 : 1]
      near(b - a, span)
      near(c - b, span)
      assert.deepEqual(cells[0].size(t), gate.size(t))
    }
    near(cells[2].num(axis, 1.3), 0)
  }
  assert.throws(() => reel(w, { frames: [], w: 20, h: 20 }), /positive/)
})

test('a transfer tracks both live planes including tilted crops, anchors and left-aligned type', () => {
  const w = world('9:16')
  const parent = w.group({ sx: 0.7, ry: 20, rz: 30 }).glide({ x: 80 }, { at: 0, by: 4 })
  const from = w.shape({ parent, w: 500, h: 270, ax: 0, ay: 0.1, rx: 20 })
  const to = w.text('Go', { x: 150, font: 'title', size: 88, align: 'left' }).glide({ rz: 160 }, { at: 0, by: 4 })
  const region = [10, 16, 200, 100] as const
  const dims = { w: 100, h: 50 }
  const path = w.transfer(from, to, { ...dims, at: 1, by: 2, fromRegion: region, arc: [0, -80, 70] })
  const detail = w.shape({ parent: path, ...dims })
  w.camera.glide({ rz: -10, zoom: 1.5 }, { at: 0, by: 3 })
  w.drafting = false
  for (const t of [0.3, 1, 2, 3]) {
    const goal = t <= 1 ? w.corners(from, t, region) : w.corners(to, t)
    w.corners(detail, t).flat().forEach((n, i) => near(n, goal.flat()[i]))
  }
  assert.ok(w.corners(detail, 1.5).flat().every(Number.isFinite))
})

test('transfer arc, live target and retimed progress share the film clock', () => {
  const w = world('1:1')
  w.time = w.clock(() => 0.5)
  const dims = { w: 100, h: 50 }
  const a = w.shape(dims)
  const b = w.shape({ ...dims, x: 300 }).add({ x: t => 10 * t })
  const path = w.transfer(a, b, { ...dims, at: 0, by: 2, arc: [10, -80, 75] })
  const [x, y, z] = path.place(2)
  near(x, 165)
  near(y, -80)
  near(z, 75)
  assert.throws(() => w.transfer(a, b, { w: 0, h: 1, at: 0, by: 2 }), /positive/)
  assert.throws(() => w.transfer(a, b, { ...dims, at: 1, by: 2, toRegion: [0, 0, 101, 10] }).place(4), /outside/)
})

test('a curve crosses irregularly timed marks without braking at every one', () => {
  const track = curve([0, 100, 0], [0.5, 200], [0.6, 280], [1, 280], [1.4, -12, 0])
  for (const [t, value] of [[-1, 100], [0, 100], [0.5, 200], [0.6, 280], [0.78, 280], [2, -12]]) near(track(t), value)
  const e = 1e-7
  assert.ok(Math.abs((track(0.5) - track(0.5 - e)) / e - 320) < 0.01)
  assert.ok(Math.abs((track(0.5 + e) - track(0.5)) / e - 320) < 0.01)
  assert.ok((track(e) - track(0)) / e < 0.01)
  const turn = curve([0, 10], [1, 50, -80], [4, 20])
  assert.ok(Math.abs((turn(1 + e) - turn(1 - e)) / (2 * e) + 80) < 0.01)
  assert.throws(() => curve([0, 1], [1, 2, Infinity]), /invalid/)
})

test('a stagger can travel by word, reverse and overlap a second pass', () => {
  const w = world('16:9')
  const title = w.text('Stay up', { font: 'title', size: 100 })
  const shift = curve([0, -80], [0.4, 0, 0])
  const set = title.glyphs
  set.stagger(e => e.word * 0.4, { x: shift, ry: (t, e) => shift(t) * (e.u - 0.5) })
    .stagger(-0.1, { y: curve([1, 0], [1.2, -200]) })
  near(set.parts[0].num('x', 0.4), 0)
  near(set.parts.at(-1)!.num('x', 0.4), -80)
  near(set.parts.at(-1)!.num('ry', 0.4), -40)
  near(set.parts[0].num('y', 0.8), 0)
  near(set.parts.at(-1)!.num('y', 0.8), -200)
  assert.throws(() => set.stagger(NaN, { x: shift }), /finite/)
})
