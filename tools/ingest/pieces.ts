import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { BrowserContext, Page } from 'playwright-core'
import { decompress } from 'wawoff2'
import type { Layer, Piece } from '../../engine/ui.ts'
import { Typeface } from '../../engine/type.ts'
import { covers, face, standIn } from '../fonts.ts'
import type { RawFont, RawLayer } from './walk.ts'

const DENSITY = 4

export type Ingested = { pieces: Piece[]; notes: string[] }
export type WebFont = { family: string; weight: [number, number]; italic: boolean; url: string }

export const named = (name: string) => {
  if (!/^[a-z][a-z0-9-]*$/.test(name)) throw new Error(`a name is small letters, digits and hyphens, not "${name}"`)
}

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 28) || 'piece'

export function materialId(title: string, used: Set<string>): string {
  const base = slug(title)
  let id = base
  for (let k = 2; used.has(id); k++) id = `${base}-${k}`
  used.add(id)
  return id
}

export class FontDesk {
  readonly used: Record<string, string> = {}
  readonly notes: string[] = []
  private readonly faces: WebFont[]
  private readonly context: BrowserContext
  private readonly dir: string
  private readonly opened = new Map<string, Typeface | null>()

  constructor(faces: WebFont[], context: BrowserContext, dir: string) {
    this.faces = faces
    this.context = context
    this.dir = dir
  }

  private async load(url: string): Promise<Typeface | null> {
    const known = this.opened.get(url)
    if (known !== undefined) return known
    const response = await this.context.request.get(url)
    if (!response.ok()) {
      this.notes.push(`font ${url} answered ${response.status()}`)
      this.opened.set(url, null)
      return null
    }
    const raw = await response.body()
    const data = raw.toString('latin1', 0, 4) === 'wOF2' ? Buffer.from(await decompress(raw)) : raw
    const name = `web-${slug(url.split('/').at(-1)!.split('?')[0].replace(/\.\w+$/, ''))}`
    const f = new Typeface(name, data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer)
    mkdirSync(join(this.dir, 'assets'), { recursive: true })
    writeFileSync(join(this.dir, 'assets', `${name}.ttf`), data)
    this.opened.set(url, f)
    return f
  }

  async settle(raw: RawFont, text: string): Promise<{ name: string; type: Typeface }> {
    const family = raw.family.toLowerCase()
    const fits = this.faces.filter((f) => f.family.toLowerCase() === family && f.italic === raw.italic)
    const off = (f: WebFont) => Math.max(0, f.weight[0] - raw.weight, raw.weight - f.weight[1])
    for (const f of fits.sort((a, b) => off(a) - off(b))) {
      const type = await this.load(f.url)
      if (type && covers(type, text)) {
        this.used[type.id] = `./assets/${type.id}.ttf`
        return { name: type.id, type }
      }
    }
    const id = standIn(raw.family, raw.stack, raw.weight)
    this.notes.push(`"${raw.family}" shown with ${id}`)
    this.used[id] = id
    return { name: id, type: face(id) }
  }
}

async function raster(blank: Page, r: NonNullable<RawLayer['raster']>, out: string): Promise<boolean> {
  let source = r.data
  if (r.kind === 'svg') source = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(r.data)}`
  else if (/^https?:/.test(source)) {
    const got = await blank.context().request.get(source)
    if (!got.ok()) return false
    source = `data:${got.headers()['content-type'] ?? 'image/png'};base64,${(await got.body()).toString('base64')}`
  }
  const png = await blank.evaluate(async ([src, w, h, density]) => {
    const image = new Image()
    image.src = src
    const ok = await image.decode().then(() => true, () => false)
    if (!ok) return null
    const natural = Math.max(image.naturalWidth / w, image.naturalHeight / h)
    const k = src.startsWith('data:image/svg') ? density : Math.min(density, Math.max(1, natural))
    const canvas = document.createElement('canvas')
    canvas.width = Math.min(3000, Math.max(1, Math.round(w * k)))
    canvas.height = Math.min(3000, Math.max(1, Math.round(h * k)))
    const pen = canvas.getContext('2d')!
    pen.imageSmoothingQuality = 'high'
    pen.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/png').split(',')[1]
  }, [source, r.w, r.h, DENSITY] as const)
  if (!png) return false
  writeFileSync(out, Buffer.from(png, 'base64'))
  return true
}

export async function refine(raw: RawLayer[], desk: FontDesk, blank: Page, dir: string, id: string): Promise<Layer[]> {
  const layers: Layer[] = []
  const dropped = new Set<string>()
  for (const { rawFont, raster: r, ...l } of raw) {
    if (l.parent && dropped.has(l.parent)) l.parent = null
    if (l.kind === 'text') {
      const words = l.text!.string.replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u200D]/gu, '').trim()
      if (!words) {
        desk.notes.push(`emoji ${l.text!.string} in ${id} was left out`)
        continue
      }
      const { name, type } = await desk.settle(rawFont!, words)
      const axes: Record<string, number> = 'wght' in type.axes ? { wght: rawFont!.weight } : {}
      const set = type.settle(axes)
      const natural = type.shape(words, set)
      const width = natural.gids.reduce((s, g, i) => s + type.advance(g, set) + natural.kerns[i], 0)
      const room = type.id.startsWith('web-') ? 0.25 : 0.03
      const tracking = words.length > 1 && l.w > 0 ? Math.max(-room, Math.min(room, (l.w / l.text!.size - width) / (words.length - 1))) : 0
      l.text = { ...l.text!, string: words, font: name, axes, tracking: Math.round(tracking * 10000) / 10000 }
    }
    if (r) {
      const file = `assets/${createHash('sha256').update(`${r.data}|${r.w}|${r.h}`).digest('hex').slice(0, 16)}.png`
      mkdirSync(join(dir, 'assets'), { recursive: true })
      if (!(await raster(blank, r, join(dir, file)))) {
        desk.notes.push(`picture ${l.id} of ${id} could not be read`)
        dropped.add(l.id)
        continue
      }
      l.image = { src: file }
    }
    layers.push(l)
  }
  return layers
}
