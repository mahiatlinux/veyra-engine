import type { Element, Group, Part } from '../world.ts'
import type { Signal } from './track.ts'

export function hash(...keys: (number | string)[]): number {
  let h = 2166136261
  for (const k of keys.join('|')) {
    h ^= k.charCodeAt(0)
    h = Math.imul(h, 16777619)
  }
  h ^= h >>> 15
  h = Math.imul(h, 2246822507)
  h ^= h >>> 13
  h = Math.imul(h, 3266489909)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

export function noise(frequency: number, seed: number | string): Signal {
  return (t) => {
    const p = t * frequency
    const i = Math.floor(p)
    const f = p - i
    const g = (k: number) => hash(seed, k) * 2 - 1
    const ease = f * f * f * (f * (f * 6 - 15) + 10)
    return 2 * (g(i) * f * (1 - ease) + g(i + 1) * (f - 1) * ease)
  }
}

export function wave(frequency: number, phase: number): Signal {
  return (t) => Math.sin((t * frequency + phase) * Math.PI * 2)
}

export function pulse(at: number, rise: number, fall: number): Signal {
  return (t) => {
    const d = t - at
    if (d <= 0) return 0
    return d < rise ? d / rise : Math.exp((-3 * (d - rise)) / fall)
  }
}

export function ramp(from: number, to: number): Signal {
  return (t) => Math.min(1, Math.max(0, (t - from) / (to - from)))
}

type Knot = readonly [time: number, value: number, velocity?: number]

export function curve(...points: Knot[]): Signal {
  if (points.length < 2) throw new Error('curve needs at least two points')
  const speeds: number[] = []
  for (const [i, point] of points.entries()) {
    if (!Array.isArray(point) || point.length < 2 || point.length > 3 || !point.every(Number.isFinite))
      throw new Error(`invalid curve point ${i}`)
    if (i === 0) continue
    const [before, previous] = points[i - 1]
    if (point[0] <= before) throw new Error('curve times must increase')
    speeds.push((point[1] - previous) / (point[0] - before))
  }
  const slopes = points.map(([, , velocity], i) => {
    if (velocity !== undefined) return velocity
    if (i === 0) return speeds[0]
    const a = speeds[i - 1]
    if (i === speeds.length) return a
    const b = speeds[i]
    return a * b <= 0 ? 0 : 2 * a * b / (a + b)
  })
  return t => {
    const i = points.findIndex(([at]) => at > t)
    if (i < 0) return points.at(-1)![1]
    if (!i) return points[0][1]
    const [from, a] = points[i - 1], [to, b] = points[i]
    const u = (t - from) / (to - from)
    const tangent = (1 - u) * slopes[i - 1] - u * slopes[i]
    return a + (b - a) * u * u * (3 - 2 * u) + (to - from) * u * (1 - u) * tangent
  }
}

type Amount = number | ((e: Element) => number)
type Pose = readonly [number, Record<string, Amount>]

const amount = (v: Amount, e: Element) => typeof v === 'function' ? v(e) : v

function stagger(delay: Amount, e: Element) {
  const offset = typeof delay === 'function' ? delay(e) : delay * e.i
  if (!Number.isFinite(offset)) throw new Error('stagger needs a finite delay')
  return offset
}

type Contact = readonly [time: number, x: Amount, y: Amount]

export function flight(target: Part | Group, contacts: readonly Contact[], gravity: Amount, delay: Amount = 0) {
  if (contacts.length < 2) throw new Error('flight needs at least two contacts')
  for (const [i, [at]] of contacts.entries())
    if (!Number.isFinite(at) || i > 0 && at <= contacts[i - 1][0]) throw new Error('flight times must increase')
  for (const e of target.world.all(target).elements()) {
    const offset = stagger(delay, e)
    const g = amount(gravity, e)
    const points = contacts.map(([at, x, y]) => [at, amount(x, e), amount(y, e)])
    if (!Number.isFinite(g) || points.some(p => !p.every(Number.isFinite))) throw new Error('flight needs finite offsets and gravity')
    const position = (t: number, axis: 1 | 2) => {
      const local = t - offset
      if (local <= points[0][0]) return points[0][axis]
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i]
        if (local >= b[0]) continue
        const dt = local - a[0]
        const straight = a[axis] + (b[axis] - a[axis]) * dt / (b[0] - a[0])
        return axis === 1 ? straight : straight - .5 * g * dt * (b[0] - local)
      }
      return points.at(-1)![axis]
    }
    e.part.add({ x: t => position(t, 1), y: t => position(t, 2) })
  }
}

export function sweep(target: Part | Group, poses: readonly Pose[], delay: Amount = 0) {
  if (poses.length < 2) throw new Error('sweep needs at least two poses')
  const channels = new Map<string, [number, Amount][]>()
  for (const [i, [at, values]] of poses.entries()) {
    if (!Number.isFinite(at) || i > 0 && at <= poses[i - 1][0]) throw new Error('sweep times must increase')
    for (const [key, value] of Object.entries(values)) {
      if (!channels.has(key)) channels.set(key, [])
      channels.get(key)!.push([at, value])
    }
  }
  if (!channels.size) throw new Error('sweep needs animated properties')
  const parts = target.world.all(target).elements()
  const delays = parts.map(e => stagger(delay, e))
  for (const [key, knots] of channels) {
    if (knots.length < 2) throw new Error(`sweep needs two values for ${key}`)
    const mode = ['scale', 'zoom', 'sx', 'sy', 'opacity'].includes(key) ? 'mul' : 'add'
    const dynamic = knots.some(([, v]) => typeof v === 'function')
    let signal: Signal
    for (const e of parts) {
      if (dynamic || e.i === 0) signal = curve(...knots.map(([at, v]): Knot => [at, amount(v, e)]))
      const offset = delays[e.i], path = signal!
      e.part.track(key).add(t => path(t - offset), () => 1, mode)
    }
  }
}

export function ease(from: number, to: number, bias = 1) {
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from || !Number.isFinite(bias) || bias <= 0)
    throw new Error('ease needs increasing times and positive bias')
  const u = ramp(from, to)
  const curve = (t: number) => {
    const x = u(t)
    const k = x / (bias * (1 - x) + x)
    return k * k * (3 - 2 * k)
  }
  curve.speed = (t: number) => {
    const x = u(t)
    const d = bias * (1 - x) + x
    return 6 * x * (1 - x) * bias ** 2 / (d ** 4 * (to - from))
  }
  return curve
}

export function envelope(start: number, peak: number, end: number, attack = 1, release = 1): Signal {
  const rise = ease(start, peak, attack)
  const fall = ease(peak, end, release)
  return t => t < peak ? rise(t) : 1 - fall(t)
}

export function keystrokes(text: string, start: number, perCharacter: number, seed: number | string): number[] {
  const times: number[] = []
  let t = start
  for (let i = 0; i < text.length; i++) {
    times.push(t)
    const skew = -Math.log(1 - 0.92 * hash(seed, i))
    const pause = text[i] === ' ' || /[.,!?]/.test(text[i]) ? 1.5 : 1
    t += perCharacter * pause * (0.45 + 0.55 * skew)
  }
  return times
}

export function lift(t: number, center: number, span: number) {
  const d = (t - center) / span
  return Math.abs(d) < 1 ? 0.5 + 0.5 * Math.cos(Math.PI * d) : 0
}

export type Move = { at: number; span: number; by: Record<string, number> }

export function accent(part: Part, { at, span, by }: Move) {
  if (!Number.isFinite(at) || !Number.isFinite(span) || span <= 0) throw new Error('a move needs a time and positive span in seconds')
  for (const [key, value] of Object.entries(by)) {
    if (!Number.isFinite(value)) throw new Error(`invalid move for ${part.id}.${key}`)
    part.track(key).add(() => value, t => lift(t, at, span), 'add')
  }
}
