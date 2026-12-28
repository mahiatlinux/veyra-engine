import assert from 'node:assert/strict'
import { test } from 'node:test'
import { survey } from '../engine/survey.ts'
import { play, type Take } from '../engine/ui.ts'
import { World } from '../engine/world.ts'
import { parse } from '../tools/ingest/web.ts'

const character = { arrive: 0.4, bounce: 0, front: 0.5, irregular: 0, mass: 0, phase: 1, ambient: 0 }
const header = { title: 't', duration: 4, fps: 60 as const, seed: 's', ground: '#ffffff', character, fonts: {}, mode: 'continuous' as const, density: 1, beats: [] }
const world = () => new World({ duration: 4, fps: 60, seed: 's', format: '16:9', character, ground: '#ffffff', beats: [], downbeats: [] }, new Map())
const take: Take = {
  id: 'tour', path: 'recordings/tour', w: 1000, h: 600, sharp: 2, kind: 'png',
  shots: [0, 0, 1, 1, 2, 2, 3, 3],
  pointer: [[500, 300, 0], [500, 300, 0], [600, 300, 0], [700, 300, 1], [700, 300, 1], [700, 300, 0], [700, 400, 0], [700, 400, 0]],
  steps: [],
}

test('a take follows its frame number: picture, pointer, press and the moment a frame is reached', () => {
  const w = world()
  const tour = play(w, take, { id: 'tour' })
  tour.screen.add({ frame: (t) => 2 * t })
  assert.equal(tour.screen.shot(1), 1)
  assert.deepEqual(tour.pointer(1.25), [150, 0])
  assert.equal(tour.pressed(1.5), true)
  assert.equal(tour.pressed(3), false)
  assert.ok(Math.abs(tour.when(3) - 1.5) < 0.01)
})

test('a part of a take shows that piece of the window, and grows without the app moving under it', () => {
  const w = world()
  const piece = play(w, take, { id: 'piece', part: [600, 200, 200, 200] })
  assert.deepEqual(piece.screen.size(0), [200, 200])
  assert.deepEqual(piece.pointer(0), [-200, 0])
  piece.crop([400, 100, 400, 400], { at: 1, time: 0.5 })
  assert.ok(Math.abs(piece.screen.num('x', 1.2) - piece.screen.num('cropX', 1.2) + 700) < 1e-6)
  assert.ok(Math.abs(piece.screen.size(3)[0] - 400) < 0.01 && Math.abs(piece.screen.num('cropX', 3) - 600) < 0.01)
  assert.throws(() => play(w, take, { id: 'out', part: [900, 0, 200, 100] }), /not inside/)
})

test('the check names a recording shown larger than it is sharp', () => {
  const w = world()
  play(w, take, { id: 'tour', scale: 3 })
  const found = survey(w, header, new Map()).findings.filter((f) => f.rule === 'soft-screen')
  assert.equal(found.length, 1)
  assert.match(found[0].message, /--sharp 3/)
})

test('steps are read strictly', () => {
  assert.deepEqual(parse('click 640 300'), { verb: 'click', to: [640, 300] })
  assert.deepEqual(parse('click'), { verb: 'click', to: null })
  assert.deepEqual(parse('type hello there'), { verb: 'type', words: 'hello there' })
  assert.throws(() => parse('press 3'), /is not a step/)
  assert.throws(() => parse('move 12'), /is not a step/)
})

test('a retimed crop can accelerate, hold for a click and reverse along the recorded pointer path', () => {
  const w = world()
  const trim = play(w, take, { id: 'trim', part: [600, 200, 200, 200], timeMap: [[0.5, 0], [1, 1 / 60], [1.5, 4 / 60], [2, 4 / 60], [3, 2 / 60]] })
  const at = (t: number) => trim.screen.num('frame', t)
  assert.deepEqual([0, 0.5, 1, 1.5, 1.75, 2, 3, 4].map(at), [0, 0, 1, 4, 4, 4, 2, 2])
  assert.deepEqual(trim.pointer(1.8), [0, 0])
  assert.equal(trim.pressed(1.8), true)
  assert.equal(trim.pressed(3), false)
  assert.equal(trim.when(4), 1.5)
  assert.throws(() => trim.when(5), /never reaches/)
  const dt = 1e-6
  assert.ok(Math.abs((at(1 + dt) + at(1 - dt) - 2 * at(1)) / dt) < 0.001)
  const slowed = world()
  slowed.time = slowed.clock(() => 0.5)
  const flip = play(slowed, take, { id: 'flip', timeMap: [[0, 0], [1.01, 6 / 60], [2, 0]] })
  assert.equal(flip.when(6), 1.01)
  assert.equal(flip.screen.shot(1.01), 3)
  const rewind = play(w, take, { id: 'rewind', timeMap: [[0, 6 / 60], [2, 2 / 60]] })
  assert.ok(Math.abs(rewind.when(4) - 1) < 0.005)
})

test('a bad source clock fails before rendering', () => {
  const setup = (timeMap: [number, number][]) => play(world(), take, { id: 'clip', timeMap })
  assert.throws(() => setup([[0, 0]]), /at least two/)
  assert.throws(() => setup([[1, 0], [1, .1]]), /must increase/)
  assert.throws(() => setup([[0, -1], [2, .1]]), /outside/)
  assert.throws(() => setup([[0, 0], [2, 1]]), /outside/)
  assert.throws(() => setup([[0, 0], [NaN, 0]]), /invalid/)
})

test('sharpness tracks the displayed crop, cover, camera and a stretched axis at delivery size', () => {
  const w = world()
  w.camera.set({ zoom: 2 }, 0)
  const view = { image: 'ui', w: 400, h: 240 }
  w.shape({ ...view, id: 'full' })
  w.shape({ ...view, id: 'area', region: [10, 10, 400, 240] })
  w.shape({ ...view, id: 'stretch', sx: 2.5, sy: 0.2 })
  w.shape({ ...view, id: 'cover', h: 700 })
  w.shape({ ...view, id: 'zoom', imgZoom: 3 })
  w.shape({ ...view, id: 'outside', x: 10000, imgZoom: 4 })
  w.shape({ ...view, id: 'hidden', img: 0, imgZoom: 4 })
  w.shape({ ...view, id: 'passing', imgZoom: 4 }).set({ imgZoom: 1 }, 0.1)
  const result = survey(w, header, new Map([['ui', { w: 1600, h: 960 }]]))
  const warnings = result.findings.filter(f => f.rule === 'soft-screen')
  assert.deepEqual(warnings.map(f => f.message.split(' ')[0]), ['area', 'stretch', 'cover', 'zoom'])
  assert.match(warnings[0].message, /2.00x/)
})

test('similar image entrances are counted once per passage and do not force a cut', () => {
  const w = world()
  const pictures = new Map([['ui', { w: 800, h: 640 }]])
  const entry = (at: number) => w.shape({ w: 600, h: 400, image: 'ui', x: -150, opacity: 0 })
    .glide({ opacity: 1, x: 0 }, { at, by: at + 0.35 })
  const repeats = () => survey(w, header, pictures).findings.filter(f => f.rule === 'repeated-entry')
  for (const at of [0, 0.05, 0.12, 0.2, 1, 2]) entry(at)
  assert.deepEqual(repeats(), [])
  entry(3)
  assert.equal(repeats().length, 1)
  assert.equal(repeats()[0].severity, 'warning')
})

test('a static background cannot turn page swaps into continuous motion', () => {
  const w = world()
  w.shape({ w: 1920, h: 1080 })
  const beats = ['one', 'two', 'three', 'four'].map((name, i) => {
    w.shape({ id: name, w: 650, h: 360, opacity: 0 }).set({ opacity: 1 }, i).set({ opacity: 0 }, i + 1)
    return { name, from: i, to: i + 1, focus: [name], carries: [], idea: name, words: '' }
  })
  const result = survey(w, { ...header, beats }, new Map())
  assert.equal(result.measured.carried, 0)
  assert.ok(result.findings.some(f => f.rule === 'static-changes'))
  const cut = survey(w, { ...header, beats, cuts: [1, 2, 3] }, new Map())
  assert.ok(!cut.findings.some(f => f.rule === 'static-changes'))
  w.shape({ w: 200, h: 160 }).add({ x: t => 400 * (t - 2) })
  const carried = survey(w, { ...header, beats }, new Map())
  assert.equal(carried.measured.carried, 1)
  assert.ok(!carried.findings.some(f => f.rule === 'static-changes'))
})

test('a fixed camera can still travel through the composition on a moving parent', () => {
  const draft = { ...header, duration: 8 }
  const w = new World({ ...draft, format:'16:9', downbeats:[] }, new Map())
  const parent = w.group()
  w.shape({ parent, w:1100, h:600 })
  w.shape({ parent, w:70, h:70 }).add({ x: t => 340 * Math.cos(3*t) })
  const fixed = () => survey(w, draft, new Map()).findings.filter(f => f.rule === 'local-motion')
  assert.equal(fixed().length, 1)
  parent.glide({ x:1050, scale:2.3 }, {at:2.5,by:3.1})
  assert.equal(fixed().length, 0)
})
