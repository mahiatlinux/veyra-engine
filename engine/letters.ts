import { lift, ramp } from './motion/signals.ts'
import type { Signal } from './motion/track.ts'
import { measurePath } from './path.ts'
import type { Text } from './world.ts'

type WordPose = { x: number; y: number; z?: number; scale?: number; rz?: number }

export function arrange(line: Text, poses: readonly WordPose[], weight: Signal, delay = 0) {
  const words = [...Map.groupBy(line.glyphs.elements(), e => e.word).values()]
  if (words.length !== poses.length) throw new Error(`${line.id} needs ${words.length} word positions`)
  if (!Number.isFinite(delay)) throw new Error('arrange needs a finite word delay')
  for (const [i, letters] of words.entries()) {
    const { x, y, z = 0, rz = 0, scale = 1 } = poses[i]
    if (![x, y, z, rz, scale].every(Number.isFinite)) throw new Error(`invalid pose for word ${i}`)
    const cx = (Math.min(...letters.map(e => e.x - e.w / 2)) + Math.max(...letters.map(e => e.x + e.w / 2))) / 2
    const cy = letters[0].y
    const word = line.world.all(...letters.map(e => e.part))
    const mix = (t: number) => weight(t - i * delay)
    const angle = (t: number) => rz * mix(t) * Math.PI / 180
    const size = (t: number) => 1 + (scale - 1) * mix(t)
    word.add({
      x: (t, e) => (x - cx) * mix(t) + (e.x - cx) * (size(t) * Math.cos(angle(t)) - 1),
      y: (t, e) => (y - cy) * mix(t) + (e.x - cx) * size(t) * Math.sin(angle(t)),
      z: t => z * mix(t),
      rz: t => rz * mix(t),
    }).add({ scale: size }, 1, 'mul')
  }
}

export type Entrance = 'fall' | 'fold' | 'roll' | 'fan'

export function enter(line: Text, style: Entrance, lead: number, speed: number, spread: number, sense: number) {
  const letters = line.glyphs.elements()
  const em = line.fontSize
  const last = letters.at(-1)!.word
  for (const { part, word, u, h, rnd } of letters) {
    const order = sense > 0 ? u : 1 - u
    const ray = u * 2 - 1
    const phase = style === 'fold' ? word / Math.max(1, last)
      : style === 'fan' ? Math.abs(ray)
      : style === 'fall' ? 0.7 * order + 0.15 * (1 + rnd('drop')) : order
    const at = lead + phase * spread
    const progress = ramp(at, at + speed)
    const remaining = (t: number) => (1 - progress(t)) ** 3
    const reveal = ramp(at, at + speed * 0.32)
    part.add({ opacity: () => -1 }, t => (1 - reveal(t)) ** 3)
    if (style === 'fall') {
      const height = em * (0.81 + 0.12 * rnd('height'))
      const tilt = 14 * rnd('angle')
      part.add({ y: () => -height, rz: () => tilt }, t => {
        const p = progress(t)
        if (p < 0.6) return 1 - (p / 0.6) ** 2
        const rebound = (p - 0.6) / 0.4
        return -0.33 * rebound * (1 - rebound) ** 2
      })
    } else if (style === 'fold') {
      const angle = (t: number) => sense * 86 * remaining(t)
      part.add({
        rx: angle,
        y: t => h / 2 * (1 - Math.cos(angle(t) * Math.PI / 180)),
        z: t => -h / 2 * Math.sin(angle(t) * Math.PI / 180),
      }, t => Number(t < at + speed))
    } else if (style === 'roll') {
      part.add({ x: () => -sense * em * 0.74, rz: () => -sense * 116 }, remaining)
    } else {
      part.add({
        x: () => -ray * em * 0.58, y: () => sense * em * (0.16 + 0.39 * ray ** 2),
        rz: () => sense * ray * 38, ry: () => -ray * 58, scale: () => -0.53,
      }, remaining)
    }
  }
}

export function bend(line: Text, { at, span, height, travel }: { at: number; span: number; height: number; travel: number }) {
  if (![at, span, height, travel].every(Number.isFinite) || span <= 0) throw new Error('bend needs at, positive span, height and travel')
  const k = 2 * Math.PI / line.size(at)[0]
  const amplitude = (t: number) => line.fontSize * height * lift(t, at, span)
  line.glyphs.add({
    y: (t, e) => amplitude(t) * Math.sin(e.x * k - travel * (t - at) / span),
    rz: (t, e) => Math.atan(k * amplitude(t) * Math.cos(e.x * k - travel * (t - at) / span)) * 180 / Math.PI,
  })
}

export function followPath(line: Text, points: [number, number][], position: Signal, weight: Signal) {
  if (!Array.isArray(points) || points.length < 2 || points.some((p, i) =>
    !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite) ||
    i > 0 && p[0] === points[i - 1][0] && p[1] === points[i - 1][1]))
    throw new Error('followPath needs at least two distinct consecutive xy points')
  const path = measurePath(points, false)
  for (const { part, x, y, w } of line.glyphs.elements()) {
    let last = NaN
    const offset = { x: 0, y: 0, angle: 0 }
    const pose = (t: number) => {
      if (last === t) return offset
      const s = position(t) * path.length + x
      const [px, py] = path.at(s)
      const half = Math.max(w * 0.5, 0.5)
      const [ax, ay] = path.at(s - half)
      const [bx, by] = path.at(s + half)
      offset.x = px - x
      offset.y = py - y
      offset.angle = Math.atan2(by - ay, bx - ax) * 180 / Math.PI
      last = t
      return offset
    }
    part.add({
      x: t => pose(t).x, y: t => pose(t).y, rz: t => pose(t).angle,
    }, weight)
  }
}
