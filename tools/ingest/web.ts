import { PROFILE } from '../paths.ts'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, devices, type BrowserContext, type Page } from 'playwright-core'
import type { Layer, LayerChange, Piece } from '../../engine/ui.ts'
import { FontDesk, named, refine, slug, type WebFont } from './pieces.ts'
import { captureLayers, saveLayers } from './layers.ts'
import { controls, scout, walk, type Found } from './walk.ts'

function parseFaces(css: string, base: string): WebFont[] {
  return [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].flatMap(([, body]) => {
    const get = (k: string) => new RegExp(`(?:^|;|\\s)${k}\\s*:\\s*([^;]+)`, 'i').exec(body)?.[1].trim()
    const family = get('font-family')?.replace(/["']/g, '')
    const url = [...body.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map((m) => m[1]).find((u) => /woff2|\.ttf|\.otf|^data:font/.test(u))
    if (!family || !url) return []
    const weight = (get('font-weight') ?? '400').replace('normal', '400').replace('bold', '700').split(/\s+/).map(Number)
    return [{ family, url: new URL(url, base).href, weight: [weight[0], weight.at(-1)!] as [number, number], italic: get('font-style') === 'italic' }]
  })
}

function compare(before: Layer[], after: Layer[]): LayerChange[] {
  const now = new Map(after.map((l) => [l.id, l]))
  return before.flatMap((b) => {
    const a = now.get(b.id)
    if (!a) return [{ id: b.id, opacity: 0 }]
    const c: LayerChange = { id: b.id }
    for (const k of ['x', 'y', 'w', 'h'] as const) if (Math.abs(a[k] - b[k]) > 0.6) c[k] = a[k]
    if (Math.abs(a.opacity - b.opacity) > 0.02) c.opacity = a.opacity
    if (a.box && b.box && a.box.fill !== b.box.fill) c.fill = a.box.fill
    if (a.box && b.box && a.box.radius !== b.box.radius) c.radius = a.box.radius
    if (a.text && b.text && a.text.color !== b.text.color) c.color = a.text.color
    if (a.text && b.text && a.text.string !== b.text.string) c.string = a.text.string
    return Object.keys(c).length > 1 ? [c] : []
  })
}

const SHARP = 3
const MOST = 24
const STORE = ['--password-store=basic']
export const READS = ['GET', 'HEAD', 'OPTIONS']
const STEPS = 'wait 0.5, move 640 300, click, click 640 300, drag 900 300, type some words, key Enter, scroll 400'

export type Window = { width: number; height: number; device: string | null }
export type Step =
  | { verb: 'wait'; seconds: number }
  | { verb: 'move'; to: [number, number] }
  | { verb: 'drag'; to: [number, number] }
  | { verb: 'click'; to: [number, number] | null }
  | { verb: 'type'; words: string }
  | { verb: 'key'; key: string }
  | { verb: 'scroll'; by: number }
type Seen = { url: string; window: Window; steps: string[]; found: Found[] }

export function parse(step: string): Step {
  const verb = step.split(' ')[0]
  const words = step.slice(verb.length + 1)
  const numbers = words ? words.split(' ').map(Number) : []
  const place = numbers.length === 2 && numbers.every(Number.isFinite)
  if (verb === 'wait' && numbers.length === 1 && numbers[0] >= 0) return { verb, seconds: numbers[0] }
  if ((verb === 'move' || verb === 'drag') && place) return { verb, to: [numbers[0], numbers[1]] }
  if (verb === 'click' && (place || !words)) return { verb, to: place ? [numbers[0], numbers[1]] : null }
  if (verb === 'type' && words) return { verb, words }
  if (verb === 'key' && words) return { verb, key: words }
  if (verb === 'scroll' && numbers.length === 1 && Number.isFinite(numbers[0])) return { verb, by: numbers[0] }
  throw new Error(`"${step}" is not a step. There is: ${STEPS}`)
}

export async function login(url: string): Promise<void> {
  const context = await chromium.launchPersistentContext(PROFILE, { headless: false, viewport: null, args: STORE })
  await context.pages()[0].goto(url)
  await new Promise((closed) => context.on('close', closed))
}

type Asked = { operationName?: string; method?: string; action?: string; query?: string } | null

function sorted(method: string, url: string, text: string | null): { mark: string; writes: boolean } {
  let body: Asked | Asked[] = null
  try {
    body = text ? (JSON.parse(text) as Asked | Asked[]) : null
  } catch {
    body = null
  }
  const asks = Array.isArray(body) ? body : [body]
  const { origin, pathname } = new URL(url)
  return {
    mark: `${method} ${origin}${pathname} ${asks.map((q) => q?.operationName ?? q?.method ?? q?.action ?? '').join(',')}`,
    writes: asks.some((q) => typeof q?.query === 'string' && /\bmutation\b/.test(q.query)),
  }
}

export type Opened = { page: Page; context: BrowserContext; faces: WebFont[]; held: Set<string>; quiet: () => Promise<void> }

export function watchRequests(page: Page) {
  let flying = 0
  let landed = Date.now()
  page.on('request', () => flying++)
  const down = () => {
    flying--
    landed = Date.now()
  }
  page.on('requestfinished', down)
  page.on('requestfailed', down)
  return async () => {
    const began = Date.now()
    while (Date.now() - began < 8000 && (flying > 0 || Date.now() - landed < 500)) await page.waitForTimeout(50)
    if (flying > 0) console.error('the page never went quiet, taking it as it is')
  }
}

export async function open<T>(url: string, window: Window, sharp: number, calm: boolean, work: (o: Opened) => Promise<T>): Promise<T> {
  const device = window.device ? devices[window.device] : null
  if (window.device && !device) throw new Error(`no device called "${window.device}"`)
  const context = await chromium.launchPersistentContext(PROFILE, {
    headless: true, channel: 'chromium', args: STORE, ...(calm ? { reducedMotion: 'reduce' as const } : {}),
    ...(device ?? { viewport: { width: window.width, height: window.height } }), deviceScaleFactor: sharp,
  })
  try {
    const held = new Set<string>()
    const known = new Set<string>()
    let opened = false
    await context.route('**/*', (route) => {
      const asked = route.request()
      if (READS.includes(asked.method())) return route.continue()
      const { mark, writes } = sorted(asked.method(), asked.url(), asked.postData())
      if (!opened) {
        if (!writes) known.add(mark)
        return route.continue()
      }
      if (!writes && known.has(mark)) return route.continue()
      held.add(`${asked.method()} ${new URL(asked.url()).pathname}`)
      return route.abort()
    })
    await context.routeWebSocket(/./, (socket) => {
      const server = socket.connectToServer()
      socket.onMessage((message) => {
        if (opened) held.add(`a message to ${new URL(socket.url()).host}`)
        else server.send(message)
      })
    })
    const page = context.pages()[0]
    const faces: WebFont[] = []
    const quiet = watchRequests(page)
    page.on('response', async (r) => {
      if (r.request().resourceType() !== 'stylesheet' || !r.ok()) return
      faces.push(...parseFaces(await r.text().catch(() => ''), r.url()))
    })
    await page.goto(url, { waitUntil: 'load', timeout: 60000 })
    await quiet()
    await page.evaluate(() => document.fonts.ready)
    faces.push(...parseFaces(await page.evaluate(() => [...document.querySelectorAll('style')].map((s) => s.textContent).join('\n')), url))
    opened = true
    const origin = new URL(page.url()).origin
    const kept = await page.evaluate(() => Object.entries(localStorage))
    try {
      return await work({ page, context, faces, held, quiet })
    } finally {
      if (new URL(page.url()).origin !== origin) await page.goto(url, { waitUntil: 'commit' })
      await page.evaluate((entries) => {
        localStorage.clear()
        for (const [k, v] of entries) localStorage.setItem(k, v)
      }, kept)
    }
  } finally {
    await context.close()
  }
}

async function hurry(page: Page, steps: string[], quiet: () => Promise<void>): Promise<void> {
  for (const step of steps.map(parse)) {
    if (step.verb === 'wait') await page.waitForTimeout(step.seconds * 1000)
    else if (step.verb === 'move') await page.mouse.move(...step.to)
    else if (step.verb === 'click') {
      if (step.to) await page.mouse.move(...step.to)
      await page.mouse.down()
      await page.mouse.up()
    } else if (step.verb === 'drag') {
      await page.mouse.down()
      await page.mouse.move(...step.to, { steps: 8 })
      await page.mouse.up()
    } else if (step.verb === 'type') await page.keyboard.type(step.words)
    else if (step.verb === 'key') await page.keyboard.press(step.key)
    else await page.mouse.wheel(0, step.by)
    await page.waitForTimeout(150)
    await quiet()
  }
}

const listOf = (dir: string) => join(dir, 'work', 'seen.json')
export const heldBack = (held: Set<string>) => (held.size ? [`Held back, because the app did not ask for it by itself when the page opened and it could change a real account: ${[...held].join(', ')}`] : [])

export async function see(dir: string, url: string, window: Window, steps: string[]): Promise<string> {
  return open(url, window, SHARP, true, async ({ page, context, held, quiet }) => {
    await hurry(page, steps, quiet)
    const found = await page.evaluate(scout, MOST)
    const pressed = await page.evaluate(controls)
    const { width, height } = page.viewportSize()!
    const shot = (await page.screenshot({ scale: 'css' })).toString('base64')
    const parts = found.map((f, i) => (f.y < height && f.y + f.h > 0 ? `<i style="left:${f.x}px;top:${f.y}px;width:${f.w}px;height:${f.h}px"><b>${i + 1}</b></i>` : '')).join('')
    const dots = pressed.map((c, i) => `<u style="left:${c.left}px;top:${c.top}px">${String.fromCharCode(97 + (i % 26))}${i >= 26 ? Math.floor(i / 26) : ''}</u>`).join('')
    const sheet = await context.newPage()
    await sheet.setViewportSize({ width, height })
    await sheet.setContent(`<style>body{margin:0;background:url(data:image/png;base64,${shot}) 0 0/${width}px ${height}px no-repeat}i{position:absolute;box-sizing:border-box;border:2px solid #f0f}b{position:absolute;left:0;top:0;background:#f0f;color:#fff;font:700 15px sans-serif;padding:1px 6px}u{position:absolute;transform:translate(-40%,-55%);background:#0bd;color:#000;font:700 11px sans-serif;padding:0 3px;border-radius:7px;text-decoration:none;opacity:.85}</style>${parts}${dots}`)
    const out = join(dir, 'work', 'seen.png')
    mkdirSync(join(dir, 'work'), { recursive: true })
    await sheet.screenshot({ path: out, scale: 'css' })
    writeFileSync(listOf(dir), JSON.stringify({ url, window, steps, found } satisfies Seen, null, 1))
    const where = (f: Found) => (f.y >= height ? ', below the window' : f.y + f.h <= 0 ? ', above the window' : '')
    return [
      `${new URL(page.url()).pathname} in a window of ${width} x ${height}${steps.length ? `, after ${steps.length} steps` : ''}`,
      'Parts, to grab by number, in pink:',
      '0. the whole window',
      ...found.map((f, i) => `${i + 1}. ${f.name}, ${Math.round(f.w)} x ${Math.round(f.h)}, its corner at ${Math.round(f.x)}, ${Math.round(f.y)}, corners rounded by ${Math.round(f.radius)}${where(f)}`),
      'What can be pressed or typed into, with its middle, in blue:',
      ...pressed.map((c, i) => `${String.fromCharCode(97 + (i % 26))}${i >= 26 ? Math.floor(i / 26) : ''}. ${c.name} at ${Math.round(c.x)}, ${Math.round(c.y)}`),
      ...heldBack(held),
      out,
    ].join('\n')
  })
}

export async function grab(dir: string, number: number, name: string, pixels: boolean, sharp?: number): Promise<string> {
  named(name)
  if (sharp !== undefined && (!pixels || !Number.isInteger(sharp) || sharp < 1 || sharp > 20))
    throw new Error('grab --sharp needs --layers and an integer density from 1 to 20')
  if (!existsSync(listOf(dir))) throw new Error('run see first')
  const seen = JSON.parse(readFileSync(listOf(dir), 'utf8')) as Seen
  const path = number === 0 ? 'body' : seen.found[number - 1]?.path
  if (!path) throw new Error(`there is no number ${number}; see listed 0 to ${seen.found.length}`)
  return open(seen.url, seen.window, sharp === undefined ? SHARP : sharp, true, async ({ page, context, faces, quiet }) => {
    await hurry(page, seen.steps, quiet)
    const blank = await context.newPage()
    await page.bringToFront()
    const whole = path === 'body'
    const target = page.locator(path).first()
    if (!whole) await target.scrollIntoViewIfNeeded({ timeout: 3000 })
    if (pixels) {
      const view = page.viewportSize()!
      const clip = whole ? { x: 0, y: 0, ...view } : await target.boundingBox()
      if (!clip || clip.x < 0 || clip.y < 0 || clip.x + clip.width > view.width || clip.y + clip.height > view.height) {
        throw new Error('choose a visible part fully inside the window')
      }
      const shot = await captureLayers(page, blank, clip, path)
      if (shot.issue) throw new Error(shot.issue)
      if (!shot.layers) throw new Error('choose a panel containing a visible button or link')
      const { piece, path: source } = saveLayers(dir, name, shot.layers)
      writeFileSync(join(dir, 'pieces', name + '.png'), shot.bytes)
      return [
        `${source} at ${piece.w} x ${piece.h} pixels (${shot.scale}x)`,
        ...piece.layers.map(l => `  ${l.id} [${l.x}, ${l.y}, ${l.w}, ${l.h}]`),
        `place(w, cast['${name}'], { id: '${name}' })`,
      ].join('\n')
    }
    const desk = new FontDesk(faces, context, dir)
    const raw = await page.evaluate(walk, path)
    const layers = await refine(raw.layers, desk, blank, dir, name)
    mkdirSync(join(dir, 'pieces'), { recursive: true })
    const shot = join(dir, 'pieces', `${name}.png`)
    await (whole ? page.screenshot({ path: shot }) : target.screenshot({ path: shot, animations: 'disabled' }))
    const fonts = Object.fromEntries(layers.filter((l) => l.text).map((l) => [l.text!.font, desk.used[l.text!.font]]))
    const piece: Piece = { id: name, w: raw.w, h: whole ? Math.min(raw.h, page.viewportSize()!.height) : raw.h, layers, states: {}, fonts }
    const inside = target.locator('button, a, [role=switch], [role=tab], [role=checkbox], input[type=checkbox], summary')
    for (let i = 0; !whole && i < Math.min(3, await inside.count()); i++) {
      const control = inside.nth(i)
      const label = slug((await control.getAttribute('aria-label')) ?? (await control.innerText()))
      if (!(await control.hover({ timeout: 1500 }).then(() => true, () => false))) continue
      await page.waitForTimeout(350)
      const changed = compare(piece.layers, await refine((await page.evaluate(walk, path)).layers, desk, blank, dir, name))
      if (changed.length && changed.length < piece.layers.length * 0.7) piece.states[`over-${label}`] = changed
      await page.mouse.move(0, 0)
      await page.waitForTimeout(200)
    }
    writeFileSync(join(dir, 'pieces', `${name}.json`), JSON.stringify(piece, null, 1))
    const words = layers.filter((l) => l.text).map((l) => `  ${l.id}: "${l.text!.string.slice(0, 48)}"`)
    const states = Object.keys(piece.states)
    return [
      `${name}, ${Math.round(piece.w)} x ${Math.round(piece.h)}, ${layers.length} layers. Its picture on the page: ${shot}`,
      `In the header: pieces: ['pieces/${name}.json']. In the film: place(w, cast['${name}'], { id: '${name}' })`,
      `Its words, by layer:\n${words.join('\n')}`,
      ...(states.length ? [`States from the pointer resting on a control: ${states.join(', ')}`] : []),
      ...[...new Set(desk.notes)],
    ].join('\n')
  })
}
