import * as hb from 'harfbuzzjs'

export type Axes = Record<string, number>
export type Align = 'left' | 'center' | 'right'

export type Run = { text: string; gids: number[]; kerns: number[] }
export type Placed = { gid: number; char: string; index: number; word: number; line: number; x: number; y: number; advance: number }
export type Layout = { glyphs: Placed[]; width: number; height: number; lines: { x: number; y: number; width: number }[] }
export type Flow = { tracking: number; leading: number; align: Align; wrap: number }

const FEATURES = ['-liga', '-clig', '-dlig'].map((f) => hb.Feature.fromString(f)!)

export function axesKey(axes: Axes): string {
  return Object.entries(axes).map(([k, v]) => `${k}${v.toFixed(2)}`).join(',')
}

export class Typeface {
  readonly id: string
  readonly upem: number
  readonly axes: Record<string, { min: number; default: number; max: number }>
  readonly capHeight: number
  readonly ascent: number
  readonly descent: number
  private readonly font: hb.Font
  private current = ''
  private readonly runs = new Map<string, Run>()
  private readonly advances = new Map<string, number>()
  private readonly paths = new Map<string, string>()

  constructor(id: string, data: ArrayBuffer) {
    const face = new hb.Face(new hb.Blob(data))
    this.id = id
    this.upem = face.upem
    this.font = new hb.Font(face)
    this.axes = face.getAxisInfos()
    const extents = this.font.hExtents()
    this.ascent = extents.ascender / this.upem
    this.descent = -extents.descender / this.upem
    this.capHeight = this.font.getMetricPositionWithFallback(hb.MetricsTag.CAP_HEIGHT) / this.upem
  }

  settle(axes: Axes): Axes {
    const full: Axes = {}
    for (const [tag, range] of Object.entries(this.axes)) {
      const wanted = tag in axes ? axes[tag] : range.default
      const step = (range.max - range.min) / 160
      const clamped = Math.min(range.max, Math.max(range.min, wanted))
      full[tag] = range.min + Math.round((clamped - range.min) / step) * step
    }
    return full
  }

  private tune(axes: Axes, key: string): void {
    if (key === this.current) return
    this.font.setVariations(Object.entries(axes).map(([tag, value]) => new hb.Variation(tag, value)))
    this.current = key
  }

  shape(text: string, axes: Axes): Run {
    const ak = axesKey(axes)
    const key = `${ak}|${text}`
    const known = this.runs.get(key)
    if (known) return known
    this.tune(axes, ak)
    const buffer = new hb.Buffer()
    buffer.addText(text)
    buffer.guessSegmentProperties()
    hb.shape(this.font, buffer, FEATURES)
    const infos = buffer.getGlyphInfos()
    const positions = buffer.getGlyphPositions()
    const chars = [...text]
    if (infos.length !== chars.length)
      throw new Error(`"${text}" in ${this.id} shapes to ${infos.length} glyphs for ${chars.length} characters; it needs a simpler script or spelling`)
    const missing = infos.findIndex((g, i) => g.codepoint === 0 && text[i] !== ' ')
    if (missing >= 0) throw new Error(`font ${this.id} has no glyph for "${chars[missing]}"`)
    const run = {
      text,
      gids: infos.map((g) => g.codepoint),
      kerns: positions.map((p, i) => (p.xAdvance - this.font.glyphHAdvance(infos[i].codepoint)) / this.upem),
    }
    this.runs.set(key, run)
    return run
  }

  advance(gid: number, axes: Axes): number {
    const ak = axesKey(axes)
    const key = `${ak}|${gid}`
    const known = this.advances.get(key)
    if (known !== undefined) return known
    this.tune(axes, ak)
    const value = this.font.glyphHAdvance(gid) / this.upem
    this.advances.set(key, value)
    return value
  }

  bounds(gid: number, axes: Axes) {
    this.tune(axes, axesKey(axes))
    const box = this.font.glyphExtents(gid)
    if (!box) throw new Error(`${this.id}: missing bounds for glyph ${gid}`)
    return box
  }

  outline(gid: number, axes: Axes): string {
    const ak = axesKey(axes)
    const key = `${ak}|${gid}`
    const known = this.paths.get(key)
    if (known !== undefined) return known
    this.tune(axes, ak)
    const path = this.font.glyphToPath(gid)
    this.paths.set(key, path)
    return path
  }
}

export function flow(face: Typeface, text: string, base: Axes, per: (index: number) => Axes, f: Flow): Layout {
  const rows = text.split('\n')
  const glyphs: Placed[] = []
  const lines: Layout['lines'] = []
  let index = 0
  let word = 0
  const closeLine = (start: number, width: number, end = glyphs.length) => {
    const y = lines.length * f.leading
    for (let k = start; k < end; k++) {
      glyphs[k].line = lines.length
      glyphs[k].y = y
    }
    lines.push({ x: 0, y, width })
  }
  for (const row of rows) {
    const run = face.shape(row, base)
    const chars = [...row]
    let pen = 0
    let start = glyphs.length
    let breakAt = -1
    for (let i = 0; i < chars.length; i++) {
      if (chars[i] === ' ') {
        breakAt = glyphs.length + 1
        word++
      }
      const advance = face.advance(run.gids[i], per(index)) + run.kerns[i] + f.tracking
      glyphs.push({ gid: run.gids[i], char: chars[i], index, word, line: 0, x: pen, y: 0, advance })
      pen += advance
      index++
      if (pen - f.tracking > f.wrap && breakAt > start && chars[i] !== ' ') {
        closeLine(start, glyphs[breakAt - 1].x - f.tracking, breakAt)
        const shift = glyphs[breakAt].x
        for (let j = breakAt; j < glyphs.length; j++) glyphs[j].x -= shift
        start = breakAt
        pen -= shift
        breakAt = -1
      }
    }
    closeLine(start, Math.max(0, pen - f.tracking))
    index++
    word++
  }
  const width = Math.max(...lines.map((l) => l.width))
  const share = { left: 0, center: 0.5, right: 1 }[f.align]
  for (const l of lines) l.x = (width - l.width) * share
  for (const g of glyphs) g.x += lines[g.line].x
  return { glyphs, width, height: (lines.length - 1) * f.leading + face.capHeight, lines }
}
