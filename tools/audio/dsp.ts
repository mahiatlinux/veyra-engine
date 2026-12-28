import { RATE, type Stereo } from './wav.ts'

export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      ;[re[i], re[j]] = [re[j], re[i]]
      ;[im[i], im[j]] = [im[j], im[i]]
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const step = (-2 * Math.PI) / size
    for (let k = 0; k < size / 2; k++) {
      const [c, s] = [Math.cos(step * k), Math.sin(step * k)]
      for (let i = k; i < n; i += size) {
        const j = i + size / 2
        const [x, y] = [re[j] * c - im[j] * s, re[j] * s + im[j] * c]
        re[j] = re[i] - x
        im[j] = im[i] - y
        re[i] += x
        im[i] += y
      }
    }
  }
}

export function spectra(x: Float32Array, size: number, hop: number): Float32Array[] {
  const frames: Float32Array[] = []
  const window = Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size))
  const re = new Float64Array(size)
  const im = new Float64Array(size)
  for (let at = -size / 2; at + size / 2 < x.length; at += hop) {
    re.fill(0)
    im.fill(0)
    for (let i = Math.max(0, -at); i < size && at + i < x.length; i++) re[i] = x[at + i] * window[i]
    fft(re, im)
    const frame = new Float32Array(size / 2)
    for (let i = 0; i < frame.length; i++) frame[i] = Math.hypot(re[i], im[i])
    frames.push(frame)
  }
  return frames
}

export function biquad(x: Float32Array, b: [number, number, number], a: [number, number]): Float32Array {
  const y = new Float32Array(x.length)
  let [x1, x2, y1, y2] = [0, 0, 0, 0]
  for (let i = 0; i < x.length; i++) {
    const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2
    ;[x2, x1, y2, y1] = [x1, x[i], y1, v]
    y[i] = v
  }
  return y
}

const weigh = (x: Float32Array) =>
  biquad(biquad(x, [1.53512485958697, -2.69169618940638, 1.19839281085285], [-1.69065929318241, 0.73248077421585]), [1, -2, 1], [-1.99004745483398, 0.99007225036621])

function blocks(audio: Stereo, seconds: number, step: number): number[] {
  const [l, r] = audio.map(weigh)
  const size = Math.round(seconds * RATE)
  const power: number[] = []
  for (let at = 0; at + size <= l.length; at += Math.round(step * RATE)) {
    let sum = 0
    for (let i = at; i < at + size; i++) sum += l[i] * l[i] + r[i] * r[i]
    power.push(sum / size)
  }
  return power
}

const toLufs = (p: number) => -0.691 + 10 * Math.log10(Math.max(p, 1e-12))
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length)

export function loudness(audio: Stereo): number {
  const power = blocks(audio, 0.4, 0.1)
  const loud = power.filter((p) => toLufs(p) > -70)
  const gate = toLufs(mean(loud)) - 10
  return toLufs(mean(loud.filter((p) => toLufs(p) > gate)))
}

const phases = [0.25, 0.5, 0.75].map(f => Float64Array.from({ length: 8 }, (_, j) => {
  const d = Math.PI * (j - 3 - f)
  return Math.sin(d) / d * (0.5 + 0.5 * Math.cos(d / 4.5))
}))

function crest(x: Float32Array, i: number) {
  let peak = Math.abs(x[i])
  if (i < 3 || i + 4 >= x.length) return peak
  for (let k = 0; k < phases.length; k++) {
    const taps = phases[k]
    let v = 0
    for (let j = 0; j < taps.length; j++) v += x[i - 3 + j] * taps[j]
    peak = Math.max(peak, Math.abs(v))
  }
  return peak
}

export function truePeak(audio: Stereo): number {
  let peak = 0
  for (const x of audio)
    for (let i = 0; i < x.length; i++) peak = Math.max(peak, crest(x, i))
  return 20 * Math.log10(peak)
}

export function limit(audio: Stereo, gain: number, ceiling: number): Stereo {
  const n = audio[0].length
  const ahead = Math.round(0.003 * RATE)
  const need = new Float32Array(n)
  for (let i = 0; i < n; i++) need[i] = Math.min(1, ceiling / Math.max(1e-9, crest(audio[0], i) * gain, crest(audio[1], i) * gain))
  const out: Stereo = [new Float32Array(n), new Float32Array(n)]
  const release = Math.exp(-1 / (0.09 * RATE))
  const attack = Math.exp(-1 / (0.0007 * RATE))
  let g = 1
  const queue: number[] = []
  let head = 0
  for (let i = 0; i < n + ahead; i++) {
    if (i < n) {
      while (queue.length > head && need[queue.at(-1)!] >= need[i]) queue.pop()
      queue.push(i)
    }
    if (queue[head] < i - ahead * 2) head++
    if (i < ahead) continue
    const at = i - ahead
    const least = need[queue[head]]
    const k = least < g ? attack : release
    g = Math.min(need[at], least + (g - least) * k)
    for (let c = 0; c < 2; c++) out[c][at] = Math.max(-ceiling, Math.min(ceiling, audio[c][at] * gain * g))
  }
  return out
}

export function reverb(dry: Stereo, seconds: number, brightness: number): Stereo {
  const delays = [1423, 1777, 2137, 2503, 2861, 3271, 3613, 3967]
  const lines = delays.map((d) => new Float32Array(d))
  const damp = new Float64Array(delays.length)
  const taps = new Float64Array(delays.length)
  const n = dry[0].length
  const out: Stereo = [new Float32Array(n), new Float32Array(n)]
  const gains = delays.map((d) => 10 ** ((-3 * d) / (seconds * RATE)))
  for (let i = 0; i < n; i++) {
    let sum = 0
    for (let k = 0; k < lines.length; k++) {
      damp[k] += (lines[k][i % delays[k]] - damp[k]) * brightness
      taps[k] = damp[k] * gains[k]
      sum += taps[k]
    }
    for (let k = 0; k < lines.length; k++) {
      lines[k][i % delays[k]] = dry[k % 2][i] * 0.35 + taps[k] - sum / 4
      out[k % 2][i] += taps[k] * 0.5
    }
  }
  return out
}
