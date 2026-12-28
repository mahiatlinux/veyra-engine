import { curve, ease } from './motion/signals.ts'
import type { Signal } from './motion/track.ts'
import { checkRegion, Group, type Actor, type Common, type Shape, type Text, type Timing, type World } from './world.ts'

export function viewport(w: World, { id, parent, x, y, zoom }: {
  id: string; parent?: Actor; x: number | Signal; y: number | Signal; zoom: number | Signal
}) {
  const frame = w.group({ id, parent, scale: 0 }).add({ scale: zoom })
  const content = w.group({ parent: frame }).add({ x, y }, -1)
  return { frame, content }
}

export function typeIn(line: Text, { at, by, until, color, bias = 1 }: {
  at: number; by: number; until: number; color: string; bias?: number
}) {
  if (!Number.isFinite(until) || until < by) throw new Error('the caret cannot leave before typing ends')
  const w = line.world
  const progress = ease(at, by, bias)
  const count = line.content(at).length
  line.set({ typed: 0 }, 0).add({ typed: t => w.within(null, t, shown => Math.floor(count * progress(shown))) })
  const width = line.fontSize * .07
  return w.shape({ parent: line, w: width, h: line.fontSize * 1.15, fill: color, opacity: 0 })
    .add({ x: t => line.caret(t)[0] + width, y: t => line.caret(t)[1] })
    .set({ opacity: 1 }, at).set({ opacity: 0 }, until)
}

export type BoxStyle = { fill: string; fill2?: string; gradAngle?: number; radius: number; corners?: [number, number, number, number]; stroke?: string; strokeWidth?: number; elev?: number; shade?: string }
export type TextStyle = { string: string; font: string; size: number; color: string; axes?: Record<string, number>; tracking?: number }
export type Layer = {
  id: string
  parent: string | null
  kind: 'box' | 'text' | 'image'
  x: number
  y: number
  w: number
  h: number
  opacity: number
  clips: boolean
  box?: BoxStyle
  text?: TextStyle
  image?: { src: string }
}
export type LayerChange = { id: string; x?: number; y?: number; w?: number; h?: number; opacity?: number; fill?: string; color?: string; radius?: number; string?: string }
export type Piece = { id: string; w: number; h: number; layers: Layer[]; states: Record<string, LayerChange[]>; fonts: Record<string, string> }

export type PlacedPiece = {
  root: Actor
  parts: Group
  part: (id: string) => Actor
  text: (id: string) => Text
  become: (state: string, timing: Timing) => void
}

export const pieceSources = new WeakMap<Actor, string>()

export function reel(w: World, { frames, w: width, h: height, radius = 0, horizontal = false, ...pose }: Common & {
  frames: number | readonly string[]; w: number; h: number; radius?: number; horizontal?: boolean
}) {
  const count = typeof frames === 'number' ? frames : frames.length
  if (!Number.isInteger(count) || count < 1 || ![width, height].every(n => Number.isFinite(n) && n > 0))
    throw new Error('reel needs a positive frame count, width and height')
  const root = w.group(pose)
  const gate = w.shape({ parent: root, w: width, h: height, radius, hidden: true })
  const strip = w.group({ parent: root, clip: gate, uniforms: { index: 0 } })
  const axis = horizontal ? 'x' : 'y'
  const span = horizontal ? 'w' : 'h'
  const cells = Array.from({ length: count }, (_, i) => {
    const box = { parent: strip, w: 0, h: 0 }
    const cell = typeof frames === 'number' ? w.group(box) : w.shape({ ...box, image: frames[i] })
    return cell.add({
      w: t => gate.num('w', t), h: t => gate.num('h', t),
      [axis]: (t: number) => (i - strip.num('index', t)) * gate.num(span, t),
    })
  })
  return { root, gate, strip, cells }
}

export function place(w: World, piece: Piece, o: Record<string, unknown> & { id: string }): PlacedPiece {
  const root = w.group({ w: piece.w, h: piece.h, ...o })
  pieceSources.set(root, piece.id)
  const made = new Map<string, { actor: Actor; layer: Layer; origin: [number, number] }>()
  const frame = { actor: root, layer: { x: 0, y: 0, w: piece.w, h: piece.h, clips: false } }
  for (const l of piece.layers) {
    const holder = l.parent === null ? frame : made.get(l.parent)
    if (!holder) throw new Error(`${piece.id}: layer ${l.id} comes before its parent ${l.parent}`)
    const { actor: parent, layer } = holder
    const origin: [number, number] = [layer.x + layer.w / 2, layer.y + layer.h / 2]
    const common = {
      id: `${o.id}/${l.id}`, parent, opacity: l.opacity,
      x: l.x + l.w / 2 - origin[0], y: l.y + l.h / 2 - origin[1],
      ...(layer.clips ? { clip: parent } : {}),
    }
    let actor: Actor
    if (l.kind === 'text') {
      const { string, font, size, color, tracking = 0, axes } = l.text!
      actor = w.text(string, { ...common, font, size, color, tracking, align: 'left', x: common.x - l.w / 2, ...axes })
    } else {
      const { fill2, ...box } = l.box ?? { fill: '#00000000', radius: 0 }
      actor = w.shape({ ...common, w: l.w, h: l.h, ...box, ...(fill2 ? { fill2, gradMix: 1 } : {}), ...(l.image ? { image: l.image.src } : {}) })
    }
    made.set(l.id, { actor, layer: l, origin })
  }
  const lookup = (id: string) => {
    const entry = made.get(id)
    if (!entry) throw new Error(`${piece.id} has no layer "${id}"; it has ${[...made.keys()].join(', ')}`)
    return entry
  }
  return {
    root,
    parts: new Group(w, Array.from(made.values(), entry => entry.actor)),
    part: id => lookup(id).actor,
    text: (id) => {
      const a = lookup(id).actor
      if (a.kind !== 'text') throw new Error(`${piece.id}/${id} is not text`)
      return a as Text
    },
    become: (state, timing) => {
      const changes = piece.states[state]
      if (!changes) throw new Error(`${piece.id} has no state "${state}"; it has ${Object.keys(piece.states).join(', ')}`)
      for (const { id, string, x, y, w: width, h, ...look } of changes) {
        const { actor: a, layer: l, origin } = lookup(id)
        const targets: Record<string, number | string> = look
        if (x !== undefined) targets.x = x + (l.kind === 'text' ? 0 : (width ?? l.w) / 2) - origin[0]
        if (y !== undefined) targets.y = y + (h ?? l.h) / 2 - origin[1]
        if (l.kind !== 'text' && width !== undefined) targets.w = width
        if (l.kind !== 'text' && h !== undefined) targets.h = h
        if (Object.keys(targets).length) a.to(targets, timing)
        if (string !== undefined) {
          const when = (typeof timing.at === 'number' ? timing.at : timing.by) as number
          ;(a as Text).say(when, string)
        }
      }
    },
  }
}

export type TakeStep = { step: string; from: number; to: number; hits: number[] }
export type Take = { id: string; path: string; w: number; h: number; sharp: number; kind: 'png' | 'jpg'; shots: number[]; pointer: [number, number, number][] | null; steps: TakeStep[] }
export type Takes = Record<string, Take>

type Region = [number, number, number, number]

export type PlayedTake = {
  root: Actor
  screen: Shape
  crop: (part: Region, timing: Timing) => void
  pointer: (t: number) => [number, number]
  pressed: (t: number) => boolean
  when: (frame: number) => number
}

type Anchor = [filmSeconds: number, sourceSeconds: number]

function sourceClock(take: Take, points: Anchor[]) {
  if (!Array.isArray(points) || points.length < 2) throw new Error(`${take.id}: timeMap needs at least two pairs of film and source seconds`)
  for (const [i, point] of points.entries()) {
    if (!Array.isArray(point) || point.length !== 2) throw new Error(`${take.id}: invalid timeMap pair ${i}`)
    if (point[1] < 0 || point[1] > take.shots.length / 60) throw new Error(`${take.id}: source time ${point[1]} is outside the take`)
  }
  const time = curve(...points)
  return (t: number) => time(t) * 60
}

export function play(w: World, take: Take, o: Common & { id: string; part?: Region; radius?: number; timeMap?: Anchor[] }): PlayedTake {
  const { id, part = [0, 0, take.w, take.h], radius = 0, timeMap, ...rest } = o
  const middle = (region: Region): [number, number] => {
    checkRegion(region, id)
    const [x, y, pw, ph] = region
    if (x + pw > take.w || y + ph > take.h) throw new Error(`${id}: part ${x}, ${y}, ${pw}, ${ph} is not inside the ${take.w} x ${take.h} window of ${take.id}`)
    return [x + pw / 2, y + ph / 2]
  }
  const [cx, cy] = middle(part)
  const root = w.group({ id, ...rest })
  const screen = w.shape({ id: `${id}/screen`, parent: root, w: part[2], h: part[3], radius, cropX: cx, cropY: cy, image: take.path, take })
  if (timeMap !== undefined) {
    const source = sourceClock(take, timeMap)
    screen.add({ frame: t => w.within(null, t, source) })
  }
  const last = take.shots.length - 1
  const frame = (t: number) => Math.max(0, Math.min(last, screen.num('frame', t)))
  const track = () => {
    if (!take.pointer) throw new Error(`${take.id} was not recorded here, so its pointer is in the picture and nowhere else`)
    return take.pointer
  }
  return {
    root,
    screen,
    crop: (to, timing) => {
      const [x, y] = middle(to)
      screen.to({ x: x - cx, y: y - cy, w: to[2], h: to[3], cropX: x, cropY: y }, timing)
    },
    pointer: (t) => {
      const points = track()
      const f = frame(t)
      const [a, b] = [points[Math.floor(f)], points[Math.ceil(f)]]
      const u = f - Math.floor(f)
      return [a[0] + (b[0] - a[0]) * u - cx, a[1] + (b[1] - a[1]) * u - cy]
    },
    pressed: (t) => track()[Math.round(frame(t))][2] === 1,
    when: (wanted) => {
      let from = 0
      let previous = frame(from)
      if (Math.abs(previous - wanted) < 1e-8) return 0
      const knots = timeMap === undefined ? [] : timeMap.map(([t]) => t).filter(t => t > 0 && t < w.spec.duration)
      let knot = 0
      for (let i = 1; from < w.spec.duration;) {
        const limit = Math.min(w.spec.duration, i / 240)
        let to = knot < knots.length && knots[knot] <= limit ? knots[knot++] : limit
        if (to === limit) i++
        const now = frame(to)
        if (Math.abs(now - wanted) < 1e-8) return to
        if ((previous - wanted) * (now - wanted) < 0) {
          while (to - from > 1e-7) {
            const mid = (from + to) / 2
            if ((frame(mid) - wanted) * (previous - wanted) > 0) from = mid
            else to = mid
          }
          return to
        }
        previous = now
        from = to
      }
      throw new Error(`${id} never reaches frame ${wanted} of ${take.id}; move its frame first, then ask`)
    },
  }
}
