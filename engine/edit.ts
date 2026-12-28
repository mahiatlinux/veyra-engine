import { film, type Film, type Header } from './film.ts'
import { montage } from './montage.ts'
import { journey } from './journey.ts'
import type { Entrance } from './letters.ts'
import type { Underline } from './mark.ts'
import { accent, type Move } from './motion/signals.ts'

type Detail = { label: string; box: [number, number, number, number] }

export type Material = {
  kind: 'image' | 'take' | 'piece'
  id: string
  path: string
  w: number
  h: number
  radius: number
  focus: [number, number, number, number]
  base?: string
  palette?: string[]
  controls?: Detail[]
  details?: Detail[]
  timeline?: string[]
}

export type Effects = {
  entrances: (Entrance | 'rise' | 'stretch')[]
  moves: (Move & { target: string })[]
  marks: (Underline & { beat: number })[]
  glass: { profile: number; depth: number; refraction: number; softness: number; tint: string; scale: number } | null
}

export type Edit = {
  header: Header
  ink: string
  paper: string
  accent: string
  media: Material[]
  sources: number[]
  demo: 'voice' | 'tasks' | 'money' | 'none'
  logo: Material | null
  path: number[]
  weight: number
  motif: 'product' | 'print' | 'ribbon' | 'contour' | 'coin'
  fingerprint: string
  effects: Effects
  cues: { t: number; sound: string; gain: number }[]
}

export function cutFilm(edit: Edit, still: boolean): Film {
  const { glass, marks, moves, entrances } = edit.effects
  if (edit.sources.length !== edit.header.beats.length || edit.sources.some(n => !Number.isInteger(n) || n < 0 || n > edit.media.length))
    throw new Error('each beat needs a valid source number')
  if (entrances.length !== (edit.header.mode === 'montage' ? 0 : edit.header.beats.length)) throw new Error('expected one entrance per continuous beat')
  for (const name of entrances) {
    if (!['rise', 'stretch', 'fall', 'fold', 'roll', 'fan'].includes(name)) throw new Error(`unknown text entrance ${name}`)
  }
  if (edit.header.mode === 'montage' && (glass || marks.length)) throw new Error('glass and ink need a continuous film')
  for (const { beat, draw, erase, time, width, bend } of marks) {
    const b = edit.header.beats[beat]
    if (!b || ![draw, erase, time, width, bend].every(Number.isFinite) || width <= 0 || time <= 0 || draw < b.from || erase <= draw || erase > b.to)
      throw new Error(`invalid ink stroke on beat ${beat}`)
  }
  if (glass) {
    const { profile, depth, refraction, softness, scale } = glass
    if (![profile, depth, refraction, softness, scale].every(Number.isFinite) || !(profile >= 2 && profile <= 6 && depth >= 0.5 && depth <= 1 && refraction > 0 && refraction <= 1 && softness > 0 && scale > 0))
      throw new Error('invalid glass profile, depth, refraction, softness or scale')
  }
  return film(edit.header, (w, cast, takes) => {
    const build = edit.header.mode === 'montage' ? montage : journey
    build(w, edit, cast, takes, still)
    if (still) return
    for (const move of moves) {
      const part = move.target === 'camera' ? w.camera : w.actors.find(a => a.id === move.target)
      if (!part) throw new Error(`no move target named ${move.target}`)
      accent(part, move)
    }
    for (const { t, sound, gain } of edit.cues) w.cue(t, sound, { gain })
  })
}
