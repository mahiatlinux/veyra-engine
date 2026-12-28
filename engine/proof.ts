import type { Edit, Material } from './edit.ts'
import type { Cast } from './film.ts'
import { ramp } from './motion/signals.ts'
import { place, play, type Layer, type Piece, type Takes } from './ui.ts'
import type { Actor, Shape, World } from './world.ts'

export type Area = { x: number; y: number; w: number; h: number }

type Crop = Material['focus']

function detail(piece: Piece, match: Layer): Crop {
  const tile = piece.layers.findLast((l) => l.box && l.x < match.x && l.y < match.y && l.x + l.w > match.x && l.y + l.h > match.y)
  if (tile && tile.w < piece.w * 0.85) return [tile.x, tile.y, tile.w, tile.h]
  return [match.x, match.y, Math.max(match.w, match.text!.size * match.text!.string.length * 0.62), match.h]
}

export function matchSource(item: Material, cast: Cast, words: string) {
  let longest = 0
  let box: Crop | null = null
  const named = (label: string) => label.length > longest &&
    new RegExp(`(?<![\\p{L}\\p{N}_])${RegExp.escape(label)}(?![\\p{L}\\p{N}_])`, 'iu').test(words)
  if (item.controls) {
    for (const control of item.controls) if (named(control.label)) {
      longest = control.label.length
      box = control.box
    }
  }
  if (item.kind === 'piece') {
    const piece = cast[item.id]
    let match: Layer | undefined
    for (const layer of piece.layers) {
      if (layer.text && named(layer.text.string)) {
        longest = layer.text.string.length
        match = layer
      }
    }
    if (match) return detail(piece, match)
  }
  return box
}

function pointer(w: World, mask: Shape, area: Area, at: number, accent: string, x: number, y: number) {
  const size = Math.min(area.w, area.h) / 430
  const cursor = w.shape({ parent: mask, order: 4, scale: 0, fill: '#19191c', stroke: '#fff', strokeWidth: 3.5, radius: 2, elev: 5,
    x: area.w * 0.44, y: area.h * 0.29, points: [[[0, 0], [9, 46], [19, 34], [30, 53], [39, 48], [28, 29], [44, 27]]] })
  cursor.to({ x, y, scale: size, rz: -7 }, { at: at - 0.39, time: 0.44, front: 0.17 })
    .to({ scale: size * 0.76 }, { at: at - 0.055, time: 0.14 })
    .to({ scale: size }, { at: at + 0.043, time: 0.21 })
    .to({ x: area.w * 0.27, y: area.h * 0.19, scale: 0 }, { at: at + 0.23, time: 0.45 })
  w.shape({ parent: mask, x, y, order: 3, scale: 0, w: 120, h: 120, radius: 60, fill: '#00000000', stroke: accent, strokeWidth: 9 })
    .to({ scale: size * 1.65, strokeWidth: 0 }, { at, time: 0.48, bounce: 0 })
  w.cue(at, 'click-button-soft', { gain: -2 })
}

export type Placement = Area & { label: Actor; target: Crop | null }

export function proof(w: World, edit: Edit, field: Actor, item: Material, areas: Placement[], first: number, cast: Cast, takes: Takes, still: boolean) {
  const beats = edit.header.beats.slice(first, first + areas.length)
  const from = beats[0].from
  const to = beats.at(-1)!.to
  const { w: width, h: height } = item
  const outer = w.group({ id: `proof${first}`, parent: field, order: 3, opacity: 0 })
  outer.set({ opacity: 1 }, still ? from : from - 0.33).set({ opacity: 0 }, still ? to : to + 0.41)
  const mask = w.shape({ parent: outer, w: width, h: height, radius: item.radius, fill: '#00000000' })
  const content = w.group({ parent: mask, clip: mask })
  if (item.kind === 'take') {
    const take = takes[item.id]
    const clip = play(w, take, { id: `take${first}`, parent: content })
    if (!still) {
      const progress = ramp(from + (to - from) * 0.24, to - 0.15)
      clip.screen.add({ frame: (t) => progress(t) * (take.shots.length - 1) })
    }
  } else if (item.kind === 'piece') {
    const piece = place(w, cast[item.id], { id: `fig${first}`, parent: content })
    if (!still) piece.parts.set({ y: (e) => e.y + height * 0.06 }, from - 0.34)
      .to({ y: (e) => e.y }, { at: (e) => from - 0.12 + 0.08 * e.u, time: 0.44 })
  } else {
    w.shape({ parent: content, w: width, h: height, image: item.path })
  }
  const playback = item.kind === 'take' && edit.motif === 'product'
  const side = areas[0].x < 0 ? -1 : 1
  if (!still && playback) {
    outer.set({ x: 0, y: areas[0].y, scale: 1.13, ry: 9 }, from - 0.35)
      .to({ scale: 1, ry: 0 }, { at: from - 0.19, time: 0.6, bounce: 0 })
    mask.set({ sy: 0.004 }, from - 0.35).to({ sy: 1 }, { at: from - 0.29, time: 0.5, bounce: 0.03 })
  } else if (!still) {
    outer.set({ x: side * w.frame[0] * 0.59, y: w.frame[1] * 0.49, scale: 0, ry: side * -24, rz: side * -11 }, from - 0.4)
      .to({ scale: 1, ry: 0, rz: 0 }, { at: from - 0.26, time: 0.65, bounce: 0.14 })
      .add({ rz: (t) => 0.82 * Math.sin(2.3 * (t - from)), y: (t) => 9 * Math.cos((t - from) * 2.7) })
  }
  for (const [i, area] of areas.entries()) {
    const beat = beats[i]
    const { target } = area
    const [x, y, fw, fh] = target === null ? item.focus : target
    const fit = Math.min(area.w / width, area.h / height)
    const close = Math.min(fit * (target ? 3.6 : 1.27), area.w / (fw * 1.13), area.h / (fh * 1.19))
    const time = Math.min(0.64, (beat.to - beat.from) * 0.43)
    const pose = (scale: number, at: number, snap: boolean) => {
      const mw = Math.min(area.w, width * scale)
      const mh = Math.min(area.h, height * scale, target ? fh * scale * 1.95 : playback && i < areas.length - 1 ? fh * scale : Infinity)
      const tx = (width / 2 - x - fw / 2) * scale
      const ty = (height / 2 - y - fh / 2) * scale
      const center = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value))
      const radius = Math.min(mw / 5, mh / 5, item.radius * scale)
      const position = { x: center(tx, (width * scale - mw) / 2), y: center(ty, (height * scale - mh) / 2), scale }
      if (snap) {
        mask.set({ w: mw, h: mh, radius }, at)
        content.set(position, at)
      } else {
        const timing = { at, time, bounce: 0, front: 0.28 }
        mask.to({ w: mw, h: mh, radius }, timing)
        content.to(position, { ...timing, time: time / 1.05 })
      }
      return { x: position.x - tx, y: position.y - ty }
    }
    if (still) outer.set({ x: area.x, y: area.y }, beat.from)
    else outer.to({ x: area.x, y: area.y }, { at: beat.from - 0.26, time: time * 1.15, front: 0.17, bounce: 0.04 })
    const press = target && /\b(tap|click|press|select)\b/i.test(beat.words)
    const focus = playback && !target ? (i === areas.length - 1 ? fit : Math.min(area.w / width, area.h / height * 1.53))
      : i % 2 || target ? Math.max(fit, close) : fit
    const point = pose(focus, still ? beat.from : beat.from - 0.29, still || i === 0)
    if (playback && !still && i < areas.length - 1) {
      outer.to({ scale: 1.055, rz: i % 2 ? -1.2 : 1.1 }, { at: beat.from, time: beat.to - beat.from, bounce: 0, front: 0.08 })
        .to({ scale: 1, rz: 0 }, { at: beat.to - 0.18, time: 0.38, bounce: 0 })
    }
    if (!still && press) {
      const at = (beat.from + beat.to) / 2
      pointer(w, mask, area, at, edit.accent, point.x, point.y)
      mask.to({ scale: 0.93 }, { at: at - 0.06, time: 0.14 })
        .to({ scale: 1 }, { at: at + 0.04, time: 0.32, bounce: 0.13 })
    }
    if (still || target || (areas.length !== 1 && !(playback && i === areas.length - 1))) continue
    const duration = beat.to - beat.from
    const dwell = Math.max((playback ? 0.36 : 0.52) * duration, 0.79 + beat.words.trim().split(/\s+/).length * 0.21)
    const dive = beat.from + dwell
    if (duration - dwell < 0.51) continue
    if (edit.motif === 'product') {
      const [sw, sh] = w.frame
      const scale = Math.min(sw * 0.94 / width, sh * 0.9 / height) / fit
      if (scale > 1.17) {
        const label = area.label
        label.to({ x: area.x ? -side * sw * 0.83 : 0, y: area.x ? 0 : -sh * 0.8 }, { at: dive - 0.08, time: 0.38, bounce: 0 })
        outer.to({ x: 0, y: 0, scale, rz: 0 }, { at: dive, time: 0.48, front: 0.17, bounce: 0.015 })
        w.cue(dive + 0.1, 'swish-soft', { gain: -9 })
      } else {
        outer.to({ y: area.y * 0.58, scale }, { at: dive, time: 0.41, bounce: 0.04 })
      }
    } else if (close > fit * 1.12 && item.kind === 'image' && width > height) pose(close, dive, false)
  }
  if (!still && playback) {
    outer.to({ scale: 1.2, y: 0 }, { at: to - 0.25, time: 0.44, bounce: 0 })
    mask.to({ sy: 0.001, opacity: 0 }, { at: to - 0.19, time: 0.31, bounce: 0 })
  } else if (!still) outer.to({ scale: 0, ry: side * 24, rz: side * 14, y: -0.63 * w.frame[1] }, { at: to - 0.15, time: 0.53, bounce: 0, front: 0.19 })
}
