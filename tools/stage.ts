import './paths.ts'
import { build, type Plugin } from 'esbuild'
import { chromium, type Browser, type Page } from 'playwright-core'
import { createServer, type Server } from 'node:http'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import type { AddressInfo } from 'node:net'
import type { Header } from '../engine/film.ts'
import type { Format } from '../engine/world.ts'
import { playable } from './audio/effects.ts'
import { FONTS, ROOT } from './paths.ts'

const MIME: Record<string, string> = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.html': 'text/html' }
const PAGE = `<!doctype html><meta charset="utf-8"><script type="importmap">{"imports":{"harfbuzzjs":"/hb/index.mjs"}}</script><script type="module" src="/stage.js"></script>`

const GPU = ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist']
const CPU = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']

async function bundle(dir: string, still: boolean): Promise<string> {
  const sources = ['film.ts', 'score.json', 'edit.json'].filter((file) => existsSync(join(dir, file)))
  if (sources.length !== 1) throw new Error(`${dir} must have exactly one of film.ts, score.json or edit.json`)
  const [file] = sources
  const program = file === 'score.json' ? JSON.parse(await readFile(join(dir, file), 'utf8')).build : undefined
  const source: Plugin = {
    name: 'film',
    setup(b) {
      b.onResolve({ filter: /.*/, namespace: 'direction' }, ({ path }) => {
        if (!/^engine\/(index|ui|letters|mark|glass|rewrite|wipe|pointer|motion\/(signals|color))\.ts$/.test(path)) throw new Error('use the built-in engine bindings')
        return { path: join(ROOT, path) }
      })
      b.onResolve({ filter: /^film:direction$/ }, () => ({ path: 'build.ts', namespace: 'direction' }))
      b.onLoad({ filter: /.*/, namespace: 'direction' }, () => ({
        loader: 'ts',
        contents: `import { Group, live, hash, keystrokes, noise, pulse, ramp, wave, landingTime, place, play, alike, contoursOf, cut, resample, roundedOutline } from 'engine/index.ts'
import { glass } from 'engine/glass.ts'
import { rewrite } from 'engine/rewrite.ts'
import { wipe } from 'engine/wipe.ts'
import { pointer, press } from 'engine/pointer.ts'
import { reel, typeIn, viewport } from 'engine/ui.ts'
import { enter, bend, followPath, arrange } from 'engine/letters.ts'
import { mark, trace, underline } from 'engine/mark.ts'
import { accent, curve, ease, envelope, flight, lift, sweep } from 'engine/motion/signals.ts'
import { mixColor } from 'engine/motion/color.ts'
export default function build(w, cast, takes) {
${program}
}`,
      }))
      b.onResolve({ filter: /^film:source$/ }, () => file === 'film.ts' ? { path: join(dir, file) } : { path: file, namespace: 'edit' })
      b.onLoad({ filter: /.*/, namespace: 'edit' }, () => {
        const build = file === 'score.json' ? 'perform' : 'cutFilm'
        const path = file === 'score.json' ? './engine/score/perform.ts' : './engine/edit.ts'
        const script = program === undefined ? '' : "import direct from 'film:direction'"
        const arg = file === 'edit.json' ? ', ' + still : program === undefined ? '' : ', direct'
        return {
          contents: `${script}\nimport { ${build} } from '${path}'\nimport data from ${JSON.stringify(join(dir, file))}\nexport default ${build}(data${arg})`,
          loader: 'ts', resolveDir: ROOT,
        }
      })
    },
  }
  const out = await build({ entryPoints: [join(ROOT, 'engine/stage.ts')], bundle: true, write: false, format: 'esm', target: 'esnext', external: ['harfbuzzjs'], plugins: [source], logLevel: 'silent' })
  return out.outputFiles[0].text
}

function host(dir: string, script: string): Promise<Server> {
  const roots: Record<string, string> = { film: dir, fonts: FONTS, hb: join(ROOT, 'node_modules/harfbuzzjs/dist') }
  const server = createServer(async (q, r) => {
    try {
      const url = decodeURIComponent(q.url!.split('?')[0])
      if (url === '/') return void r.writeHead(200, {
        'content-type': 'text/html',
        'content-security-policy': `default-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; connect-src 'self' data: ws://127.0.0.1:${(server.address() as AddressInfo).port}; img-src 'self' data: blob:`,
      }).end(PAGE)
      if (url === '/stage.js') return void r.setHeader('content-type', 'text/javascript').end(script)
      const [, root, ...rest] = url.split('/')
      if (!Object.hasOwn(roots, root) || rest.includes('..') || /[\\\0]/.test(url)) return void r.writeHead(404).end()
      const path = join(roots[root], ...rest)
      const data = await readFile(path)
      r.setHeader('content-type', MIME[extname(path)] ?? 'application/octet-stream').end(data)
    } catch (error) {
      if (error instanceof URIError) return void r.writeHead(400).end()
      const { code } = error as NodeJS.ErrnoException
      if (code === 'ENOENT' || code === 'EISDIR' || code === 'ENOTDIR') return void r.writeHead(404).end()
      console.error(error)
      r.writeHead(500).end()
    }
  })
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)))
}

let accelerated: boolean | null = null

export async function launch(): Promise<Browser> {
  if (accelerated !== false) {
    const browser = await chromium.launch({ headless: true, args: GPU })
    if (accelerated) return browser
    const page = await browser.newPage()
    accelerated = await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2')
      const info = gl?.getExtension('WEBGL_debug_renderer_info')
      return !!gl && !!info && !/swiftshader|llvmpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL) as string)
    })
    await page.close()
    if (accelerated) return browser
    await browser.close()
    console.error('no usable GPU: rendering on the CPU, which is much slower')
  }
  const { VK_DRIVER_FILES, VK_ICD_FILENAMES, ...env } = process.env
  return chromium.launch({ headless: true, args: CPU, env })
}

export type Opened = { width: number; height: number; header: Header; cues: { sound: string; rate: number }[]; renderer: string }

export class Stage {
  readonly dir: string
  readonly info: Opened
  readonly page: Page
  private readonly browser: Browser
  readonly server: Server

  private constructor(dir: string, info: Opened, page: Page, browser: Browser, server: Server) {
    this.dir = dir
    this.info = info
    this.page = page
    this.browser = browser
    this.server = server
  }

  static async open(dir: string, format: Format, scale: number, still = false): Promise<Stage> {
    const script = await bundle(dir, still)
    const browser = await launch()
    const server = await host(dir, script)
    try {
      const { page, info } = await Stage.load(browser, server, format, scale)
      playable(dir, info.cues)
      return new Stage(dir, info, page, browser, server)
    } catch (e) {
      await browser.close()
      server.close()
      throw e
    }
  }

  private static async load(browser: Browser, server: Server, format: Format, scale: number) {
    const page = await browser.newPage()
    const failures: string[] = []
    page.on('pageerror', (e) => failures.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') console.error(m.text())
    })
    const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    await page.context().route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
    await page.goto(origin)
    await page.waitForFunction(() => 'stage' in window, null, { timeout: 20000 }).catch(() => {
      throw new Error(`the film did not load: ${failures.join('; ')}`)
    })
    const info = (await page.evaluate((s) => window.stage.open(s), { format, scale })) as Opened
    return { page, info }
  }

  async workers(more: Format[], scale: number): Promise<Page[]> {
    const extra = await Promise.all(more.map((format) => Stage.load(this.browser, this.server, format, scale)))
    return [this.page, ...extra.map((s) => s.page)]
  }

  async close(): Promise<void> {
    await this.browser.close()
    this.server.close()
  }
}
