import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { World } from '../engine/world.ts'
import { TOOLS } from '../tools/paths.ts'
import { Stage } from '../tools/stage.ts'

const character = { arrive: 0.4, bounce: 0, front: 0.5, irregular: 0, mass: 0, phase: 1, ambient: 0 }
const header = { title: 'Region', duration: 2, fps: 60, seed: 's', character, ground: '#ffffff', fonts: {}, mode: 'continuous', density: 1, beats: [] }
const image = 'quadrants.png'

async function samples(stage: Stage, times: number[], points: [number, number][]) {
  return stage.page.evaluate(async ([times, points]) => {
    const png = await window.stage.sheet(times, times.length, 1, false)
    const picture = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob())
    const pen = new OffscreenCanvas(picture.width, picture.height).getContext('2d')!
    pen.drawImage(picture, 0, 0)
    const data = pen.getImageData(0, 0, picture.width, picture.height).data
    return points.map(([x, y]) => {
      const p = (y * picture.width + x) * 4
      return [data[p], data[p + 1], data[p + 2]]
    })
  }, [times, points] as const)
}

test('image regions keep their original aspect when one display dimension is given', () => {
  const w = new World({ ...header, format: '16:9', downbeats: [] }, new Map())
  const region = [2, 3, 28, 8]
  const rect = w.shape({ image, region })
  assert.deepEqual(rect.size(0), [28, 8])
  assert.deepEqual(w.shape({ image, region, w: 140 }).size(0), [140, 40])
  assert.deepEqual(w.shape({ image, region, h: 20 }).size(0), [70, 20])
  region[0] = 0
  assert.equal(rect.region![0], 2)
  assert.throws(() => w.shape({ region }), /static image/)
  assert.throws(() => w.shape({ image, region, take: {} }), /static image/)
  assert.throws(() => w.shape({ image, region, w: -1 }), /display size/)
  for (const invalid of [null, [1, 2, 3], [-1, 2, 3, 4], [0, 0, 10, 0], [2, NaN, 2, 2]])
    assert.throws(() => w.shape({ image, region: invalid }), /region needs/)
})

test('independent controls sample one screenshot with top-left coordinates and local pan and zoom', async t => {
  const dir = mkdtempSync(join(TOOLS, 'region-'))
  t.after(() => rmSync(dir, { recursive: true }))
  const quadrants = 'iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAAMElEQVR4nO3NwQkAMAwDMe+/dDqD8wkFwT0PlJlUdfciAAAAANwA6Sp3AAAAAPwBPBZY+kxTOxqPAAAAAElFTkSuQmCC'
  writeFileSync(join(dir, image), Buffer.from(quadrants, 'base64'))
  const film = (y: number) => writeFileSync(join(dir, 'film.ts'), `
    export default { header: ${JSON.stringify(header)}, build(w) {
      const image = '${image}'
      w.camera.set({ ground: '#000000', grain: 0 }, 0)
      w.shape({ image, y: -384, region: [0, 16, 16, 16], w: 96, blur: 12 })
      w.shape({ image, x: 480, y: -384, region: [1, 17, 15, 15], w: 96, blur: 12 })
      w.shape({ image, x: -480, region: [0, 16, 16, 16], w: 420 })
      w.shape({ image, region: [0, 0, 32, 16], w: 420, h: 420, imgZoom: 2, imgX: 0 }).set({ imgX: 1 }, 0.5)
      w.shape({ image, x: 480, region: [16, ${y}, 16, 16], h: 420 })
    }}`)
  film(16)
  const stage = await Stage.open(dir, '16:9', 1 / 6)
  t.after(() => stage.close())
  const pixels = await samples(stage, [0, 1], [80, 160, 240, 486, 114, 205].map(x => [x, 90]))
  const expected = [[1, 0, 0], [1, 1, 0], [0, 0, 1], [0, 1, 1], [1, 0, 0], [0, 0, 1]]
  assert.ok(pixels.every((rgb, i) => rgb.every((value, j) => Math.abs(value - expected[i][j] * 255) <= 3)), JSON.stringify(pixels))
  const edges = await samples(stage, [0], [[167, 26], [247, 26]])
  for (const [r, g, b] of edges)
    assert.ok(r > 110 && g <= 1 && b <= 1, `blur sampled a neighbouring control ${r}, ${g}, ${b}`)
  film(17)
  await assert.rejects(Stage.open(dir, '16:9', 1 / 6), /outside quadrants.png/)
})

test('cutout and stroke coverage', async t => {
  const dir = mkdtempSync(join(TOOLS, 'shadow-'))
  t.after(() => rmSync(dir, { recursive: true }))
  const square = 'iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAACXBIWXMAAAAAAAAAAQCEeRdzAAAAUElEQVR4nO3QQQ0AAAjEMPybBg28LoTWwVYFAAAAsNRh6X4DDDDAAAMMMMAAAwwwwAADDDDAAAMMMMAAAwwwwAADDDDAAAMM+DAAAAAAOGcAQeTw4nmie2oAAAAASUVORK5CYII='
  writeFileSync(join(dir, 'square.png'), Buffer.from(square, 'base64'))
  writeFileSync(join(dir, 'film.ts'), `
    export default { header: ${JSON.stringify(header)}, build(w) {
      w.camera.set({grain:0}, 0)
      w.shape({ image:'square.png', region:[0,16,16,32], x:0, y:-424, w:64, elev:24, shade:'#000000' })
      for(const [x, shade] of [[-640, '#000000'], [0, '#00000080'], [640, '#00000000']])
        w.shape({ x, y:-140, w:512, h:512, image:'square.png', elev:32, shade })
      w.shape({ y:-140, w:512, h:512, image:'square.png', bright:-1, opacity:0 })
        .set({ opacity:1, blur:24.61 }, 1).set({ blur:24.62 }, 1.5)
      w.shape({ x:-640, y:300, w:320, h:4, blur:30, fill:'#000000' })
      w.shape({ y:362, w:320, h:128, blur:30, fill:'#00000000', strokeWidth:4 })
      w.shape({ x:640, y:300, points:[[[-160,0],[160,0]]], open:true, strokeWidth:4, blur:30 })
    }}`)
  const stage = await Stage.open(dir, '16:9', 0.25)
  t.after(() => stage.close())
  await t.test('shadows follow the silhouette and shade opacity', async () => {
    const [empty] = await samples(stage, [0], [[247, 29]])
    assert.ok(empty[0] >= 254, `empty crop cast a shadow of ${255 - empty[0]}`)
    const pixels = await samples(stage, [0], [[80, 136], [240, 136], [400, 136], [136, 100]])
    const [full, half, clear, outside] = pixels.map(([r]) => 255 - r)
    assert.ok(full > 20 && Math.abs(half * 2 - full) < 6 && clear <= 1, `${full}, ${half}, ${clear}`)
    assert.ok(outside < 6, `padding cast a shadow of ${outside}`)
  })
  await t.test('one-pixel rules keep their weight under blur', async () => {
    for (const x of [80, 240, 400]) {
      const line = await samples(stage, [0], Array.from({ length: 32 }, (_, i) => [x, 194 + i]))
      const ink = line.reduce((sum, [r]) => sum + 255 - r, 0)
      assert.ok(Math.abs(ink - 255) < 20, `integrated darkness at x=${x} was ${ink}`)
    }
  })
  await t.test('a focus pull crosses a mip level without a visible jump', async () => {
    const edge: [number, number][] = Array.from({ length: 32 }, (_, i) => [192 + i, 100])
    const from = await samples(stage, [1], edge)
    const to = await samples(stage, [1.5], edge)
    const delta = Math.max(...from.map(([v], i) => Math.abs(v - to[i][0])))
    assert.ok(from[0][0] - from.at(-1)![0] > 200)
    assert.ok(delta <= 3, `one pixel changed by ${delta}`)
  })
})
