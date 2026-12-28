import RAPIER from '@dimforge/rapier3d-compat'
import { ShapeUtils, Vector2 } from 'three'
import { between, reverse, spin, turned, type Mat, type Vec3 } from './matrix.ts'
import { version } from './track.ts'
import { simplify } from '../path.ts'
import type { Clock } from './clock.ts'
import { Group, type Contours, type Element, type Part, type World } from '../world.ts'

const RATE = 240
const THIN = 6
const DEEP = 400
const DETAIL = 0.006
const FELT = 160
const APART = 0.07

export type Bulk = { type: 'ball'; r: number } | { type: 'plate'; rings: Contours[]; depth: number } | { type: 'hull'; points: Vec3[] }
export type Hit = { t: number; force: number; x: number; y: number; z: number }
type Choice = number | ((e: Element) => number)
type Surface = { bounce?: Choice; grip?: Choice }
export type Drop = Surface & { at: Choice; weight?: Choice; air?: Choice; flat?: boolean; push?: Partial<Record<'x' | 'y' | 'z', Choice>>; spin?: Partial<Record<'x' | 'y' | 'z', Choice>> }

type Fixed = { part: Part; bounce: number; grip: number; body: RAPIER.RigidBody | null }
type Loose = Fixed & { at: number; weight: number; air: number; flat: boolean; push: Vec3; spin: Vec3; axes: Vec3[] | null; from: number; path: number[]; speed: Vec3; hits: Hit[] }

const pick = (v: Choice | undefined, rest: number, e: Element) => (v === undefined ? rest : typeof v === 'function' ? v(e) : v)
const at = (m: Mat, x: number, y: number, z: number): Vec3 => [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z]

function triangles(rings: Contours): [number, number][][] {
  const turned = rings.map((ring) => ring.map(([x, y]) => new Vector2(x, y)))
  const solid = turned.filter((ring) => ShapeUtils.area(ring) * ShapeUtils.area(turned[0]) > 0)
  const holes = turned.filter((ring) => !solid.includes(ring))
  return solid.flatMap((ring) => {
    const own = holes.filter((hole) => within(hole[0], ring))
    const all = [ring, ...own].flat()
    return ShapeUtils.triangulateShape(ring, own).map((face) => face.map((i): [number, number] => [all[i].x, all[i].y]))
  })
}

function within(p: Vector2, ring: Vector2[]): boolean {
  let inside = false
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  })
  return inside
}

function convex(ring: [number, number][]): boolean {
  let sign = 0
  return ring.every(([x, y], i) => {
    const [bx, by] = ring[(i + 1) % ring.length]
    const [cx, cy] = ring[(i + 2) % ring.length]
    const turn = (bx - x) * (cy - by) - (by - y) * (cx - bx)
    if (Math.abs(turn) < 1e-6) return true
    if (sign === 0) sign = Math.sign(turn)
    return Math.sign(turn) === sign
  })
}

export class Room {
  private readonly world: World
  private readonly clock: Clock | null
  private readonly gravity: number
  private readonly fixed: Fixed[] = []
  private readonly loose: Loose[] = []
  private engine: RAPIER.World | null = null
  private built = -1
  private start = 0
  private steps = 0
  private busy = false

  constructor(world: World, gravity: number, clock: Clock | null) {
    this.world = world
    this.gravity = gravity
    this.clock = clock
  }

  hard(things: Part | Group, { bounce, grip }: Surface = {}): this {
    for (const e of things instanceof Group ? things.elements() : new Group(this.world, [things]).elements())
      this.fixed.push({ part: e.part, bounce: pick(bounce, 0.3, e), grip: pick(grip, 0.6, e), body: null })
    return this
  }

  drop(things: Part | Group, o: Drop): this {
    for (const e of things instanceof Group ? things.elements() : new Group(this.world, [things]).elements()) {
      if (e.part.hold) throw new Error(`${e.part.id} has already been dropped; let it go with loose: 0 and move it yourself after that`)
      const shown = pick(o.at, 0, e)
      const body: Loose = {
        part: e.part, at: this.clock ? this.clock.at(shown) : shown, bounce: pick(o.bounce, 0.3, e), grip: pick(o.grip, 0.6, e), weight: pick(o.weight, 1, e), air: pick(o.air, 0.15, e), flat: o.flat === true,
        push: [pick(o.push?.x, 0, e), pick(o.push?.y, 0, e), pick(o.push?.z, 0, e)], spin: [pick(o.spin?.x, 0, e), pick(o.spin?.y, 0, e), pick(o.spin?.z, 0, e)],
        body: null, axes: null, from: 0, path: [], speed: [0, 0, 0], hits: [],
      }
      this.loose.push(body)
      e.part.hold = { matrix: (t) => this.world.within(this.clock, t, (own) => this.pose(body, own)) }
      e.part.set({ loose: 1 }, shown)
    }
    return this
  }

  hits(thing: Part): Hit[] {
    const body = this.loose.find((b) => b.part === thing)
    if (!body) throw new Error(`${thing.id} was never dropped in this room`)
    const end = this.clock ? this.clock.at(this.world.spec.duration) : this.world.spec.duration
    this.world.within(this.clock, this.world.spec.duration, () => this.run(end))
    return body.hits.map((h) => ({ ...h, t: this.clock ? this.clock.when(h.t) : h.t }))
  }

  private reset(): void {
    this.engine?.free()
    this.engine = new RAPIER.World({ x: 0, y: this.gravity, z: 0 })
    this.engine.lengthUnit = 100
    this.engine.timestep = 1 / RATE
    this.start = Math.floor(Math.min(...this.loose.map((b) => b.at)) * RATE)
    this.steps = 0
    this.built = version()
    for (const b of this.loose) Object.assign(b, { body: null, axes: null, path: [], speed: [0, 0, 0], hits: [] })
    for (const f of this.fixed) f.body = this.embody(f, f.part.matrix(this.start / RATE), RAPIER.RigidBodyDesc.kinematicPositionBased(), 1, true)
  }

  private embody(f: Fixed, m: Mat, kind: RAPIER.RigidBodyDesc, weight: number, fixed: boolean): RAPIER.RigidBody {
    const engine = this.engine!
    const turn = spin(m)
    const flat = Math.hypot(m[8], m[9], m[10])
    const normal = [m[8] / flat, m[9] / flat, m[10] / flat]
    const body = engine.createRigidBody(kind.setTranslation(m[12], m[13], m[14]).setRotation(turn).setCcdEnabled(true))
    const back = reverse(turn)
    const own = (points: Vec3[]) => new Float32Array(points.flatMap((p) => turned(p, back)))
    const add = (points: Vec3[]) => {
      const desc = RAPIER.ColliderDesc.convexHull(own(points))
      if (desc) this.finish(desc, f, body, weight)
    }
    const bulk = f.part.bulk(this.start / RATE)
    if (bulk.type === 'ball') this.finish(RAPIER.ColliderDesc.ball(bulk.r * Math.hypot(m[0], m[1], m[2])), f, body, weight)
    else if (bulk.type === 'hull') add(bulk.points.map(([x, y, z]) => at(m, x, y, z)))
    else {
      const thick = Math.max(bulk.depth * flat, fixed ? 0 : THIN)
      const lean = fixed && bulk.depth === 0 && Math.abs(normal[1]) > 0.1 ? Math.sign(normal[1]) * DEEP : 0
      const [near, far] = lean ? [0, lean] : [-thick / 2, thick / 2]
      const span = Math.max(...bulk.rings.flat(2).map((p) => Math.hypot(...p)))
      for (const rings of bulk.rings) {
        const plain = rings.map((ring) => simplify(ring, span * DETAIL))
        for (const piece of plain.length === 1 && convex(plain[0]) ? plain : triangles(plain))
          add(piece.flatMap(([x, y]) => {
            const p = at(m, x, y, 0)
            return [near, far].map((d): Vec3 => [p[0] + normal[0] * d, p[1] + normal[1] * d, p[2] + normal[2] * d])
          }))
      }
    }
    return body
  }

  private finish(desc: RAPIER.ColliderDesc, f: Fixed, body: RAPIER.RigidBody, weight: number): void {
    this.engine!.createCollider(desc.setRestitution(f.bounce).setFriction(f.grip).setDensity(weight), body)
  }

  private release(b: Loose, t: number): void {
    const before = 1 / RATE
    const [m0, m1] = [b.part.matrix(b.at - before * 1.5), b.part.matrix(b.at - before * 0.5)]
    const [q0, q1] = [spin(m0), spin(m1)]
    const turn = [q1.x * q0.w - q1.w * q0.x - q1.y * q0.z + q1.z * q0.y, q1.y * q0.w - q1.w * q0.y - q1.z * q0.x + q1.x * q0.z, q1.z * q0.w - q1.w * q0.z - q1.x * q0.y + q1.y * q0.x]
    const way = q0.x * q1.x + q0.y * q1.y + q0.z * q1.z + q0.w * q1.w < 0 ? -2 : 2
    b.body = this.embody(b, m1, RAPIER.RigidBodyDesc.dynamic().setLinearDamping(b.air).setAngularDamping(b.air * 3), b.weight, false)
    const speed = [0, 1, 2].map((k) => (m1[12 + k] - m0[12 + k]) * RATE + b.push[k])
    const rate = [0, 1, 2].map((k) => turn[k] * way * RATE + (b.spin[k] * Math.PI) / 180)
    b.body.setLinvel({ x: speed[0], y: speed[1], z: speed[2] }, true)
    b.body.setAngvel({ x: rate[0], y: rate[1], z: rate[2] }, true)
    if (b.flat) {
      b.body.setEnabledTranslations(true, true, false, true)
      b.body.setEnabledRotations(false, false, true, true)
    }
    const back = reverse(q1)
    b.axes = [0, 4, 8].map(c => turned([m1[c], m1[c + 1], m1[c + 2]], back))
    b.from = t
    b.speed = speed as Vec3
    this.note(b)
  }

  private note(b: Loose) {
    const [p, q] = [b.body!.translation(), b.body!.rotation()]
    b.path.push(p.x, p.y, p.z, q.x, q.y, q.z, q.w)
    return p
  }

  private run(until: number): void {
    if (this.busy) throw new Error('something in a room is moved by what it moves; let one of them go first')
    if (this.built !== version()) this.reset()
    const engine = this.engine!
    this.busy = true
    try {
      while ((this.start + this.steps) / RATE < until + 1 / RATE) {
        const k = this.start + this.steps
        const next = (k + 1) / RATE
        for (const b of this.loose) if (!b.body && b.at < next) this.release(b, k)
        for (const f of this.fixed) {
          const m = f.part.matrix(next)
          f.body!.setNextKinematicTranslation({ x: m[12], y: m[13], z: m[14] })
          f.body!.setNextKinematicRotation(spin(m))
        }
        engine.step()
        this.steps++
        for (const b of this.loose) if (b.body) this.feel(b, next)
      }
    } finally {
      this.busy = false
    }
  }

  private feel(b: Loose, t: number): void {
    const v = b.body!.linvel()
    const now: Vec3 = [v.x, v.y, v.z]
    const force = Math.hypot(now[0] - b.speed[0], now[1] - b.speed[1] - this.gravity / RATE, now[2] - b.speed[2])
    const last = b.hits.at(-1)
    const { x, y, z } = this.note(b)
    if (force > FELT && (!last || t - last.t > APART)) b.hits.push({ t, force, x, y, z })
    b.speed = now
  }

  private pose(b: Loose, t: number): Mat {
    if (!this.busy) this.run(t)
    if (!b.axes) throw new Error(`${b.part.id} is loose before it was dropped`)
    const p = Math.max(0, t * RATE - b.from)
    const last = b.path.length / 7 - 1
    const i = Math.min(Math.floor(p), last)
    const j = Math.min(i + 1, last)
    const f = Math.min(1, p - i)
    const path = b.path
    const turn = (k: number) => ({ x: path[k + 3], y: path[k + 4], z: path[k + 5], w: path[k + 6] })
    const q = between(turn(i * 7), turn(j * 7), f)
    const out = new Float64Array(16)
    for (let col = 0; col < 3; col++) out.set(turned(b.axes[col], q), col * 4)
    for (let k = 0; k < 3; k++) {
      const start = path[i * 7 + k]
      out[12 + k] = start + (path[j * 7 + k] - start) * f
    }
    out[15] = 1
    return out
  }
}
