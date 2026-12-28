import { existsSync, lstatSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { HeardCue } from '../../engine/survey.ts'
import { SOUNDS } from '../paths.ts'
import { decode, heard, RATE, tap, type Bend, type Stereo } from './wav.ts'

type Asked = Pick<HeardCue, 'sound' | 'rate'>
type Entry = { id: string; category: string; file: string; sync: { at: number }; adapt: { rate: [number, number] }; level: { lufs: number } }

const LOUDEST = -16
const local = /^assets\/[a-z0-9_-]+\.wav$/i

const decibels = (power: number) => 10 * Math.log10(power + 1e-12)

function edge([l, r]: Stereo, from: number, to: number): number {
  let power = 0
  for (const x of [l, r]) for (let i = Math.max(1, from); i < Math.min(to, x.length); i++) power += (x[i] - x[i - 1]) ** 2
  return decibels(power / (to - from))
}

function entries() {
  const path = join(SOUNDS, 'sounds.json')
  if (!existsSync(path)) throw new Error('Named effects need npm run setup -- --effects')
  return (JSON.parse(readFileSync(path, 'utf8')) as { sounds: Entry[] }).sounds
}

export function soundList(terms: string[]): string {
  const groups = Map.groupBy(entries(), s => s.category)
  if (!terms.length) return [...groups.values()].map(sounds => sounds[0].id).join(' ')
  const matches = [...groups].flatMap(([kind, sounds]) => {
    const ids = sounds.filter(s => terms.some(t => t === 'all' || kind.includes(t) || s.id.includes(t)))
    return ids.length ? [`${kind} ${ids.map(s => s.id).join(' ')}`] : []
  })
  if (!matches.length) throw new Error(`No effects match. Categories include ${[...groups.keys()].join(' ')}`)
  return matches.join('\n')
}

function bookOf(cues: Asked[]) {
  let named = false
  for (const { sound } of cues) {
    if (local.test(sound)) continue
    if (/[/\\]/.test(sound)) throw new Error(`no sound "${sound}". Use assets/<name>.wav`)
    named = true
  }
  return new Map(named ? entries().map(s => [s.id, s]) : [])
}

function entryOf(dir: string, book: Map<string, Entry>, cue: Asked) {
  if (!Number.isFinite(cue.rate) || cue.rate <= 0) throw new Error('a sound needs a positive rate')
  if (local.test(cue.sound)) {
    const path = join(dir, cue.sound)
    if (!lstatSync(path).isFile()) throw new Error(`${cue.sound} must be a regular WAV file`)
    return { path, sync: 0, ceiling: 0 }
  }
  const entry = book.get(cue.sound)
  if (!entry) {
    const family = cue.sound.split('-')[0]
    throw new Error(`no sound "${cue.sound}"; under "${family}" there is ${[...book.keys()].filter((id) => id.startsWith(family)).join(', ') || 'nothing'}`)
  }
  const [slowest, fastest] = entry.adapt.rate
  if (cue.rate < slowest || cue.rate > fastest) throw new Error(`"${cue.sound}" plays at a rate between ${slowest} and ${fastest}, not ${cue.rate}`)
  return { path: join(SOUNDS, entry.file), sync: entry.sync.at, ceiling: LOUDEST - entry.level.lufs }
}

export function playable(dir: string, cues: Asked[]): void {
  if (!cues.length) return
  const book = bookOf(cues)
  for (const cue of cues) entryOf(dir, book, cue)
}

export function effects(dir: string, cues: HeardCue[], bends: Bend[], duration: number, music: Stereo | null, held: Map<string, Stereo>): Stereo {
  const n = Math.round(duration * RATE)
  const out: Stereo = [new Float32Array(n), new Float32Array(n)]
  if (!cues.length) return out
  const usual = music === null ? 0 : edge(music, 0, music[0].length)
  const book = bookOf(cues)
  for (const cue of cues) {
    const entry = entryOf(dir, book, cue)
    let audio = held.get(cue.sound)
    if (!audio) {
      audio = decode(entry.path)
      held.set(cue.sound, audio)
    }
    const bend = cue.bend === null ? null : bends[cue.bend]
    const contact = bend === null ? cue.t : heard(bend, cue.t)
    const inside = (i: number) => {
      const past = (bend === null ? i / RATE : heard(bend, i / RATE)) - contact
      return (entry.sync + past * cue.rate) * RATE
    }
    const at = Math.round(cue.t * RATE)
    let start = at
    while (start > 0 && inside(start) > 0) start--
    let balance = Math.min(0, entry.ceiling)
    if (music !== null) {
      const sync = Math.round(entry.sync * RATE)
      const own = edge(audio, sync - 0.01 * RATE, sync + 0.07 * RATE)
      const under = Math.max(usual - 8, edge(music, at - 0.01 * RATE, at + 0.07 * RATE))
      balance = Math.max(-16, Math.min(8, entry.ceiling, under - own))
    }
    const level = 10 ** ((cue.gain + balance) / 20)
    const sides = [Math.min(1, 1 - cue.pan), Math.min(1, 1 + cue.pan)]
    for (let i = start; i < n; i++) {
      const p = inside(i)
      if (p >= audio[0].length) break
      for (let c = 0; c < 2; c++) out[c][i] += tap(audio[c], p) * level * sides[c]
    }
  }
  return out
}
