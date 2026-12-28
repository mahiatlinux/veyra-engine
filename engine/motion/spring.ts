export type Response = {
  time: number
  bounce: number
  front: number
}

export type State = { x: number; v: number }

const SETTLED = 0.02
const LANDED = 0.9

function damping(bounce: number): number {
  return bounce >= 0 ? 1 - bounce : 1 / (1 + bounce)
}

function launch(zeta: number, front: number): number {
  return front * Math.max(1.15, zeta + Math.sqrt(Math.max(0, zeta * zeta - 1)))
}

function advance(s: State, target: number, omega: number, zeta: number, dt: number): State {
  const e = s.x - target
  if (zeta < 1) {
    const wd = omega * Math.sqrt(1 - zeta * zeta)
    const decay = Math.exp(-zeta * omega * dt)
    const c = Math.cos(wd * dt)
    const n = Math.sin(wd * dt)
    const b = (s.v + zeta * omega * e) / wd
    return {
      x: target + decay * (e * c + b * n),
      v: decay * ((b * wd - zeta * omega * e) * c - (e * wd + zeta * omega * b) * n),
    }
  }
  if (zeta === 1) {
    const decay = Math.exp(-omega * dt)
    const b = s.v + omega * e
    return { x: target + decay * (e + b * dt), v: decay * (b - omega * (e + b * dt)) }
  }
  const root = omega * Math.sqrt(zeta * zeta - 1)
  const slow = -zeta * omega + root
  const fast = -zeta * omega - root
  const a = (s.v - fast * e) / (slow - fast)
  const b = e - a
  const ea = a * Math.exp(slow * dt)
  const eb = b * Math.exp(fast * dt)
  return { x: target + ea + eb, v: slow * ea + fast * eb }
}

type Shape = { settle: number; land: number }
const shapes = new Map<string, Shape>()

function shapeOf(bounce: number, front: number): Shape {
  const key = `${bounce.toFixed(3)}/${front.toFixed(3)}`
  const known = shapes.get(key)
  if (known) return known
  const zeta = damping(bounce)
  const start = { x: 0, v: launch(zeta, front) }
  const step = 0.01
  let settle = 0
  let land = 0
  for (let t = step; t < 60; t += step) {
    const { x } = advance(start, 1, 1, zeta, t)
    if (land === 0 && x >= LANDED) land = t
    if (Math.abs(1 - x) > SETTLED) settle = t
  }
  const shape = { settle, land }
  shapes.set(key, shape)
  return shape
}

export class Integrator {
  readonly omega: number
  readonly zeta: number
  readonly kick: number

  constructor(r: Response) {
    if (!(r.time > 0)) throw new Error(`response time must be above 0, got ${r.time}`)
    if (r.bounce <= -1 || r.bounce >= 1) throw new Error(`bounce must lie in (-1, 1), got ${r.bounce}`)
    this.omega = shapeOf(r.bounce, r.front).settle / r.time
    this.zeta = damping(r.bounce)
    this.kick = launch(this.zeta, r.front) * this.omega
  }

  engage(s: State, target: number): State {
    const gap = target - s.x
    const wanted = this.kick * gap
    const along = Math.sign(gap) * s.v
    return { x: s.x, v: along < Math.abs(wanted) ? wanted : s.v }
  }

  run(s: State, target: number, dt: number): State {
    return advance(s, target, this.omega, this.zeta, dt)
  }
}

export function landingTime(r: Response): number {
  const shape = shapeOf(r.bounce, r.front)
  return (shape.land / shape.settle) * r.time
}
