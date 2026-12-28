import type { Survey } from '../../engine/survey.ts'
import { limit, loudness, truePeak } from './dsp.ts'
import { effects } from './effects.ts'
import { encode, heard, RATE, tap, type Bend, type Stereo } from './wav.ts'

const TARGET = -14
const MUSIC = -18
const CEILING = 10 ** (-2.6 / 20)

function backing(source: Stereo, bend: Bend | null, duration: number): Stereo {
  const n = Math.round(duration * RATE)
  const used = bend === null ? duration : heard(bend, duration)
  const available = source[0].length / RATE
  if (used > available + 0.05) throw new Error(`the film plays ${used.toFixed(1)} s of music and there are ${available.toFixed(1)} s. Make the music that long`)
  const music: Stereo = bend === null ? [source[0].slice(), source[1].slice()] : [new Float32Array(n), new Float32Array(n)]
  if (bend !== null) {
    for (let i = 0; i < n; i++) {
      const p = heard(bend, i / RATE) * RATE
      for (let c = 0; c < 2; c++) music[c][i] = tap(source[c], p)
    }
  }
  const musicGain = 10 ** ((MUSIC - loudness(music)) / 20)
  for (const x of music) for (let i = 0; i < x.length; i++) x[i] *= musicGain
  return music
}

export function mix(o: { dir: string; music: Stereo | null; sound: Survey['sound']; duration: number; effects: number; held: Map<string, Stereo> }) {
  const { cues, bends, music: bend } = o.sound
  const music = o.music === null ? null : backing(o.music, bend === null ? null : bends[bend], o.duration)
  const sounds = effects(o.dir, cues, bends, o.duration, music, o.held)
  const soundGain = 10 ** (o.effects / 20)
  let follow = 0
  for (let i = 0; i < sounds[0].length; i++) {
    if (music === null) {
      for (let c = 0; c < 2; c++) sounds[c][i] *= soundGain
      continue
    }
    const level = Math.max(Math.abs(sounds[0][i]), Math.abs(sounds[1][i])) * soundGain
    follow += (level - follow) * (level > follow ? 0.01 : 0.0002)
    const duck = 1 - 0.35 * Math.min(1, follow * 4)
    for (let c = 0; c < 2; c++) sounds[c][i] = music[c][i] * duck + sounds[c][i] * soundGain
  }
  if (!sounds.some(channel => channel.some(v => v !== 0)))
    return { wav: encode(sounds), integrated: loudness(sounds), peak: -120 }
  let gain = 10 ** ((TARGET - loudness(sounds)) / 20)
  let mastered = limit(sounds, gain, CEILING)
  let integrated = loudness(mastered)
  for (let pass = 0; pass < 3; pass++) {
    const short = TARGET - integrated
    if (Math.abs(short) < 0.2) break
    gain *= 10 ** (short / 20)
    mastered = limit(sounds, gain, CEILING)
    integrated = loudness(mastered)
  }
  return { wav: encode(mastered), integrated, peak: truePeak(mastered) }
}
