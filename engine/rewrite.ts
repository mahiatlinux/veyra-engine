import { ramp } from './motion/signals.ts'
import { flow, type Axes, type Placed } from './type.ts'
import type { Actor, World } from './world.ts'

type Rewrite = {
  prefix: string
  from: string
  to: string
  suffix: string
  font: string
  size: number
  axes?: Axes
  emphasis?: Axes
  tracking?: number
  color?: string
  accent?: string
  parent?: Actor
  at: number
  time: number
  direction?: 'up' | 'down'
}

export function rewrite(w: World, opts: Rewrite) {
  const { prefix, from, to, suffix, font, size, axes = {}, emphasis, tracking = 0, color = '#000000', accent = color, parent, at, time, direction = 'up' } = opts
  if (![at, time, size, tracking].every(Number.isFinite) || time <= 0 || size <= 0)
    throw new Error('rewrite needs a positive duration and type size')
  if (!from.trim() || !to.trim() || /[\r\n]/.test(prefix + from + to + suffix))
    throw new Error('rewrite needs two visible inserts on a single line')
  if (direction !== 'up' && direction !== 'down') throw new Error('rewrite direction must be up or down')

  const face = w.face(font)
  const k = size / face.upem
  const cap = face.capHeight * size
  const pad = size * 0.04
  const measure = (word: string, settings: Axes) => {
    for (const [axis, value] of Object.entries(settings))
      if (!Object.hasOwn(face.axes, axis) || !Number.isFinite(value)) throw new Error(`invalid ${font} axis ${axis}=${value}`)
    const base = face.settle(settings)
    const line = flow(face, prefix + word + suffix, base, () => base, { tracking, align: 'center', leading: 1, wrap: Infinity })
    const start = [...prefix].length
    const end = start + [...word].length
    const origin = (g: Placed) => (g.x - line.width / 2) * size
    const ink = (run: Placed[]) => {
      const visible = run.filter(g => g.char.trim())
      if (!visible.length) return null
      let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity
      for (const g of visible) {
        const box = face.bounds(g.gid, base)
        const x = origin(g) + box.xBearing * k
        const y = cap / 2 - box.yBearing * k
        left = Math.min(left, x)
        right = Math.max(right, x + box.width * k)
        top = Math.min(top, y)
        bottom = Math.max(bottom, y - box.height * k)
      }
      return { x: origin(visible[0]), left, right, top, bottom }
    }
    const before = ink(line.glyphs.slice(0, start))
    const insert = ink(line.glyphs.slice(start, end))!
    const after = ink(line.glyphs.slice(end))
    const left = before ? before.right : insert.left - pad
    const right = after ? after.left : insert.right + pad
    if (insert.left < left || insert.right > right) throw new Error('rewrite crosses held ink, move the split to a clear gap')
    return { before, insert, after, center: (left + right) / 2, width: right - left, advance: line.width * size }
  }
  const a = measure(from, axes), b = measure(to, axes)
  if (emphasis) {
    const ink = measure(to, { ...axes, ...emphasis }).insert
    const change = (ink.right - ink.left) - (b.insert.right - b.insert.left)
    const dx = b.insert.left - change / 2 - ink.left
    b.insert = { ...ink, x: ink.x + dx, left: ink.left + dx, right: ink.right + dx }
    if (b.before) b.before.x -= change / 2
    if (b.after) b.after.x += change / 2
    b.advance += change
    b.width += change
  }
  const root = w.group({ parent, w: a.advance, h: cap })
  const start = root.clock ? root.clock.at(at) : at
  const end = root.clock ? root.clock.at(at + time) : at + time
  const phase = ramp(start, end)
  const progress = (t: number) => {
    const u = phase(t)
    return u * u * (3 - 2 * u)
  }
  const delta = (x: number, y: number) => (t: number) => (y - x) * progress(t)
  root.add({ w: delta(a.advance, b.advance) })
  const style = { font, size, color, tracking, ...axes, parent: root, align: 'left' }
  const held = w.all()
  for (const side of ['before', 'after'] as const) {
    const first = a[side], last = b[side]
    if (!first || !last) continue
    const text = side === 'before' ? prefix : suffix
    const line = w.text(text.trim(), { ...style, x: first.x })
    line.add({ x: delta(first.x, last.x) })
    held.parts.push(...line.glyphs.parts)
  }
  const top = Math.min(-cap / 2, a.insert.top, b.insert.top) - pad
  const bottom = Math.max(cap / 2, a.insert.bottom, b.insert.bottom) + pad
  const travel = (direction === 'up' ? -1 : 1) * (bottom - top)
  const shift = delta(a.center, b.center)
  const window = w.shape({ parent: root, hidden: true, x: a.center, y: (top + bottom) / 2, w: a.width, h: bottom - top })
  window.add({ x: shift, w: delta(a.width, b.width) })
  const old = w.text(from.trim(), { ...style, clip: window, x: a.insert.x })
  const next = w.text(to.trim(), { ...style, ...emphasis, clip: window, color: accent, x: b.insert.x + a.center - b.center, y: -travel })
  const roll = { x: shift, y: delta(0, travel) }
  old.add(roll).add({ opacity: t => -Number(t >= end) })
  next.add(roll).add({ opacity: t => -Number(t <= start) })
  const { left, right, x } = b.insert
  const focus = w.group({
    parent: next, x: (left + right) / 2 - x, y: (b.insert.top + b.insert.bottom) / 2,
    w: right - left, h: b.insert.bottom - b.insert.top,
  })
  return { root, held, outgoing: old.glyphs, incoming: next.glyphs, window, focus }
}
