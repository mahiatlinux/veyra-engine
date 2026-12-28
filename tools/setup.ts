import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmodSync, createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, symlinkSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { Readable } from 'node:stream'
import { parseArgs } from 'node:util'
import { pipeline } from 'node:stream/promises'
import { gunzipSync } from 'node:zlib'
import { AUDIO_CLI, CUTTER, FFMPEG, FONTS, KIT, MUSIC_MODEL, ONNX, ROOT, SOUNDS, TOOLS } from './paths.ts'

type FontBook = { source: string; commit: string; fonts: { id: string; file: string }[] }

const AUDIO_RELEASE = 'https://github.com/0xShug0/audio.cpp/releases/download/v0.9.8'
const AUDIO_BUILDS: Record<string, string> = {
  'linux-x64': 'audio-v0.9.8-bin-ubuntu-x64-vulkan-portable.tar.gz',
  'darwin-arm64': 'audio-v0.9.8-bin-macos-arm64-metal.tar.gz',
}
const MUSIC = { repo: 'audio-cpp/audio.cpp-gguf', revision: 'd10b30545a7488e023baf7e34833c26a431734d7', file: 'Stable-Audio-3-Medium-GGUF/stable-audio-3-medium-q8_0.gguf' }
const CUT = { url: 'https://huggingface.co/onnx-community/BiRefNet_lite-ONNX/resolve/de15b22ba131738a16dff04aab8bdf8dc32e3ac1/onnx/model_fp16.onnx', sha256: 'd39b897ceb16ae654c1731f3dba0cf9b368d9cae74b5a57459b455cc8bfec402' }

async function get(url: string): Promise<Response> {
  const r = await fetch(url)
  if (!r.ok || !r.body) throw new Error(`${r.status} for ${url}`)
  return r
}

async function download(url: string, to: string): Promise<void> {
  mkdirSync(dirname(to), { recursive: true })
  const r = await get(url)
  const partial = `${to}.partial`
  await pipeline(Readable.fromWeb(r.body as import('node:stream/web').ReadableStream), createWriteStream(partial))
  renameSync(partial, to)
}

function untar(archive: Buffer, into: string): void {
  const data = gunzipSync(archive)
  let longName = ''
  for (let at = 0; at + 512 <= data.length && data[at] !== 0; ) {
    const field = (from: number, length: number) => data.toString('utf8', at + from, at + from + length).replace(/\0.*$/s, '')
    const size = parseInt(field(124, 12), 8)
    const type = field(156, 1)
    const body = data.subarray(at + 512, at + 512 + size)
    const prefix = field(345, 155)
    const name = longName || (prefix ? `${prefix}/` : '') + field(0, 100)
    longName = type === 'L' ? body.toString('utf8').replace(/\0.*$/s, '') : ''
    const path = join(into, name)
    if (type === '0' || type === '' || type === '2') {
      mkdirSync(dirname(path), { recursive: true })
    }
    if (type === '0' || type === '') {
      writeFileSync(path, body)
      chmodSync(path, parseInt(field(100, 8), 8))
    } else if (type === '2' && !existsSync(path)) symlinkSync(field(157, 100), path)
    at += 512 + Math.ceil(size / 512) * 512
  }
}

const modules = join(ROOT, 'node_modules')
const book = JSON.parse(readFileSync(join(ROOT, 'assets/fonts.json'), 'utf8')) as FontBook
const missing = book.fonts.filter(f => !existsSync(join(FONTS, f.id + '.ttf')) || !existsSync(join(FONTS, f.file.startsWith('fonts/') ? 'launchsans.OFL.txt' : f.id + '.OFL.txt')))
const runtime = join(ONNX, 'package.json')

async function install() {
  const { values } = parseArgs({ options: {
    browser: { type: 'boolean' }, login: { type: 'boolean' }, encoder: { type: 'boolean' },
    fonts: { type: 'boolean' }, effects: { type: 'boolean' }, music: { type: 'boolean' }, cutout: { type: 'boolean' },
  } })
  const ready = existsSync(join(modules, 'playwright-core', 'cli.js'))
  if (Object.keys(values).length && !ready) throw new Error('Install project dependencies with npm ci --ignore-scripts first.')
  console.log(ready ? 'Dependencies ready' : 'Dependencies missing (about 110 MB). Run npm ci --ignore-scripts.')
  const browsers: { name: string; revision: string }[] = ready
    ? JSON.parse(readFileSync(join(modules, 'playwright-core/browsers.json'), 'utf8')).browsers : []
  const installed = (id: string) => browsers.some(({ name, revision }) => name === id &&
    existsSync(join(TOOLS, 'browsers', `${name.replaceAll('-', '_')}-${revision}`, 'INSTALLATION_COMPLETE')))
  async function step(flag: keyof typeof values, size: string, done: boolean, work: () => Promise<void> | void) {
    if (!done && values[flag]) {
      console.log(`Installing --${flag} (${size})`)
      await work()
    }
    console.log(`--${flag}  ${done || values[flag] ? 'ready' : 'missing'}  ${size}`)
  }
  const run = (file: string, ...args: string[]) => execFileSync(process.execPath, [join(modules, file), ...args], { stdio: 'inherit' })
  await step('browser', '291 MB', installed('chromium-headless-shell'), () => {
    run('playwright-core/cli.js', 'install', 'chromium-headless-shell')
  })
  await step('encoder', '77 MB', existsSync(FFMPEG), () => {
    run('ffmpeg-static/install.js')
  })
  await step('login', '424 MB', installed('chromium'), () => {
    run('playwright-core/cli.js', 'install', '--no-shell', 'chromium')
  })
  await step('fonts', '50 MB', !missing.length, async () => {
    await Promise.all(Array.from({ length: Math.min(8, missing.length) }, async () => {
      for (let f = missing.pop(); f; f = missing.pop()) {
        if (f.file.startsWith('fonts/')) throw new Error(`Missing bundled font assets/${f.file}. Restore it from the checkout.`)
        const base = `${book.source}/${book.commit}`
        await download(`${base}/${dirname(f.file)}/OFL.txt`, join(FONTS, `${f.id}.OFL.txt`))
        await download(`${base}/${encodeURI(f.file)}`, join(FONTS, `${f.id}.ttf`))
      }
    }))
  })
  await step('effects', '67 MB', existsSync(join(SOUNDS, 'sounds.json')), async () => {
    untar(Buffer.from(await (await get(`${KIT.source}/${KIT.commit}`)).arrayBuffer()), TOOLS)
  })
  await step('music', '3.6 GB model + 230 MB runtime', existsSync(AUDIO_CLI) && existsSync(MUSIC_MODEL), async () => {
    if (!existsSync(AUDIO_CLI)) {
      const build = AUDIO_BUILDS[`${process.platform}-${process.arch}`]
      if (!build) throw new Error(`No music runtime for ${process.platform}-${process.arch}. Use a supplied track.`)
      untar(Buffer.from(await (await get(`${AUDIO_RELEASE}/${build}`)).arrayBuffer()), dirname(AUDIO_CLI))
    }
    if (existsSync(MUSIC_MODEL)) return
    const hub = process.env.HF_HOME ?? join(homedir(), '.cache/huggingface')
    const cached = join(hub, 'hub', `models--${MUSIC.repo.replace('/', '--')}`, 'snapshots', MUSIC.revision, MUSIC.file)
    mkdirSync(dirname(MUSIC_MODEL), { recursive: true })
    if (existsSync(cached)) symlinkSync(cached, MUSIC_MODEL)
    else await download(`https://huggingface.co/${MUSIC.repo}/resolve/${MUSIC.revision}/${MUSIC.file}`, MUSIC_MODEL)
  })
  await step('cutout', '115 MB model + 310 MB runtime', existsSync(runtime) && existsSync(CUTTER), async () => {
    if (!existsSync(runtime)) {
      execFileSync('npm', ['install', '--prefix', TOOLS, '--ignore-scripts', '--no-save', '--no-package-lock', '--no-fund', '--no-audit', 'onnxruntime-node@1.31.1'], { stdio: 'inherit' })
    }
    if (existsSync(CUTTER)) return
    const fresh = CUTTER + '.unchecked'
    await download(CUT.url, fresh)
    const hash = createHash('sha256').update(readFileSync(fresh)).digest('hex')
    if (hash !== CUT.sha256) throw new Error('Cutout model checksum failed.')
    renameSync(fresh, CUTTER)
  })
}

try {
  await install()
} catch (error) {
  console.error((error as Error).message)
  process.exitCode = 1
}
