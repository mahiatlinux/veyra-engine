import '../paths.ts'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { inflateRawSync } from 'node:zlib'
import { decompress } from 'fzstd'
import { compileSchema, decodeBinarySchema } from 'kiwi-schema'
import type { Material } from '../../engine/edit.ts'
import type { Score } from '../../engine/score/perform.ts'
import type { Piece } from '../../engine/ui.ts'
import { launch, Stage } from '../stage.ts'
import { FontDesk, materialId, refine, slug, type Ingested } from './pieces.ts'
import type { RawLayer } from './walk.ts'

type Guid = { sessionID: number; localID: number }
type Vec = { x: number; y: number }
type Color = { r: number; g: number; b: number; a: number }
type Paint = { type: string; visible?: boolean; opacity?: number; color?: Color; stops?: { color: Color; position: number }[]; transform?: Matrix; image?: { hash: Uint8Array }; imageScaleMode?: string }
type Matrix = { m00: number; m01: number; m02: number; m10: number; m11: number; m12: number }
type Geometry = { commandsBlob: number; windingRule: string }
type Override = Partial<Node> & { guidPath: { guids: Guid[] } }
type Assignment = { defID: Guid; value: { textValue?: { characters: string }; boolValue?: boolean; guidValue?: Guid } }
type Node = {
  guid: Guid
  overrideKey?: Guid
  parentIndex?: { guid: Guid; position: string }
  type: string
  name: string
  visible?: boolean
  opacity?: number
  size?: Vec
  transform?: Matrix
  fillPaints?: Paint[]
  strokePaints?: Paint[]
  strokeWeight?: number
  fillGeometry?: Geometry[]
  strokeGeometry?: Geometry[]
  cornerRadius?: number
  rectangleTopLeftCornerRadius?: number
  rectangleTopRightCornerRadius?: number
  rectangleBottomRightCornerRadius?: number
  rectangleBottomLeftCornerRadius?: number
  borderStrokeWeightsIndependent?: boolean
  borderTopWeight?: number
  borderRightWeight?: number
  borderBottomWeight?: number
  borderLeftWeight?: number
  effects?: { type: string; visible?: boolean; radius?: number; color?: Color }[]
  frameMaskDisabled?: boolean
  fontSize?: number
  fontName?: { family: string; style: string }
  textCase?: string
  textAutoResize?: string
  textData?: { characters: string }
  derivedTextData?: { baselines?: { position: Vec; width: number; firstCharacter: number; endCharacter: number }[] }
  symbolData?: { symbolID: Guid; symbolOverrides?: Override[] }
  overriddenSymbolID?: Guid
  derivedSymbolData?: Override[]
  componentPropDefs?: { id: Guid; initialValue?: Assignment['value'] }[]
  componentPropAssignments?: Assignment[]
  componentPropRefs?: { defID: Guid; componentPropNodeField: string; isDeleted?: boolean }[]
}

const key = (g: Guid) => `${g.sessionID}:${g.localID}`
const WEIGHTS: [RegExp, number][] = [[/thin/i, 100], [/extra ?light/i, 200], [/light/i, 300], [/medium/i, 500], [/semi ?bold|demi/i, 600], [/extra ?bold/i, 800], [/black|heavy/i, 900], [/bold/i, 700]]

function unzip(file: Buffer): Map<string, Buffer> {
  const files = new Map<string, Buffer>()
  const end = file.lastIndexOf(Buffer.from('504b0506', 'hex'))
  let at = file.readUInt32LE(end + 16)
  for (let n = file.readUInt16LE(end + 10); n > 0; n--) {
    const [method, size, nameLength, extra, comment, offset] = [file.readUInt16LE(at + 10), file.readUInt32LE(at + 20), file.readUInt16LE(at + 28), file.readUInt16LE(at + 30), file.readUInt16LE(at + 32), file.readUInt32LE(at + 42)]
    const start = offset + 30 + file.readUInt16LE(offset + 26) + file.readUInt16LE(offset + 28)
    const raw = file.subarray(start, start + size)
    const name = file.toString('utf8', at + 46, at + 46 + nameLength)
    if (name === 'canvas.fig' || name.startsWith('images/')) files.set(name, method === 0 ? raw : inflateRawSync(raw))
    at += 46 + nameLength + extra + comment
  }
  return files
}

class FigFile {
  readonly nodes = new Map<string, Node>()
  readonly kids = new Map<string, Node[]>()
  readonly images = new Map<string, Buffer>()
  private readonly blobs: { bytes: Uint8Array }[]

  constructor(path: string) {
    const file = readFileSync(path)
    const zipped = file.toString('latin1', 0, 2) === 'PK' ? unzip(file) : new Map([['canvas.fig', file]])
    const canvas = zipped.get('canvas.fig')
    if (!canvas || canvas.toString('latin1', 0, 8) !== 'fig-kiwi') throw new Error(`${path} is not a Figma file`)
    for (const [name, data] of zipped) if (name.startsWith('images/')) this.images.set(name.slice(7), data)
    const chunks: Buffer[] = []
    for (let at = 12; at < canvas.length; ) {
      const size = canvas.readUInt32LE(at)
      chunks.push(canvas.subarray(at + 4, at + 4 + size))
      at += 4 + size
    }
    const [schema, data] = chunks.map((c) => (c.readUInt32LE(0) === 0xfd2fb528 ? decompress(c) : inflateRawSync(c)))
    const message = compileSchema(decodeBinarySchema(schema)).decodeMessage(data) as { nodeChanges: Node[]; blobs: { bytes: Uint8Array }[] }
    this.blobs = message.blobs
    for (const n of message.nodeChanges) {
      this.nodes.set(key(n.guid), n)
      if (!n.parentIndex) continue
      const parent = key(n.parentIndex.guid)
      const siblings = this.kids.get(parent)
      if (siblings) siblings.push(n)
      else this.kids.set(parent, [n])
    }
    for (const list of this.kids.values()) list.sort((a, b) => (a.parentIndex!.position < b.parentIndex!.position ? -1 : 1))
  }

  path(g: Geometry): string {
    const b = Buffer.from(this.blobs[g.commandsBlob].bytes)
    let [d, at] = ['', 0]
    const take = (n: number) => Array.from({ length: n }, () => {
      const v = b.readFloatLE(at)
      at += 4
      return v.toFixed(3)
    }).join(' ')
    while (at < b.length) {
      const command = b[at++]
      if (command === 0) d += 'Z'
      else d += { 1: 'M', 2: 'L', 3: 'Q', 4: 'C' }[command]! + take({ 1: 2, 2: 2, 3: 4, 4: 6 }[command]!)
    }
    return d
  }

  childrenOf(n: Node, overrides: Override[], props: Map<string, Assignment['value']>): { children: Node[]; overrides: Override[]; props: Map<string, Assignment['value']> } {
    if (n.type !== 'INSTANCE' || !n.symbolData) return { children: this.kids.get(key(n.guid)) ?? [], overrides, props }
    const symbol = this.nodes.get(key(n.overriddenSymbolID ?? n.symbolData.symbolID))
    if (!symbol) return { children: [], overrides: [], props }
    const inner = new Map<string, Assignment['value']>()
    const set = symbol.parentIndex && this.nodes.get(key(symbol.parentIndex.guid))
    for (const def of [...(set?.componentPropDefs ?? []), ...(symbol.componentPropDefs ?? [])]) if (def.initialValue) inner.set(key(def.id), def.initialValue)
    for (const a of n.componentPropAssignments ?? []) inner.set(key(a.defID), a.value)
    return { children: this.kids.get(key(symbol.guid)) ?? [], overrides: [...(n.symbolData.symbolOverrides ?? []), ...(n.derivedSymbolData ?? []), ...overrides], props: inner }
  }
}

function settled(n: Node, overrides: Override[], props: Map<string, Assignment['value']>): { node: Node; below: Override[] } {
  const own = key(n.overrideKey ?? n.guid)
  const node = { ...n }
  const below: Override[] = []
  for (const o of overrides) {
    const [first, ...rest] = o.guidPath.guids
    if (!first || key(first) !== own) continue
    if (rest.length) below.push({ ...o, guidPath: { guids: rest } })
    else for (const [k, v] of Object.entries(o)) if (k !== 'guidPath' && v !== undefined) Object.assign(node, { [k]: v })
  }
  for (const ref of node.componentPropRefs ?? []) {
    const value = props.get(key(ref.defID))
    if (!value || ref.isDeleted) continue
    if (ref.componentPropNodeField === 'VISIBLE' && value.boolValue !== undefined) node.visible = value.boolValue
    if (ref.componentPropNodeField === 'TEXT_DATA' && value.textValue) node.textData = { characters: value.textValue.characters }
    if (ref.componentPropNodeField === 'OVERRIDDEN_SYMBOL_ID' && value.guidValue) node.overriddenSymbolID = value.guidValue
  }
  return { node, below }
}

const hexOf = (c: Color, opacity = 1) => `#${[c.r, c.g, c.b, c.a * opacity].map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('')}`
const shown = (paints: Paint[] | undefined) => (paints ?? []).filter((p) => p.visible !== false && (p.opacity ?? 1) > 0.01)

function breakLines(words: string, size: number, w: number): { position: Vec; width: number; firstCharacter: number; endCharacter: number }[] {
  const room = w / (size * 0.52)
  const lines: { position: Vec; width: number; firstCharacter: number; endCharacter: number }[] = []
  for (let from = 0; from < words.length; ) {
    const paragraph = words.slice(from).split(/[\n\u2028]/)[0]
    const ends = [...paragraph.matchAll(/\s|$/g)].map((m) => from + m.index)
    const end = ends.findLast((e) => e - from <= room) ?? ends[0]
    lines.push({ position: { x: 0, y: size * (0.97 + lines.length * 1.4) }, width: 0, firstCharacter: from, endCharacter: end })
    from = end + 1
  }
  return lines
}

function layersOf(fig: FigFile, root: Node): RawLayer[] {
  const layers: RawLayer[] = []
  const visit = (raw: Node, dx: number, dy: number, parent: string | null, faded: number, trail: string, overrides: Override[], props: Map<string, Assignment['value']>): void => {
    const { node: n, below } = settled(raw, overrides, props)
    if (n.visible === false || !n.size) return
    const m = n.transform!
    const top = trail === ''
    const [x, y] = top ? [0, 0] : [dx + m.m02, dy + m.m12]
    const { x: w, y: h } = n.size
    const opacity = faded * (n.opacity ?? 1)
    const id = top ? 'root' : `${trail}.${slug(n.name)}${raw.guid.localID}`
    const fills = shown(n.fillPaints)
    const strokes = shown(n.strokePaints)
    const at = { x, y, w, h }
    let holder = parent
    if (n.type === 'TEXT') {
      const words = n.textData?.characters ?? ''
      const ink = fills.findLast((f) => f.color)
      if (!ink) return
      const size = n.fontSize!
      const stored = n.derivedTextData?.baselines ?? []
      const fresh = stored.at(-1)?.endCharacter === words.length
      const lines = fresh ? stored : breakLines(words, size, n.textAutoResize === 'WIDTH_AND_HEIGHT' ? Infinity : w)
      lines.forEach((l, i) => {
        const text = words.slice(l.firstCharacter, l.endCharacter).trim()
        if (!text) return
        const style = n.fontName!.style
        layers.push({
          id: `${id}.${i}`, parent, kind: 'text', x: x + l.position.x, y: y + l.position.y - size * 0.955, w: l.width, h: size * 1.2, opacity, clips: false,
          text: { string: n.textCase === 'UPPER' ? text.toUpperCase() : text, font: '', size, color: hexOf(ink.color!, ink.opacity) },
          rawFont: { family: n.fontName!.family, weight: WEIGHTS.find(([r]) => r.test(style))?.[1] ?? 400, italic: /italic|oblique/i.test(style), stack: n.fontName!.family },
        })
      })
      return
    }
    const straight = Math.abs(m.m01) < 0.001 && Math.abs(m.m10) < 0.001 && m.m00 > 0
    const boxy = /FRAME|INSTANCE|SYMBOL|RECTANGLE|SECTION/.test(n.type) || (n.type === 'ELLIPSE' && Math.abs(w - h) < 0.5)
    if (!boxy || (!straight && !top)) {
      const pieces = [
        ...fills.flatMap((f) => (f.color ? (n.fillGeometry ?? []).map((g) => `<path d="${fig.path(g)}" fill="${hexOf(f.color!, f.opacity)}" fill-rule="${g.windingRule === 'ODD' ? 'evenodd' : 'nonzero'}"/>`) : [])),
        ...strokes.flatMap((s) => (s.color ? (n.strokeGeometry ?? []).map((g) => `<path d="${fig.path(g)}" fill="${hexOf(s.color!, s.opacity)}"/>`) : [])),
      ]
      if (pieces.length) {
        const pad = (n.strokeWeight ?? 0) + 1
        const ends = [[-pad, -pad], [w + pad, -pad], [w + pad, h + pad], [-pad, h + pad]].map(([px, py]) => [m.m00 * px + m.m01 * py, m.m10 * px + m.m11 * py])
        const [x0, y0] = [Math.min(...ends.map((e) => e[0])), Math.min(...ends.map((e) => e[1]))]
        const [bw, bh] = [Math.max(...ends.map((e) => e[0])) - x0, Math.max(...ends.map((e) => e[1])) - y0]
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${bw}" height="${bh}" viewBox="0 0 ${bw} ${bh}"><g transform="matrix(${m.m00} ${m.m10} ${m.m01} ${m.m11} ${-x0} ${-y0})">${pieces.join('')}</g></svg>`
        layers.push({ id, parent, kind: 'image', x: x + x0, y: y + y0, w: bw, h: bh, opacity, clips: false, box: { fill: '#00000000', radius: 0 }, raster: { kind: 'svg', data: svg, w: bw, h: bh } })
      }
    } else {
      const corners = [n.rectangleTopLeftCornerRadius, n.rectangleTopRightCornerRadius, n.rectangleBottomRightCornerRadius, n.rectangleBottomLeftCornerRadius].map((c) => Math.min(c ?? n.cornerRadius ?? 0, w / 2, h / 2))
      const radius = n.type === 'ELLIPSE' ? w / 2 : Math.max(...corners)
      const paint = fills.findLast((f) => f.color || f.stops)
      const picture = fills.findLast((f) => f.image)
      const edge = strokes.findLast((s) => s.color)
      const sides = n.borderStrokeWeightsIndependent ? [n.borderTopWeight, n.borderRightWeight, n.borderBottomWeight, n.borderLeftWeight].map((b) => b ?? 0) : Array(4).fill(n.strokeWeight ?? 0) as number[]
      const framed = edge !== undefined && sides.every((b) => b > 0)
      const lift = (n.effects ?? []).filter((e) => e.type === 'DROP_SHADOW' && e.visible !== false).reduce((s, e) => Math.max(s, e.radius ?? 0), 0)
      const clips = n.frameMaskDisabled === false && n.type === 'FRAME'
      if (top || paint || framed || lift > 0 || picture || clips) {
        const [from, to] = [paint?.stops?.[0].color, paint?.stops?.at(-1)?.color]
        layers.push({
          id, parent, kind: 'box', ...at, opacity, clips,
          box: {
            fill: from ? hexOf(from, paint!.opacity) : paint?.color ? hexOf(paint.color, paint.opacity) : '#00000000',
            ...(from && to ? { fill2: hexOf(to, paint!.opacity), gradAngle: (Math.atan2(paint!.transform!.m01, paint!.transform!.m00) * 180) / Math.PI } : {}),
            radius,
            ...(n.type !== 'ELLIPSE' && corners.some((c) => c !== radius) ? { corners: corners.map((c) => c / radius) as [number, number, number, number] } : {}),
            ...(framed ? { stroke: hexOf(edge.color!, edge.opacity), strokeWidth: sides[0] } : {}),
            ...(lift > 0 ? { elev: Math.min(60, lift) } : {}),
          },
        })
        holder = id
        if (edge && !framed)
          sides.forEach((b, i) => {
            if (b <= 0) return
            const line = [{ ...at, h: b }, { ...at, x: x + w - b, w: b }, { ...at, y: y + h - b, h: b }, { ...at, w: b }][i]
            layers.push({ id: `${id}.edge${i}`, parent: holder, kind: 'box', ...line, opacity, clips: false, box: { fill: hexOf(edge.color!, edge.opacity), radius: 0 } })
          })
        if (picture) {
          const data = fig.images.get(Buffer.from(picture.image!.hash).toString('hex'))
          if (!data) throw new Error(`${n.name}: the file does not hold its picture`)
          const mime = data.readUInt32BE(0) === 0x89504e47 ? 'png' : data.readUInt16BE(0) === 0xffd8 ? 'jpeg' : 'webp'
          layers.push({ id: `${id}.picture`, parent: holder, kind: 'image', ...at, opacity, clips: false, box: { fill: '#00000000', radius }, raster: { kind: 'img', data: `data:image/${mime};base64,${data.toString('base64')}`, w, h } })
        }
      }
    }
    if (n.type === 'BOOLEAN_OPERATION') return
    const next = fig.childrenOf(n, below, props)
    for (const c of next.children) visit(c, x, y, holder, opacity, id, next.overrides, next.props)
  }
  visit(root, 0, 0, null, 1, '', [], new Map())
  return layers
}

function scoutFigma(fig: FigFile, limit: number, named: string[]): Node[] {
  const all = [...fig.nodes.values()].filter((n) => /^(FRAME|SYMBOL|INSTANCE)$/.test(n.type) && n.size && n.visible !== false)
  if (named.length) return named.map((name) => {
    const hit = all.find((n) => n.name === name || key(n.guid) === name)
    if (!hit) throw new Error(`no frame called "${name}" in this file`)
    return hit
  })
  const seen = new Set<string>()
  return all
    .filter((n) => n.size!.x >= 180 && n.size!.x <= 1600 && n.size!.y >= 40 && n.size!.y <= 1200 && !n.name.startsWith('_') && !n.name.startsWith('.'))
    .map((n) => {
      const layers = layersOf(fig, n)
      const words = layers.filter((l) => l.kind === 'text')
      const art = layers.filter((l) => l.kind === 'image').length
      const score = Math.min(words.length, 10) / 10 + Math.min(art, 6) / 6 + (n.size!.x < 1000 ? 0.4 : 0) - (layers.length > 160 ? 0.6 : 0)
      const look = words.length ? words.slice(0, 4).map((l) => l.text!.string).join('|') : n.name
      return { n, score, look, enough: layers.length > 1 }
    })
    .filter((c) => c.enough)
    .sort((a, b) => b.score - a.score)
    .filter((c) => !seen.has(c.look) && !seen.has(c.n.name) && seen.add(c.look) && seen.add(c.n.name))
    .slice(0, limit)
    .map((c) => c.n)
}

export async function ingestFigma(o: { file: string; dir: string; limit: number; frames: string[] }, used = new Set<string>()): Promise<Ingested> {
  const fig = new FigFile(o.file)
  const browser = await launch()
  try {
    const context = await browser.newContext()
    const blank = await context.newPage()
    const desk = new FontDesk([], context, o.dir)
    mkdirSync(join(o.dir, 'pieces'), { recursive: true })
    const pieces: Piece[] = []
    for (const n of scoutFigma(fig, o.limit, o.frames)) {
      const id = materialId(n.name, used)
      const layers = await refine(layersOf(fig, n), desk, blank, o.dir, id)
      const fonts = Object.fromEntries(layers.filter((l) => l.text).map((l) => [l.text!.font, desk.used[l.text!.font]]))
      const piece: Piece = { id, w: n.size!.x, h: n.size!.y, layers, states: {}, fonts }
      writeFileSync(join(o.dir, 'pieces', `${id}.json`), JSON.stringify(piece, null, 1))
      pieces.push(piece)
    }
    return { pieces, notes: [...new Set(desk.notes)] }
  } finally {
    await browser.close()
  }
}

export async function frameProofs(dir: string, frames: Material[]) {
  const proof = mkdtempSync(resolve(dir, '.proof-'))
  try {
    for (const folder of ['pieces', 'assets']) symlinkSync(join('..', folder), join(proof, folder), 'dir')
    const actors = frames.map(({ id, w, h }, i) => ({
      kind: 'piece' as const, id: 'art' + i, source: id, from: i, until: i + 1, props: { scale: 1080 / Math.max(w, h) },
    }))
    const score: Score = {
      header: {
        title: 'Figma', duration: frames.length, fps: 60, seed: 'proof', ground: '#353535', fonts: {}, beats: [],
        character: { arrive: 0.4, bounce: 0, front: 0.5, irregular: 0, mass: 0, phase: 1, ambient: 0 },
        mode: 'montage', density: 1, pieces: frames.map(f => 'pieces/' + f.id + '.json'),
      },
      scenes: [{ name: 'frames', beats: frames.length, plan: { actors, moves: [], drifts: [], cues: [] } }],
    }
    writeFileSync(join(proof, 'score.json'), JSON.stringify(score))
    const stage = await Stage.open(proof, '1:1', 2 / 3)
    try {
      return await stage.page.evaluate(async count => {
        const cells = []
        for (let i = 0; i < count; i++) cells.push(await window.stage.sheet([i + 0.5], 1, 1, false))
        return cells
      }, frames.length)
    } finally {
      await stage.close()
    }
  } finally {
    rmSync(proof, { recursive: true, force: true })
  }
}
