import assert from 'node:assert/strict'
import { test } from 'node:test'
import { demo } from '../engine/demo.ts'
import { cutFilm, type Edit } from '../engine/edit.ts'
import type { Header } from '../engine/film.ts'
import { Shape, Text, World } from '../engine/world.ts'
import { readFileSync } from 'node:fs'
import { face } from '../tools/fonts.ts'

const grid = { bpm: 120, beats: Array.from({ length: 24 }, (_, i) => i / 2), downbeats: [0], hits: [], bars: [], confidence: 1 }
const edit = JSON.parse(readFileSync(new URL('./fixtures/edit.json', import.meta.url), 'utf8')) as Edit

function makeWorld(header: Header) {
  const faces = new Map(Object.entries(header.fonts).map(([role, name]) => [role, face(name)]))
  return new World({ ...header, ...grid, format: '16:9' }, faces)
}

test('the same words show only the selected demo', () => {
  for (const subject of ['money', 'tasks', 'none'] as const) {
    const w = makeWorld(edit.header)
    cutFilm({ ...edit, demo: subject }, true).build(w, {}, {})
    const labels = w.actors.flatMap(a => a instanceof Text ? [a.content(0)] : [])
    assert.equal(labels.includes('Total'), subject === 'money')
    assert.equal(labels.includes('Book the studio'), subject === 'tasks')
  }
})

test('the voice demo extracts, schedules and checks a task on the matching phrases', () => {
  const { header } = edit
  const [, record, extract, schedule, done] = header.beats.map(b => (b.from + b.to) / 2)
  for (const still of [true, false]) {
    const w = makeWorld(header)
    demo(w, edit, w.group(), header.beats.slice(0,-1).map(() => ({ x: 0, y: 0, w: 704, h: 450 })), 0, still)
    const time = w.actors.find(a => a instanceof Text && a.content(extract) === 'At 3 pm')
    const friday = w.actors.find(a => a instanceof Text && a.content(schedule) === '14')
    const tick = w.actors.find(a => a instanceof Shape && a.moved('trimTo'))
    assert.ok(time instanceof Text && friday && friday.parent && tick && tick.parent)
    assert.ok(tick.parent.num('scale', record) < 0.01)
    assert.ok(tick.parent.num('scale', extract) > 0.95)
    assert.equal(friday.parent.num('opacity', extract), 0)
    assert.ok(friday.parent.num('opacity', schedule) > 0.95)
    assert.equal(tick.num('trimTo', header.beats[4].from - 0.01), 0)
    assert.ok(tick.num('trimTo', done) > 0.98)
    assert.equal(time.content(done), 'Friday at 3 pm')
    assert.deepEqual(w.cues.map(c => header.beats.findIndex(b => c.t >= b.from && c.t < b.to)), still ? [] : [3, 4])
  }
})
