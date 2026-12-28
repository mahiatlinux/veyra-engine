import { Integrator, type Response, type State } from './spring.ts'
import { toOklab, fromOklab, type Oklab, type Rgba } from './color.ts'

export type Signal = (t: number) => number
export type Mode = 'add' | 'mul' | 'min' | 'max'

export class Live {
  readonly signal: Signal
  constructor(signal: Signal) {
    this.signal = signal
  }
}

export function live(signal: Signal): Live {
  return new Live(signal)
}

type Event =
  | { t: number; kind: 'target'; target: number | Live; response: Response }
  | { t: number; kind: 'set'; value: number }
  | { t: number; kind: 'travel'; target: number | Live; progress: (t: number) => State; arc: number }
  | { t: number; kind: 'push'; dv: number; response: Response }

type Segment = {
  t: number
  state: State
  target: number | Live
  integrator: Integrator | null
  travel?: (t: number, velocity: boolean) => State
  steps: State[]
}

const STEP = 1 / 240
let epoch = 0

export function changed(): void {
  epoch++
}

export const version = (): number => epoch

type Contributor = { signal: Signal; weight: Signal; mode: Mode }

export class Track {
  readonly name: string
  readonly rest: number
  readonly events: Event[] = []
  readonly contributors: Contributor[] = []
  private segments: Segment[] = []
  private builtAt = -1
  private busy = false

  constructor(name: string, rest: number) {
    this.name = name
    this.rest = rest
  }

  to(t: number, target: number | Live, response: Response): void {
    this.push({ t, kind: 'target', target, response })
  }

  set(t: number, value: number): void {
    this.push({ t, kind: 'set', value })
  }

  travel(t: number, target: number | Live, progress: (t: number) => State, arc = 0): void {
    this.push({ t, kind: 'travel', target, progress, arc })
  }

  kick(t: number, dv: number, response: Response): void {
    this.push({ t, kind: 'push', dv, response })
  }

  add(signal: Signal, weight: Signal, mode: Mode): void {
    this.contributors.push({ signal, weight, mode })
    changed()
  }

  inertia({ at, time, bounce }: { at: number; time: number; bounce: number }): Signal {
    if (![at, time, bounce].every(Number.isFinite)) throw new Error('inertia needs finite at, time and bounce')
    const spring = new Integrator({ time, bounce, front: 0 })
    const steps: State[] = []
    let built = -1
    const move = (i: number, dt: number) => {
      const { x, v } = steps[i]
      const start = at + i * STEP
      const speed = (this.at(start + dt) - this.at(start)) / dt
      const next = spring.run({ x, v: v - speed }, 0, dt)
      return { x: next.x, v: next.v + speed }
    }
    return t => {
      if (!Number.isFinite(t)) throw new Error(`${this.name}: invalid inertia sample time`)
      if (t <= at) return 0
      if (built !== epoch) {
        steps.length = 0
        steps.push({ x: 0, v: 0 })
        built = epoch
      }
      const i = Math.floor((t - at) / STEP)
      while (steps.length <= i) steps.push(move(steps.length - 1, STEP))
      const dt = t - (at + i * STEP)
      return dt > 0 ? move(i, dt).x : steps[i].x
    }
  }

  private push(e: Event): void {
    if (!Number.isFinite(e.t)) throw new Error(`${this.name}: event time is ${e.t}`)
    if ('target' in e && !(e.target instanceof Live) && !Number.isFinite(e.target))
      throw new Error(`${this.name}: target is ${e.target}`)
    this.events.push(e)
    changed()
  }

  private build(): void {
    this.segments = [{ t: -Infinity, state: { x: this.rest, v: 0 }, target: this.rest, integrator: null, steps: [] }]
    for (const e of this.events.toSorted((a, b) => a.t - b.t)) {
      const before = this.base(e.t, true)
      if (e.kind === 'set') {
        this.segments.push({ t: e.t, state: { x: e.value, v: 0 }, target: e.value, integrator: null, steps: [] })
        continue
      }
      if (e.kind === 'travel') {
        const travel = (t: number, velocity: boolean) => {
          const { x, v } = e.progress(t)
          const target = e.target instanceof Live ? e.target.signal(t) : e.target
          const speed = velocity && e.target instanceof Live ? (target - e.target.signal(t - 0.0001)) * 10000 : 0
          const distance = target - before.x
          return {
            x: x === 1 ? target : before.x + distance * x + 4 * e.arc * x * (1 - x),
            v: (distance + 4 * e.arc * (1 - 2 * x)) * v + x * speed,
          }
        }
        this.segments.push({ t: e.t, state: before, target: e.target, integrator: null, steps: [], travel })
        continue
      }
      if (e.kind === 'push') {
        const last = this.segments.at(-1)!
        this.segments.push({ target: last.target, integrator: last.integrator ?? new Integrator(e.response), t: e.t, state: { x: before.x, v: before.v + e.dv }, steps: [] })
        continue
      }
      const integrator = new Integrator(e.response)
      const goal = e.target instanceof Live ? e.target.signal(e.t) : e.target
      this.segments.push({ t: e.t, state: integrator.engage(before, goal), target: e.target, integrator, steps: [] })
    }
  }

  private base(t: number, velocity = false): State {
    let i = this.segments.length - 1
    while (i > 0 && this.segments[i].t > t) i--
    const s = this.segments[i]
    if (s.travel) return s.travel(t, velocity)
    if (!s.integrator) return s.state
    if (!(s.target instanceof Live)) return s.integrator.run(s.state, s.target, t - s.t)
    const whole = Math.floor((t - s.t) / STEP)
    for (let k = s.steps.length; k < whole; k++) {
      const from = k === 0 ? s.state : s.steps[k - 1]
      s.steps.push(s.integrator.run(from, s.target.signal(s.t + (k + 0.5) * STEP), STEP))
    }
    const from = whole === 0 ? s.state : s.steps[whole - 1]
    return s.integrator.run(from, s.target.signal(t), t - s.t - whole * STEP)
  }

  at(t: number): number {
    if (this.events.length === 0 && this.contributors.length === 0) return this.rest
    if (this.busy) throw new Error(`${this.name} depends on itself`)
    this.busy = true
    try {
      if (this.builtAt !== epoch) {
        this.build()
        this.builtAt = epoch
      }
      let value = this.base(t).x
      for (const c of this.contributors) {
        const w = c.weight(t)
        if (w === 0) continue
        const s = c.signal(t)
        if (c.mode === 'add') value += s * w
        else if (c.mode === 'mul') value *= 1 + (s - 1) * w
        else value += ((c.mode === 'min' ? Math.min(value, s) : Math.max(value, s)) - value) * w
      }
      return value
    } finally {
      this.busy = false
    }
  }
}

export class ColorTrack {
  readonly channels: [Track, Track, Track, Track]

  constructor(name: string, rest: string) {
    const c = toOklab(rest)
    this.channels = c.map((v, i) => new Track(`${name}.${'Lab~'[i]}`, v)) as [Track, Track, Track, Track]
  }

  to(t: number, color: string, response: Response): void {
    toOklab(color).forEach((v, i) => this.channels[i].to(t, v, response))
  }

  set(t: number, color: string): void {
    toOklab(color).forEach((v, i) => this.channels[i].set(t, v))
  }

  at(t: number): Rgba {
    return fromOklab(this.channels.map((c) => c.at(t)) as Oklab)
  }
}
