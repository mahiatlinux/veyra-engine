import assert from 'node:assert/strict'
import { test } from 'node:test'
import { rewrite } from '../engine/rewrite.ts'
import { Text, World, type WorldSpec } from '../engine/world.ts'
import { face } from '../tools/fonts.ts'

const character = { arrive: 0.4, bounce: 0, front: 0.5, irregular: 0, mass: 0, phase: 1, ambient: 0 }
const spec: WorldSpec = { duration: 4, fps: 60, seed: 's', format: '16:9', character, ground: '#ffffff', beats: [], downbeats: [] }
const world = () => new World(spec, new Map([['display', face('archivo')]]))
const style = { font: 'display', size: 130, tracking: -0.025 }
const phrase = { ...style, prefix: 'Cut ', from: 'a', to: 'twenty', suffix: ' clips', at: 1, time: 0.5, axes: { wght: 665 } }
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.0001, `${a} differs from ${b}`)

test('held glyphs follow the same advances as both fully shaped lines', () => {
  const w = world()
  const { held, outgoing, incoming, window, root } = rewrite(w, phrase)
  assert.equal(held.elements().map(e => e.char).join(''), 'Cutclips')
  for (const [word, insert, t] of [[phrase.from, outgoing, 1], [phrase.to, incoming, 1.5]] as const) {
    const line = w.text(phrase.prefix + word + phrase.suffix, { ...style, ...phrase.axes })
    const all = w.all(held, insert).sort(e => e.part.place(t)[0])
    near(root.size(t)[0], line.size(t)[0])
    assert.equal(all.length, line.glyphs.length)
    all.parts.forEach((p, i) => {
      near(p.place(t)[0], line.glyphs.parts[i].place(t)[0])
      near(p.place(t)[1], 0)
    })
  }
  assert.ok(window.size(1.5)[0] > window.size(1)[0])
  near(window.size(1.25)[0], (window.size(1)[0] + window.size(1.5)[0]) / 2)
  for (const p of held.parts) near(p.place(1.25)[0], (p.place(1)[0] + p.place(1.5)[0]) / 2)
})

test('a descending roll clips only the inserts and pins the close-up to actual incoming ink', () => {
  const w = world()
  const parent = w.group({ clock: w.clock(() => 2), x: 72, y: -19, scale: 1.4 })
  const { root, window, focus } = rewrite(w, { ...phrase, parent, direction: 'down', suffix: '', accent: '#ff3366' })
  const [before, old, next] = root.children.filter((c): c is Text => c instanceof Text)
  assert.equal(before.clip, null)
  assert.equal(old.clip, window)
  assert.equal(next.clip, window)
  assert.equal(window.hidden, true)
  assert.equal(next.num('opacity', 1), 0)
  assert.equal(old.num('opacity', 1.5), 0)
  near(old.num('y', 1.25), window.size(1.25)[1] / 2)
  near(next.num('y', 1.25), -window.size(1.25)[1] / 2)
  const scale = next.fontSize / next.face.upem
  const glyphs = next.layout(2).glyphs.map(g => ({ pen: next.fontSize * g.x, ...next.face.bounds(g.gid, next.axesAt(2)) }))
  const left = Math.min(...glyphs.map(g => g.pen + g.xBearing * scale))
  const right = Math.max(...glyphs.map(g => g.pen + (g.xBearing + g.width) * scale))
  const baseline = next.size(2)[1] / 2
  const bottom = baseline - Math.min(...glyphs.map(g => g.yBearing + g.height)) * scale
  const top = baseline - Math.max(...glyphs.map(g => g.yBearing)) * scale
  const [x, y] = focus.place(2)
  near(x, next.place(2)[0] + 1.4 * (left + right) / 2)
  near(y, next.place(2)[1] + 1.4 * (top + bottom) / 2)
  near(focus.size(2)[0], right - left)
  near(focus.size(2)[1], bottom - top)
})

test('rewrite rejects invisible words, invalid timing and splits through held ink', () => {
  const w = world()
  assert.throws(() => rewrite(w, { ...phrase, time: 0 }), /positive duration/)
  assert.throws(() => rewrite(w, { ...phrase, to: ' ' }), /visible inserts/)
  assert.throws(() => rewrite(w, { ...phrase, prefix: 'W', from: 'A', tracking: -0.1 }), /crosses held ink/)
})

test('a wider variable master preserves the optical centre and each neighbor clearance', () => {
  const plain = rewrite(world(), phrase)
  const wide = rewrite(world(), { ...phrase, emphasis: { wdth: 125, wght: 900 } })
  const change = wide.focus.size(2)[0] - plain.focus.size(2)[0]
  assert.ok(change > 0)
  near(wide.focus.place(2)[0], plain.focus.place(2)[0])
  near(wide.window.size(2)[0], plain.window.size(2)[0] + change)
  near(wide.held.parts[0].place(2)[0], plain.held.parts[0].place(2)[0] - change / 2)
  near(wide.held.parts.at(-1)!.place(2)[0], plain.held.parts.at(-1)!.place(2)[0] + change / 2)
  near(wide.incoming.parts[0].place(2)[1], plain.incoming.parts[0].place(2)[1])
})
