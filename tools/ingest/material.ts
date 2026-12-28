import '../paths.ts'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import { chromium, devices, type Browser, type Page } from 'playwright-core'
import type { Material } from '../../engine/edit.ts'
import { parseHex, pixelSwatches, swatches, toHex } from '../../engine/motion/color.ts'
import { frameProofs, ingestFigma } from './figma.ts'
import { captureLayers, saveLayers, type Labels } from './layers.ts'
import { materialId } from './pieces.ts'
import { fileOf, importFootage } from './take.ts'
import { scout } from './walk.ts'
import { READS, watchRequests } from './web.ts'

type Detail = { x: number; y: number; weight: number }
type Result = { media: Material[]; logo: Material | null; accent: string | null; notes: string[]; preview?: Buffer }

export function sourceList(inputs: Result) {
  return inputs.logo ? [...inputs.media, inputs.logo] : inputs.media
}

type Samples = Map<string, { frame: number; file: string }[]>

async function preview(page: Page, dir: string, inputs: Result, samples: Samples, layered: Material[]) {
  const sources = sourceList(inputs)
  const cells = sources.flatMap((source, index) => {
    const label = 'Source ' + (index + 1)
    const path = join(dir, source.path)
    if (layered.includes(source)) return []
    if (source.kind !== 'take') return [{ label, path, rank: 0, index, frame: 0 }]
    return samples.get(source.id)!.map(({ frame, file }, rank) => ({
      label: `${label} at ${(frame / 60).toFixed(2)}s`, path: join(path, file), rank, index, frame,
    }))
  }).sort((a, b) => a.rank - b.rank).slice(0, 6)
    .sort((a, b) => a.index === b.index ? a.frame - b.frame : a.index - b.index)
  if (!cells.length) return
  const figma = cells.map(c => sources[c.index]).filter(s => s.kind === 'piece')
  const proofs = figma.length ? await frameProofs(dir, figma) : []
  const images = cells.map(({ label, path, index }) => {
    const source = sources[index]
    const aspect = source.w / source.h
    const src = source.kind === 'piece' ? 'data:image/png;base64,' + proofs[figma.indexOf(source)] :
      'data:image/' + extname(path).slice(1) + ';base64,' + readFileSync(path).toString('base64')
    return { label, src, aspect }
  })
  const png = await page.evaluate(async cells => {
    const canvas = document.createElement('canvas')
    const columns = Math.min(2, cells.length)
    const width = cells.length === 1 ? 768 : 512
    const height = cells.length === 1 ? 512 : 320
    canvas.width = width * columns
    canvas.height = height * Math.ceil(cells.length / columns)
    const pen = canvas.getContext('2d')!
    pen.fillStyle = '#353535'
    pen.fillRect(0, 0, canvas.width, canvas.height)
    pen.fillStyle = '#fff'
    pen.font = '16px sans-serif'
    pen.imageSmoothingQuality = 'high'
    for (const [i, cell] of cells.entries()) {
      const image = new Image()
      image.src = cell.src
      await image.decode()
      const x = i % columns * width, y = Math.floor(i / columns) * height
      const w = Math.min(width - 16, (height - 40) * cell.aspect)
      const h = w / cell.aspect
      const sw = Math.min(image.width, image.height * cell.aspect), sh = sw / cell.aspect
      pen.fillText(cell.label, x + 8, y + 20)
      pen.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 2, sw, sh, x + (width - w) / 2, y + (height + 24 - h) / 2, w, h)
    }
    return canvas.toDataURL().split(',')[1]
  }, images)
  return Buffer.from(png, 'base64')
}

function focus(w: number, h: number, points: Detail[]): Material['focus'] {
  const cells = new Float64Array(81)
  for (const { x, y, weight } of points) {
    if (x < 0 || y < 0 || x >= w || y >= h) continue
    cells[Math.floor(y / h * 9) * 9 + Math.floor(x / w * 9)] += weight
  }
  let best = 0
  let box: Material['focus'] = [0, 0, w, h]
  for (let y = 0; y <= 4; y++) {
    for (let x = 0; x <= 4; x++) {
      let sum = 0
      for (let j = y; j < y + 5; j++) {
        for (let i = x; i < x + 5; i++) {
          const distance = Math.abs(i - x - 2) + Math.abs(j - y - 2)
          sum += cells[j * 9 + i] * (1 - 0.1 * distance)
        }
      }
      const score = sum * (1 - 0.04 * Math.hypot(x - 2, y - 2))
      if (score <= best) continue
      best = score
      box = [x * w / 9, y * h / 9, 5 * w / 9, 5 * h / 9]
    }
  }
  return box
}

async function picture(blank: Page, bytes: Buffer, rasterize: boolean, vector: boolean) {
  return blank.evaluate(async ({ src, rasterize, vector }) => {
    const image = new Image()
    image.src = src
    await image.decode()
    const canvas = document.createElement('canvas')
    const pen = canvas.getContext('2d')!
    const density = vector ? 2400 / Math.max(image.naturalWidth, image.naturalHeight) : 1
    const w = Math.round(image.naturalWidth * density)
    const h = Math.round(image.naturalHeight * density)
    let png = ''
    if (rasterize) {
      canvas.width = w
      canvas.height = h
      pen.drawImage(image, 0, 0, w, h)
      png = canvas.toDataURL().split(',')[1]
    }
    const size = 144
    canvas.width = canvas.height = size
    pen.imageSmoothingQuality = 'high'
    pen.drawImage(image, 0, 0, size, size)
    const data = pen.getImageData(0, 0, size, size).data
    return { w, h, png, size, pixels: btoa(String.fromCharCode(...data)) }
  }, { src: `data:image/${vector ? 'svg+xml' : 'png'};base64,${bytes.toString('base64')}`, rasterize, vector })
}

async function capture(browser: Browser, blank: Page, app: string, device: string | undefined) {
  const url = new URL(app)
  if (!/^https?:$/.test(url.protocol) || url.username || url.password) throw new Error('give a public HTTP or HTTPS URL without credentials')
  if (device !== undefined && !Object.hasOwn(devices, device)) throw new Error(`no device called "${device}"`)
  const profile = device ? devices[device] : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, isMobile: false }
  const edge = Math.max(profile.viewport.width, profile.viewport.height)
  const context = await browser.newContext({
    ...profile,
    deviceScaleFactor: Math.max(profile.deviceScaleFactor, Math.min(6, Math.floor(5760 / edge))),
    serviceWorkers: 'block', reducedMotion: 'reduce',
  })
  try {
    await context.route('**/*', (route) => READS.includes(route.request().method()) ? route.continue() : route.abort())
    await context.routeWebSocket(/./, (socket) => socket.close())
    const page = await context.newPage()
    const quiet = watchRequests(page)
    const response = await page.goto(app, { waitUntil: 'load', timeout: 20000 })
    if (!response || !response.ok()) throw new Error(`cannot capture ${url.host}: ${response ? response.status() : 'no HTTP response'}`)
    await quiet()
    await page.waitForFunction(() => document.fonts.status === 'loaded', null, { timeout: 8000 })
    const parts = await page.evaluate(scout, 24)
    const { width, height } = page.viewportSize()!
    const picks = parts
      .filter((p) => p.x >= 0 && p.y >= 0 && p.x + p.w <= width && p.y + p.h <= height)
      .filter((p) => !/cookie|consent|sign in|log in/i.test(p.name))
      .slice(0, 3)
      .map(({ x, y, w, h, name, radius, path }) => ({ clip: { x, y, width: w, height: h }, name, radius, path }))
    if (!picks.length) picks.push({ clip: { x: 0, y: 0, width, height }, name: 'window', radius: 0, path: 'body' })
    const shots = []
    for (const { clip, name, radius, path } of picks) {
      const shot = await captureLayers(page, blank, clip, path)
      shots.push({ ...shot, name, radius: radius * shot.scale })
    }
    return shots
  } finally {
    await context.close()
  }
}

export async function materials(dir: string, app: string | undefined, assets: string[], device: string | undefined): Promise<Result> {
  const result: Result = { media: [], logo: null, accent: null, notes: [] }
  if (app === undefined && !assets.length) return result
  mkdirSync(join(dir, 'assets'), { recursive: true })
  const used = new Set<string>()
  let peak = 0
  const colour = (r: number, g: number, b: number, weight: number) => {
    const spread = Math.max(r, g, b) - Math.min(r, g, b)
    const score = spread * weight
    if (spread < 42 || score <= peak) return
    peak = score
    result.accent = toHex([r / 255, g / 255, b / 255, 1])
  }
  const browser = await chromium.launch()
  try {
    const blank = await browser.newPage()
    const inspect = async (bytes: Buffer, ext: string, logo: boolean) => {
      const rasterize = ['.svg', '.avif', '.gif'].includes(ext)
      const { w, h, png, pixels, size } = await picture(blank, bytes, rasterize, ext === '.svg')
      const data = Buffer.from(pixels, 'base64')
      const points: Detail[] = []
      let visible = 0
      let left = size, top = size, right = 0, bottom = 0
      let largest = 0
      let base: string | undefined
      const palette = pixelSwatches(data, (i, count) => {
        const [r, g, b] = [data[i], data[i + 1], data[i + 2]]
        colour(r, g, b, count / (size * size) * (logo ? 8 : 1))
        if (count > largest) {
          largest = count
          base = toHex([r / 255, g / 255, b / 255, 1])
        }
        const x = (i / 4) % size, y = Math.floor(i / 4 / size)
        left = Math.min(left, x)
        right = Math.max(right, x + 1)
        top = Math.min(top, y)
        bottom = Math.max(bottom, y + 1)
        visible++
        if (!x || !y) return
        const edge = (k: number) => Math.abs(r - data[k]) + Math.abs(g - data[k + 1]) + Math.abs(b - data[k + 2])
        const weight = edge(i - 4) + edge(i - 4 * size) + Math.max(r, g, b) - Math.min(r, g, b)
        if (weight > 40) points.push({ x: x * w / size, y: y * h / size, weight })
      })
      if (!right) throw new Error('image has no visible pixels')
      const bounds: Material['focus'] = [left * w / size, top * h / size, (right - left) * w / size, (bottom - top) * h / size]
      return { w, h, png, points, base, palette, bounds, cutout: size * size - visible > size * size * 0.06 }
    }
    const still = async (id: string, bytes: Buffer, ext: string, radius: number, logo: boolean, context?: { controls: Labels; details: Labels }) => {
      const { w, h, png, points, base, palette, bounds, cutout } = await inspect(bytes, ext, logo)
      const path = join('assets', id + (png ? '.png' : ext))
      writeFileSync(join(dir, path), png ? Buffer.from(png, 'base64') : bytes)
      const item: Material = { kind: 'image', id, w, h, path, radius, palette, focus: cutout ? bounds : focus(w, h, points) }
      if (!cutout && base) item.base = base
      if (context && context.controls.length) item.controls = context.controls
      if (context && context.details.length) item.details = context.details
      if (logo && !result.logo) result.logo = item
      else result.media.push(item)
      return item
    }
    const layered: Material[] = []
    const moments: Samples = new Map()
    if (app !== undefined) {
      const shots = await capture(browser, blank, app, device)
      for (const shot of shots) {
        const id = materialId(`app-${shot.name}`, used)
        const item = await still(id, shot.bytes, '.png', shot.radius, false, shot)
        if (shot.layers) {
          const name = materialId(id.slice(0, 21) + '-layers', used)
          const { path } = saveLayers(dir, name, shot.layers)
          layered.push({ kind: 'piece', id: name, path, w: item.w, h: item.h, radius: item.radius, focus: item.focus })
        }
        if (shot.issue) result.notes.push(id + ' ' + shot.issue)
      }
      result.notes.push(`Captured ${shots.length} ${shots.length === 1 ? 'part' : 'parts'} of ${new URL(app).host} in a fresh browser session.`)
    }
    for (const asset of assets) {
      const suffix = extname(asset)
      const ext = suffix.toLowerCase()
      const title = basename(asset, suffix)
      if (ext === '.fig') {
        const { pieces, notes } = await ingestFigma({ file: asset, dir, limit: 3, frames: [] }, used)
        if (!pieces.length) throw new Error(`no usable frames in ${asset}`)
        result.notes.push(...notes)
        for (const { id, w, h, layers } of pieces) {
          const colors = new Map<string, number>()
          const points = layers.map((l) => {
            const [r, g, b, a] = parseHex(l.text ? l.text.color : l.box!.fill)
            const hex = toHex([r, g, b, 1])
            const area = a * l.opacity * l.w * l.h / (w * h)
            colors.set(hex, (colors.has(hex) ? colors.get(hex)! : 0) + area)
            colour(r * 255, g * 255, b * 255, area)
            return { x: l.x + l.w / 2, y: l.y + l.h / 2, weight: l.text ? l.text.size ** 2 : l.w * l.h * 0.01 }
          })
          result.media.push({ kind: 'piece', id, w, h, path: `pieces/${id}.json`, base: layers[0].box!.fill, palette: swatches(colors), radius: layers[0].box!.radius, focus: focus(w, h, points) })
        }
      } else if (/^\.(mp4|mov|webm|mkv|m4v)$/.test(ext)) {
        const { take, sample, all, lines, samples } = importFootage(dir, materialId(`seen-${title}`, used), asset, 0, Infinity)
        const { id, w, h, path } = take
        moments.set(id, samples.map(frame => ({ frame, file: fileOf(take.shots[frame], take.kind) })))
        const frame = await inspect(readFileSync(sample), extname(sample), false)
        const motion = all.filter((d) => d !== null).map(({ box: [x, y, right, bottom], share }) => ({
          x: (x + right) / 2, y: (y + bottom) / 2, weight: Math.min(share, 0.1),
        }))
        const features = frame.points.map((p) => ({ x: p.x * w / frame.w, y: p.y * h / frame.h, weight: p.weight }))
        result.media.push({ kind: 'take', id, w, h, path, radius: 0, base: frame.base, palette: frame.palette, timeline: lines, focus: focus(w, h, motion.length ? motion : features) })
      } else {
        if (!/^\.(png|jpe?g|webp|avif|gif|svg)$/.test(ext)) throw new Error(`unsupported asset: ${asset}`)
        await still(materialId(title, used), readFileSync(asset), ext, 0, /(?:^|[-_. ])(logo|mark|wordmark)(?:$|[-_. ])/i.test(title))
      }
    }
    result.media.push(...layered)
    result.preview = await preview(blank, dir, result, moments, layered)
    return result
  } finally {
    await browser.close()
  }
}
