import type { Contours } from './world.ts'

export const MAX_POINTS = 320

function perimeter(points: [number, number][], closed: boolean): number[] {
  const marks = [0]
  const last = closed ? points.length : points.length - 1
  for (let i = 0; i < last; i++) {
    const [a, b] = [points[i], points[(i + 1) % points.length]]
    marks.push(marks[i] + Math.hypot(b[0] - a[0], b[1] - a[1]))
  }
  return marks
}

export function measurePath(points: [number, number][], closed: boolean) {
  const marks = perimeter(points, closed)
  const length = marks.at(-1)!
  function at(distance: number): [number, number] {
    let i = 0
    let end = marks.length - 1
    while (end - i > 1) {
      const mid = (i + end) >> 1
      if (distance < marks[mid]) end = mid
      else i = mid
    }
    const [a, b] = [points[i], points[end % points.length]]
    const f = (distance - marks[i]) / Math.max(1e-9, marks[end] - marks[i])
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
  }
  return { length, at }
}

export function resample(points: [number, number][], count: number, closed = true): [number, number][] {
  const path = measurePath(points, closed)
  return Array.from({ length: count }, (_, k) => path.at(path.length * k / (closed ? count : count - 1)))
}

export function simplify(ring: [number, number][], slack: number): [number, number][] {
  const keep = new Set([0, ring.length - 1])
  const split = (a: number, b: number) => {
    const [[x0, y0], [x1, y1]] = [ring[a], ring[b]]
    const length = Math.hypot(x1 - x0, y1 - y0)
    let [far, most] = [-1, slack]
    for (let i = a + 1; i < b; i++) {
      const off = length < 1e-6 ? Math.hypot(ring[i][0] - x0, ring[i][1] - y0) : Math.abs((x1 - x0) * (ring[i][1] - y0) - (y1 - y0) * (ring[i][0] - x0)) / length
      if (off > most) [far, most] = [i, off]
    }
    if (far < 0) return
    keep.add(far)
    split(a, far)
    split(far, b)
  }
  split(0, ring.length - 1)
  return ring.filter((_, i) => keep.has(i))
}

export function contoursOf(d: string, width: number, total: number): Contours {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  const parts = d.match(/[Mm][^Mm]*/g)
  if (!parts) throw new Error('path data has no move command')
  path.setAttribute('d', d)
  const whole = path.getTotalLength()
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.append(path)
  document.body.append(svg)
  const box = path.getBBox()
  svg.remove()
  const scale = width / box.width
  let offset = 0
  return parts.map((_, i) => {
    path.setAttribute('d', parts.slice(0, i + 1).join(''))
    const end = path.getTotalLength()
    const length = end - offset
    const count = Math.max(4, Math.round((total * length) / whole))
    path.setAttribute('d', d)
    const points = Array.from({ length: count }, (_, k): [number, number] => {
      const p = path.getPointAtLength(offset + (length * k) / count)
      return [(p.x - box.x - box.width / 2) * scale, (p.y - box.y - box.height / 2) * scale]
    })
    offset = end
    return points
  })
}

export function roundedOutline(w: number, h: number, radius: number, steps = 24): [number, number][] {
  const points: [number, number][] = []
  const r = Math.min(radius, w / 2, h / 2)
  const pill = r >= Math.min(w, h) / 2 - 0.01
  const n = pill ? 2 : 2.6
  const reach = pill ? r : Math.min(r * 1.25, Math.min(w, h) / 2)
  for (let q = 0; q < 4; q++) {
    const [cx, cy] = [[1, 1], [-1, 1], [-1, -1], [1, -1]][q]
    for (let i = 0; i <= steps; i++) {
      const a = (q + i / steps) * (Math.PI / 2)
      const [c, s] = [Math.cos(a), Math.sin(a)]
      const d = (Math.abs(c) ** n + Math.abs(s) ** n) ** (-1 / n)
      points.push([cx * (w / 2 - reach) + c * d * reach, cy * (h / 2 - reach) + s * d * reach])
    }
  }
  return points
}

function dense(ring: [number, number][]): [number, number][] {
  return ring.flatMap((p, i) => {
    const q = ring[(i + 1) % ring.length]
    const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 24))
    return Array.from({ length: n }, (_, j): [number, number] => [p[0] + ((q[0] - p[0]) * j) / n, p[1] + ((q[1] - p[1]) * j) / n])
  })
}

export type Cut = { x: number; y: number; angle: number; bow: number; wave: number }

export function cut(outline: [number, number][], { x, y, angle, bow, wave }: Cut): [[number, number][], [number, number][]] {
  const ring = dense(outline)
  const a = (angle * Math.PI) / 180
  const [dx, dy] = [Math.cos(a), Math.sin(a)]
  const off = (s: number) => bow * Math.cos(s / 260) + wave * (Math.sin(s / 90 + x) + 0.4 * Math.sin(s / 47 + y))
  const along = (p: [number, number]) => (p[0] - x) * dx + (p[1] - y) * dy
  const sides = ring.map((p) => (p[1] - y) * dx - (p[0] - x) * dy - off(along(p)))
  const keep = (sign: number): [number, number][] => {
    const out: [number, number][] = []
    const marks: { s: number; i: number }[] = []
    ring.forEach((p, i) => {
      const j = (i + 1) % ring.length
      const q = ring[j]
      const [u, v] = [sides[i] * sign, sides[j] * sign]
      if (u > 0) out.push(p)
      if (u > 0 === v > 0) return
      const k = u / (u - v)
      marks.push({ s: along([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]), i: out.length })
    })
    if (marks.length !== 2) throw new Error(`the cut at ${x}, ${y} crosses the edge ${marks.length} times, it has to cross it twice`)
    const [leaving, back] = sides[0] * sign > 0 ? marks : marks.toReversed()
    const n = Math.ceil(Math.abs(back.s - leaving.s) / 7)
    const seam = Array.from({ length: n + 1 }, (_, j): [number, number] => {
      const s = leaving.s + ((back.s - leaving.s) * j) / n
      const offset = off(s)
      return [x + dx * s - dy * offset, y + dy * s + dx * offset]
    })
    out.splice(leaving.i, 0, ...seam)
    return out
  }
  return [keep(-1), keep(1)]
}

const CELLS = 512

const traced = new Map<string, Contours>()

export function inkOf(d: string): Contours {
  const known = traced.get(d)
  if (known) return known
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', d)
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.append(path)
  document.body.append(svg)
  const box = path.getBBox()
  svg.remove()
  const unit = Math.max(box.width, box.height) / (CELLS - 6)
  const pen = new OffscreenCanvas(CELLS, CELLS).getContext('2d', { willReadFrequently: true })!
  pen.setTransform(1 / unit, 0, 0, 1 / unit, 3 - box.x / unit, 3 - box.y / unit)
  pen.fill(new Path2D(d))
  const ink = pen.getImageData(0, 0, CELLS, CELLS).data
  const at = (x: number, y: number) => ink[(y * CELLS + x) * 4 + 3] - 127.5
  const next = new Map<number, number>()
  const spots = new Map<number, [number, number]>()
  for (let y = 0; y < CELLS - 1; y++)
    for (let x = 0; x < CELLS - 1; x++) {
      const ring = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]]
      const depth = ring.map(([i, j]) => at(i, j))
      const sides = [2 * (y * CELLS + x), 2 * (y * CELLS + x + 1) + 1, 2 * ((y + 1) * CELLS + x), 2 * (y * CELLS + x) + 1]
      for (let k = 0; k < 4; k++) {
        const [a, b] = [depth[k], depth[(k + 1) % 4]]
        if (a <= 0 || b > 0) continue
        const f = a / (a - b)
        const [p, q] = [ring[k], ring[(k + 1) % 4]]
        spots.set(sides[k], [(p[0] + (q[0] - p[0]) * f + 0.5 - 3) * unit + box.x, (p[1] + (q[1] - p[1]) * f + 0.5 - 3) * unit + box.y])
        let m = (k + 1) % 4
        while (!(depth[m] <= 0 && depth[(m + 1) % 4] > 0)) m = (m + 1) % 4
        next.set(sides[k], sides[m])
      }
    }
  const contours: Contours = []
  while (next.size) {
    const loop: [number, number][] = []
    let side = next.keys().next().value!
    while (next.has(side)) {
      loop.push(spots.get(side)!)
      const then = next.get(side)!
      next.delete(side)
      side = then
    }
    if (loop.length > 12) contours.push(loop)
  }
  traced.set(d, contours)
  return contours
}

const areaOf = (ring: [number, number][]) => ring.reduce((s, [x, y], i) => s + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y, 0) / 2
const middleOf = (ring: [number, number][]): [number, number] => [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length]

function corners(ring: [number, number][]): [number, number][] {
  const n = 1200
  const fine = resample(ring, n)
  const bend = fine.map((p, i) => {
    const [a, b] = [fine[(i + n - 3) % n], fine[(i + 3) % n]]
    const turn = Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0])
    return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)))
  })
  return fine.filter((_, i) => bend[i] > 0.5 && [1, 2, 3].every((k) => bend[i] > bend[(i + k) % n] && bend[i] >= bend[(i + n - k) % n]))
}

export function alike(...forms: Contours[]): Contours[] {
  const sorted = forms.map((form) => form.map((ring) => (areaOf(ring) < 0 ? ring.toReversed() : ring)).sort((a, b) => areaOf(b) - areaOf(a)))
  const most = Math.max(...sorted.map((form) => form.length))
  if (most > 8) throw new Error(`a shape takes at most 8 outlines, and one of these has ${most}`)
  const portions = sorted.map((form) => {
    const lengths = form.map((ring) => perimeter(ring, true).at(-1)!)
    const total = lengths.reduce((s, v) => s + v, 0)
    return lengths.map((length) => length / total)
  })
  const shares = Array.from({ length: most }, (_, k) => Math.max(...portions.map((p) => (k < p.length ? p[k] : 0))))
  const total = shares.reduce((a, b) => a + b, 0)
  const counts = shares.map((s) => Math.floor((MAX_POINTS * s) / total))
  let before: Contours | null = null
  return sorted.map((form) => {
    const made = counts.map((count, k) => {
      if (k >= form.length) {
        const [x, y] = middleOf(form[0])
        return Array.from({ length: count }, (): [number, number] => [x, y])
      }
      const ring = resample(form[k], count)
      for (const c of corners(form[k])) {
        const gaps = ring.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]))
        ring[gaps.indexOf(Math.min(...gaps))] = c
      }
      if (!before) return ring
      const [from, to] = [middleOf(before[k]), middleOf(ring)]
      const cost = (shift: number) => before![k].reduce((s, p, i) => s - (p[0] - from[0]) * (ring[(i + shift) % count][0] - to[0]) - (p[1] - from[1]) * (ring[(i + shift) % count][1] - to[1]), 0)
      const shifts = ring.map((_, i) => cost(i))
      const start = shifts.indexOf(Math.min(...shifts))
      return ring.map((_, i) => ring[(i + start) % count])
    })
    before = made
    return made
  })
}
