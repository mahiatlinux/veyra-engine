export type Rgba = [number, number, number, number]
export type Oklab = [number, number, number, number]

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toGamma = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)

export function parseHex(hex: string): Rgba {
  if (!/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(hex)) throw new Error(`not a hex colour: ${hex}`)
  const full = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1)
  const part = (i: number) => parseInt(full.slice(i, i + 2), 16) / 255
  return [part(0), part(2), part(4), full.length === 8 ? part(6) : 1]
}

export function toHex([r, g, b]: Rgba): string {
  return '#' + [r, g, b].map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, '0')).join('')
}

export function toOklab(hex: string): Oklab {
  const [sr, sg, sb, a] = parseHex(hex)
  const [r, g, b] = [toLinear(sr), toLinear(sg), toLinear(sb)]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    a,
  ]
}

export function fromOklab([L, A, B, alpha]: Oklab): Rgba {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3
  const clamp = (c: number) => Math.min(1, Math.max(0, c))
  return [
    clamp(toGamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)),
    clamp(toGamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)),
    clamp(toGamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)),
    clamp(alpha),
  ]
}

export function mixColor(from: string, to: string, amount: number) {
  const a = toOklab(from)
  const b = toOklab(to)
  const color = fromOklab(a.map((v, i) => v + (b[i] - v) * amount) as Oklab)
  const alpha = Math.round(color[3] * 255)
  return toHex(color) + (alpha === 255 ? '' : alpha.toString(16).padStart(2, '0'))
}

export function swatches(colors: Map<string, number>) {
  const tones = Array.from(colors, ([hex, area]) => {
    const [l, a, b] = toOklab(hex)
    return { hex, l, a, b, area, pigment: Math.hypot(a, b) * Math.sqrt(area) }
  }).filter(c => c.area > 0).sort((a, b) => b.area - a.area)
  const picked: typeof tones = []
  const vivid = tones.reduce((best, c) => c.pigment > best.pigment ? c : best, tones[0])
  for (const c of tones.length ? [tones[0], vivid, ...tones] : []) {
    if (picked.every(p => Math.hypot(c.l - p.l, c.a - p.a, c.b - p.b) >= 0.1)) picked.push(c)
    if (picked.length === 5) break
  }
  return picked.map(c => c.hex)
}

export function pixelSwatches(data: ArrayLike<number>, visit?: (i: number, count: number) => void) {
  const counts = new Uint32Array(4096)
  const samples = new Map<number, number>()
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue
    const key = (data[i] >> 4) * 256 + (data[i + 1] >> 4) * 16 + (data[i + 2] >> 4)
    samples.set(key, i)
    counts[key]++
    if (visit) visit(i, counts[key])
  }
  const colors = new Map<string, number>()
  for (const [key, i] of samples)
    colors.set(toHex([data[i] / 255, data[i + 1] / 255, data[i + 2] / 255, 1]), counts[key])
  return swatches(colors)
}
