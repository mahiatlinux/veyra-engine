import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join, relative } from 'node:path'
import { createRequire } from 'node:module'
import { CUTTER, FFMPEG, ONNX, ROOT } from './paths.ts'
import { launch } from './stage.ts'

type Hit = { title: string; by: string; licence: string; page: string; thumb: string; full: string }
type OpenverseHit = { title: string; creator: string | null; license: string; foreign_landing_url: string; thumbnail: string; url: string; source: string }
type CommonsPage = { title: string; index: number; imageinfo: { descriptionurl: string; thumburl: string; extmetadata: Record<string, { value: string }> }[] }
export type Cut = 'object' | 'sky'

const AGENT = { 'user-agent': 'film-stock-fetch/1.0' }
const EACH = 8
const SIDE = 1024
const LARGEST = 2560
const SEVERED = 0.04
const LIMIT = 512 * 1024 * 1024

const plain = (html: string) => html.replace(/<[^>]*>/g, '').trim()
const slug = (words: string) => words.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const ffmpeg = (args: string[], input?: Buffer) => execFileSync(FFMPEG, ['-v', 'error', '-y', ...args], { input, maxBuffer: LIMIT })

async function get(url: string): Promise<Response> {
  const r = await fetch(url, { headers: AGENT })
  if (!r.ok) throw new Error(`${r.status} from ${new URL(url).host}`)
  return r
}

async function openverse(words: string, source: string): Promise<Hit[]> {
  const query = new URLSearchParams({ q: words, license: 'cc0,pdm', source, page_size: String(EACH) })
  const { results } = (await (await get(`https://api.openverse.org/v1/images/?${query}`)).json()) as { results: OpenverseHit[] }
  return results.map((r) => ({ title: r.title, by: r.creator ?? r.source, licence: r.license, page: r.foreign_landing_url, thumb: r.thumbnail, full: r.url }))
}

async function commons(words: string): Promise<Hit[]> {
  const query = new URLSearchParams({
    action: 'query', format: 'json', generator: 'search', gsrnamespace: '6', gsrlimit: String(EACH), gsrsearch: `${words} filetype:bitmap haslicense:unrestricted filew:>2000`,
    prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: '500',
  })
  const { query: found } = (await (await get(`https://commons.wikimedia.org/w/api.php?${query}`)).json()) as { query?: { pages: Record<string, CommonsPage> } }
  if (!found) return []
  return Object.values(found.pages).sort((a, b) => a.index - b.index).map(({ title, imageinfo: [i] }) => ({
    title: title.replace('File:', ''), by: plain(i.extmetadata.Artist?.value ?? 'unknown'), licence: i.extmetadata.LicenseShortName.value,
    page: i.descriptionurl, thumb: i.thumburl, full: i.thumburl.replace(/500px-(?=[^/]*$)/, '1920px-'),
  }))
}

export async function find(dir: string, words: string): Promise<string> {
  const hits = (await Promise.all([openverse(words, 'rawpixel'), openverse(words, 'stocksnap'), commons(words)])).flat()
  if (hits.length === 0) throw new Error(`nothing found for "${words}", use fewer or plainer words`)
  return `${hits.map((h, i) => `${i + 1}. ${h.title} (${new URL(h.page).host})`).join('\n')}\n${await lay(dir, slug(words), hits)}`
}

async function lay(dir: string, name: string, hits: Hit[]): Promise<string> {
  const folder = join(dir, 'work', 'stock')
  mkdirSync(folder, { recursive: true })
  const cells = await Promise.all(hits.map(async (h, i) => {
    const r = await get(h.thumb)
    return `<figure><img src="data:${r.headers.get('content-type')};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}"><b>${i + 1}</b></figure>`
  }))
  const sheet = join(folder, `${name}.png`)
  const browser = await launch()
  const page = await browser.newPage({ viewport: { width: 1750, height: 100 } })
  await page.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(5,350px);background:#888;font:700 30px sans-serif}figure{margin:0;height:250px;position:relative}img{width:100%;height:100%;object-fit:contain}b{position:absolute;left:0;top:0;background:#000;color:#fff;padding:2px 10px}</style>${cells.join('')}`)
  await page.screenshot({ path: sheet, fullPage: true })
  await browser.close()
  writeFileSync(join(folder, `${name}.json`), JSON.stringify(hits, null, 1))
  return sheet
}

function chosen(dir: string, name: string, number: number): Hit {
  const list = join(dir, 'work', 'stock', `${name}.json`)
  if (!existsSync(list)) throw new Error(`run find for "${name}" first`)
  const hit = (JSON.parse(readFileSync(list, 'utf8')) as Hit[])[number - 1]
  if (!hit) throw new Error(`there is no number ${number} for "${name}"`)
  return hit
}

function credit(dir: string, file: string, hit: Hit): void {
  const credits = join(dir, 'credits.json')
  const known = existsSync(credits) ? (JSON.parse(readFileSync(credits, 'utf8')) as Record<string, unknown>) : {}
  writeFileSync(credits, JSON.stringify({ ...known, [relative(dir, file)]: { title: hit.title, by: hit.by, licence: hit.licence, page: hit.page } }, null, 1))
}

function severed(mask: Buffer, w: number, h: number): string[] {
  const sides = {
    left: Array.from({ length: h }, (_, y) => mask[y * w]), right: Array.from({ length: h }, (_, y) => mask[y * w + w - 1]),
    top: Array.from({ length: w }, (_, x) => mask[x]), bottom: Array.from({ length: w }, (_, x) => mask[(h - 1) * w + x]),
  }
  return Object.entries(sides).filter(([, edge]) => edge.filter((v) => v > 128).length > edge.length * SEVERED).map(([side]) => side)
}

async function cutObject(picture: string, w: number, h: number): Promise<Buffer> {
  const rgb = ffmpeg(['-i', picture, '-vf', `scale=${SIDE}:${SIDE}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'])
  const input = new Float32Array(3 * SIDE * SIDE)
  const [mean, spread] = [[0.485, 0.456, 0.406], [0.229, 0.224, 0.225]]
  for (let i = 0; i < SIDE * SIDE; i++) for (let c = 0; c < 3; c++) input[c * SIDE * SIDE + i] = (rgb[i * 3 + c] / 255 - mean[c]) / spread[c]
  const { InferenceSession, Tensor } = createRequire(import.meta.url)(ONNX)
  const session = await InferenceSession.create(CUTTER, { executionProviders: ['cpu'], logSeverityLevel: 3 })
  const out = await session.run({ [session.inputNames[0]]: new Tensor('float32', input, [1, 3, SIDE, SIDE]) })
  const raw = out[session.outputNames[0]].data as Float32Array
  const small = Buffer.from(Uint8Array.from(raw, (v) => 255 / (1 + Math.exp(-v))))
  return ffmpeg(['-f', 'rawvideo', '-pix_fmt', 'gray', '-s', `${SIDE}x${SIDE}`, '-i', 'pipe:0', '-vf', `scale=${w}:${h}:flags=bicubic`, '-f', 'rawvideo', '-pix_fmt', 'gray', 'pipe:1'], small)
}

function cutSky(rgb: Buffer): Buffer {
  const count = rgb.length / 3
  const warmth = Float32Array.from({ length: count }, (_, i) => rgb[i * 3] / Math.max(1, rgb[i * 3 + 2]))
  const sample = warmth.filter((_, i) => i % 97 === 0).sort()
  const sky = sample[Math.floor(sample.length * 0.08)]
  const [from, to] = [sky + (1 - sky) * 0.2, sky + (1 - sky) * 0.85]
  if (sky > 0.8) throw new Error('there is no blue sky to remove in this picture')
  return Buffer.from(Uint8Array.from(warmth, (v) => {
    const u = Math.min(1, Math.max(0, (v - from) / (to - from)))
    return 255 * u * u * (3 - 2 * u)
  }))
}

export async function take(dir: string, words: string, number: number, name: string, cut?: Cut): Promise<string> {
  if (cut === 'object' && (!existsSync(CUTTER) || !existsSync(join(ONNX, 'package.json'))))
    throw new Error('Object cutouts need npm run setup -- --cutout')
  const hit = chosen(dir, slug(words), number)
  const assets = join(dir, 'assets')
  mkdirSync(assets, { recursive: true })
  const got = await get(hit.full)
  const bytes = Buffer.from(await got.arrayBuffer())
  const clear = got.headers.get('content-type') === 'image/png' || extname(new URL(hit.full).pathname) === '.png'
  const file = join(assets, `${name}.${clear || cut ? 'png' : 'jpg'}`)
  ffmpeg(['-i', 'pipe:0', '-frames:v', '1', '-vf', `scale='min(${LARGEST},iw)':-2`, ...(file.endsWith('jpg') ? ['-q:v', '2'] : ['-pix_fmt', 'rgba']), file], bytes)
  const head = ffmpeg(['-i', file, '-f', 'image2pipe', '-c:v', 'ppm', '-pix_fmt', 'rgb24', 'pipe:1'])
  const [, w, h] = /^P6\s+(\d+)\s+(\d+)\s+255\s/.exec(head.toString('latin1', 0, 64))!.map(Number)
  let sliced: string[] = []
  if (cut) {
    const rgb = head.subarray(head.length - w * h * 3)
    const mask = cut === 'sky' ? cutSky(rgb) : await cutObject(file, w, h)
    if (cut === 'object') sliced = severed(mask, w, h)
    const rgba = Buffer.alloc(w * h * 4)
    for (let i = 0; i < w * h; i++) {
      const lift = cut === 'sky' ? Math.max(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]) : 0
      for (let c = 0; c < 3; c++) rgba[i * 4 + c] = Math.max(lift, rgb[i * 3 + c])
      rgba[i * 4 + 3] = mask[i]
    }
    ffmpeg(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-i', 'pipe:0', file], rgba)
  }
  credit(dir, file, hit)
  return `${relative(ROOT, file)} ${w}x${h}${sliced.length ? `\nThe photograph ends before the thing does: it has a straight cut on the ${sliced.join(' and ')}.` : ''}`
}
