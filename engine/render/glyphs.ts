import { anisotropy, type GL } from './gl.ts'
import { axesKey, type Axes, type Typeface } from '../type.ts'

const TIERS = [128, 256, 512, 1024, 2048]
const ROOM = [384, 256, 128, 64, 24]
export const TIGHT = 0.24
export const WIDE = 0.7

export type Tile = { tier: number; layer: number; x: number; y: number; span: number }
type Sheet = { tex: WebGLTexture; free: number[]; used: Map<string, Tile>; stale: boolean }

export class GlyphSheets {
  private readonly gl: GL
  private readonly sheets: (Sheet | null)[] = TIERS.map(() => null)
  private readonly canvas = new OffscreenCanvas(1, 1)
  private readonly pen = this.canvas.getContext('2d', { willReadFrequently: true })!
  private readonly bounds = new Map<string, [number, number, number, number]>()

  constructor(gl: GL) {
    this.gl = gl
  }

  private sheet(tier: number): Sheet {
    const known = this.sheets[tier]
    if (known) return known
    const gl = this.gl
    const size = TIERS[tier]
    const tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex)
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(size) + 1, gl.R8, size, size, ROOM[tier])
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    anisotropy(gl, gl.TEXTURE_2D_ARRAY)
    const sheet = { tex, free: Array.from({ length: ROOM[tier] }, (_, i) => ROOM[tier] - 1 - i), used: new Map(), stale: false }
    this.sheets[tier] = sheet
    return sheet
  }

  private extent(key: string, path: string, face: Typeface, gid: number): [number, number, number, number] {
    const known = this.bounds.get(key)
    if (known) return known
    const numbers = path.match(/-?\d+(\.\d+)?/g)
    if (!numbers) throw new Error(`glyph ${gid} of ${face.id} has no outline`)
    const xs = numbers.filter((_, i) => i % 2 === 0).map(Number)
    const ys = numbers.filter((_, i) => i % 2 === 1).map(Number)
    const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map((v) => v / face.upem) as [number, number, number, number]
    this.bounds.set(key, box)
    return box
  }

  tile(face: Typeface, gid: number, axes: Axes, emPixels: number, pad: number, outline: number): Tile | null {
    const path = face.outline(gid, axes)
    if (path === '') return null
    const glyph = `${face.id}|${gid}|${axesKey(axes)}`
    const [x0, y0, x1, y1] = this.extent(glyph, path, face, gid)
    const span = Math.max(x1 - x0, y1 - y0) + pad * 2
    const need = span * emPixels
    let tier = TIERS.findIndex((s) => s >= need)
    if (tier < 0) tier = TIERS.length - 1
    const sheet = this.sheet(tier)
    const key = `${glyph}|${pad}|${outline}`
    const known = sheet.used.get(key)
    if (known) {
      sheet.used.delete(key)
      sheet.used.set(key, known)
      return known
    }
    let layer = sheet.free.pop()
    if (layer === undefined) {
      const [oldest, tile] = sheet.used.entries().next().value!
      sheet.used.delete(oldest)
      layer = tile.layer
    }
    const x = (x0 + x1) / 2 - span / 2
    const top = (y0 + y1) / 2 + span / 2
    const tile = { tier, layer, x, y: -top, span }
    this.draw(sheet, tile, face.upem, path, outline)
    sheet.used.set(key, tile)
    return tile
  }

  private draw(sheet: Sheet, tile: Tile, upem: number, d: string, outline: number): void {
    const { canvas, pen, gl } = this
    const size = TIERS[tile.tier]
    canvas.width = size
    canvas.height = size
    pen.fillStyle = '#000'
    pen.fillRect(0, 0, size, size)
    const k = size / tile.span / upem
    pen.setTransform(k, 0, 0, -k, (-tile.x * size) / tile.span, (-tile.y * size) / tile.span)
    const path = new Path2D(d)
    pen.fillStyle = pen.strokeStyle = '#fff'
    if (outline > 0) {
      pen.lineWidth = outline * upem
      pen.lineJoin = 'round'
      pen.stroke(path)
    } else pen.fill(path)
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, sheet.tex)
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, tile.layer, size, size, 1, gl.RED, gl.UNSIGNED_BYTE, canvas)
    sheet.stale = true
  }

  bind(tier: number, unit: number): void {
    const gl = this.gl
    const sheet = this.sheet(tier)
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, sheet.tex)
    if (sheet.stale) {
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY)
      sheet.stale = false
    }
  }
}
