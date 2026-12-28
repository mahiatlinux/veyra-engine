import source from 'film:source'
import RAPIER from '@dimforge/rapier3d-compat'
import { CAMERA_FAR, CAMERA_NEAR, Overview, Shape, Solid, Text, World, type Actor, type Format } from './world.ts'
import { Typeface } from './type.ts'
import { Compositor, type Picture } from './render/compositor.ts'
import { anisotropy } from './render/gl.ts'
import { SolidRoom } from './render/solids.ts'
import type { Cast, Film } from './film.ts'
import { pieceSources, type Piece, type Take, type Takes } from './ui.ts'
import type { Music } from './motion/rhythm.ts'
import { changed } from './motion/track.ts'
import { pixelSwatches } from './motion/color.ts'
import { heardFrom, survey } from './survey.ts'

type Setup = { format: Format; scale: number }
type Grid = { beats: number[]; downbeats: number[] } & Partial<Music>

const film = source as Film
const { header } = film

async function grab(path: string): Promise<Response> {
  const r = await fetch(path)
  if (!r.ok) throw new Error(`cannot load ${path}: ${r.status}`)
  return r
}

async function loadFaces(cast: Cast): Promise<Map<string, Typeface>> {
  const wanted = { ...header.fonts }
  for (const piece of Object.values(cast)) Object.assign(wanted, piece.fonts)
  const faces = await Promise.all(
    Object.entries(wanted).map(async ([name, id]): Promise<[string, Typeface]> => {
      const path = id.startsWith('./') ? `/film/${id.slice(2)}` : `/fonts/${id}.ttf`
      return [name, new Typeface(name, await (await grab(path)).arrayBuffer())]
    }),
  )
  return new Map(faces)
}

async function loadPicture(gl: WebGL2RenderingContext, path: string): Promise<Picture> {
  const image = await createImageBitmap(await (await grab(path)).blob(), { premultiplyAlpha: 'premultiply' })
  const limit = gl.getParameter(gl.MAX_TEXTURE_SIZE)
  if (image.width > limit || image.height > limit) {
    const size = `${image.width} x ${image.height}`
    image.close()
    throw new Error(`${path} is ${size}, beyond the ${limit}px texture limit. Capture a tighter region.`)
  }
  const tex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  anisotropy(gl, gl.TEXTURE_2D)
  const { width, height } = image
  image.close()
  return { tex, w: width, h: height }
}

async function open({ format, scale }: Setup) {
  await RAPIER.init()
  const pieces = await Promise.all((header.pieces ?? []).map(async (p) => (await grab(`/film/${p}`)).json() as Promise<Piece>))
  const cast: Cast = Object.fromEntries(pieces.map((p) => [p.id, p]))
  const takes: Takes = Object.fromEntries(await Promise.all((header.takes ?? []).map(async (path): Promise<[string, Take]> => {
    const take = { ...(await (await grab(`/film/${path}/take.json`)).json()), path } as Take
    return [take.id, take]
  })))
  const faces = await loadFaces(cast)
  const grid: Grid = header.grid ? await (await grab(`/film/${header.grid}`)).json() : { beats: [], downbeats: [] }
  const music = grid.hits && grid.bars ? { hits: grid.hits, bars: grid.bars } : undefined
  const world = new World({ beats: grid.beats, downbeats: grid.downbeats, music, duration: header.duration, fps: header.fps, seed: header.seed, format, character: header.character, ground: header.ground }, faces)
  film.build(world, cast, takes)
  changed()
  world.drafting = false

  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, preserveDrawingBuffer: true })
  if (!gl) throw new Error('no WebGL2 in this browser')
  const files: Record<string, string> = { ...header.images }
  const screens: Shape[] = []
  for (const a of world.actors) {
    if (!(a instanceof Shape)) continue
    if (a.take) screens.push(a)
    else if (a.image && !(a.image in files)) files[a.image] = a.image
  }
  const textures = new Map<string, Promise<Picture>>()
  for (const path of new Set(Object.values(files))) textures.set(path, loadPicture(gl, `/film/${path}`))
  const pictures = new Map(await Promise.all(Object.entries(files).map(async ([name, path]): Promise<[string, Picture]> => [name, await textures.get(path)!])))
  const [w, h] = world.frame.map((v) => Math.round((v * scale) / 4) * 4)
  canvas.width = w
  canvas.height = h
  const solids = world.actors.some((a) => a instanceof Solid) ? new SolidRoom(gl, world, w, h, pictures) : null
  const compositor = new Compositor(gl, world, scale, pictures, solids, header.cuts)
  return { world, compositor, gl, pictures, screens }
}

async function ready(frame: number): Promise<void> {
  const { world, gl, pictures, screens } = stage
  if (!screens.length) return
  const wanted = new Map<string, string>()
  const t = frame / world.spec.fps
  for (const a of screens) {
    const k = a.shot(t)
    wanted.set(`${a.image}#${k}`, `/film/${a.image}/${String(k).padStart(4, '0')}.${a.take!.kind}`)
  }
  for (const [key, picture] of pictures) {
    if (!key.includes('#') || wanted.has(key)) continue
    gl.deleteTexture(picture.tex)
    pictures.delete(key)
  }
  await Promise.all([...wanted].filter(([key]) => !pictures.has(key)).map(async ([key, path]) => pictures.set(key, await loadPicture(gl, path))))
}

let stage: Awaited<ReturnType<typeof open>>

function chart(pen: OffscreenCanvasRenderingContext2D, overview: Overview, t: number, x: number, y: number, scale: number): void {
  const line = (points: [number, number, number][], closed: boolean) => {
    const path = new Path2D()
    for (const p of points) {
      const [px, py] = overview.seen(p, t)
      path.lineTo(x + px * scale, y + py * scale)
    }
    if (closed) path.closePath()
    return path
  }
  const stroke = (path: Path2D, colour: string, width: number) => {
    pen.lineWidth = width
    pen.strokeStyle = colour
    pen.stroke(path)
  }
  stroke(line(overview.trail, false), '#f0f8', 2)
  const frame = line(overview.window(t), true)
  stroke(frame, '#000', 5)
  stroke(frame, '#f0f', 2)
}

const api = {
  async open(setup: Setup) {
    stage = await open(setup)
    const debug = stage.gl.getExtension('WEBGL_debug_renderer_info')!
    return { width: stage.compositor.width, height: stage.compositor.height, header, cues: stage.world.cues.map(({ sound, rate }) => ({ sound, rate })), renderer: stage.gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) as string }
  },
  async stream(from: number, to: number, samples: number) {
    const socket = new WebSocket(`ws://${location.host}/${from}`)
    await new Promise<void>((done, fail) => {
      socket.onopen = () => done()
      socket.onerror = () => fail(new Error('cannot open frame stream'))
    })
    const { compositor } = stage
    const frame = new Uint8Array(compositor.width * compositor.height * 1.5)
    const closed = new Promise<CloseEvent>((done) => { socket.onclose = done })
    for (let f = from; f < to; f++) {
      await ready(f)
      compositor.render(f, samples)
      compositor.planar(frame)
      if (stage.gl.isContextLost()) throw new Error(`Lost the graphics context rendering frame ${f}`)
      socket.send(frame)
    }
    const status = await closed
    if (status.code !== 1000) throw new Error(`lost frame stream at ${from}`)
  },
  async activity() {
    const { compositor, world } = stage
    const { duration, fps } = world.spec
    const area = compositor.width * compositor.height
    let before: Uint8ClampedArray | undefined
    const values: number[] = []
    const edges: number[] = []
    for (let i = 0; i < duration * 10; i++) {
      const frame = Math.round(i * fps / 10)
      await ready(frame)
      compositor.render(frame, 1)
      const pixels = compositor.colour().data
      let detail = 0
      const { width, height } = compositor
      for (let y = 1; y < height; y += 3) {
        for (let x = 1; x < width; x += 3) {
          if (x > width * .18 && x < width * .82 && y > height * .18 && y < height * .82) continue
          const k = (y * width + x) * 4
          const j = k - (x % 2 ? 4 : width * 4)
          if (Math.abs(pixels[k] - pixels[j]) + Math.abs(pixels[k+1] - pixels[j+1]) + Math.abs(pixels[k+2] - pixels[j+2]) > 54) detail++
        }
      }
      edges.push(9 * detail / area)
      if (before) {
        let changed = 0
        for (let k = 0; k < pixels.length; k += 4) {
          const d = Math.abs(pixels[k] - before[k]) + Math.abs(pixels[k+1] - before[k+1]) + Math.abs(pixels[k+2] - before[k+2])
          if (d > 72) changed++
        }
        values.push(changed / area)
      }
      before = pixels
    }
    return { values, edges }
  },
  async changes(samples: number): Promise<number[]> {
    const { compositor, world } = stage
    const size = compositor.width * compositor.height
    const frame = new Uint8Array(size * 1.5)
    const before = new Uint8Array(size)
    const changes: number[] = []
    for (let f = 0; f < Math.round(world.spec.duration * world.spec.fps); f++) {
      await ready(f)
      compositor.render(f, samples)
      compositor.planar(frame)
      let sum = 0
      for (let i = 0; i < size; i++) sum += Math.abs(frame[i] - before[i])
      changes.push(f ? sum / size : 0)
      before.set(frame.subarray(0, size))
    }
    return changes
  },
  async sheet(times: number[], columns: number, samples: number, above: boolean, palettes?: string[]): Promise<string> {
    const { compositor, world } = stage
    const overview = above ? new Overview(world) : null
    if (overview) compositor.camera = overview
    const { width: w, height: h } = compositor
    const gap = times.length > 1 ? 6 : 0
    const rows = Math.ceil(times.length / columns)
    const canvas = new OffscreenCanvas(columns * (w + gap) - gap, rows * (h + gap) - gap)
    const pen = canvas.getContext('2d')!
    const { fps, cuts = [] } = header
    for (const [i, requested] of times.entries()) {
      let frame = Math.round(requested * fps)
      const nearest = frame / fps
      if (cuts.some(cut => (requested < cut) !== (nearest < cut))) frame += Math.sign(requested - nearest)
      const t = frame / fps
      await ready(frame)
      compositor.render(frame, samples)
      const image = compositor.colour()
      if (palettes) palettes.push(t.toFixed(2) + 's ' + pixelSwatches(image.data).slice(0, 3).join(' '))
      const [x, y] = [(i % columns) * (w + gap), Math.floor(i / columns) * (h + gap)]
      pen.putImageData(image, x, y)
      if (overview) chart(pen, overview, t, x, y, w / world.frame[0])
      if (times.length > 1) {
        pen.font = '16px monospace'
        pen.fillStyle = '#000a'
        pen.fillRect(x, y, 62, 20)
        pen.fillStyle = '#fff'
        pen.fillText(t.toFixed(3), x + 4, y + 15)
      }
    }
    const blob = await canvas.convertToBlob({ type: 'image/png' })
    return await new Promise((done) => {
      const reader = new FileReader()
      reader.onload = () => done((reader.result as string).split(',')[1])
      reader.readAsDataURL(blob)
    })
  },
  sound: () => heardFrom(stage.world, header.duration),
  survey: () => survey(stage.world, header, stage.pictures),
  look(t: number) {
    const { world } = stage
    const c = world.camera
    const round = (v: number) => Math.round(v * 100) / 100
    const artwork = (face: Actor | string | null): string[] => {
      if (typeof face === 'string') return [face]
      if (!face || face.num('opacity', t) <= 0.02) return []
      const piece = pieceSources.get(face)
      if (piece) return [piece]
      const images = face instanceof Shape && face.image && face.num('img', t) > 0.02 ? [face.image] : []
      return images.concat(face.children.flatMap(artwork))
    }
    const seen = world.actors.filter((a) => !a.hidden && a.num('opacity', t) > 0.02).map((a) => {
      const corners = world.corners(a, t)
      const [xs, ys] = [corners.map((p) => p[0]), corners.map((p) => p[1])]
      const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(Math.round)
      if (box.some((v) => !Number.isFinite(v))) throw new Error(`${a.id} is nowhere at ${t.toFixed(2)} s: its position is not a number`)
      const [w, h] = a.size(t)
      const front = (xs[1] - xs[0]) * (ys[3] - ys[0]) > (ys[1] - ys[0]) * (xs[3] - xs[0])
      return {
        id: a.id, kind: a.kind, ...(a.parent ? { parent: a.parent.id } : {}),
        ...(a instanceof Text ? { words: a.content(t).slice(0, Math.ceil(a.num('typed', t))) } : {}),
        ...(a instanceof Shape && a.image && a.num('img', t) > 0.02 ? { image: a.image, shot: a.take ? a.shot(t) : null } : {}),
        ...(a instanceof Solid ? { artwork: artwork(front ? a.front : a.back) } : {}),
        inFront: corners.every(p => p[2] > CAMERA_NEAR && p[2] < CAMERA_FAR),
        angle: round(Math.atan2(ys[1] - ys[0], xs[1] - xs[0]) * 180 / Math.PI),
        edge: round(Math.hypot(ys[1] - ys[0], xs[1] - xs[0])),
        x: round(a.num('x', t)), y: round(a.num('y', t)), w: Math.round(w), h: Math.round(h), scale: round(a.num('scale', t)), opacity: round(a.num('opacity', t)), order: a.num('order', t), box,
      }
    })
    return { camera: { x: round(c.num('x', t)), y: round(c.num('y', t)), zoom: round(c.num('zoom', t)) }, seen }
  },
}

declare global {
  interface Window {
    stage: typeof api
  }
}
window.stage = api
