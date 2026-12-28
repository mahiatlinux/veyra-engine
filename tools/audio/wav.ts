import { execFileSync } from 'node:child_process'
import { FFMPEG } from '../paths.ts'

export const RATE = 48000
export type Stereo = [Float32Array, Float32Array]

export function decode(path: string, duration?: number): Stereo {
  const span = duration === undefined ? [] : ['-t', String(duration)]
  const raw = execFileSync(FFMPEG, [
    '-loglevel', 'error', '-protocol_whitelist', 'file', '-format_whitelist', 'wav,mp3,aac,mov,flac,ogg',
    '-i', path, ...span, '-f', 'f32le', '-ac', '2', '-ar', String(RATE), 'pipe:1',
  ], { maxBuffer: 1 << 30 })
  const both = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4)
  const left = new Float32Array(both.length / 2)
  const right = new Float32Array(both.length / 2)
  for (let i = 0; i < left.length; i++) {
    left[i] = both[i * 2]
    right[i] = both[i * 2 + 1]
  }
  return [left, right]
}

export function tap(x: Float32Array, p: number): number {
  const k = Math.floor(p)
  if (k < 1 || k + 2 >= x.length) return 0
  const [a, b, c, d] = [x[k - 1], x[k], x[k + 1], x[k + 2]]
  const f = p - k
  return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
}

export type Bend = { rate: number; marks: number[] }

export function heard({ rate, marks }: Bend, t: number): number {
  const p = Math.max(0, t * rate)
  const k = Math.min(marks.length - 2, Math.floor(p))
  return marks[k] + (marks[k + 1] - marks[k]) * (p - k)
}

export function encode([left, right]: Stereo): Buffer {
  const bytes = left.length * 6
  const wav = Buffer.alloc(44 + bytes)
  const head = wav.subarray(0, 44)
  head.write('RIFF', 0)
  head.writeUInt32LE(36 + bytes, 4)
  head.write('WAVEfmt ', 8)
  head.writeUInt32LE(16, 16)
  head.writeUInt16LE(1, 20)
  head.writeUInt16LE(2, 22)
  head.writeUInt32LE(RATE, 24)
  head.writeUInt32LE(RATE * 6, 28)
  head.writeUInt16LE(6, 32)
  head.writeUInt16LE(24, 34)
  head.write('data', 36)
  head.writeUInt32LE(bytes, 40)
  const body = wav.subarray(44)
  for (let i = 0; i < left.length; i++) {
    body.writeIntLE(Math.round(Math.max(-1, Math.min(1, left[i])) * 8388607), i * 6, 3)
    body.writeIntLE(Math.round(Math.max(-1, Math.min(1, right[i])) * 8388607), i * 6 + 3, 3)
  }
  return wav
}
