import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium, type Page } from 'playwright-core'
import { hash, keystrokes } from '../../engine/motion/signals.ts'
import type { Take, TakeStep } from '../../engine/ui.ts'
import { FFMPEG } from '../paths.ts'
import { named } from './pieces.ts'
import { heldBack, open, parse } from './web.ts'

const RATE = 60
const SETTLED = 20
const TAIL = 180
const LONGEST = 120
const THUMB = 96
const CELL = 720

type Hand = { at: [number, number]; down: boolean }
type Beat = () => Promise<void>
type Change = { share: number; box: [number, number, number, number] }
type Cell = { frame: number; label: string }

const rest: Beat = async () => {}
const folderOf = (dir: string, name: string) => join(dir, 'recordings', name)
export const fileOf = (k: number, kind: string) => `${String(k).padStart(4, '0')}.${kind}`
const seconds = (frame: number) => (frame / RATE).toFixed(2)

function plan(page: Page, steps: string[], hand: Hand, seed: string): { beats: Beat[]; told: TakeStep[] } {
  const beats: Beat[] = []
  let spot = hand.at
  const idle = (n: number) => {
    for (let i = 0; i < n; i++) beats.push(rest)
  }
  const go = (to: [number, number], salt: number) => {
    const from = spot
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]]
    const far = Math.hypot(dx, dy)
    if (far < 1) return
    const n = Math.round(RATE * (0.16 + 0.1 * Math.log2(far / 30 + 1)))
    const bow = (hash(seed, salt, 'bow') - 0.5) * 0.3
    for (let i = 1; i <= n; i++) {
      const w = 1 - (1 - i / n) ** 1.6
      const u = w * w * w * (w * (w * 6 - 15) + 10)
      const lift = Math.sin(Math.PI * u) * bow
      const p: [number, number] = [from[0] + dx * u - dy * lift, from[1] + dy * u + dx * lift]
      beats.push(async () => {
        hand.at = p
        await page.mouse.move(p[0], p[1])
      })
    }
    spot = to
  }
  const told = steps.map((raw, k) => {
    const step = parse(raw)
    const from = beats.length
    const hits: number[] = []
    const press = () => {
      hits.push(beats.length)
      beats.push(async () => {
        hand.down = true
        await page.mouse.down()
      })
    }
    const release = () =>
      beats.push(async () => {
        hand.down = false
        await page.mouse.up()
      })
    if (step.verb === 'wait') idle(Math.round(step.seconds * RATE))
    else if (step.verb === 'move') go(step.to, k)
    else if (step.verb === 'click') {
      if (step.to) {
        go(step.to, k)
        idle(4)
      }
      press()
      idle(5)
      release()
      idle(3)
    } else if (step.verb === 'drag') {
      press()
      idle(3)
      go(step.to, k)
      idle(3)
      release()
    } else if (step.verb === 'type') {
      const due = keystrokes(step.words, 0, 0.085, `${seed}${k}`).map((t) => Math.round(t * RATE))
      for (const [i, letter] of [...step.words].entries()) {
        idle(from + due[i] - beats.length)
        hits.push(beats.length)
        beats.push(() => page.keyboard.type(letter))
      }
      const frames = due.at(-1)! + 1
      idle(from + frames - beats.length + 4)
    } else if (step.verb === 'key') {
      hits.push(beats.length)
      beats.push(() => page.keyboard.press(step.key))
      idle(4)
    } else {
      const n = Math.round(RATE * (0.35 + 0.02 * Math.sqrt(Math.abs(step.by))))
      const eased = (u: number) => u * u * (3 - 2 * u)
      for (let i = 1; i <= n; i++) beats.push(() => page.mouse.wheel(0, step.by * (eased(i / n) - eased((i - 1) / n))))
    }
    return { step: raw, from, to: beats.length, hits }
  })
  return { beats, told }
}

export function probe(file: string): { width: number; height: number; fps: number; length: number } {
  if (!statSync(file).isFile()) throw new Error(`${file} is not a regular file`)
  const { stderr: said, error } = spawnSync(FFMPEG, ['-hide_banner', '-protocol_whitelist', 'file', '-i', resolve(file)], { encoding: 'utf8' })
  if (error) throw error
  const size = /Video:.*?\b(\d{2,5})x(\d{2,5})\b/.exec(said)
  if (!size) throw new Error(`${file} has no picture in it that ffmpeg can read`)
  const length = /Duration: (\d+):(\d+):([\d.]+)/.exec(said)
  const fps = /([\d.]+) fps/.exec(said)
  return { width: Number(size[1]), height: Number(size[2]), fps: fps ? Number(fps[1]) : 0, length: length ? Number(length[1]) * 3600 + Number(length[2]) * 60 + Number(length[3]) : 0 }
}

function differences(folder: string, kind: string, count: number, w: number, h: number): (Change | null)[] {
  const th = Math.max(2, Math.round((THUMB * h) / w))
  const raw = execFileSync(FFMPEG, ['-v', 'error', '-framerate', '60', '-start_number', '0', '-i', join(folder, `%04d.${kind}`), '-vf', `scale=${THUMB}:${th}:flags=area,format=rgb24`, '-f', 'rawvideo', 'pipe:1'], { maxBuffer: 1 << 30 })
  const size = THUMB * th
  if (raw.length !== 3 * size * count) throw new Error(`read ${raw.length / (3 * size)} pictures of ${folder}, expected ${count}`)
  return Array.from({ length: count }, (_, k) => {
    if (k === 0) return null
    let [n, x0, y0, x1, y1] = [0, THUMB, th, -1, -1]
    for (let i = 0; i < size; i++) {
      const p = 3 * (k * size + i), q = p - 3 * size
      if (Math.max(Math.abs(raw[p] - raw[q]), Math.abs(raw[p + 1] - raw[q + 1]), Math.abs(raw[p + 2] - raw[q + 2])) <= 16) continue
      const [x, y] = [i % THUMB, Math.floor(i / THUMB)]
      n++
      x0 = Math.min(x0, x)
      y0 = Math.min(y0, y)
      x1 = Math.max(x1, x)
      y1 = Math.max(y1, y)
    }
    if (n === 0) return null
    const [sx, sy] = [w / THUMB, h / th]
    return { share: n / size, box: [Math.round(x0 * sx), Math.round(y0 * sy), Math.round((x1 + 1) * sx), Math.round((y1 + 1) * sy)] }
  })
}

function timeline(shots: number[], diffs: (Change | null)[]) {
  const moving = shots.map((s, f) => (f > 0 && s !== shots[f - 1] ? diffs[s] : null))
  const jumps = new Set<number>()
  const peaks: { frame: number; share: number }[] = []
  for (const [f, change] of moving.entries()) {
    if (!change || change.share < 0.4) continue
    const neighbours = moving.slice(Math.max(0, f - 5), f + 6)
    if (neighbours.every(c => !c || c === change || c.share < change.share / 3)) jumps.add(f)
  }
  const lines: string[] = []
  let quietFrom = 0
  for (let f = 0; f < moving.length; f++) {
    if (!moving[f]) continue
    let end = f
    if (f - quietFrom > RATE * 0.3) lines.push(`  ${seconds(quietFrom)} to ${seconds(f)}  still`)
    if (jumps.has(f)) lines.push(`  ${seconds(f)}  abrupt change, frame ${f}`)
    for (let g = f + 1; g < moving.length && g - end <= 6 && !jumps.has(g); g++) if (moving[g]) end = g
    const run = moving.slice(f, end + 1).filter((c) => c !== null)
    const peak = run.reduce((a, b) => a.share >= b.share ? a : b)
    const { share } = peak
    peaks.push({ frame: moving.indexOf(peak, f), share })
    const box = [Math.min(...run.map((c) => c.box[0])), Math.min(...run.map((c) => c.box[1])), Math.max(...run.map((c) => c.box[2])), Math.max(...run.map((c) => c.box[3]))]
    lines.push(`  ${seconds(f)} to ${seconds(end + 1)}  ${share >= 0.3 ? 'most of the window changes' : `${share < 0.02 ? 'a small part' : 'a part'} changes, between ${box[0]}, ${box[1]} and ${box[2]}, ${box[3]}`}`)
    quietFrom = end + 1
    f = end
  }
  if (moving.length - quietFrom > RATE * 0.3) lines.push(`  ${seconds(quietFrom)} to ${seconds(moving.length)}  still`)
  peaks.sort((a, b) => b.share - a.share)
  const mid = Math.floor(shots.length / 2), last = shots.length - 1
  const frames = peaks.length ? [peaks[0].frame, peaks[0].frame - 1, ...peaks.slice(1).map(p => p.frame), last, mid, 0] : [mid, 0, last]
  const samples: number[] = []
  for (const frame of frames) {
    if (!samples.some(i => shots[i] === shots[frame])) samples.push(frame)
    if (samples.length === 3) break
  }
  return { lines, samples }
}

async function sheet(dir: string, take: Take, cells: Cell[], columns: number, out: string): Promise<void> {
  const pictures = cells.map(({ frame, label }) => {
    const spot = take.pointer?.[frame]
    const dot = spot ? `<s style="left:${(spot[0] / take.w) * 100}%;top:${(spot[1] / take.h) * 100}%;${spot[2] ? 'box-shadow:0 0 0 7px #f0f8' : ''}"></s>` : ''
    return `<div><img src="${pathToFileURL(join(dir, take.path, fileOf(take.shots[frame], take.kind))).href}">${dot}<b>${label.replace(/[<&]/g, ' ')}</b></div>`
  })
  const page = join(dir, 'work', 'sheet.html')
  mkdirSync(join(dir, 'work'), { recursive: true })
  writeFileSync(page, `<style>body{margin:0;display:grid;grid-template-columns:repeat(${columns},${CELL}px);gap:6px;background:#000}div{position:relative;height:${Math.round((CELL * take.h) / take.w)}px}img{display:block;width:100%;height:100%}b{position:absolute;left:0;top:0;background:#000c;color:#fff;font:15px monospace;padding:2px 6px}s{position:absolute;width:12px;height:12px;margin:-6px;border-radius:50%;background:#f0f;border:2px solid #fff;box-sizing:border-box}</style>${pictures.join('')}`)
  const browser = await chromium.launch({ headless: true })
  try {
    const tab = await browser.newPage({ viewport: { width: columns * (CELL + 6) - 6, height: 400 } })
    await tab.goto(pathToFileURL(page).href, { waitUntil: 'load' })
    await tab.screenshot({ path: out, fullPage: true })
  } finally {
    await browser.close()
    rmSync(page)
  }
}

function load(dir: string, name: string): Take {
  const file = join(folderOf(dir, name), 'take.json')
  if (!existsSync(file)) {
    const there = existsSync(join(dir, 'recordings')) ? readdirSync(join(dir, 'recordings')) : []
    throw new Error(`no recording called "${name}" in ${dir}; there ${there.length ? `is ${there.join(', ')}` : 'are none yet'}`)
  }
  return { ...JSON.parse(readFileSync(file, 'utf8')), path: join('recordings', name) } as Take
}

function keep(folder: string, { path: _, ...take }: Take): void {
  writeFileSync(join(folder, 'take.json'), JSON.stringify(take))
}

const inFilm = (name: string) => `In the film: takes: ['recordings/${name}'] in the header, (w, cast, takes) as the builder, then play(w, takes['${name}'], { id: '${name}' })`

export async function record(dir: string, name: string, url: string, width: number, height: number, sharp: number, clear: boolean, steps: string[]): Promise<string> {
  named(name)
  if (!(sharp >= 1 && sharp <= 20)) throw new Error(`--sharp is from 1 to 20, not ${sharp}`)
  return open(url, { width, height, device: null }, sharp, false, async ({ page, context, held }) => {
    const hand: Hand = { at: [width / 2, height + 60], down: false }
    const { beats, told } = plan(page, steps, hand, name)
    const cdp = await context.newCDPSession(page)
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: sharp, mobile: false })
    if (clear) {
      await cdp.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } })
      await page.evaluate(() => {
        for (const el of document.querySelectorAll<HTMLElement>('*')) {
          const box = el.getBoundingClientRect()
          if (box.width >= innerWidth && box.height >= innerHeight) el.style.setProperty('background', 'transparent', 'important')
        }
      })
    }
    await cdp.send('Emulation.setVirtualTimePolicy', { policy: 'pause' })
    const tick = () =>
      new Promise<void>((done, fail) => {
        const late = setTimeout(() => fail(new Error('the page stopped keeping time, so the recording cannot go on')), 20000)
        cdp.once('Emulation.virtualTimeBudgetExpired', () => {
          clearTimeout(late)
          done()
        })
        void cdp.send('Emulation.setVirtualTimePolicy', { policy: 'advance', budget: 1000 / RATE })
      })
    const folder = folderOf(dir, name)
    rmSync(folder, { recursive: true, force: true })
    mkdirSync(folder, { recursive: true })
    const shots: number[] = []
    const pointer: [number, number, number][] = []
    let [files, same, last] = [0, 0, '']
    for (let f = 0; f < beats.length || (same < SETTLED && f < beats.length + TAIL); f++) {
      if (f < beats.length) await beats[f]()
      await tick()
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true })
      const png = Buffer.from(data, 'base64')
      const wide = png.readUInt32BE(16)
      if (wide !== width * sharp) throw new Error(`the browser gave a picture ${wide} wide where ${width * sharp} was asked for`)
      const mark = createHash('sha1').update(png).digest('hex')
      same = mark === last ? same + 1 : 0
      if (mark !== last) writeFileSync(join(folder, fileOf(files++, 'png')), png)
      last = mark
      shots.push(files - 1)
      pointer.push([Math.round(hand.at[0] * 10) / 10, Math.round(hand.at[1] * 10) / 10, Number(hand.down)])
    }
    const take: Take = { id: name, path: join('recordings', name), w: width, h: height, sharp, kind: 'png', shots, pointer, steps: told }
    keep(folder, take)
    const out = join(dir, 'work', `record-${name}.png`)
    const picked = told.length > 12 ? Array.from({ length: 12 }, (_, i) => told[Math.round((i * (told.length - 1)) / 11)]) : told
    await sheet(dir, take, [...picked.map((s) => ({ frame: Math.max(0, s.to - 1), label: `${seconds(s.to)} s after ${s.step}` })), { frame: shots.length - 1, label: `${seconds(shots.length)} s the end` }], 4, out)
    return [
      `${name}: ${seconds(shots.length)} s as ${shots.length} frames, ${RATE} a second, ${width * sharp} x ${height * sharp}, in recordings/${name}. There is no pointer in the picture.${clear ? ' The page behind the app is left out, so what stands on it keeps its own edge on any ground.' : ''}`,
      'Steps, in seconds of the recording, with the frame of each press and key:',
      ...told.map((s) => `  ${seconds(s.from)} to ${seconds(s.to)}  ${s.step}${s.hits.length ? `, at frame ${s.hits.join(', ')}` : ''}`),
      'What the screen does:',
      ...timeline(shots, differences(folder, 'png', files, width, height)).lines,
      ...heldBack(held),
      `As each step ends, with the pointer as a pink dot: ${out}`,
      `Closer: ./film watch <folder> ${name} <from> <to>`,
      inFilm(name),
    ].join('\n')
  })
}

export function importFootage(dir: string, name: string, file: string, from: number, to: number) {
  named(name)
  const source = probe(file)
  const end = to === Infinity && source.length > 0 ? source.length : to
  if (!(from >= 0 && end > from)) throw new Error(`nothing lies between ${from} and ${end} s of ${file}`)
  const limit = `Give at most ${LONGEST} seconds of ${file}: footage <folder> <name> <file> <from> <to>`
  if (end !== Infinity && end - from > LONGEST) throw new Error(limit)
  const each = Number.isInteger(RATE / source.fps) ? RATE / source.fps : 1
  const span = end === Infinity ? ['-frames:v', String(Math.floor(LONGEST * RATE / each) + 1)] : ['-t', String(end - from)]
  const destination = folderOf(dir, name)
  if (resolve(file).startsWith(resolve(destination) + sep)) throw new Error(`the source is inside the recording being replaced: ${file}`)
  mkdirSync(join(dir, 'recordings'), { recursive: true })
  const folder = mkdtempSync(destination + '-')
  try {
    execFileSync(FFMPEG, ['-v', 'error', '-ss', String(from), '-protocol_whitelist', 'file', '-i', resolve(file), ...span, '-vf', `fps=${RATE / each}`, '-compression_level', '2', '-pred', 'sub', '-start_number', '0', join(folder, '%04d.png')])
    const count = readdirSync(folder).length
    if (count === 0) throw new Error(`no frames decoded from ${file}`)
    if (count * each > LONGEST * RATE) throw new Error(limit)
    const { width, height } = probe(join(folder, fileOf(0, 'png')))
    const w = width >= height ? 1440 : 390
    const h = Math.round((w * height) / width)
    const all: (Change | null)[] = []
    const shots: number[] = []
    for (const [k, change] of differences(folder, 'png', count, w, h).entries()) {
      const path = join(folder, fileOf(k, 'png'))
      if (k > 0 && !change && readFileSync(path).equals(readFileSync(join(folder, fileOf(all.length - 1, 'png'))))) rmSync(path)
      else {
        if (k !== all.length) renameSync(path, join(folder, fileOf(all.length, 'png')))
        all.push(change)
      }
      for (let i = 0; i < each; i++) shots.push(all.length - 1)
    }
    const take: Take = { id: name, path: join('recordings', name), w, h, sharp: width / w, kind: 'png', shots, pointer: null, steps: [] }
    keep(folder, take)
    rmSync(destination, { recursive: true, force: true })
    renameSync(folder, destination)
    const { lines, samples } = timeline(shots, all)
    const sample = join(destination, fileOf(shots[samples[0]], take.kind))
    return { take, width, height, all, sample, lines, samples }
  } catch (error) {
    rmSync(folder, { recursive: true, force: true })
    throw error
  }
}

export async function footage(dir: string, name: string, file: string, from: number, to: number): Promise<string> {
  const { take, width, height, lines } = importFootage(dir, name, file, from, to)
  const { shots, w, h } = take
  const out = join(dir, 'work', `record-${name}.png`)
  await sheet(dir, take, Array.from({ length: 12 }, (_, i) => Math.round((i * (shots.length - 1)) / 11)).map((frame) => ({ frame, label: `${seconds(frame)} s` })), 4, out)
  return [
    `${name}: ${seconds(shots.length)} s as ${shots.length} frames, ${RATE} a second, ${width} x ${height}, in recordings/${name}, shown as a window of ${w} x ${h}. It was recorded elsewhere, so its pointer, if it has one, is in the picture.`,
    'What the screen does, in seconds of the recording:',
    ...lines,
    `Twelve moments of it: ${out}`,
    `Closer: ./film watch <folder> ${name} <from> <to>`,
    inFilm(name),
  ].join('\n')
}

export async function watch(dir: string, name: string, from: number, to: number, step: number, columns: number): Promise<string> {
  const take = load(dir, name)
  const last = take.shots.length - 1
  if (!(from >= 0 && to > from)) throw new Error(`watch <folder> <name> <from> <to>, in seconds of the recording, which is ${seconds(take.shots.length)} s long`)
  const cells = Array.from({ length: Math.floor((to - from) / step + 1e-6) + 1 }, (_, i) => Math.min(last, Math.round((from + i * step) * RATE))).map((frame) => ({ frame, label: `${seconds(frame)} s, frame ${frame}` }))
  const out = join(dir, 'work', `watch-${name}-${from}-${to}.png`)
  await sheet(dir, take, cells, columns, out)
  return out
}
