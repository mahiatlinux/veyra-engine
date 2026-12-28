import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { wipe } from '../engine/wipe.ts'
import { World } from '../engine/world.ts'
import { TOOLS } from '../tools/paths.ts'
import { Stage } from '../tools/stage.ts'

const character = { arrive: 0.4, bounce: 0, front: 0.5, irregular: 0, mass: 0, phase: 1, ambient: 0 }
const header = { title: 'Wipe', duration: 3, fps: 60, seed: 'test', character, ground: '#ffffff', fonts: {}, mode: 'continuous', density: 1, beats: [] }

test('a turning edge drives local motion from the crossing at each point', () => {
  const w = new World({ ...header, format: '9:16', downbeats: [] }, new Map())
  const cut = wipe(w, { progress: () => 0.5, angle: t => 90 * t, profile: [-100, 100, -100], relief: t => t / 2 })
  assert.equal(w.actors.length, 1)
  assert.equal(cut.opposite, cut.opposite)
  assert.equal(w.actors.length, 2)
  assert.equal(cut.opposite.num('edgeOffset', 1), cut.layer.num('edgeOffset', 1))
  assert.equal(cut.opposite.num('edgeSide', 1), -cut.layer.num('edgeSide', 1))
  assert.equal(cut.distance(0, 50, 0), -50)
  assert.equal(cut.distance(1, 0, 50), 0)
  assert.equal(cut.phase(1, 0, 50, 40, 120), 0.25)
  assert.equal(cut.phase(1, 270, 50, 40, 120), 0)
  assert.equal(cut.phase(1, 0, -80, 40, 120), 1)
  assert.equal(cut.distance(2, -100, 0), 0)
  assert.throws(() => cut.phase(1, 0, 0, 0, 0), /positive combined width/)
  assert.throws(() => cut.distance(3, 0, 0), /relief/)
  assert.throws(() => wipe(w, { progress: t => t, angle: 0, profile: [0] }), /displacements/)
})

test('a layer on a different clock crosses a moving part at the same frame', () => {
  const w = new World({ ...header, format: '16:9', downbeats: [] }, new Map())
  const parent = w.group({ clock: w.clock(() => 0.5) })
  const cut = wipe(w, { parent, progress: t => t, angle: 0, profile: [0, 0] })
  const part = w.shape().add({ y: t => cut.distance(t, 0, 0) })
  assert.equal(part.num('y', 0.8), cut.layer.num('edgeOffset', 0.8))
  assert.ok(Math.abs(part.num('y', 1)) < 1e-8)
})

test('a curved screen edge reveals paper and ink together under a zoomed camera', async t => {
  const dir = mkdtempSync(join(TOOLS, 'wipe-'))
  t.after(() => rmSync(dir, { recursive: true }))
  const build = `
    w.camera.set({zoom: 2, shutter: 0}, 0)
    const { layer, opposite } = wipe(w, {progress: t => t / 2, angle: 0, profile: [-240, 240, -240]})
    w.shape({parent: opposite, w: 1920, h: 1080, fill:'#00ff00'})
    w.shape({parent: layer, w: 1920, h: 1080, fill:'#ff0000'})
    w.shape({parent: layer, w: 1920, h: 60, fill:'#0000ff'})`
  writeFileSync(join(dir, 'score.json'), JSON.stringify({ header, scenes: [], build }))
  const stage = await Stage.open(dir, '16:9', 1 / 6)
  t.after(() => stage.close())
  const samples = await stage.page.evaluate(async () => {
    const png = await window.stage.sheet([0, 1, 2], 3, 1, false)
    const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob())
    const pen = new OffscreenCanvas(image.width, image.height).getContext('2d')!
    pen.drawImage(image, 0, 0)
    const sample = (frame: number, x: number, y: number) => {
      const [r, g, b] = pen.getImageData(frame * 326 + 160 + x / 6, 90 + y / 6, 1, 1).data
      return g > r + 100 && g > b + 100 ? 'green' : r > b + 100 ? 'red' : b > r + 100 ? 'blue' : 'other'
    }
    return [sample(0, 0, 0), sample(1, 120, 0), sample(1, 120, 120), sample(1, 120, 420), sample(1, 360, 0), sample(2, 924, 420)]
  })
  assert.deepEqual(samples, ['green', 'blue', 'red', 'green', 'green', 'red'])
})
