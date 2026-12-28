import { ease, ramp } from './motion/signals.ts'
import type { Signal } from './motion/track.ts'
import type { Actor, Cluster, Common, Contours, World } from './world.ts'

type Pointer = Common & {
  id: string
  kind: 'arrow' | 'hand'
  size: number
  pressure?: Signal | number
  fill?: string
  stroke?: string
  strokeWidth?: number
  elev?: number
}

const arrow: Contours = [[
  [0, 0], [68, 62], [42, 63], [56, 93], [40, 100], [26, 70], [8, 89],
]]

function knuckle(x: number, y: number, r: number) {
  return Array.from({ length: 17 }, (_, i): [number, number] => {
    const angle = i * Math.PI / 16
    return [x - r * Math.cos(angle), y - r * Math.sin(angle)]
  })
}

const hand: Contours = [[
  ...knuckle(0, 9, 9), ...knuckle(18.5, 40.5, 9.5), ...knuckle(36.5, 44.5, 8.5), ...knuckle(53, 51, 8),
  [61, 65], [60.5, 70], [59, 76], [54, 87], [53, 91], [53, 100], [3, 100],
  [3, 94], [2.4, 92], [1, 90], [-13, 77], [-20, 69], [-30, 55], [-32, 51], [-33, 48],
  [-33, 46], [-32.5, 44.5], [-31, 43], [-29, 42], [-27, 41.5], [-23, 41.5], [-19, 43],
  [-15, 46], [-11, 51], [-10, 51.5], [-9.3, 51], [-9, 50],
]]

const folds: Contours = [
  [[9, 34], [9, 48]],
  [[28, 38], [28, 52]],
  [[45, 45], [45, 56]],
  [[13, 68], [13, 79]],
  [[27, 68], [27, 81]],
  [[41, 68], [41, 79]],
]

const clamp = ramp(0, 1)

export type Contact = {
  target: Actor
  tip?: Cluster
  at: number
  land: number
  lift: number
  end: number
  offset: readonly [number, number]
}

type Press = {
  at: number
  tip?: Cluster
  from?: number
  offset?: readonly [number, number]
  arc?: Partial<Record<'x' | 'y' | 'z', number>>
  bias?: number
  attack?: number
  hold?: number
  release?: number
  scale?: number
  sound?: string
  gain?: number
}

export function press(target: Actor, {
  at, tip, attack = .08, hold = 0, release = .14, scale = .955, from = at - attack - .38,
  offset = [0, 0], arc, bias, sound, gain,
}: Press) {
  const w = target.world
  const land = at - attack, lift = at + hold, end = lift + release
  if (![at, hold, scale, ...offset].every(Number.isFinite) || at < 0 || lift >= w.spec.duration || hold < 0 || scale <= 0 || offset.length !== 2)
    throw new Error(`${target.id} needs a press inside the film, nonnegative hold, positive scale and finite offset [x,y]`)
  const push = ease(land, at), relax = ease(lift, end)
  const pressure = (t: number) => w.within(null, t, shown => push(shown) * (1 - relax(shown)))
  if (tip) {
    tip.reach(target, { at: from, by: land, until: end, offset, arc, bias })
    tip.add({ pressure })
  }
  target.add({ scale }, pressure, 'mul')
  if (sound) w.cue(at, sound, { on: target, gain })
  w.contacts.push({ target, tip, at, land, lift, end, offset })
  return { pressure, land, at, lift, end }
}

export function pointer(w: World, opts: Pointer) {
  const isHand = opts.kind === 'hand'
  const { kind, size, pressure = 0, fill = isHand ? '#ffffff' : '#182136', stroke = isHand ? '#0d1018' : '#ffffff',
    strokeWidth = size * (isHand ? 0.052 : 0.044), elev = 0, ...props } = opts
  if (!isHand && kind !== 'arrow') throw new Error('pointer kind must be hand or arrow')
  if (![size, strokeWidth, elev].every(Number.isFinite) || size <= 0 || strokeWidth <= 0 || strokeWidth * 2 >= size || elev < 0)
    throw new Error('pointer needs positive size, stroke width below half its height and nonnegative elevation')
  if (typeof pressure !== 'function' && !Number.isFinite(pressure)) throw new Error('pointer pressure must be a number or a signal')
  const scale = (size - 2 * strokeWidth) / 100
  const points = (paths: Contours): Contours => paths.map(line => line.map(([x, y]) => [x * scale, y * scale + strokeWidth]))
  const outline = points(isHand ? hand : arrow)
  const xs = outline[0].map(([x]) => x)
  const left = Math.min(...xs) - strokeWidth
  const width = Math.max(...xs) + strokeWidth - left
  const bounds = { w: width, h: size, ax: -left / width, ay: 0 }
  const root = w.group({ ...props, ...bounds, uniforms: { ...props.uniforms, pressure: typeof pressure === 'number' ? pressure : 0 } })
  if (typeof pressure === 'function') root.add({ pressure })
  const body = w.shape({ parent: root, ...bounds, points: outline, fill, stroke, strokeWidth, radius: strokeWidth, elev })
  body.add({ sx: () => isHand ? -0.065 : -0.14, sy: () => -0.16, elev: () => -elev * 0.8 }, t => {
    const value = root.num('pressure', t)
    if (!Number.isFinite(value)) throw new Error(`${root.id} has invalid pressure at ${t}s`)
    return clamp(value)
  })
  if (isHand) w.shape({ parent: body, points: points(folds), open: true, stroke, strokeWidth: strokeWidth * 0.83 })
  return root
}
