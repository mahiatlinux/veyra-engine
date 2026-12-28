import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { TOOLS } from '../tools/paths.ts'
import { movie } from '../tools/render.ts'
import { join } from 'node:path'
import { Stage } from '../tools/stage.ts'

const LABEL = 24
const NOISE = 2

async function shots(frames: number[]): Promise<number[][]> {
  const stage = await Stage.open(join(import.meta.dirname, 'still'), '16:9', 0.25)
  const all = await stage.page.evaluate(async ([list, top]) => {
    const out: number[][] = []
    for (const frame of list) {
      const png = await (await fetch(`data:image/png;base64,${await window.stage.sheet([frame / 60], 1, 64, false)}`)).blob()
      const picture = await createImageBitmap(png)
      const paper = new OffscreenCanvas(picture.width, picture.height).getContext('2d')!
      paper.drawImage(picture, 0, 0)
      out.push([...paper.getImageData(0, top, picture.width, picture.height - top).data])
    }
    return out
  }, [frames, LABEL] as const)
  await stage.close()
  return all
}

test('blur and shadows hold still when nothing moves', async () => {
  const [a, b] = await shots([20, 21])
  const most = a.reduce((worst, v, i) => Math.max(worst, Math.abs(v - b[i])), 0)
  assert.ok(most <= NOISE, `a pixel changed by ${most}`)
})

test('fringe samples the current picture even after a frame with bloom', async () => {
  const [a, , b] = await shots([9, 0, 9])
  assert.ok(a.every((v, i) => v === b[i]))
})

test('ground keeps its colour while the camera turns', async () => {
  const corner = (await shots(Array.from({ length: 16 }, (_, i) => 28 + i * 2))).map((s) => s.at(-4)!)
  assert.ok(Math.max(...corner) - Math.min(...corner) <= NOISE, `the ground went through ${corner.join(', ')}`)
})

test('one and three render pages write identical frames in order', async (t) => {
  const dir = mkdtempSync(join(TOOLS, 'encode-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const format = '16:9'
  const scale = 0.16
  const render = async (pages: number) => {
    const stage = await Stage.open(join(import.meta.dirname, 'still'), format, scale)
    try {
      const result = await movie({ stage, format, scale, pages, samples: 2, preset: 'veryfast', crf: 15, audio: null, out: join(dir, 'output.mp4') })
      assert.equal(result.frames, 60)
      return result.hash
    } finally {
      await stage.close()
    }
  }
  assert.equal(await render(1), await render(3))
})
