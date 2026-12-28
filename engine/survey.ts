import { cutFrames, inPlay, type Header } from './film.ts'
import type { Clock } from './motion/clock.ts'
import { apply } from './motion/matrix.ts'
import { CAMERA_FAR, CAMERA_NEAR, Shape, Text, type Actor, type Part, type World } from './world.ts'

const RATE = 60
const MARGIN = 0.012

export type Finding = { rule: string; t: number; severity: 'error' | 'warning'; message: string }
export type HeardCue = { t: number; sound: string; gain: number; rate: number; pan: number; bend: number | null }
export type Concurrency = { t: number; changing: string[]; slow: number; medium: number; fast: number }
export type Span = { id: string; kind: string; words: string; from: number; to: number; peak: number; cap: number; beatFrom: string; beatTo: string }
export type Measured = {
  overlap: number
  speeds: number
  peakSpeed: number
  still: number
  longestStill: number
  onBeat: number
  typePeak: number
  typeSmall: number
  carried: number
  lead: number
}
export type Survey = { findings: Finding[]; contacts: { id: string; at: number; times: number[] }[]; table: Concurrency[]; spans: Span[]; measured: Measured; sound: { cues: HeardCue[]; music: number | null; bends: { rate: number; marks: number[] }[] }; readable: { id: string; t: number; box: [number, number, number, number] }[] }

type Sample = { x0: number; y0: number; x1: number; y1: number; cx: number; drift: number; alpha: number; speed: number; letters: number; own: number; cap: number; front: boolean }

const CHANGE: Record<string, number> = { x: 30, y: 30, z: 30, w: 30, h: 30, wx: 30, wy: 30, wz: 30, scale: 0.08, sx: 0.08, sy: 0.08, rx: 4, ry: 4, rz: 4, opacity: 0.4, blur: 12, typed: 2, radius: 25, tracking: 0.05, free: 0.3, zoom: 0.05, img: 0.4, gradMix: 0.4, trimTo: 0.3, trimFrom: 0.3 }

function ownChange(part: Part, t: number): number {
  let most = 0
  for (const name of part.opened()) {
    if (typeof part.rests[name] === 'string') {
      const [a, b] = [part.col(name, t - 1 / 60), part.col(name, t + 1 / 60)]
      most = Math.max(most, (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * 30) / 0.6)
      continue
    }
    if (name === 'frame' && part instanceof Shape && part.take) {
      if (part.shot(t) !== part.shot(t - 1 / RATE)) most = Math.max(most, 2)
      continue
    }
    const speed = Math.abs(part.num(name, t + 1 / 120) - part.num(name, t - 1 / 120)) * 60
    const unit = CHANGE[name] ?? (/^p\d+[xy]$/.test(name) ? 30 : part instanceof Text && part.tags.includes(name) ? (part.face.axes[name].max - part.face.axes[name].min) * 0.1 : 0.5)
    most = Math.max(most, speed / unit)
  }
  return most
}

function onPlate(a: Actor): Actor | null {
  for (let p = a.parent; p; p = p.parent) if (p instanceof Shape && p.col('fill', 0)[3] > 0.9) return p
  return null
}

const buried = (a: Actor): boolean => a.hidden || (a.parent !== null && buried(a.parent))

function alphaOf(a: Actor, t: number): number {
  const own = a.num('opacity', t)
  return a.parent && a.num('free', t) === 0 ? own * alphaOf(a.parent, t) : own
}

function sample(world: World, a: Actor, t: number, before: [number, number, number][]): Sample {
  const points = world.corners(a, t)
  const front = points.every((p) => p[2] > CAMERA_NEAR && p[2] < CAMERA_FAR)
  let [dx, dy, lit, own, letters] = [0, 0, 1, ownChange(a, t), 0]
  if (a instanceof Text) {
    const cells = a.cells.filter((c) => c.seat.char.trim() !== '' && c.seat.i < a.num('typed', t))
    const some = cells.length > 14 ? cells.filter((_, i) => i % Math.ceil(cells.length / 14) === 0) : cells
    lit = some.length ? some.reduce((s, c) => s + c.num('opacity', t) * Math.min(1, Math.abs(c.num('scale', t) * c.num('sy', t))), 0) / some.length : 0
    for (const c of some) {
      const spot = c.spot(t)
      const [here, earlier] = [c.local(t, spot), c.local(t - 1 / RATE, spot)]
      dx += (here[12] - spot[0]) / some.length
      dy += (here[13] - spot[1]) / some.length
      const motion = Math.hypot(here[12] - earlier[12], here[13] - earlier[13], here[14] - earlier[14]) * RATE
      const turnX = Math.hypot(here[0] - earlier[0], here[1] - earlier[1], here[2] - earlier[2]) * RATE * c.seat.w / 2
      const turnY = Math.hypot(here[4] - earlier[4], here[5] - earlier[5], here[6] - earlier[6]) * RATE * c.seat.h / 2
      letters += c.num('opacity', t) * Math.max(motion, turnX, turnY) / some.length
      own = Math.max(own, ownChange(c, t), c.num('loose', t) === 0 ? 0 : motion / CHANGE.x)
    }
  }
  const scale = front ? Math.hypot(points[3][0] - points[0][0], points[3][1] - points[0][1]) / Math.max(1e-6, a.size(t)[1]) : 0
  const xs = points.map((p) => p[0] + dx * scale)
  const ys = points.map((p) => p[1] + dy * scale)
  const speed = front ? Math.max(...points.map((p, i) => Math.hypot(p[0] - before[i][0], p[1] - before[i][1]))) * RATE : 0
  const centre = (list: number[][], k: number) => list.reduce((s, p) => s + p[k], 0) / 4
  return {
    drift: front ? Math.hypot(centre(points, 0) - centre(before, 0), centre(points, 1) - centre(before, 1)) * RATE : 0,
    x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), cx: (Math.min(...xs) + Math.max(...xs)) / 2,
    alpha: alphaOf(a, t) * lit, speed, own: a.num('loose', t) === 0 ? own : Math.max(own, speed / CHANGE.x), front,
    cap: a instanceof Text ? a.fontSize * a.face.capHeight * scale : 0, letters: letters * scale,
  }
}

function entrance(a: Text | Shape, start: number): string {
  const motion = (part: Part) => {
    const moves: string[] = []
    for (const [name, threshold] of Object.entries({ x: 20, y: 20, z: 30, scale: 0.12, sx: 0.12, sy: 0.12, rx: 6, ry: 6, rz: 3, opacity: 0.4, blur: 6 })) {
      if (!part.moved(name)) continue
      const change = part.num(name, start + 0.5) - part.num(name, start)
      if (Math.abs(change) >= threshold) moves.push(name + Math.sign(change))
    }
    return moves.join(',')
  }
  const parts: Part[] = [a]
  if (a instanceof Text) {
    const letters = a.cells.filter(c => c.seat.char.trim())
    if (letters.length) parts.push(letters[0], letters.at(-1)!)
  }
  const moves = parts.map(motion)
  return moves.some(Boolean) ? moves.join('/') : ''
}

function inkBox(world: World, a: Text, t: number): [number, number, number, number] {
  const m = a.matrix(t)
  const spots = a.outlines(t).flatMap((o) => [-0.5, 0.5].flatMap((u) => [-0.5, 0.5].map((v) => {
    const [x, y, z] = apply(m, o.x + u * o.w, o.y + v * o.h, 0)
    return world.project([x, y, z], t)
  })))
  const [xs, ys] = [spots.map((p) => p[0]), spots.map((p) => p[1])]
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

export function heardFrom(world: World, duration: number): Survey['sound'] {
  const clockOf = (on: Part | null) => (on ? on.clock : world.time)
  const clocks = [...new Set([world.time, ...world.cues.map((c) => clockOf(c.on))])].filter((c) => c !== null)
  const bend = (clock: Clock | null) => (clock ? clocks.indexOf(clock) : null)
  return {
    cues: world.cues.map(({ on, ...cue }) => ({ ...cue, bend: bend(clockOf(on)), pan: on ? Math.max(-0.5, Math.min(0.5, world.project(on.place(cue.t), cue.t)[0] / world.frame[0])) : 0 })),
    music: bend(world.time),
    bends: clocks.map((c) => ({ rate: 480, marks: Array.from({ length: Math.ceil(duration * 480) + 2 }, (_, i) => c.at(i / 480)) })),
  }
}

export function survey(world: World, header: Header, pictures: ReadonlyMap<string, { w: number; h: number }>): Survey {
  const [fw, fh] = world.frame
  const count = Math.floor(header.duration * RATE)
  const actors = world.actors.filter((a) => a.kind !== 'group' && !buried(a))
  const groups = world.actors.filter((a) => a.kind === 'group' && !buried(a))
  const times = Array.from({ length: count }, (_, i) => i / RATE)
  const tracks = new Map(actors.map((a) => [a, [] as Sample[]]))
  for (const t of times) {
    const before = actors.map((a) => world.corners(a, Math.max(0, t - 1 / RATE)))
    actors.forEach((a, k) => tracks.get(a)!.push(sample(world, a, t, before[k])))
  }
  const findings: Finding[] = []
  const say = (rule: string, t: number, severity: Finding['severity'], message: string) => findings.push({ rule, t: Math.round(t * 100) / 100, severity, message })
  const contacts = world.contacts.map(({ target, tip, at, offset, land, lift, end }) => {
    const steps = Math.ceil((lift - at) * header.fps)
    for (let i = 0; i <= steps; i++) {
      const t = Math.min(lift, at + i / header.fps)
      const [x, y, z] = apply(target.matrix(t), offset[0], offset[1], 0)
      const [px, py, depth] = world.project([x, y, z], t)
      if (depth < CAMERA_NEAR || depth > CAMERA_FAR || Math.abs(px) > fw / 2 || Math.abs(py) > fh / 2 || buried(target) || alphaOf(target, t) < .08) {
        say('ui-contact', t, 'warning', `The contact on ${target.id} is outside the frame or hidden. Check the crop and timing.`)
        break
      }
      if (tip) {
        const [tx, ty] = world.project(tip.place(t), t)
        const error = Math.hypot(tx - px, ty - py)
        if (error > 1 || buried(tip) || alphaOf(tip, t) < .08) {
          say('ui-contact', t, 'warning', `${tip.id} is ${error.toFixed(1)} px from ${target.id} at ${Math.round(alphaOf(tip, t) * 100)}% opacity. Keep the tip visible and attached until release.`)
          break
        }
      }
    }
    const times = [land - .12, land, at, lift > at ? (at + lift) / 2 : (at + end) / 2, end, end + .16]
    return { id: target.id, at, times: times.map(t => Math.max(0, Math.min(header.duration - 1 / header.fps, t))) }
  }).sort((a, b) => a.at - b.at)

  const inside = (s: Sample) => {
    const w = Math.min(s.x1, fw / 2) - Math.max(s.x0, -fw / 2)
    const h = Math.min(s.y1, fh / 2) - Math.max(s.y0, -fh / 2)
    return s.front && w > 0 && h > 0 ? (w * h) / (fw * fh) : 0
  }
  const seen = (s: Sample) => s.alpha > 0.08 && inside(s) > 0.0004
  const beatAt = (t: number) => header.beats.find((b) => t >= b.from && t < b.to)?.name ?? ''

  const spans: Span[] = []
  const unseen: string[] = []
  const entrances = new Map<string, number[]>()
  for (const [a, track] of tracks) {
    const shown = track.flatMap((s, i) => (seen(s) ? [i] : []))
    if (shown.length === 0) {
      if (track.every((s) => s.front) && (!header.beats.length || a.parent === null)) unseen.push(a.id)
      continue
    }
    const [from, to] = [shown[0] / RATE, (shown.at(-1)! + 1) / RATE]
    const headline = a instanceof Text && shown.some(i => track[i].cap > fh * 0.055)
    const image = a instanceof Shape && a.image && shown.some(i => inside(track[i]) > 0.045)
    if ((headline || image) && to - from > 0.5) {
      const move = entrance(a, from)
      if (move) {
        const key = a.kind + ':' + move
        if (!entrances.has(key)) entrances.set(key, [])
        entrances.get(key)!.push(from)
      }
    }
    spans.push({ id: a.id, kind: a.kind, words: a instanceof Text ? a.content(to) : '', from, to, peak: Math.max(...track.map((s) => (seen(s) ? s.speed : 0))), cap: Math.max(...shown.map((i) => track[i].cap)) / fh, beatFrom: beatAt(from), beatTo: beatAt(to - 1 / RATE) })
  }
  if (unseen.length) say('never-seen', 0, 'warning', `These never come into frame: ${unseen.join(', ')}. Scenery you do not pass is fine, anything you meant to be seen is not.`)

  for (const [key, arrivals] of entrances) {
    const times: number[] = []
    for (const t of arrivals.sort((a, b) => a - b)) {
      if (!times.length || t - times.at(-1)! >= 1) times.push(t)
    }
    if (times.length < 4) continue
    const subject = key.startsWith('text:') ? 'Headlines' : 'Images'
    say('repeated-entry', times[0], 'warning', `${subject} enter with similar motion ${times.length} times at ${times.map(t => t.toFixed(2)).join(', ')} s. Check the recurring move. Can the previous action bring in the next subject?`)
  }

  const table: Concurrency[] = []
  let locked = 0, longest = 0, last = 0
  const reframed = (prev: Sample, now: Sample) => {
    if (Math.min(prev.alpha, now.alpha) < .12 || inside(prev) < .06 || inside(now) < .06) return false
    const size = (s: Sample) => Math.max((s.x1 - s.x0) / fw, (s.y1 - s.y0) / fh)
    const travel = Math.hypot((now.cx - prev.cx) / fw, (now.y0 + now.y1 - prev.y0 - prev.y1) / (2 * fh))
    return travel > .07 || Math.abs(Math.log(size(now) / size(prev))) > .17
  }
  const stillness: boolean[] = times.map((t, i) => {
    if (ownChange(world.camera, t) > 0.35) return false
    for (const track of tracks.values()) if (seen(track[i]) && (track[i].own > 0.35 || track[i].speed > 14)) return false
    return true
  })
  for (let i = 0; i < count; i += RATE / 10) {
    const t = times[i]
    const changing: string[] = []
    let [slow, medium, fast] = [0, 0, 0]
    const tally = (id: string, speed: number) => {
      changing.push(id)
      if (speed > 900) fast++
      else if (speed > 160) medium++
      else slow++
    }
    const reach = Math.max(...['x', 'y', 'z'].map(k => Math.abs(world.camera.vel(k, t)) * world.camera.num('zoom', t)), Math.abs(world.camera.vel('zoom', t)) * 600)
    if (ownChange(world.camera, t) > 0.5) {
      tally('camera', reach)
    }
    let travel = false
    for (const [a, track] of tracks) {
      if (!travel && i > 0 && reframed(track[i - RATE / 10], track[i])) travel = true
      if (track[i].own > 1 && seen(track[i])) tally(a.id, Math.max(track[i].speed, track[i].letters))
    }
    for (const g of groups) if (ownChange(g, t) > 1 && g.children.some((c) => tracks.has(c) && seen(tracks.get(c)![i]))) tally(g.id, world.corners(g, t).reduce((m, p, k) => Math.max(m, Math.hypot(p[0] - world.corners(g, t - 1 / 60)[k][0], p[1] - world.corners(g, t - 1 / 60)[k][1]) * 60), 0))
    table.push({ t, changing, slow, medium, fast })
    const fixed = !travel && reach < 15 && ['rx', 'ry', 'rz', 'fov'].every(k => Math.abs(world.camera.vel(k, t)) < 1)
    if (fixed && inPlay(header, t)) locked++
    else locked = 0
    if (locked > longest) {
      longest = locked
      last = table.length
    }
  }
  if (longest >= 45) {
    const run = table.slice(last - longest, last)
    if (run.filter(r => r.fast > 0 || r.medium > 0).length >= 9)
      say('local-motion', run[0].t, 'warning', `${run[0].t.toFixed(1)} to ${(last / 10).toFixed(1)}s. The framing barely changes as smaller elements move. Can a detail lead the eye further? Keep a deliberate hold.`)
  }

  const resting = (s: Sample) => s.alpha > 0.6 && s.drift < 260
  const texts = [...tracks].filter((e): e is [Text, Sample[]] => e[0] instanceof Text)
  const readable: Survey['readable'] = []
  const lines: { words: string; from: number; to: number; needed: number; cap: number }[] = []
  const runOf = (track: Sample[], test: (s: Sample, i: number) => boolean) => {
    let best = [0, 0]
    let start = -1
    track.forEach((s, i) => {
      if (test(s, i)) {
        if (start < 0) start = i
        if (i + 1 - start > best[1] - best[0]) best = [start, i + 1]
      } else start = -1
    })
    return best
  }
  for (const [a, track] of tracks) {
    if (!(a instanceof Shape) || !a.image) continue
    const pic = pictures.get(a.image)
    const grown = times.map((t, i) => {
      if (track[i].alpha < 0.5 || inside(track[i]) < 0.002 || a.num('img', t) < 0.5) return 0
      const [w, h] = a.size(t)
      if (w <= 0 || h <= 0) return 0
      const c = world.corners(a, t)
      const edge = (i: number, j: number) => Math.hypot(c[i][0] - c[j][0], c[i][1] - c[j][1])
      const scale = Math.max(edge(0, 1) / w, edge(3, 2) / w, edge(0, 3) / h, edge(1, 2) / h)
      return scale * (a.take ? 1 / a.take.sharp : a.imageScale(t, w, h, pic!))
    })
    const [from, to] = runOf(track, (_, i) => grown[i] > 1.15)
    if (to - from < RATE * 0.2) continue
    const most = Math.max(...grown.slice(from, to))
    const density = a.take ? Math.ceil(a.take.sharp * most) : 0
    const fix = a.take && density <= 20 && Math.max(a.take.w, a.take.h) * density <= 8192
      ? `Record with --sharp ${density} or capture a smaller window.`
      : `Capture the detail at ${Math.ceil(most * 10) / 10}x its current pixel density or rebuild it as live layers.`
    say('soft-screen', from / RATE, 'warning', `${a.id} (${a.image}) magnifies source pixels up to ${most.toFixed(2)}x from ${(from / RATE).toFixed(2)} to ${(to / RATE).toFixed(2)} s. ${fix}`)
  }

  for (const [a, track] of texts) {
    const span = spans.find((s) => s.id === a.id)
    if (!span) continue
    const [from, to] = runOf(track, (s) => resting(s) && inside(s) > 0)
    const dwell = (to - from) / RATE
    const mid = track[Math.floor((from + to) / 2)]
    const big = span.cap > 0.035
    const words = span.words.trim().split(/\s+/).length
    const needed = Math.min(2.2, 0.16 + words * 0.16)
    const texture = dwell < 0.08
    if (big && !texture && dwell < needed) say('too-fast-to-read', span.from, dwell < needed * 0.6 ? 'error' : 'warning', `"${span.words.slice(0, 40)}" (${a.id}) is readable for ${dwell.toFixed(2)} s and needs about ${needed.toFixed(2)} s. Land it sooner, hold it longer, or cut words.`)
    if (dwell < 0.2) continue
    if (big && dwell >= needed * 0.6) lines.push({ words: span.words, from: from / RATE, to: to / RATE, needed, cap: span.cap })
    if (big) {
      readable.push({ id: a.id, t: (from + to) / 2 / RATE, box: [mid.x0, mid.y0, mid.x1, mid.y1] })
      if (mid.cap > .065 * fh && dwell > needed + .65) {
        const [a0, a1] = runOf(track, (s, i) => i >= from && i < to && Math.max(s.speed, s.letters) < .09 * Math.min(fw, fh) && inPlay(header, times[i]))
        if (a1 - a0 > (needed + .65) * RATE && a.content(a0 / RATE) === a.content((a1 - 1) / RATE))
          say('held-type', a0 / RATE, 'warning', `“${a.content(a0 / RATE).slice(0, 36)}” barely travels for ${((a1 - a0) / RATE).toFixed(1)}s.`)
      }
    }
    const huge = span.cap > 0.28
    const passing = mid.speed > 60
    const frame = [-fw * (0.5 - MARGIN), -fh * (0.5 - MARGIN), fw * (0.5 - MARGIN), fh * (0.5 - MARGIN)]
    let masked = 0
    for (let k: Actor | null = a; k; k = k.parent)
      if (k.clip) {
        const edge = world.corners(k.clip, (from + to) / 2 / RATE)
        const [xs, ys] = [edge.map((p) => p[0]), edge.map((p) => p[1])]
        masked = Math.max(masked, Math.min(...xs) - mid.x0, mid.x1 - Math.max(...xs), Math.min(...ys) - mid.y0, mid.y1 - Math.max(...ys))
      }
    if (big && !passing && masked > mid.cap * 0.12) say('masked-text', (from + to) / 2 / RATE, 'error', `"${span.words.slice(0, 40)}" (${a.id}) loses ${Math.round(masked)} px to the shape it is clipped by while it is being read.`)
    const ink = big && !huge && !passing ? inkBox(world, a, (from + to) / 2 / RATE) : frame
    const cut = Math.max(frame[0] - ink[0], ink[2] - frame[2], frame[1] - ink[1], ink[3] - frame[3])
    if (cut > 0) say('cropped-text', (from + to) / 2 / RATE, 'error', `"${span.words.slice(0, 40)}" (${a.id}) runs ${Math.round(cut)} px past the safe edge while it is being read. Make it smaller, wrap it, or move the camera.`)
    for (const [b, other] of texts) {
      const [large, small] = [Math.max(track[from].cap, 1), Math.max(other[from].cap, 1)].sort((p, q) => q - p)
      if (b.id <= a.id || large > small * 2.5 || onPlate(a) !== onPlate(b)) continue
      const [clashFrom, clashTo] = runOf(track, (s, i) => {
        const o = other[i]
        if (!resting(s) || !resting(o) || !seen(s) || !seen(o)) return false
        const w = Math.min(s.x1, o.x1) - Math.max(s.x0, o.x0)
        const h = Math.min(s.y1, o.y1) - Math.max(s.y0, o.y0)
        return w > 0 && h > 0 && w * h > 0.18 * Math.min((s.x1 - s.x0) * (s.y1 - s.y0), (o.x1 - o.x0) * (o.y1 - o.y0))
      })
      if ((clashTo - clashFrom) / RATE > 0.25) say('text-collision', clashFrom / RATE, 'error', `"${a.content(clashFrom / RATE).slice(0, 24)}" (${a.id}) and "${b.content(clashFrom / RATE).slice(0, 24)}" (${b.id}) sit on top of each other for ${((clashTo - clashFrom) / RATE).toFixed(2)} s. One has to leave before the other lands.`)
    }
  }

  const missed: typeof lines = []
  const unread = new Set(lines)
  for (let t = 0; unread.size > 0; ) {
    const open = [...unread].filter((l) => l.from <= t && l.to > t).sort((a, b) => b.cap - a.cap)
    if (open.length === 0) {
      t = Math.min(...[...unread].map((l) => l.from))
      continue
    }
    unread.delete(open[0])
    if (open[0].to - t < open[0].needed * 0.6) missed.push(open[0])
    else t += open[0].needed
    for (const l of unread)
      if (l.to <= t) {
        unread.delete(l)
        missed.push(l)
      }
  }
  for (const b of header.beats) {
    const lost = missed.filter((l) => l.from >= b.from && l.from < b.to)
    if (lost.length) say('too-much-to-read', lost[0].from, 'error', `There are more words up during "${b.name}" than anyone can read before they go. Likely missed: ${lost.map((l) => `"${l.words.slice(0, 40)}"`).join(', ')}.`)
  }

  const cover = times.map((_, i) => {
    let most = 0
    for (const track of tracks.values()) if (seen(track[i])) most = Math.max(most, inside(track[i]) * track[i].alpha)
    return most
  })
  let empty = -1
  cover.forEach((c, i) => {
    const bare = c < 0.006
    if (bare && empty < 0) empty = i
    if (empty >= 0 && (!bare || i === count - 1)) {
      if (i - empty > RATE * 0.22) say('empty-frame', empty / RATE, 'error', `Nothing but background from ${(empty / RATE).toFixed(2)} to ${(i / RATE).toFixed(2)} s. Let the next thing arrive while the last one is still leaving.`)
      empty = -1
    }
  })

  let longestStill = 0
  let stillFrom = -1
  stillness.forEach((s, i) => {
    if (s && stillFrom < 0) stillFrom = i
    if (stillFrom >= 0 && (!s || i === count - 1)) {
      const length = (i - stillFrom) / RATE
      const ending = i >= count - 2 || stillFrom / RATE > header.duration - 2.6
      const held = header.beats.some((b) => b.hold && stillFrom / RATE >= b.from - 0.1 && i / RATE <= b.to + 0.1)
      if (!ending) longestStill = Math.max(longestStill, length)
      if (!ending && !held && length > 0.3) say('dead-hold', stillFrom / RATE, 'warning', `Nothing moves from ${(stillFrom / RATE).toFixed(2)} to ${(i / RATE).toFixed(2)} s. Check whether the pause earns its time.`)
      stillFrom = -1
    }
  })

  const cuts = cutFrames(header, RATE)
  for (const a of actors) {
    const track = tracks.get(a)!
    for (let i = 2; i < count - 1; i++) {
      if (cuts.has(i)) continue
      const [p, s] = [track[i - 1], track[i]]
      if (!seen(p) || !seen(s)) {
        if (s.alpha - p.alpha > 0.7 && inside(s) > 0.03 && inside(p) > 0.03 && header.mode === 'continuous') {
          say('pops-in', times[i], 'warning', `${a.id} appears in a single frame. Give it somewhere to come from, or cut on an accent on purpose.`)
          break
        }
        continue
      }
      const jump = Math.hypot(s.cx - p.cx, s.y0 - p.y0)
      const usual = Math.max(cuts.has(i - 2) ? 0 : track[i - 2].speed, cuts.has(i + 1) ? 0 : track[i + 1].speed) / RATE
      const wrapped = Math.min(inside(p), inside(s)) < 0.25 * Math.max((s.x1 - s.x0) * (s.y1 - s.y0), 1) / (fw * fh)
      if (jump > 140 && jump > usual * 3 && !wrapped && header.mode === 'continuous') {
        say('teleports', times[i], 'error', `${a.id} jumps ${Math.round(jump)} px in one frame. Retarget it instead of setting it.`)
        break
      }
    }
  }

  const beats = header.beats
  let carried = 0
  const resets: number[] = []
  beats.slice(1).forEach((b, i) => {
    const prev = beats[i]
    const start = Math.max(0, Math.floor((b.from - 0.35) * RATE))
    const end = Math.min(count, Math.ceil((b.from + 0.35) * RATE))
    const left = Math.max(0, Math.floor((b.from - 0.12) * RATE))
    const right = Math.min(count - 1, Math.ceil((b.from + 0.2) * RATE))
    let through = false
    let travel = false
    for (const [a, track] of tracks) {
      const window = track.slice(start, end)
      const moving = window.some(s => s.alpha > 0.2 && inside(s) > 0.002 && s.speed > Math.min(fw, fh) * 0.25)
      const changing = window.some(s => seen(s) && s.own > 1)
      if (moving || changing && (a instanceof Text || a instanceof Shape && a.take)) travel = true
      if (!moving && !changing && !b.carries.includes(a.id)) continue
      if (track.slice(left, right + 1).every(seen)) through = true
    }
    const cut = [...cuts].some(n => n >= start && n < end)
    if (!travel && !cut && !prev.hold && !b.hold && prev.focus[0] !== b.focus[0]) resets.push(b.from)
    if (through) carried++
    else if (b.carries.length) say('nothing-carries', b.from, 'warning', `No element lives through the change from "${beats[i].name}" to "${b.name}". Check the intended handoff.`)
    const busy = table.filter((row) => row.t >= b.from - 0.3 && row.t <= b.from + 0.5)
    const most = Math.max(0, ...busy.map((r) => r.changing.length))
    if (most < Math.max(2, header.density * 0.6)) say('thin-change', b.from, 'warning', `Going into "${b.name}" at most ${most} things change together; this film asks for about ${header.density}. Let the camera, the surface and the words answer each other.`)
  })
  if (resets.length >= 3) say('static-changes', resets[0], 'warning', `The subject changes with little visible travel at ${resets.map(t => t.toFixed(2)).join(', ')} s. Check the transition rows. Where does the eye go when each subject leaves?`)
  for (const b of beats)
    for (const id of [...b.focus, ...b.carries]) {
      if (!world.actors.some((a) => a.id === id)) say('unknown-actor', b.from, 'error', `Beat "${b.name}" names ${id}, which is not in the film.`)
    }

  const landings: { t: number; weight: number }[] = []
  for (const track of tracks.values()) {
    let peak = 0
    track.forEach((s, i) => {
      if (!seen(s)) {
        peak = 0
        return
      }
      peak = Math.max(peak, s.speed)
      if (peak > 700 && s.speed < peak * 0.18) {
        const size = Math.sqrt(inside(s))
        landings.push({ t: times[i], weight: Math.min(1, size * 1.4) * Math.min(1, peak / 5000) * s.alpha })
        peak = 0
      }
    })
  }
  const strong = landings.sort((a, b) => b.weight - a.weight).filter((l, i, all) => l.weight > 0.05 && !all.slice(0, i).some((m) => Math.abs(m.t - l.t) < 0.11)).filter((l) => l.weight > 0.15)
  const marks = [...world.spec.beats, ...world.spec.beats.map((b, i, all) => (all[i + 1] === undefined ? b : (b + all[i + 1]) / 2))]
  const onBeat = strong.length && marks.length ? strong.filter((l) => marks.some((m) => Math.abs(m - l.t) < 0.07)).length / strong.length : 0

  const firstSeen = cover.findIndex((c) => c > 0.02) / RATE
  if (firstSeen > 0.35 || firstSeen < 0) say('slow-open', 0, 'warning', `The first ${firstSeen.toFixed(2)} s show almost nothing. Open on something already in motion.`)
  const active = table.filter((r) => r.t < header.duration - 2)
  const median = (v: number[]) => v.toSorted((a, b) => a - b)[Math.floor(v.length / 2)] ?? 0
  return {
    findings, table, spans, readable, contacts,
    measured: {
      overlap: median(active.map((r) => r.changing.length)),
      speeds: active.filter((r) => [r.slow, r.medium, r.fast].filter((v) => v > 0).length >= 2).length / Math.max(1, active.length),
      peakSpeed: Math.max(0, ...spans.map((s) => s.peak)),
      still: stillness.filter(Boolean).length / count,
      longestStill,
      onBeat,
      typePeak: Math.max(0, ...spans.map((s) => s.cap)),
      typeSmall: Math.min(1, ...spans.filter((s) => s.kind === 'text').map((s) => s.cap)),
      carried: beats.length > 1 ? carried / (beats.length - 1) : 1,
      lead: firstSeen,
    },
    sound: heardFrom(world, header.duration),
  }
}
