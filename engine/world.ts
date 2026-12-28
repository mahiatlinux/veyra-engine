import { ColorTrack, Live, Track, live, type Mode, type Signal } from './motion/track.ts'
import { landingTime, type Response } from './motion/spring.ts'
import { curve, ease, hash } from './motion/signals.ts'
import { Clock } from './motion/clock.ts'
import { drops, strongest, type Hit, type Music } from './motion/rhythm.ts'
import { apply, blend, identity, invert, multiply, pose, type Mat, type Vec3 } from './motion/matrix.ts'
import { flow, type Align, type Axes, type Layout, type Typeface } from './type.ts'
import type { Rgba } from './motion/color.ts'
import { inkOf, MAX_POINTS, roundedOutline } from './path.ts'
import { Room, type Bulk } from './motion/physics.ts'
import type { Take } from './ui.ts'
import type { Contact } from './pointer.ts'

export type Seat = { i: number; n: number; u: number; x: number; y: number; w: number; h: number; word: number; line: number; char: string }

export type Element = Seat & {
  part: Part
  rnd: (salt?: number | string) => number
  dist: (target: Part | [number, number], t?: number) => number
}

export type Value = number | Live | ((e: Element) => number | Live)
export type Field = number | ((t: number, e: Element) => number)
type Step = number | ((e: Element) => number)
type Glide<K extends string> = { at: Step; by: Step; bias?: Step; arc?: Partial<Record<NoInfer<K>, Step>> }
export type Paint = string | ((e: Element) => string)
export type Targets = Record<string, Value | Paint>

export type Timing = {
  at?: Value
  by?: Value
  time?: Value
  bounce?: Value
  front?: Value
}

export type Character = {
  arrive: number
  bounce: number
  front: number
  irregular: number
  mass: number
  phase: number
  ambient: number
}

const COLORS = new Set(['fill', 'fill2', 'stroke', 'shade', 'color', 'duoA', 'duoB', 'ground', 'tint', 'emissive'])
const SETTLING = new Set(['opacity', 'gradMix', 'img', 'duo', 'gray', 'invert', 'matte', 'elev', 'grain', 'bloom', 'vignette', 'fringe', 'exposure', 'saturation', 'contrast'])
const PACE: Record<string, number> = { opacity: 0.5, blur: 0.8, rx: 1.15, ry: 1.15, rz: 1.1, scale: 1.05, tracking: 1.2 }

const POSE = { x: 0, y: 0, z: 0, scale: 1, sx: 1, sy: 1, rx: 0, ry: 0, rz: 0, opacity: 1, blur: 0, loose: 0 }
const FREE = { ax: 0.5, ay: 0.5, free: 0, wx: 0, wy: 0, wz: 0, wscale: 1, wrx: 0, wry: 0, wrz: 0, order: 0, lit: 0, casts: 0 }
const BOX = {
  w: 100, h: 100, radius: 0, smooth: 0.6, fill: '#ffffff', fill2: '#ffffff', gradMix: 0, gradAngle: 90, gradFrom: 0, gradTo: 1, gradRound: 0,
  stroke: '#000000', strokeWidth: 0, trimFrom: 0, trimTo: 1, elev: 0, shade: '#0b1020',
  img: 0, imgX: 0.5, imgY: 0.5, imgZoom: 1, frame: 0, cropX: 0, cropY: 0, gray: 0, contrast: 1, bright: 0, invert: 0, duo: 0, duoA: '#000000', duoB: '#ffffff', mosaic: 0, catches: 0, mirrors: 0,
}
const TYPE = { color: '#000000', tracking: 0, typed: Infinity }
const SOLID = { color: '#ffffff', metal: 0, rough: 0.4, coat: 0, emissive: '#000000', glow: 0 }
const LENS = {
  x: 0, y: 0, z: 0, zoom: 1, rx: 0, ry: 0, rz: 0, fov: 28, focus: 0, aperture: 0, shutter: 0.5, shutterBoost: 0, ground: '#ffffff',
  exposure: 0, contrast: 1, saturation: 1, grain: 0.02, bloom: 0, bloomFrom: 0.8, vignette: 0, fringe: 0,
}

export abstract class Part {
  readonly id: string
  readonly rests: Record<string, number | string>
  readonly world: World
  seat: Seat
  readonly clock: Clock | null
  hold: { matrix(t: number): Mat } | null = null
  private readonly tracks = new Map<string, Track | ColorTrack>()

  constructor(world: World, id: string, rests: Record<string, number | string>, seat: Seat, clock: Clock | null) {
    this.world = world
    this.clock = clock
    this.id = id
    this.rests = rests
    this.seat = seat
  }

  track(name: string): Track {
    const t = this.open(name)
    if (t instanceof ColorTrack) throw new Error(`${this.id}.${name} is a colour, not a number`)
    return t
  }

  open(name: string): Track | ColorTrack {
    const known = this.tracks.get(name)
    if (known) return known
    if (!(name in this.rests)) throw new Error(`${this.id} has no property "${name}"; it has ${Object.keys(this.rests).join(', ')}`)
    const rest = this.rests[name]
    const made = typeof rest === 'string' ? new ColorTrack(`${this.id}.${name}`, rest) : new Track(`${this.id}.${name}`, rest)
    this.tracks.set(name, made)
    return made
  }

  moved(name: string): boolean {
    return this.tracks.has(name)
  }

  opened(): IterableIterator<string> {
    return this.tracks.keys()
  }

  protected own<T>(t: number, read: (own: number) => T): T {
    return this.world.within(this.clock, t, read)
  }

  protected loosened(own: Mat, t: number): Mat {
    const loose = this.num('loose', t)
    if (loose === 0) return own
    if (!this.hold) throw new Error(`${this.id} is loose but was never dropped into a room`)
    return blend(own, this.hold.matrix(t), loose)
  }

  num(name: string, t: number): number {
    const track = this.tracks.get(name)
    return track ? this.own(t, (own) => (track as Track).at(own)) : (this.rests[name] as number)
  }

  col(name: string, t: number): Rgba {
    const track = this.open(name) as ColorTrack
    return this.own(t, (own) => track.at(own))
  }

  vel(name: string, t: number): number {
    return (this.num(name, t + 0.002) - this.num(name, t - 0.002)) / 0.004
  }

  to(targets: Targets, timing: Timing = {}): this {
    new Group(this.world, [this]).to(targets, timing)
    return this
  }

  set(targets: Targets, at: number): this {
    new Group(this.world, [this]).set(targets, at)
    return this
  }

  kick(velocities: Record<string, Value>, at: Value): this {
    new Group(this.world, [this]).kick(velocities, at)
    return this
  }

  add(signals: Record<string, Field>, weight: Field = 1, mode: Mode = 'add'): this {
    new Group(this.world, [this]).add(signals, weight, mode)
    return this
  }

  glide<K extends string>(targets: Record<K, Value>, timing: Glide<K>): this {
    new Group(this.world, [this]).glide(targets, timing)
    return this
  }

  abstract matrix(t: number): Mat
  abstract size(t: number): [number, number]
  abstract bulk(t: number): Bulk

  place(t: number): Vec3 {
    const m = this.matrix(t)
    return [m[12], m[13], m[14]]
  }
}

export class Group {
  readonly world: World
  readonly parts: Part[]

  constructor(world: World, parts: Part[]) {
    this.world = world
    this.parts = parts
  }

  get length(): number {
    return this.parts.length
  }

  filter(keep: (e: Element) => boolean): Group {
    return new Group(this.world, this.elements().filter(keep).map((e) => e.part))
  }

  sort(rank: (e: Element) => number): Group {
    return new Group(this.world, this.elements().map((e) => ({ e, r: rank(e) })).sort((a, b) => a.r - b.r).map((k) => k.e.part))
  }

  elements(): Element[] {
    const n = this.parts.length
    return this.parts.map((part, i) => ({
      ...part.seat,
      i,
      n,
      u: n > 1 ? i / (n - 1) : 0,
      part,
      rnd: (salt = 0) => hash(this.world.spec.seed, part.id, salt) * 2 - 1,
      dist: (target, t = 0) => {
        const [x, y] = part.place(t)
        const [tx, ty] = Array.isArray(target) ? target : target.place(t)
        return Math.hypot(x - tx, y - ty)
      },
    }))
  }

  private moment(at: Value, e: Element): number {
    const shown = resolve(at, e) as number
    return e.part.clock ? e.part.clock.at(shown) : shown
  }

  private response(e: Element, name: string, timing: Timing, loose: number): Response {
    const c = this.world.spec.character
    const pick = (v: Value | undefined, rest: number) => (v === undefined ? rest : resolve(v, e) as number)
    const [w, h] = e.part.size(0)
    const mass = 1 + c.mass * Math.max(-0.5, Math.min(1, Math.log10(Math.max(1, Math.sqrt(w * h)) / 220)))
    const time = pick(timing.time, c.arrive * mass) * (1 + loose) * (1 + ((PACE[name] ?? 1) - 1) * c.phase)
    const rigid = SETTLING.has(name) || COLORS.has(name)
    const bounce = pick(timing.bounce, c.bounce)
    return { time, bounce: rigid ? Math.min(0, bounce) : bounce, front: pick(timing.front, c.front) }
  }

  to(targets: Targets, timing: Timing = {}): this {
    if ((timing.at === undefined) === (timing.by === undefined)) throw new Error('give a target exactly one of "at" (when it starts) or "by" (when it has landed)')
    for (const e of this.elements()) {
      const loose = this.parts.length > 1 ? this.world.spec.character.irregular * e.rnd('time') : 0
      for (const [name, raw] of Object.entries(targets)) {
        const track = e.part.open(name)
        const response = this.response(e, name, timing, loose)
        const own = this.moment((timing.at ?? timing.by)!, e)
        const start = timing.at !== undefined ? own : own - landingTime(response)
        if (track instanceof ColorTrack) track.to(start, typeof raw === 'function' ? (raw(e) as string) : (raw as string), response)
        else track.to(start, resolve(raw as Value, e), response)
      }
    }
    return this
  }

  glide<K extends string>(targets: Record<K, Value>, { at, by, bias = 1, arc = {} }: Glide<K>): this {
    for (const key of Object.keys(arc))
      if (!Object.hasOwn(targets, key)) throw new Error(`arc needs a gliding property, got ${key}`)
    for (const e of this.elements()) {
      const start = this.moment(at, e)
      const time = ease(start, this.moment(by, e), resolve(bias, e) as number)
      const progress = (t: number) => ({ x: time(t), v: time.speed(t) })
      for (const key of Object.keys(targets) as K[]) {
        const amount = arc[key]
        const offset = amount === undefined ? 0 : resolve(amount, e) as number
        if (!Number.isFinite(offset)) throw new Error(`${e.part.id}.${key} needs a finite arc`)
        e.part.track(key).travel(start, resolve(targets[key], e), progress, offset)
      }
    }
    return this
  }

  set(targets: Targets, at: Value): this {
    for (const e of this.elements())
      for (const [name, raw] of Object.entries(targets)) {
        const track = e.part.open(name)
        const t = this.moment(at, e)
        if (track instanceof ColorTrack) track.set(t, typeof raw === 'function' ? (raw(e) as string) : (raw as string))
        else track.set(t, resolve(raw as Value, e) as number)
      }
    return this
  }

  kick(velocities: Record<string, Value>, at: Value): this {
    for (const e of this.elements())
      for (const [name, raw] of Object.entries(velocities)) e.part.track(name).kick(this.moment(at, e), resolve(raw, e) as number, this.response(e, name, {}, 0))
    return this
  }

  stagger(delay: Step, signals: Record<string, (t: number, e: Element) => number>): this {
    for (const e of this.elements()) {
      const offset = typeof delay === 'number' ? delay * e.i : delay(e)
      if (!Number.isFinite(offset)) throw new Error(`${e.part.id} needs a finite stagger delay`)
      for (const [name, field] of Object.entries(signals))
        e.part.track(name).add(t => field(t - offset, e), () => 1, 'add')
    }
    return this
  }

  add(signals: Record<string, Field>, weight: Field = 1, mode: Mode = 'add'): this {
    for (const e of this.elements()) {
      const w = typeof weight === 'number' ? () => weight : (t: number) => weight(t, e)
      for (const [name, field] of Object.entries(signals)) e.part.track(name).add(typeof field === 'number' ? () => field : t => field(t, e), w, mode)
    }
    return this
  }
}

function resolve(v: Value, e: Element): number | Live {
  return typeof v === 'function' ? v(e) : v
}

const ORIGIN: Seat = { i: 0, n: 1, u: 0, x: 0, y: 0, w: 0, h: 0, word: 0, line: 0, char: '' }

export type Blend = 'normal' | 'add' | 'multiply' | 'screen' | 'difference' | 'exclusion' | 'overlay'
export type Common = { clock?: Clock; parent?: Actor | Glyph; clip?: Actor; matte?: Actor; matteMode?: 'alpha' | 'luma' | 'inverse'; blend?: Blend; isolate?: boolean; treat?: string; hidden?: boolean; uniforms?: Record<string, number> } & Record<string, unknown>

const COMMON = new Set(['clock', 'parent', 'clip', 'matte', 'matteMode', 'blend', 'isolate', 'treat', 'hidden', 'uniforms'])

export abstract class Actor extends Part {
  abstract readonly kind: 'group' | 'shape' | 'text' | 'solid'
  readonly children: Actor[] = []
  readonly parent: Actor | null
  private readonly mount: Pick<Part, 'matrix'> | null
  readonly clip: Actor | null
  readonly matte: Actor | null
  readonly matteMode: 'alpha' | 'luma' | 'inverse'
  readonly blend: Blend
  readonly isolate: boolean
  readonly treat: string | null
  readonly hidden: boolean
  readonly uniforms: string[]
  private cached: { t: number; reading: Clock | null; m: Mat } | null = null

  constructor(world: World, id: string, rests: Record<string, number | string>, o: Common, own: string[], mount: Pick<Part, 'matrix'> | null = null) {
    const uniforms = o.uniforms ?? {}
    const all: Record<string, number | string> = { ...POSE, ...FREE, ...rests, ...uniforms }
    for (const [k, v] of Object.entries(o)) {
      if (COMMON.has(k) || own.includes(k)) continue
      if (!(k in all)) throw new Error(`${id}: unknown option "${k}"; it takes ${[...Object.keys(all), ...own, ...COMMON].join(', ')}`)
      if (typeof v !== typeof all[k]) throw new Error(`${id}.${k} must be a ${typeof all[k]}, got ${JSON.stringify(v)}`)
      all[k] = v as number | string
    }
    super(world, id, all, { ...ORIGIN, x: all.x as number, y: all.y as number }, o.clock ?? o.parent?.clock ?? world.time)
    this.mount = o.parent === undefined ? mount : o.parent
    this.parent = o.parent === undefined ? null : o.parent instanceof Glyph ? o.parent.owner : o.parent
    this.clip = o.clip ?? null
    this.matte = o.matte ?? null
    this.matteMode = o.matteMode ?? 'alpha'
    this.blend = o.blend ?? 'normal'
    this.treat = o.treat ?? null
    this.isolate = o.isolate ?? (this.treat !== null || this.matte !== null)
    this.hidden = o.hidden ?? false
    this.uniforms = Object.keys(uniforms)
    if (this.parent) this.parent.children.push(this)
    world.enrol(this)
  }

  matrix(t: number): Mat {
    if (this.cached && this.cached.t === t && this.cached.reading === this.world.reading && !this.world.drafting) return this.cached.m
    const n = (k: string) => this.num(k, t)
    const s = n('scale')
    let m = pose(n('x'), n('y'), n('z'), n('rx'), n('ry'), n('rz'), s * n('sx'), s * n('sy'), s)
    if (this.mount) m = multiply(this.mount.matrix(t), m)
    const free = n('free')
    if (free !== 0) {
      const ws = n('wscale')
      m = blend(m, pose(n('wx'), n('wy'), n('wz'), n('wrx'), n('wry'), n('wrz'), ws, ws, ws), free)
    }
    m = this.loosened(m, t)
    this.cached = { t, reading: this.world.reading, m }
    return m
  }

  reach(target: Part, { at, by, until = by, offset = [0, 0], bias, arc }: {
    at: number; by: number; until?: number; offset?: readonly [number, number]; bias?: number
    arc?: Partial<Record<'x' | 'y' | 'z', number>>
  }): this {
    if (this.world !== target.world || this === target) throw new Error('reach needs a different target in the same world')
    if (!Number.isFinite(until) || until < by || offset.length !== 2 || !offset.every(Number.isFinite))
      throw new Error('reach needs a release at or after arrival and a finite offset [x,y]')
    const start = this.clock ? this.clock.at(by) : by
    const end = this.clock ? this.clock.at(until) : until
    const point = (t: number) => {
      const sample = Math.min(end, Math.max(start, t))
      const [x, y, z] = apply(target.matrix(sample), offset[0], offset[1], 0)
      return this.mount ? apply(invert(this.mount.matrix(sample)), x, y, z) : [x, y, z]
    }
    return this.glide({ x: live(t => point(t)[0]), y: live(t => point(t)[1]), z: live(t => point(t)[2]) }, { at, by, bias, arc })
  }

  family(): Group {
    const all: Actor[] = []
    const walk = (a: Actor) => {
      for (const c of a.children) {
        all.push(c)
        walk(c)
      }
    }
    walk(this)
    return new Group(this.world, all)
  }
}

export class Cluster extends Actor {
  readonly kind = 'group'
  constructor(world: World, id: string, o: Common, mount: Pick<Part, 'matrix'> | null = null) {
    super(world, id, { w: 0, h: 0, melt: 0 }, o, [], mount)
  }

  bulk(): Bulk {
    throw new Error(`${this.id} is a group and has no body of its own; drop or harden what is in it`)
  }
  size(t: number): [number, number] {
    return [this.num('w', t), this.num('h', t)]
  }
}

export type Contours = [number, number][][]

export function checkRegion(r: unknown, id: string): asserts r is readonly [number, number, number, number] {
  if (!Array.isArray(r) || r.length !== 4 || ![...r].every(Number.isFinite) || r[0] < 0 || r[1] < 0 || r[2] <= 0 || r[3] <= 0)
    throw new Error(`${id}: region needs [x, y, width, height] with nonnegative coordinates and positive dimensions`)
}

export class Shape extends Actor {
  readonly kind = 'shape'
  readonly image: string | null
  readonly region: readonly [number, number, number, number] | null
  readonly shader: string | null
  readonly corners: [number, number, number, number]
  readonly contours: { count: number; open: boolean }[]
  readonly take: Take | null

  constructor(world: World, id: string, o: Common) {
    let region: Shape['region'] = null
    if (o.region !== undefined) {
      if (typeof o.image !== 'string' || !o.image.trim() || o.take)
        throw new Error(`${id}: region needs a static image`)
      const r = o.region
      checkRegion(r, id)
      const [x, y, width, height] = r
      region = [x, y, width, height]
      for (const value of [o.w, o.h])
        if (value !== undefined && !(typeof value === 'number' && Number.isFinite(value) && value > 0))
          throw new Error(`${id}: region display size must be positive`)
      if (o.w === undefined && o.h === undefined) Object.assign(o, { w: width, h: height })
      else if (o.w === undefined) o.w = (o.h as number) * width / height
      else if (o.h === undefined) o.h = (o.w as number) * height / width
    }
    const contours = (o.points ?? []) as Contours
    const points: Record<string, number> = {}
    let k = 0
    for (const contour of contours)
      for (const [x, y] of contour) {
        points[`p${k}x`] = x
        points[`p${k}y`] = y
        k++
      }
    super(world, id, { ...BOX, ...points }, o, ['points', 'open', 'image', 'region', 'shader', 'corners', 'take'])
    if (k > MAX_POINTS) throw new Error(`${id}: ${k} points; a shape takes at most ${MAX_POINTS}`)
    this.image = (o.image as string) ?? null
    this.region = region
    this.shader = (o.shader as string) ?? null
    this.corners = (o.corners as [number, number, number, number]) ?? [1, 1, 1, 1]
    this.take = (o.take as Take) ?? null
    this.contours = contours.map((c) => ({ count: c.length, open: o.open === true }))
    if (this.image && o.img === undefined) this.rests.img = 1
  }

  imageScale(t: number, w: number, h: number, picture: { w: number; h: number }): number {
    const width = this.region ? this.region[2] : picture.w
    const height = this.region ? this.region[3] : picture.h
    return Math.max(w / width, h / height) * this.num('imgZoom', t)
  }

  shot(t: number): number {
    const { shots } = this.take!
    const { fps } = this.world.spec
    return shots[Math.max(0, Math.min(shots.length - 1, Math.round(this.num('frame', Math.round(t * fps) / fps))))]
  }

  morph(points: Contours, timing: Timing): this {
    const flat = points.flat()
    const held = this.contours.reduce((s, c) => s + c.count, 0)
    if (flat.length !== held) throw new Error(`${this.id} has ${held} points and cannot take ${flat.length}; resample first`)
    const centre = flat.reduce((s, p) => [s[0] + p[0] / held, s[1] + p[1] / held], [0, 0])
    flat.forEach(([x, y], i) => {
      const at = (v: Value | undefined) =>
        typeof v === 'function'
          ? (e: Element) => v({ ...e, i, n: held, u: i / held, x: x - centre[0], y: y - centre[1], rnd: (salt = 0) => hash(this.world.spec.seed, this.id, i, salt) * 2 - 1 })
          : v
      this.to({ [`p${i}x`]: x, [`p${i}y`]: y }, { at: at(timing.at), by: at(timing.by), time: at(timing.time), bounce: at(timing.bounce), front: at(timing.front) })
    })
    return this
  }

  size(t: number): [number, number] {
    return [this.num('w', t), this.num('h', t)]
  }

  bulk(t: number): Bulk {
    if (this.contours.some((c) => c.open)) throw new Error(`${this.id} is a line and has no body`)
    const [w, h] = this.size(t)
    const [x, y] = [(0.5 - this.num('ax', t)) * w, (0.5 - this.num('ay', t)) * h]
    let k = 0
    const rings = this.contours.length
      ? this.contours.map((c) => Array.from({ length: c.count }, (): [number, number] => [this.num(`p${k}x`, t), this.num(`p${k++}y`, t)]))
      : [roundedOutline(w, h, this.num('radius', t)).map(([px, py]): [number, number] => [px + x, py + y])]
    return { type: 'plate', rings: [rings], depth: 0 }
  }
}

export class Glyph extends Part {
  readonly owner: Text
  readonly index: number

  constructor(owner: Text, index: number, seat: Seat) {
    const inherited = Object.fromEntries(['color', ...owner.tags].map((k) => [k, owner.rests[k]]))
    super(owner.world, `${owner.id}[${index}]`, { ...POSE, code: 0, ...inherited }, seat, owner.clock)
    this.owner = owner
    this.index = index
  }

  matrix(t: number): Mat {
    return multiply(this.owner.matrix(t), this.local(t, this.spot(t)))
  }

  spot(t: number): [number, number] {
    const p = this.owner.layout(t).glyphs.find((g) => g.index === this.index)
    return p ? this.owner.spot(p, t) : [this.seat.x, this.seat.y]
  }

  local(t: number, [x, y]: [number, number]): Mat {
    const n = (k: string) => this.num(k, t)
    const s = n('scale')
    const own = pose(x + n('x'), y + n('y'), n('z'), n('rx'), n('ry'), n('rz'), s * n('sx'), s * n('sy'), s)
    if (n('loose') === 0) return own
    const line = this.owner.matrix(t)
    return multiply(invert(line), this.loosened(multiply(line, own), t))
  }

  bulk(t: number): Bulk {
    const { owner } = this
    const layout = owner.layout(t)
    const g = layout.glyphs.find((p) => p.index === this.index)
    if (!g) throw new Error(`${this.id} is not showing a letter and has no body`)
    const k = owner.fontSize / owner.face.upem
    const ink = inkOf(owner.face.outline(g.gid, owner.cellAxes(g.index, t, owner.axesAt(t))))
    const [x, y] = [(g.advance / 2) * owner.face.upem, (owner.face.capHeight / 2) * owner.face.upem]
    return { type: 'plate', rings: [ink.map((ring) => ring.map(([px, py]): [number, number] => [(px - x) * k, (y - py) * k]))], depth: 0 }
  }

  size(): [number, number] {
    return [this.seat.w, this.seat.h]
  }
}

export class Text extends Actor {
  readonly kind = 'text'
  readonly face: Typeface
  readonly fontSize: number
  readonly align: Align
  readonly leading: number
  readonly wrap: number
  readonly outline: number
  readonly tags: string[]
  readonly cells: Glyph[] = []
  private readonly sayings: { t: number; text: string }[]
  private readonly feed: ((t: number) => string) | null
  private readonly held = new Map<string, Layout>()
  private seen: { t: number; reading: Clock | null; layout: Layout } | null = null

  constructor(world: World, id: string, content: string | ((t: number) => string), o: Common) {
    const name = o.font as string
    const face = world.face(name)
    const axes = Object.fromEntries(Object.entries(face.axes).map(([k, a]) => [k, a.default]))
    super(world, id, { ...TYPE, ...axes }, o, ['font', 'size', 'align', 'leading', 'wrap', 'slots', 'outline'])
    this.face = face
    this.tags = Object.keys(axes)
    this.fontSize = o.size as number
    if (!(this.fontSize > 0)) throw new Error(`${id}: text needs a size in px`)
    this.align = (o.align as Align) ?? 'center'
    this.leading = (o.leading as number) ?? 1
    this.wrap = ((o.wrap as number) ?? Infinity) / this.fontSize
    this.outline = (o.outline as number) ?? 0
    this.feed = typeof content === 'function' ? content : null
    this.sayings = typeof content === 'string' ? [{ t: -Infinity, text: content }] : []
    const longest = (o.slots as number) ?? (typeof content === 'string' ? content.length : 0)
    if (!longest) throw new Error(`${id}: text fed by a function needs "slots", the most characters it can show`)
    this.grow(longest)
  }

  private grow(count: number): void {
    const layout = this.sayings.length ? this.lay(this.sayings.at(-1)!.text, 0) : this.layout(0)
    const words = layout.glyphs.length ? layout.glyphs.at(-1)!.word : 0
    const byIndex = new Map(layout.glyphs.map((g) => [g.index, g]))
    for (let i = this.cells.length; i < count; i++) {
      const p = byIndex.get(i)
      const [x, y] = p ? this.spot(p, 0, layout) : [0, 0]
      this.cells.push(new Glyph(this, i, {
        i, n: count, u: count > 1 ? i / (count - 1) : 0, x, y,
        w: (p ? p.advance : 0.5) * this.fontSize, h: this.face.capHeight * this.fontSize,
        word: p ? p.word : words, line: p ? p.line : 0, char: p ? p.char : ' ',
      }))
    }
  }

  say(t: number, text: string): this {
    if (this.feed) throw new Error(`${this.id} is fed by a function and cannot also say a string`)
    this.sayings.push({ t: this.clock ? this.clock.at(t) : t, text })
    this.sayings.sort((a, b) => a.t - b.t)
    this.grow(text.length)
    return this
  }

  get glyphs(): Group {
    return new Group(this.world, this.cells.filter((c) => c.seat.char.trim() !== ''))
  }

  content(t: number): string {
    return this.own(t, (own) => (this.feed ? this.feed(own) : this.sayings.findLast((s) => s.t <= own)!.text))
  }

  axesAt(t: number): Axes {
    const axes: Axes = {}
    for (const tag of this.tags) axes[tag] = this.num(tag, t)
    return this.face.settle(axes)
  }

  cellAxes(index: number, t: number, base: Axes): Axes {
    const cell = this.cells[index]
    if (!cell || !this.tags.some((tag) => cell.moved(tag))) return base
    const own = { ...base }
    for (const tag of this.tags) if (cell.moved(tag)) own[tag] = cell.num(tag, t)
    return this.face.settle(own)
  }

  private lay(text: string, t: number): Layout {
    const base = this.axesAt(t)
    const tracking = this.num('tracking', t)
    const varied = this.cells.some((c) => this.tags.some((tag) => c.moved(tag)))
    const key = varied ? '' : `${text}|${tracking.toFixed(5)}|${Object.values(base).map((v) => v.toFixed(2)).join()}`
    const known = this.held.get(key)
    if (known && !varied) return known
    const layout = flow(this.face, text, base, (i) => this.cellAxes(i, t, base), { tracking, leading: this.leading, align: this.align, wrap: this.wrap })
    if (!varied) this.held.set(key, layout)
    return layout
  }

  layout(t: number): Layout {
    if (this.seen && this.seen.t === t && this.seen.reading === this.world.reading && !this.world.drafting) return this.seen.layout
    const layout = this.lay(this.content(t), t)
    this.seen = { t, reading: this.world.reading, layout }
    return layout
  }

  private left(layout: Layout): number {
    return -layout.width * { left: 0, center: 0.5, right: 1 }[this.align]
  }

  spot(p: { x: number; y: number; advance: number }, t: number, layout = this.layout(t)): [number, number] {
    const px = this.fontSize
    return [(this.left(layout) + p.x + p.advance / 2) * px, (p.y + this.face.capHeight / 2 - layout.height / 2) * px]
  }

  outlines(t = 0): { x: number; y: number; w: number; h: number; points: Contours }[] {
    const layout = this.layout(t)
    const base = this.axesAt(t)
    const left = this.left(layout)
    const k = this.fontSize / this.face.upem
    return layout.glyphs.filter((g) => g.char.trim() !== '').map((g) => {
      const ink = inkOf(this.face.outline(g.gid, this.cellAxes(g.index, t, base)))
      const all = ink.flat()
      const [xs, ys] = [all.map((p) => p[0]), all.map((p) => p[1])]
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
      const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2]
      return {
        x: (left + g.x) * this.fontSize + cx * k,
        y: (g.y + this.face.capHeight - layout.height / 2) * this.fontSize - cy * k,
        w: (x1 - x0) * k,
        h: (y1 - y0) * k,
        points: ink.map((ring) => ring.map(([x, y]): [number, number] => [(x - cx) * k, (cy - y) * k])),
      }
    })
  }

  caret(t: number): [number, number] {
    const layout = this.layout(t)
    const count = Math.min(this.num('typed', t), layout.glyphs.length)
    const left = this.left(layout)
    const last = layout.glyphs.findLast((g) => g.index < count)
    const x = last ? last.x + last.advance : layout.lines[0].x
    const y = last ? last.y : 0
    return [(left + x) * this.fontSize, (y + this.face.capHeight / 2 - layout.height / 2) * this.fontSize]
  }

  size(t: number): [number, number] {
    const l = this.layout(t)
    return [l.width * this.fontSize, l.height * this.fontSize]
  }

  bulk(t: number): Bulk {
    const rings = this.outlines(t).map((o) => o.points.map((ring) => ring.map(([x, y]): [number, number] => [x + o.x, y + o.y])))
    return { type: 'plate', rings, depth: 0 }
  }
}

export type Geometry =
  | { type: 'slab'; w: number; h: number; depth: number; radius: number; bevel: number }
  | { type: 'disc'; r: number; depth: number; bevel: number }
  | { type: 'extrude'; points: Contours; depth: number; bevel: number }
  | { type: 'lathe'; profile: [number, number][] }
  | { type: 'sphere'; r: number }

export class Solid extends Actor {
  readonly kind = 'solid'
  readonly geometry: Geometry
  readonly front: Actor | string | null
  readonly back: Actor | string | null

  constructor(world: World, id: string, o: Common) {
    super(world, id, SOLID, o, ['geometry', 'front', 'back'])
    this.geometry = o.geometry as Geometry
    if (!this.geometry) throw new Error(`${id}: a solid needs a geometry`)
    this.front = (o.front as Actor | string) ?? null
    this.back = (o.back as Actor | string) ?? null
  }

  size(): [number, number] {
    const g = this.geometry
    if (g.type === 'slab') return [g.w, g.h]
    if (g.type === 'disc' || g.type === 'sphere') return [g.r * 2, g.r * 2]
    const pts = g.type === 'lathe' ? g.profile.map(([x, y]) => [x * 2, y * 2]) : g.points.flat().map(([x, y]) => [x * 2, y * 2])
    return [Math.max(...pts.map((p) => Math.abs(p[0]))), Math.max(...pts.map((p) => Math.abs(p[1])))]
  }

  bulk(): Bulk {
    const g = this.geometry
    if (g.type === 'sphere') return { type: 'ball', r: g.r }
    if (g.type === 'lathe') return { type: 'hull', points: g.profile.flatMap(([r, y]) => Array.from({ length: 24 }, (_, i): Vec3 => [r * Math.cos((i * Math.PI) / 12), y, r * Math.sin((i * Math.PI) / 12)])) }
    const rings = g.type === 'extrude' ? g.points : [g.type === 'slab' ? roundedOutline(g.w, g.h, g.radius) : roundedOutline(g.r * 2, g.r * 2, g.r, 12)]
    return { type: 'plate', rings: [rings], depth: g.depth }
  }
}

export const CAMERA_NEAR = 8
export const CAMERA_FAR = 200000

type Framing = {
  region?: readonly [number, number, number, number]
  anchor?: readonly [number, number]
  roll?: number
}

type FrameTarget = Actor | Glyph | Group
type View = Framing & { at: number; on: FrameTarget; fill: number; stop?: boolean }

export class Camera extends Part {
  private held: { t: number; reading: Clock | null; m: Mat } | null = null

  constructor(world: World) {
    super(world, 'camera', { ...LENS }, ORIGIN, world.time)
  }

  bulk(): Bulk {
    throw new Error('the camera has no body')
  }

  focal(t: number): number {
    return this.world.frame[1] / 2 / Math.tan((this.num('fov', t) * Math.PI) / 360)
  }

  distance(t: number): number {
    return this.focal(t) / this.num('zoom', t)
  }

  route(...views: View[]): this {
    if (views.length < 2) throw new Error('camera route needs two or more views')
    const keys = views.map(({ on, at, fill, stop, ...framing }) => ({
      time: this.clock ? this.clock.at(at) : at,
      pose: this.world.frameOn(on, at, fill, framing),
      stop,
    }))
    for (const key of ['x', 'y', 'z', 'rz', 'zoom'] as const) {
      const path = curve(...keys.map(({ time, pose, stop }, i): [number, number, number?] => {
        const v = key === 'zoom' ? Math.log(pose[key]) : pose[key]
        return stop || i === 0 || i === keys.length - 1 ? [time, v, 0] : [time, v]
      }))
      const signal = key === 'zoom' ? (t: number) => Math.exp(path(t)) : path
      this.track(key).travel(keys[0].time, live(signal), () => ({ x: 1, v: 0 }))
    }
    return this
  }

  moveTo(actor: FrameTarget, { at, by, fill, bias, ...framing }: Framing & { at: number; by: number; fill: number; bias?: number }): this {
    if (!Number.isFinite(at) || !Number.isFinite(by) || by <= at) throw new Error('camera travel needs a start and a later arrival')
    const target = this.world.frameOn(actor, by, fill, framing)
    const start = this.clock ? this.clock.at(at) : at
    const end = this.clock ? this.clock.at(by) : by
    const zoom = this.num('zoom', at)
    if (!(zoom > 0)) throw new Error('camera travel needs a positive initial zoom')
    const ratio = Math.log(target.zoom / zoom)
    const progress = ease(start, end, bias)
    const travel = (rate: number) => (t: number) => {
      if (t >= end) return { x: 1, v: 0 }
      const x = progress(t), v = progress.speed(t)
      if (rate === 0) return { x, v }
      const range = Math.expm1(rate)
      return { x: Math.expm1(rate * x) / range, v: v * rate * Math.exp(rate * x) / range }
    }
    const pan = travel(-ratio), turn = travel(0)
    for (const key of ['x', 'y', 'z'] as const) this.track(key).travel(start, target[key], pan)
    for (const key of ['rx', 'ry', 'rz'] as const) this.track(key).travel(start, target[key], turn)
    this.track('zoom').travel(start, target.zoom, travel(ratio))
    return this
  }

  matrix(t: number): Mat {
    if (this.held && this.held.t === t && this.held.reading === this.world.reading && !this.world.drafting) return this.held.m
    const turn = pose(this.num('x', t), this.num('y', t), this.num('z', t), this.num('rx', t), this.num('ry', t), this.num('rz', t), 1, 1, 1)
    const back = identity()
    back[14] = this.distance(t)
    const m = multiply(turn, back)
    this.held = { t, reading: this.world.reading, m }
    return m
  }

  size(t: number): [number, number] {
    const z = this.num('zoom', t)
    return [this.world.frame[0] / z, this.world.frame[1] / z]
  }
}

export class Overview extends Camera {
  readonly trail: Vec3[]
  private readonly real: Camera
  private readonly fixed: Record<string, number>

  constructor(world: World) {
    super(world)
    this.real = world.camera
    const { duration } = world.spec
    const windows = Array.from({ length: Math.ceil(duration * 10) + 1 }, (_, i) => this.window(Math.min(duration, i / 10)))
    this.trail = windows.slice(0, -1).map(([a, , c]): Vec3 => [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2])
    const spots = windows.flat()
    const [xs, ys] = [spots.map((p) => p[0]), spots.map((p) => p[1])]
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    const { zoom } = world.framing(0, 0, right - left, bottom - top, 0.7)
    this.fixed = { x: (left + right) / 2, y: (top + bottom) / 2, z: 0, zoom, rx: 0, ry: 0, rz: 0, aperture: 0, focus: 0, shutter: 0, shutterBoost: 0, vignette: 0, fringe: 0 }
  }

  num(name: string, t: number): number {
    return name in this.fixed ? this.fixed[name] : this.real.num(name, t)
  }

  col(name: string, t: number): Rgba {
    return this.real.col(name, t)
  }

  window(t: number): Vec3[] {
    const n = (k: string) => this.real.num(k, t)
    const turn = pose(n('x'), n('y'), n('z'), n('rx'), n('ry'), n('rz'), 1, 1, 1)
    const [w, h] = this.real.size(t)
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => apply(turn, (u * w) / 2, (v * h) / 2, 0).slice(0, 3) as Vec3)
  }

  seen([x, y, z]: Vec3, t: number): [number, number] {
    const far = this.distance(t)
    const k = (far * this.fixed.zoom) / (far - z)
    return [(x - this.fixed.x) * k + this.world.frame[0] / 2, (y - this.fixed.y) * k + this.world.frame[1] / 2]
  }
}

export type Cue = { t: number; sound: string; on: Part | null; gain: number; rate: number }
export type Panel = { x: number; y: number; z: number; w: number; h: number; color: string; power: number }
export type Light = { panels: Panel[]; ambient: number; key: { x: number; y: number; z: number; power: number; spread: number; color: string } }

export type Format = '16:9' | '9:16' | '1:1'
export const FRAMES: Record<Format, [number, number]> = { '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080] }

export type WorldSpec = {
  duration: number
  fps: number
  seed: string
  format: Format
  character: Character
  ground: string
  beats: number[]
  downbeats: number[]
  music?: Music
}

export class World {
  readonly spec: WorldSpec
  readonly frame: [number, number]
  readonly actors: Actor[] = []
  readonly cues: Cue[] = []
  readonly contacts: Contact[] = []
  private lens: Camera | null = null
  private running: Clock | null = null
  reading: Clock | null = null
  lighting: Light = {
    ambient: 0.35,
    panels: [
      { x: 0, y: -3000, z: 800, w: 3600, h: 1800, color: '#ffffff', power: 5 },
      { x: -3200, y: -300, z: 1400, w: 900, h: 3200, color: '#ffffff', power: 4 },
      { x: 3400, y: 200, z: 300, w: 500, h: 3000, color: '#ffffff', power: 6 },
    ],
    key: { x: -600, y: -900, z: 1400, power: 2.2, spread: 220, color: '#ffffff' },
  }
  drafting = true
  private readonly faces: Map<string, Typeface>
  private serial = 0

  constructor(spec: WorldSpec, faces: Map<string, Typeface>) {
    this.spec = spec
    this.faces = faces
    this.frame = FRAMES[spec.format]
  }

  get camera(): Camera {
    if (!this.lens) {
      this.lens = new Camera(this)
      this.lens.rests.ground = this.spec.ground
    }
    return this.lens
  }

  get time(): Clock | null {
    return this.running
  }

  set time(clock: Clock) {
    if (this.lens || this.actors.length) throw new Error('set w.time before anything else is made')
    this.running = clock
  }

  clock(pace: (t: number) => number): Clock {
    return new Clock(pace, this.spec.duration)
  }

  within<T>(clock: Clock | null, t: number, read: (own: number) => T): T {
    const asking = this.reading
    if (asking === clock) return read(t)
    const shown = asking ? asking.when(t) : t
    this.reading = clock
    try {
      return read(clock ? clock.at(shown) : shown)
    } finally {
      this.reading = asking
    }
  }

  room({ gravity = 3600, clock = this.time }: { gravity?: number; clock?: Clock | null } = {}): Room {
    return new Room(this, gravity, clock)
  }

  face(name: string): Typeface {
    const face = this.faces.get(name)
    if (!face) throw new Error(`no font "${name}" in this film; declared: ${[...this.faces.keys()].join(', ')}`)
    return face
  }

  enrol(a: Actor): void {
    if (this.actors.some((b) => b.id === a.id)) throw new Error(`two elements are called "${a.id}"`)
    this.actors.push(a)
  }

  private name(o: Common, kind: string): string {
    const given = o.id as string | undefined
    delete o.id
    return given ?? `${kind}${++this.serial}`
  }

  group(o: Common = {}): Cluster {
    const c = { ...o }
    return new Cluster(this, this.name(c, 'group'), c)
  }

  transfer(from: Part, to: Part, { id, w, h, at, by, bias, fromRegion, toRegion, arc = [0, 0, 0] }: {
    id?: string; w: number; h: number; at: number; by: number; bias?: number
    fromRegion?: Framing['region']; toRegion?: Framing['region']; arc?: readonly [number, number, number]
  }): Cluster {
    if (from.world !== this || to.world !== this) throw new Error('transfer needs two targets in this world')
    if (![w, h].every(n => Number.isFinite(n) && n > 0)) throw new Error('transfer needs a positive width and height')
    if (arc.length !== 3 || !arc.every(Number.isFinite)) throw new Error('transfer needs a finite arc [x,y,z]')
    const travel = ease(at, by, bias)
    const fit = (a: Part, t: number, region: Framing['region']) => {
      const [left, top, width, height] = this.layout(a, t, a.size(t), region)
      if (!(width > 0 && height > 0)) throw new Error(`${a.id}: transfer needs a sized target at ${t}s`)
      return multiply(a.matrix(t), pose(left + width / 2, top + height / 2, 0, 0, 0, 0, width / w, height / h, 1))
    }
    const matrix = (t: number) => {
      const k = this.within(this.time, t, travel)
      if (k === 0) return fit(from, t, fromRegion)
      if (k === 1) return fit(to, t, toRegion)
      const m = blend(fit(from, t, fromRegion), fit(to, t, toRegion), k)
      for (let i = 0; i < 3; i++) m[12 + i] += arc[i] * 4 * k * (1 - k)
      return m
    }
    return new Cluster(this, this.name({ id }, 'transfer'), { w, h }, { matrix })
  }

  shape(o: Common = {}): Shape {
    const c = { ...o }
    return new Shape(this, this.name(c, 'shape'), c)
  }

  text(content: string | ((t: number) => string), o: Common): Text {
    const c = { ...o }
    return new Text(this, this.name(c, 'text'), content, c)
  }

  solid(o: Common): Solid {
    const c = { ...o }
    return new Solid(this, this.name(c, 'solid'), c)
  }

  all(...parts: (Part | Group)[]): Group {
    return new Group(this, parts.flatMap((p) => (p instanceof Group ? p.parts : [p])))
  }

  cue(t: number, sound: string, o: { on?: Part; gain?: number; rate?: number } = {}): this {
    const { on = null, gain = 0, rate = 1 } = o
    this.cues.push({ t, sound, on, gain, rate })
    return this
  }

  beat(i: number): number {
    return this.grid(this.spec.beats, i)
  }

  bar(i: number): number {
    return this.grid(this.spec.downbeats, i)
  }

  private accents(kind: 'hit' | 'drop') {
    const { music } = this.spec
    if (!music) throw new Error(`${kind} needs a music grid with hits and bar energy`)
    const events = kind === 'hit' ? music.hits : drops(music)
    const clock = this.time
    const mapped = clock ? events.map(({ t, strength }) => ({ t: clock.when(t), strength })) : events
    return mapped.filter(e => e.t >= 0 && e.t < this.spec.duration)
  }

  get hits(): Hit[] {
    return this.accents('hit')
  }

  get drops(): Hit[] {
    return this.accents('drop')
  }

  hit(from = 0, to = this.spec.duration): number {
    return strongest(this.hits, from, to, 'hit')
  }

  drop(from = 0, to = this.spec.duration): number {
    return strongest(this.drops, from, to, 'drop')
  }

  private grid(marks: number[], i: number): number {
    const k = Math.floor(i)
    if (!Number.isFinite(i) || k < 0 || i > marks.length - 1) throw new Error(`beat ${i} is outside the track, which has ${marks.length}`)
    const heard = i === k ? marks[k] : marks[k] + (marks[k + 1] - marks[k]) * (i - k)
    return this.time ? this.time.when(heard) : heard
  }

  pick<T>(wide: T, tall: T, square: T): T {
    return { '16:9': wide, '9:16': tall, '1:1': square }[this.spec.format]
  }

  framing(x: number, y: number, w: number, h: number, fill = 0.8): { x: number; y: number; zoom: number } {
    return { x, y, zoom: Math.min((this.frame[0] * fill) / w, (this.frame[1] * fill) / h) }
  }

  frameOn(target: FrameTarget, t: number, fill: number, { region, anchor = [0.5, 0.5], roll = 0 }: Framing = {}) {
    const parts = target instanceof Group ? target.parts : [target]
    if (parts.length === 0) throw new Error('cannot frame an empty selection')
    if (region !== undefined && parts.length > 1) throw new Error('a region needs a single target')
    if (!Number.isFinite(t) || !Number.isFinite(fill) || fill <= 0) throw new Error('frameOn needs a finite time and positive finite fill')
    if (!Number.isFinite(roll) || !Array.isArray(anchor) || anchor.length !== 2 || !anchor.every(Number.isFinite))
      throw new Error('framing needs a finite roll and an anchor [u,v]')
    const points = parts.flatMap(actor => {
      if (actor.world !== this) throw new Error(`${actor.id} belongs to a different world`)
      const size = actor.size(t)
      if (!size.every(n => n > 0)) throw new Error(`${actor.id} needs positive width and height to frame`)
      return this.quad(actor, t, size, region)
    })
    const focal = this.camera.focal(t)
    const [width, height] = this.frame
    const dx = (anchor[0] - 0.5) * width / focal, dy = (anchor[1] - 0.5) * height / focal
    const cos = Math.cos(roll * Math.PI / 180), sin = Math.sin(roll * Math.PI / 180)
    for (const p of points) {
      const [x, y, z] = p
      p[0] = x * cos + y * sin + dx * z
      p[1] = y * cos - x * sin + dy * z
    }
    for (const [i, part] of parts.entries()) {
      const [a, b, , d] = points.slice(i * 4, i * 4 + 4)
      const u = b.map((n, k) => n - a[k]), v = d.map((n, k) => n - a[k])
      if (Math.abs(u[0] * v[1] - u[1] * v[0]) <= Number.EPSILON * Math.hypot(...u) * Math.hypot(...v))
        throw new Error(`${part.id} has no front-facing area to frame`)
    }
    const depths = points.map(p => p[2])
    const far = Math.min(...depths), near = Math.max(...depths)
    const extent = (axis: 0 | 1, size: number) => {
      const k = focal / (size * fill)
      return Math.max(...points.map(p => p[2] / 2 + p[axis] * k)) + Math.max(...points.map(p => p[2] / 2 - p[axis] * k))
    }
    const eye = Math.max(extent(0, width), extent(1, height))
    if (!points.every(p => eye - p[2] > CAMERA_NEAR && eye - p[2] < CAMERA_FAR))
      throw new Error(`framing ${parts[0].id} at fill ${fill} would cross the camera clip planes`)
    const center = (axis: 0 | 1) => {
      if (far === near) {
        const values = points.map(p => p[axis])
        return (Math.min(...values) + Math.max(...values)) / 2
      }
      let slope = 0
      for (const p of points) for (const q of points)
        slope = Math.max(slope, (p[axis] - q[axis]) / (2 * eye - p[2] - q[2]))
      return Math.max(...points.map(p => p[axis] - slope * (eye - p[2])))
    }
    const z = (far + near) / 2
    const x = center(0) - dx * eye, y = center(1) - dy * eye
    return { x: x * cos - y * sin, y: x * sin + y * cos, z, zoom: focal / (eye - z), rx: 0, ry: 0, rz: roll }
  }

  follow(signal: Signal): Live {
    return live(signal)
  }

  project(p: Vec3, t: number): [number, number, number] {
    const c = this.camera
    const d = c.distance(t)
    const turn = c.matrix(t)
    const [px, py, pz] = [p[0] - turn[12], p[1] - turn[13], p[2] - turn[14]]
    const depth = -(turn[8] * px + turn[9] * py + turn[10] * pz)
    const focal = d * c.num('zoom', t)
    return [((turn[0] * px + turn[1] * py + turn[2] * pz) * focal) / depth, ((turn[4] * px + turn[5] * py + turn[6] * pz) * focal) / depth, depth]
  }

  private layout(a: Part, t: number, [w, h]: [number, number], region?: Framing['region']): [number, number, number, number] {
    const [ax, ay] = a instanceof Actor && !(a instanceof Text) ? [a.num('ax', t), a.num('ay', t)] : [0.5, 0.5]
    const off = a instanceof Text ? { left: 0.5, center: 0, right: -0.5 }[a.align] * w : 0
    if (region !== undefined) {
      checkRegion(region, a.id)
      if (region[0] + region[2] > w || region[1] + region[3] > h) throw new Error(`${a.id}: region is outside its ${w} x ${h} layout`)
      return [off + region[0] - ax * w, region[1] - ay * h, region[2], region[3]]
    }
    return [off - ax * w, -ay * h, w, h]
  }

  private quad(a: Part, t: number, size: [number, number], region?: Framing['region']): Vec3[] {
    const m = a.matrix(t)
    const [left, top, w, h] = this.layout(a, t, size, region)
    return [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]): Vec3 => {
      const [x, y, z] = apply(m, left + u * w, top + v * h, 0)
      return [x, y, z]
    })
  }

  corners(a: Part, t: number, region?: Framing['region']): Vec3[] {
    return this.quad(a, t, a.size(t), region).map(p => this.project(p, t))
  }
}
