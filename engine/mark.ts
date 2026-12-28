import type { Actor, Text, Timing, World } from './world.ts'
import type { Signal } from './motion/track.ts'

export function trace(parent: Actor, { path, phase, span, width, color }: {
  path: [number, number][]; phase: Signal; span: number; width: number; color: string
}) {
  if (path.length < 3 || !Number.isFinite(width) || width <= 0 || !(span > 0 && span <= 1))
    throw new Error('trace needs a closed outline, positive width and a span in (0,1]')
  const start = (t: number) => {
    const u = phase(t)
    return (u - Math.floor(u)) / 2
  }
  return parent.world.shape({
    parent, points: [[...path, ...path, path[0]]], open: true, trimTo: 0, fill: '#00000000',
    stroke: color, strokeWidth: width, radius: width / 2,
  }).add({ trimFrom: start, trimTo: t => start(t) + span / 2 })
}

type Ink = {
  from: [number, number]
  to: [number, number]
  bend: number
  width: number
  color: string
  draw: Timing
  erase: Timing
}

export function mark(w: World, parent: Actor, ink: Ink, still = false) {
  const { from: [x, y], to: [endX, endY], bend, width, color, draw, erase } = ink
  const count = bend === 0 ? 2 : 52
  const path = Array.from({ length: count }, (_, i): [number, number] => {
    const u = i / (count - 1)
    return [x + (endX - x) * u, y + (endY - y) * u - bend * Math.sin(Math.PI * u)]
  })
  const stroke = w.shape({
    parent, points: [path], open: true, trimTo: still ? 1 : 0, fill: '#00000000',
    stroke: color, strokeWidth: width, radius: Math.floor(width / 2),
  })
  if (!still) stroke.to({ trimTo: 1 }, draw).to({ trimFrom: 1, strokeWidth: 0 }, erase)
  return stroke
}

export type Underline = {
  word: number
  bend: number
  width: number
  color: string
  draw: number
  erase: number
  time: number
}

export function underline(line: Text, opts: Underline, still: boolean) {
  const { word, color, draw, erase, time } = opts
  const layout = line.layout(draw)
  const letters = layout.glyphs.filter(g => g.char.trim() !== '')
  const words = [...new Set(letters.map(g => g.word))]
  if (!Number.isInteger(word) || word < 0 || word >= words.length) throw new Error(`${line.id}: no word ${word} in "${line.content(draw)}"`)
  const axes = line.axesAt(draw)
  const unit = line.fontSize / line.face.upem
  let left = Infinity
  let right = -Infinity
  let bottom = -Infinity
  for (const g of letters) {
    if (g.word !== words[word]) continue
    const box = line.face.bounds(g.gid, line.cellAxes(g.index, draw, axes))
    const [x, y] = line.spot(g, draw, layout)
    const start = x - g.advance * line.fontSize / 2 + box.xBearing * unit
    const baseline = y + line.face.capHeight * line.fontSize / 2
    left = Math.min(left, start)
    right = Math.max(right, start + box.width * unit)
    bottom = Math.max(bottom, baseline - (box.yBearing + box.height) * unit)
  }
  const bend = opts.bend * line.fontSize
  const width = opts.width * line.fontSize
  const y = bottom + width / 2 + Math.max(0, bend) + line.fontSize * 0.04
  return mark(line.world, line, {
    from: [left, y], to: [right, y], bend, width, color,
    draw: { at: draw, time, front: 0.05, bounce: 0 },
    erase: { at: erase, time, front: 0.16, bounce: 0 },
  }, still)
}
