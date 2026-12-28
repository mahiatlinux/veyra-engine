import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import type { Survey } from '../engine/survey.ts'
import { FRAMES, type Format } from '../engine/world.ts'
import { rhythm } from './audio/beats.ts'
import { soundList } from './audio/effects.ts'
import { makeMusic, Mixer } from './audio/sound.ts'
import { materials } from './ingest/material.ts'
import { presetMenu, selectPresets } from './direction.ts'
import { footage, record, watch } from './ingest/take.ts'
import { grab, login, see } from './ingest/web.ts'
import { describeSources, formats, proof, tagOf } from './produce.ts'
import { movie, sheet, sudden } from './render.ts'
import { filmSource, readSkills } from './skills.ts'
import { Stage } from './stage.ts'
import { find, take, type Cut } from './stock.ts'

const USAGE = `film skills [name ...]                     Film techniques and examples. Pass names for detail
film source <film>                         Read an original listed by film skills sources
film presets [name ...]                    list styles or preview a blend. Repeat --preset on proof. The first leads
film ingest <folder> [<file> ...] [--app <url>] [--device <device>]   import stills, Figma frames, video or a public page
film login <url>                           the pipeline's own browser, with a window, to sign in to an app once. Close it when done
film see <folder> <url> ["<step>" ...] [--size 1440x900] [--device "iPhone 15"]     the app as it is after those steps, signed in, with its parts and its controls marked
film grab <folder> <number> <name> [--layers --sharp 3]     numbered part from see. Use --layers for actual control pixels on a clean background
film record <folder> <name> <url> "<step>" ... [--size 1440x900] [--sharp 2] [--clear]     the app being used, sixty frames a second, as a recording the film can play. --clear leaves out the page behind the app, so a card or a bar keeps its own edge on any ground. Steps: wait 0.5, move 640 300, click, click 640 300, drag 900 300, type words, key Enter, scroll 400. What would change the account is held back
film footage <folder> <name> <file> [<from> <to>]     a screen recording made elsewhere, brought in the same way
film watch <folder> <name> <from> <to> [--step 0.1] [--columns 4]     a stretch of a recording, frame by frame
film rhythm <folder>                       measured bars, loud hits and likely drops from the saved grid
film sounds <word> ...                     matching cue IDs, or all
film music <folder> <seconds>              track and beat grid from sound.json
film find <folder> "<words>"                  free pictures, on one numbered sheet
film take <folder> "<words>" <number> <name> [--cut object|sky]     keep one in the film's assets
film still <folder> <seconds> [seconds ...] [--format 9:16]    separate full-size PNGs in one browser
film strip <folder> <from> <to> [--step 0.033] [--columns 6]
film map <folder> <from> <to> [--step 1] [--columns 4]        the world from above, with the camera's way through it
film proof <folder> [seconds ...]         all layouts, motion strips and wide transitions. Give times for specific poses
film check <folder> [--format 9:16]        motion findings and the concurrency table
film draft <folder> [--format 9:16]        half size, with sound
film final <folder> [--format 9:16]        full size, with sound, all three shapes unless one is named`

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    help: { type: 'boolean', short: 'h' },
    format: { type: 'string' },
    preset: { type: 'string', multiple: true, default: [] },
    app: { type: 'string' },
    cut: { type: 'string' },
    size: { type: 'string', default: '1440x900' },
    sharp: { type: 'string' },
    clear: { type: 'boolean', default: false },
    layers: { type: 'boolean', default: false },
    device: { type: 'string' },
    step: { type: 'string' },
    columns: { type: 'string' },
    scale: { type: 'string' },
    out: { type: 'string' },
  },
})

const [command, target, ...rest] = positionals
if (values.help || !command) {
  console.log(USAGE)
  process.exit(0)
}
if (values.preset.length && command !== 'proof') throw new Error('Use --preset with proof. Preview with film presets <name>.')
const style = selectPresets(command === 'presets' ? positionals.slice(1) : values.preset)
const dir = resolve(target === undefined ? '.' : target)
const format = (values.format ?? '16:9') as Format
if (!Object.hasOwn(FRAMES, format)) throw new Error(`--format is one of ${Object.keys(FRAMES).join(', ')}, not ${format}`)
const work = (name: string) => values.out ?? join(dir, 'work', name)

async function look(kind: 'still' | 'strip' | 'map'): Promise<void> {
  if (kind === 'still' && values.out !== undefined && rest.length > 1) throw new Error('--out names a single still. Omit it for multiple times.')
  const scale = kind === 'still' ? 1 : 1 / 6
  const stage = await Stage.open(dir, format, values.scale ? Number(values.scale) : scale)
  try {
    const tag = tagOf(format)
    if (kind === 'still') {
      const { duration } = stage.info.header
      if (!rest.length || !rest.every(t => t.trim() && Number(t) >= 0 && Number(t) < duration))
        throw new Error(`still needs times in [0, ${duration})`)
      for (const time of rest) {
        const out = work(`still-${tag}-${time}.png`)
        await sheet(stage, [Number(time)], 1, 32, out)
        console.log(out)
      }
      return
    }
    const [from, to] = rest.map(Number)
    const step = Number(values.step ?? 1 / 30)
    const times = Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step)
    const out = work(`${kind}-${tag}-${from}-${to}.png`)
    await sheet(stage, times, Number(values.columns ?? 6), kind === 'strip' ? 16 : 1, out, kind)
    console.log(out)
  } finally {
    await stage.close()
  }
}

async function inspect(f: Format): Promise<Survey> {
  const stage = await Stage.open(dir, f, 0.25)
  try {
    return await stage.page.evaluate(() => window.stage.survey())
  } finally {
    await stage.close()
  }
}

async function play(kind: 'draft' | 'final', f: Format, mixer: Mixer): Promise<void> {
  const tag = tagOf(f)
  const out = join(dir, kind === 'draft' ? 'work' : 'out', `${tag}.mp4`)
  const grade = kind === 'draft' ? { scale: 0.5, samples: 12, crf: 18, preset: 'veryfast', pages: 2 } : { scale: 1, samples: 64, crf: 14, preset: 'fast', pages: 3 }
  const stage = await Stage.open(dir, f, grade.scale)
  try {
    const score = await stage.page.evaluate(() => window.stage.sound())
    const sound = mixer.write(tag, score, stage.info.header.duration)
    const done = await movie({ stage, format: f, out, audio: sound.path, ...grade })
    console.log(`${out}\n${done.frames} frames in ${done.seconds.toFixed(1)} s, sha256 ${done.hash}\n${sound.integrated.toFixed(1)} LUFS, peak ${sound.peak.toFixed(1)} dBTP`)
  } finally {
    await stage.close()
  }
}

const sized = (): [number, number] => {
  const [width, height] = values.size.split('x').map(Number)
  if (!(width > 0 && height > 0)) throw new Error(`--size is like 1440x900, not ${values.size}`)
  return [width, height]
}
const commands: Record<string, () => Promise<void>> = {
  skills: async () => console.log(readSkills(positionals.slice(1))),
  source: async () => { process.stdout.write(filmSource(target)) },
  presets: async () => console.log(style.names.length ? `${style.guidance}\n\nOn review\n${style.review}` : presetMenu),
  ingest: async () => {
    if (!rest.length && !values.app) throw new Error('Pass a file or --app <url> to ingest.')
    const inputs = await materials(dir, values.app, rest, values.device)
    console.log([...inputs.notes, ...describeSources(dir, inputs)].join('\n'))
    if (inputs.preview) {
      const path = work('sources.png')
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, inputs.preview)
      console.log(path)
    }
  },
  login: () => login(target),
  see: async () => {
    const [width, height] = sized()
    console.log(await see(dir, rest[0], { width, height, device: values.device ?? null }, rest.slice(1)))
  },
  record: async () => {
    const [width, height] = sized()
    console.log(await record(dir, rest[0], rest[1], width, height, values.sharp === undefined ? 2 : Number(values.sharp), values.clear, rest.slice(2)))
  },
  footage: async () => console.log(await footage(dir, rest[0], resolve(rest[1]), Number(rest[2] ?? 0), Number(rest[3] ?? Infinity))),
  watch: async () => console.log(await watch(dir, rest[0], Number(rest[1]), Number(rest[2]), Number(values.step ?? 0.1), Number(values.columns ?? 4))),
  grab: async () => console.log(await grab(dir, Number(rest[0]), rest[1], values.layers, values.sharp === undefined ? undefined : Number(values.sharp))),
  rhythm: async () => console.log(rhythm(JSON.parse(readFileSync(join(dir, 'grid.json'), 'utf8')))),
  sounds: async () => console.log(soundList([target, ...rest])),
  music: async () => console.log(await makeMusic(dir, Number(rest[0]))),
  find: async () => console.log(await find(dir, rest[0])),
  take: async () => {
    if (values.cut && !['object', 'sky'].includes(values.cut)) throw new Error(`--cut is object or sky, not ${values.cut}`)
    console.log(await take(dir, rest[0], Number(rest[1]), rest[2], values.cut as Cut | undefined))
  },
  still: () => look('still'),
  strip: () => look('strip'),
  map: () => look('map'),
  proof: async () => {
    console.log(await proof(dir, rest.map(Number), style.names.includes('launch-hype')))
    if (style.review) console.log(style.review)
  },
  check: async () => {
    const [survey, jumps] = await Promise.all([inspect(format), sudden(dir, format)])
    for (const t of jumps) console.log(`sudden  ${t.toFixed(2)}s the picture changes far more in this one frame than in the frames around it. A cut you meant, or something that popped`)
    for (const f of survey.findings) console.log(`${f.severity.padEnd(7)} ${f.t.toFixed(2)}s ${f.rule}: ${f.message}`)
    console.log(JSON.stringify(survey.measured, (_, v) => (typeof v === 'number' ? Number(v.toFixed(3)) : v)))
    const out = work(`check-${tagOf(format)}.txt`)
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, survey.table.map((r) => `${r.t.toFixed(1)}s ${String(r.changing.length).padStart(2)} changing (${r.slow} slow, ${r.medium} medium, ${r.fast} fast): ${r.changing.join(', ')}`).join('\n'))
    console.log(out)
  },
  draft: () => play('draft', format, new Mixer(dir)),
  final: async () => {
    const mixer = new Mixer(dir)
    for (const f of values.format ? [format] : formats) await play('final', f, mixer)
  },
}

if (!Object.hasOwn(commands, command)) throw new Error(`Unknown command "${command}". Run ./film --help.`)
if (!target && command !== 'presets' && command !== 'skills')
  throw new Error(USAGE.split('\n').find(line => line.startsWith(`film ${command} `)))
await commands[command]()
