import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Survey } from '../../engine/survey.ts'
import { beatGrid, rhythm } from './beats.ts'
import { mix } from './mix.ts'
import { score, type MusicAsk } from './music.ts'
import { decode, encode, RATE, type Stereo } from './wav.ts'

type SoundPlan = { effects: number } & (Omit<MusicAsk, 'duration'> | { track: string; bpm: number } | { track: null })

function planOf(dir: string) {
  const plan = JSON.parse(readFileSync(join(dir, 'sound.json'), 'utf8')) as SoundPlan
  if (!Number.isFinite(plan.effects)) throw new Error('sound.json needs a numeric effects gain in dB')
  return plan
}

function supplied(dir: string, track: string, bpm: number, duration: number) {
  if (typeof track !== 'string' || !/^assets\/[^/\\]+$/.test(track)) throw new Error('track must name an audio file in assets/')
  const file = realpathSync(join(dir, track))
  if (dirname(file) !== join(realpathSync(dir), 'assets') || !statSync(file).isFile()) throw new Error(`${track} must be a file in assets/`)
  const audio = decode(file, duration)
  const seconds = audio[0].length / RATE
  if (audio[0].length < Math.round(duration * RATE)) throw new Error(`${track} is ${seconds.toFixed(2)} s, too short for ${duration} s`)
  const grid = beatGrid(audio, bpm)
  mkdirSync(join(dir, 'audio'), { recursive: true })
  writeFileSync(join(dir, 'audio', 'music.wav'), encode(audio))
  return { grid, notes: `${track} from 0 s, beat confidence ${grid.confidence.toFixed(2)}` }
}

export async function makeMusic(dir: string, duration: number): Promise<string> {
  const plan = planOf(dir)
  if ('track' in plan && plan.track === null) return 'No music. Omit grid and render the film directly.'
  if (!Number.isFinite(duration) || duration <= 0) throw new Error('music needs a positive duration in seconds')
  if (!Number.isFinite(plan.bpm) || plan.bpm < 1 || plan.bpm > 600) throw new Error('sound.json needs a bpm between 1 and 600')
  let track
  if ('track' in plan) {
    track = supplied(dir, plan.track, plan.bpm, duration)
  } else {
    if (typeof plan.prompt !== 'string' || !plan.prompt.trim() || !Array.isArray(plan.seeds) || !plan.seeds.length || !plan.seeds.every(Number.isInteger))
      throw new Error('Music generation needs a prompt and integer seeds in sound.json')
    track = await score({ ...plan, duration }, join(dir, 'audio'))
  }
  writeFileSync(join(dir, 'grid.json'), `${JSON.stringify(track.grid, null, 1)}\n`)
  return [track.notes, rhythm(track.grid)].join('\n')
}

export class Mixer {
  private readonly dir: string
  private readonly effects: number
  private readonly music: Stereo | null
  private readonly held = new Map<string, Stereo>()
  private readonly mixes = new Map<string, ReturnType<typeof mix>>()

  constructor(dir: string) {
    this.dir = dir
    const plan = planOf(dir)
    this.effects = plan.effects
    const audio = join(dir, 'audio')
    const path = join(audio, 'music.wav')
    const silent = 'track' in plan && plan.track === null
    if (!silent && !existsSync(path)) throw new Error(`Prepare the soundtrack with ./film music ${dir} <seconds> before export.`)
    this.music = silent ? null : decode(path)
    mkdirSync(audio, { recursive: true })
  }

  write(tag: string, sound: Survey['sound'], duration: number) {
    const path = join(this.dir, 'audio', `mix-${tag}.wav`)
    const key = JSON.stringify([duration, sound])
    let result = this.mixes.get(key)
    if (!result) {
      result = mix({ dir: this.dir, music: this.music, sound, duration, effects: this.effects, held: this.held })
      this.mixes.set(key, result)
    }
    writeFileSync(path, result.wav)
    return { path, integrated: result.integrated, peak: result.peak }
  }
}
