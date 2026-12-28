import { drops, type Music } from '../../engine/motion/rhythm.ts'
import { spectra } from './dsp.ts'
import { RATE, type Stereo } from './wav.ts'

const HOP = 480
const SIZE = 2048
const STEP = HOP / RATE

export type Grid = Music & {
  bpm: number
  beats: number[]
  downbeats: number[]
  confidence: number
}

export function rhythm(grid: Grid) {
  const time = (t: number) => t.toFixed(3)
  const peaks = grid.hits.filter(h => h.t >= 0).sort((a, b) => b.strength - a.strength).slice(0, 10)
  const changes = drops(grid).sort((a, b) => b.strength - a.strength)
  return [
    `${grid.bpm.toFixed(2)} bpm. First beat ${time(grid.beats[0])}s. Period ${time(60 / grid.bpm)}s.`,
    'Bars in seconds and relative energy ' + grid.bars.map(b => `${time(b.t)}/${Math.round(100 * b.energy)}%`).join(' '),
    peaks.length ? 'Strong hits in seconds, strongest first ' + peaks.map(h => time(h.t)).join(' ') : 'No distinct hits.',
    changes.length ? 'Possible drops in seconds, strongest first ' + changes.map(d => time(d.t)).join(' ') : 'No distinct drops.',
  ].join('\n')
}

type Onsets = { all: Float32Array; low: Float32Array; frames: Float32Array[] }

function onsets([l, r]: Stereo): Onsets {
  const mono = l.map((v, i) => (v + r[i]) / 2)
  const frames = spectra(mono, SIZE, HOP)
  const edges = Array.from({ length: 41 }, (_, i) => Math.round((40 * (16000 / 40) ** (i / 40) * SIZE) / RATE))
  const starts = edges.slice(0, -1)
  const bands = frames.map((f) =>
    starts.map((from, i) => {
      let s = 0
      const to = Math.max(from + 1, edges[i + 1])
      for (let k = from; k < to; k++) s += f[k]
      return Math.log1p(20 * (s / (to - from)))
    }),
  )
  const flux = (from: number, to: number) => {
    const raw = Float32Array.from(bands, (b, i) => {
      if (i < 2) return 0
      let s = 0
      for (let k = from; k < to; k++) s += Math.max(0, b[k] - bands[i - 2][k])
      return s / (to - from)
    })
    return raw.map((v, i) => {
      let s = 0
      let n = 0
      for (let k = Math.max(0, i - 40); k < Math.min(raw.length, i + 40); k++) {
        s += raw[k]
        n++
      }
      return Math.max(0, v - s / n)
    })
  }
  return { all: flux(0, 40), low: flux(0, 12), frames }
}

const near = (x: Float32Array, t: number) => {
  const i = Math.round(t / STEP)
  let peak = 0
  for (let k = Math.max(0, i - 1); k <= Math.min(x.length - 1, i + 1); k++) peak = Math.max(peak, x[k])
  return peak
}

export function barLevels([left, right]: Stereo, downbeats: number[], span: number) {
  const bars = downbeats.filter(t => Math.round(t * RATE) < left.length).map(t => {
    const start = Math.max(0, Math.round(t * RATE)), end = Math.min(left.length, Math.round((t + span) * RATE))
    let sum = 0
    for (let i = start; i < end; i++) sum += left[i] ** 2 + right[i] ** 2
    return { t, energy: Math.sqrt(sum / (2 * (end - start))) }
  })
  const peak = Math.max(...bars.map(b => b.energy))
  if (!(peak > 0)) throw new Error('no audible bars in the music')
  for (const bar of bars) bar.energy /= peak
  return bars
}

export function beatGrid(audio: Stereo, asked: number): Grid {
  const { all, low, frames } = onsets(audio)
  const length = audio[0].length / RATE
  const average = all.reduce((a, b) => a + b, 0) / all.length
  let best = { score: -1, bpm: asked, phase: 0 }
  for (let bpm = asked * 0.9; bpm <= asked * 1.1; bpm += 0.05) {
    const period = 60 / bpm
    const weight = 1 - 2 * Math.abs(Math.log2(bpm / asked))
    for (let phase = 0; phase < period; phase += STEP) {
      let s = 0
      let n = 0
      for (let t = phase; t < length; t += period) {
        s += near(all, t) + near(low, t) * 0.7 + near(all, t + period / 2) * 0.25
        n++
      }
      const score = (s / n) * weight
      if (score > best.score) best = { score, bpm, phase }
    }
  }
  const period = 60 / best.bpm
  const beats: number[] = []
  for (let t = best.phase; t < length + period * 2; t += period) beats.push(t)
  const change = (t: number) => {
    const i = Math.round(t / STEP)
    const [a, b] = [frames[Math.max(0, i - 12)], frames[Math.min(frames.length - 1, i + 12)]]
    let d = 0
    for (let k = 5; k < 220; k++) d += Math.abs(Math.log1p(b[k]) - Math.log1p(a[k]))
    return d / 215
  }
  const fits = [0, 1, 2, 3].map((o) => beats.filter((t, i) => i % 4 === o && t < length).reduce((s, t) => s + near(low, t) + near(all, t) * 0.4 + change(t) * 0.6, 0))
  const offset = fits.indexOf(Math.max(...fits))
  const downbeats = beats.filter((_, i) => i % 4 === offset)
  const peaks: { t: number; strength: number }[] = []
  for (let i = 3; i < all.length - 3; i++) {
    const v = all[i] + low[i]
    if (v > average * 4 && [1, 2, 3].every((d) => v >= all[i - d] + low[i - d] && v > all[i + d] + low[i + d])) peaks.push({ t: i * STEP, strength: v })
  }
  const top = Math.max(1e-6, ...peaks.map((p) => p.strength))
  return {
    bpm: best.bpm,
    beats,
    downbeats,
    hits: peaks.map((p) => ({ t: p.t, strength: p.strength / top })).filter((p) => p.strength > 0.35),
    bars: barLevels(audio, downbeats, period * 4),
    confidence: average === 0 ? 0 : best.score / (average * 1.95),
  }
}
