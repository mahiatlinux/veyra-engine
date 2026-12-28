import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'
import { AUDIO_CLI, MUSIC_MODEL } from '../paths.ts'
import { barLevels, beatGrid, type Grid } from './beats.ts'
import { loudness, reverb } from './dsp.ts'
import { decode, encode, RATE, type Stereo } from './wav.ts'

const run = promisify(execFile)

export type MusicAsk = { prompt: string; bpm: number; duration: number; seeds: number[] }
export type Track = { path: string; grid: Grid; score: number; seed: number; notes: string }

let backend = process.platform === 'darwin' ? 'metal' : 'vulkan'

async function compose(ask: MusicAsk, seed: number, seconds: number, out: string): Promise<void> {
  const args = [
    '--task', 'gen', '--family', 'stable_audio', '--model', MUSIC_MODEL, '--text', `${ask.prompt}, ${ask.bpm} BPM`,
    '--request-option', `duration_sec=${seconds}`, '--request-option', `seed=${seed}`, '--out', out,
  ]
  for (let attempt = 1; ; attempt++) {
    try {
      await run(AUDIO_CLI, [...args, '--backend', backend], { cwd: dirname(AUDIO_CLI), maxBuffer: 1 << 26 })
      return
    } catch (e) {
      const { signal, stderr } = e as { signal: string | null; stderr: string }
      if (backend !== 'cpu' && /OutOfDeviceMemory|failed to allocate|Found 0 Vulkan|no .*device/i.test(stderr)) {
        backend = 'cpu'
        console.error('no room on the GPU for the music model: composing on the CPU, about 45 s per take')
        continue
      }
      if (!signal || attempt === 4) throw e
      console.error(`music take ${seed} crashed with ${signal}, running it again`)
    }
  }
}

const shift = (g: Grid, by: number, length: number): Grid => ({
  ...g,
  beats: g.beats.map((t) => t - by).filter((t) => t >= -0.001 && t < length + 2).map((t) => Math.max(0, t)),
  downbeats: g.downbeats.map((t) => t - by).filter((t) => t >= -0.001 && t < length + 8).map((t) => Math.max(0, t)),
  hits: g.hits.map((h) => ({ ...h, t: h.t - by })).filter((h) => h.t >= 0 && h.t < length),
})

function bestWindow(g: Grid, available: number, length: number): { from: number; score: number } {
  const period = (60 / g.bpm) * 4
  const energy = (t: number) => g.bars.findLast((b) => b.t <= t + 0.01)?.energy ?? 0
  const options = g.downbeats.filter((t) => t + length <= available - 0.2)
  if (options.length === 0) throw new Error(`the track is ${available.toFixed(1)} s, too short for a ${length} s film`)
  return options
    .map((from) => {
      const bars = Array.from({ length: Math.ceil(length / period) }, (_, i) => energy(from + i * period))
      const body = bars.length > 2 ? bars.slice(1, -1) : bars
      const lift = Math.max(...body) - bars[0]
      const drop = Math.max(0, 0.45 - Math.min(...body))
      return { from, score: body.reduce((a, b) => a + b, 0) / body.length + 0.4 * lift - drop }
    })
    .sort((a, b) => b.score - a.score)[0]
}

function ringOut([l, r]: Stereo, at: number, length: number): Stereo {
  const n = Math.round(length * RATE)
  const cut = Math.round(at * RATE)
  const send: Stereo = [new Float32Array(n), new Float32Array(n)]
  const out: Stereo = [new Float32Array(n), new Float32Array(n)]
  for (const [c, x] of [l, r].entries())
    for (let i = 0; i < n; i++) {
      const tail = i < cut ? 1 : Math.exp(-(i - cut) / (0.16 * RATE))
      out[c][i] = x[i] * tail
      send[c][i] = i > cut - 0.5 * RATE ? x[i] * tail : 0
    }
  const wet = reverb(send, 2.4, 0.35)
  for (const c of [0, 1]) for (let i = 0; i < n; i++) out[c][i] = (out[c][i] + wet[c][i] * 0.55) * Math.min(1, (n - i) / (0.35 * RATE))
  return out
}

export async function score(ask: MusicAsk, dir: string): Promise<Track> {
  if (!existsSync(AUDIO_CLI) || !existsSync(MUSIC_MODEL)) throw new Error('Local music generation needs npm run setup -- --music')
  mkdirSync(dir, { recursive: true })
  const seconds = Math.ceil(ask.duration + 14)
  const tracks: (Track & { from: number; audio: Stereo })[] = []
  for (const seed of ask.seeds) {
    const path = join(dir, `take-${seed}.wav`)
    await compose(ask, seed, seconds, path)
    const audio = decode(path)
    const grid = beatGrid(audio, ask.bpm)
    const { from, score: shape } = bestWindow(grid, audio[0].length / RATE, ask.duration)
    const integrated = loudness(audio)
    const total = shape + Math.min(1.5, grid.confidence / 3) - (integrated < -24 ? 1 : 0)
    tracks.push({ path, grid, seed, from, audio, score: total, notes: `bpm ${grid.bpm.toFixed(1)} asked ${ask.bpm}, beat confidence ${grid.confidence.toFixed(2)}, ${integrated.toFixed(1)} LUFS, window ${from.toFixed(2)} s` })
  }
  const best = tracks.sort((a, b) => b.score - a.score)[0]
  const cutFrom = Math.round(best.from * RATE)
  const window = best.audio.map((c) => c.subarray(cutFrom)) as Stereo
  const grid = shift(best.grid, best.from, ask.duration)
  const last = grid.beats.findLast((t) => t <= ask.duration - 1.1)
  if (last === undefined) throw new Error('the film has no beat with room for the music to ring out')
  const path = join(dir, 'music.wav')
  const end = last + 0.05
  const finished = ringOut(window, end, ask.duration)
  grid.hits = grid.hits.filter(h => h.t < end)
  grid.bars = barLevels(finished, grid.downbeats, 240 / grid.bpm)
  writeFileSync(path, encode(finished))
  return { path, grid, seed: best.seed, score: best.score, notes: tracks.map((t) => `seed ${t.seed}: score ${t.score.toFixed(2)}, ${t.notes}`).join('\n') }
}
