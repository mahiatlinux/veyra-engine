import type { Character, World } from './world.ts'
import type { Piece, Takes } from './ui.ts'

export type Beat = {
  name: string
  from: number
  to: number
  idea: string
  words: string
  focus: string[]
  carries: string[]
  hold?: boolean
}

export const inPlay = (header: Header, t: number) =>
  t < header.duration - 1.6 && !header.beats.some(b => b.hold && b.from <= t && t < b.to)

export type Header = {
  title: string
  duration: number
  fps: 24 | 25 | 30 | 60
  seed: string
  ground: string
  character: Character
  fonts: Record<string, string>
  images?: Record<string, string>
  pieces?: string[]
  takes?: string[]
  grid?: string
  mode: 'continuous' | 'montage'
  density: number
  accents?: string[]
  beats: Beat[]
  cuts?: number[]
}

const NEEDED = ['title', 'duration', 'fps', 'seed', 'ground', 'character', 'fonts', 'mode', 'density', 'beats']

export type Cast = Record<string, Piece>
export type Build = (w: World, cast: Cast, takes: Takes) => void
export type Film = { header: Header; build: Build }

export function cutFrames(header: Header, fps: number) {
  if (header.cuts === undefined) return new Set<number>()
  return new Set(header.cuts.map(t => {
    const frame = Math.floor(t * fps)
    return frame / fps < t ? frame + 1 : frame
  }))
}

export function checkCuts(cuts: number[] | undefined, duration: number) {
  if (cuts !== undefined && (!Array.isArray(cuts) || cuts.some((t, i) =>
    !Number.isFinite(t) || t <= 0 || t >= duration || (i > 0 && t <= cuts[i - 1]))))
    throw new Error('cuts must be increasing times in seconds inside the film')
}

export function film(header: Header, build: Build): Film {
  const missing = NEEDED.filter((k) => !(k in header))
  if (missing.length) throw new Error(`the film lacks ${missing.join(', ')}`)
  checkCuts(header.cuts, header.duration)
  return { header, build }
}
