import { film, type Build, type Cast, type Film, type Header } from '../film.ts'
import { glass } from '../glass.ts'
import { bend, enter, followPath, type Entrance } from '../letters.ts'
import { underline, type Underline } from '../mark.ts'
import { ease, envelope, hash, noise, ramp } from '../motion/signals.ts'
import { live, type Live } from '../motion/track.ts'
import { flow } from '../type.ts'
import { place, play, type Takes } from '../ui.ts'
import { Group, Text, type Actor, type Common, type Element, type Field, type Part, type Targets, type Timing, type Value, type World } from '../world.ts'
import { parse } from './expression.ts'

export type Formula = number | string
export type ActorPlan = {
  id: string
  kind: 'shape' | 'text' | 'group' | 'image' | 'take' | 'piece' | 'solid' | 'glass'
  source?: string
  face?: string
  from: Formula
  until: Formula
  count?: number
  parent?: string
  clip?: string
  matte?: string
  matteMode?: Common['matteMode']
  region?: [number, number, number, number]
  timeMap?: [number, number][]
  followPath?: { points: [number, number][]; position: Formula; weight: Formula }
  words?: string | string[]
  font?: string
  size?: Formula
  width?: Formula
  align?: 'left' | 'center' | 'right'
  letters?: Record<string, Formula | string[]>
  bend?: Parameters<typeof bend>[1]
  enter?: { style: Entrance; at: number; time: number; spread: number; sense: number }
  underline?: Underline
  props: Record<string, Formula | string[]>
}
export type MovePlan = { on: string; at: Formula; to: Record<string, Formula | string[]>; time?: Formula; bounce?: Formula }
export type DriftPlan = { on: string; add: Record<string, Formula>; weight?: Formula }
export type CuePlan = { at: Formula; sound: string; on?: string; gain?: number }
export type ScenePlan = { actors: ActorPlan[]; moves: MovePlan[]; drifts: DriftPlan[]; cues: CuePlan[] }
export type Score = { header: Header; build?: string; scenes: { name: string; beats: number; plan: ScenePlan }[] }

type Local = { i: number; n: number; u: number; rnd: (k: number) => number; e: Element | null }

const HEX = /^#([0-9a-f]{6}|[0-9a-f]{8})$/i

export function checkTextSizing(actors: Omit<ActorPlan, 'source'>[]) {
  const invalid = actors.filter(a => a.kind === 'text' && (
    (a.size === undefined) === (a.width === undefined) || 'size' in a.props || 'width' in a.props
  ))
  if (invalid.length) throw new Error(`${invalid.map(a => a.id).join(', ')}: put exactly one of "size" or "width" beside "font" on each text actor, outside "props"`)
}

function numbers<K extends string>(props: Common, where: string, ...keys: K[]): asserts props is Common & Record<K, number> {
  for (const key of keys) if (!Number.isFinite(props[key])) throw new Error(`${where}: needs a numeric ${key}`)
}

export function perform(score: Score, build?: Build): Film {
  if (score.build !== undefined && !build) throw new Error('score requires the browser build function')
  return film(score.header, (w, pieces, takes) => {
    const cast = new Map<string, Actor[]>()
    const hidden = new Set<string>()
    for (const { plan } of score.scenes) for (const { kind, face, id, matte } of plan.actors) {
      if (matte !== undefined) {
        if (typeof matte !== 'string' || !/^[A-Za-z_]\w*$/.test(matte)) throw new Error(`${id}: matte must name an earlier actor`)
        hidden.add(matte)
      }
      if (face === undefined) continue
      if (kind !== 'solid' || !/^[A-Za-z_]\w*$/.test(face)) throw new Error(`${id}: face must name an actor for a solid`)
      hidden.add(face)
    }
    let first = 0
    for (const scene of score.scenes) {
      stage(w, cast, pieces, takes, hidden, scene, first)
      first += scene.beats
    }
    if (build) build(w, pieces, takes)
  })
}

function stage(w: World, cast: Map<string, Actor[]>, pieces: Cast, takes: Takes, hidden: Set<string>, scene: Score['scenes'][number], first: number): void {
  const { name, plan, beats: length } = scene
  checkTextSizing(plan.actors)
  const marks = w.spec.beats
  const period = (marks[marks.length - 1] - marks[0]) / (marks.length - 1)
  const beat = (k: number) => {
    const at = first + k
    if (at < 0) return marks[0] + at * period
    return at < marks.length - 1 ? w.beat(at) : marks[marks.length - 1] + (at - marks.length + 1) * period
  }
  const start = beat(0)
  const end = beat(length)
  const lens = { cx: w.camera.num('x', start), cy: w.camera.num('y', start), cz: w.camera.num('zoom', start) }

  const copies = (path: string, where: string): Actor[] => {
    const m = path.match(/^(\w+)(?:\[(\d+)\])?(\/.+)?$/)
    if (!m) throw new Error(`${where}: "${path}" is not an actor`)
    const [, id, index, layer] = m
    const all = cast.get(id)
    if (!all) throw new Error(`${where}: there is no actor "${id}"; there is ${[...cast.keys()].join(', ')}`)
    if (index !== undefined && Number(index) >= all.length) throw new Error(`${where}: "${id}" has ${all.length} copies, so ${path} does not exist`)
    const roots = index === undefined ? all : [all[Number(index)]]
    if (!layer) return roots
    return roots.map(root => {
      const actor = w.actors.find(a => a.id === root.id + layer)
      if (!actor) throw new Error(`${where}: no layer "${root.id + layer}"`)
      return actor
    })
  }
  const single = (path: string, where: string): Part => path === 'camera' ? w.camera : copies(path, where)[0]

  const reckon = (formula: Formula, where: string): { moving: boolean; at: (l: Local, t: number | null) => number } => {
    if (typeof formula === 'number') return { moving: false, at: () => formula }
    const expression = parse(formula)
    const moving = [...expression.names].some((k) => k === 't' || k === 'noise()' || k.includes('.'))
    return {
      moving,
      at: (l, t) => {
        const now = () => {
          if (t === null) throw new Error(`${where}: "${formula}" uses a value that changes over time, which this field cannot take`)
          return t
        }
        const known: Record<string, number> = { start, end, duration: w.spec.duration, fw: w.frame[0], fh: w.frame[1], pi: Math.PI, i: l.i, n: l.n, u: l.u, ...lens }
        const seat = (k: string) => (l.e && ['x', 'y', 'w', 'h', 'word', 'line'].includes(k) ? (l.e[k as 'x'] as number) : undefined)
        const value = expression.run({
          value: (id, member) => {
            if (member) return single(id, where).num(member, now())
            if (id === 't') return now()
            const v = known[id] ?? seat(id)
            if (v === undefined) throw new Error(`${where}: "${id}" in "${formula}" means nothing here`)
            return v
          },
          call: (id, a, words) => {
            const f: Record<string, () => number> = {
              beat: () => beat(a[0]),
              bar: () => w.bar(a[0]),
              hit: () => w.hit(a[0], a[1]),
              drop: () => w.drop(a[0], a[1]),
              rnd: () => l.rnd(a[0] ?? 0),
              noise: () => noise(a[0], [...words, ...a.slice(1)].join())(now()),
              ramp: () => Math.min(1, Math.max(0, (a[0] - a[1]) / (a[2] - a[1]))),
              ease: () => ease(a[1], a[2], a[3])(a[0]),
              envelope: () => envelope(a[1], a[2], a[3], a[4], a[5])(a[0]),
              lerp: () => a[0] + (a[1] - a[0]) * a[2],
              clamp: () => Math.min(a[2], Math.max(a[1], a[0])),
              pick: () => w.pick(a[0], a[1], a[2]),
              dist: () => Math.hypot((l.e?.x ?? 0) - a[0], (l.e?.y ?? 0) - a[1]),
              sin: () => Math.sin(a[0]), cos: () => Math.cos(a[0]), abs: () => Math.abs(a[0]), sqrt: () => Math.sqrt(a[0]),
              floor: () => Math.floor(a[0]), round: () => Math.round(a[0]), min: () => Math.min(...a), max: () => Math.max(...a),
            }
            if (!Object.hasOwn(f, id)) throw new Error(`${where}: there is no function "${id}"; there is ${Object.keys(f).join(', ')}`)
            return f[id]()
          },
        })
        if (!Number.isFinite(value)) throw new Error(`${where}: "${formula}" gives ${value}`)
        return value
      },
    }
  }

  const localOf = (e: Element): Local => ({ i: e.i, n: e.n, u: e.u, rnd: e.rnd, e })
  const isColour = (v: Formula | string[]): v is string | string[] => Array.isArray(v) || (typeof v === 'string' && v.startsWith('#'))
  const colour = (v: string | string[], i: number, where: string): string => {
    const hex = Array.isArray(v) ? v[i % v.length] : v
    if (!HEX.test(hex)) throw new Error(`${where}: "${hex}" is not a colour like #1a2b3c`)
    return hex
  }
  const fixed = (formula: Formula, where: string): Value => {
    const f = reckon(formula, where)
    return (e) => f.at(localOf(e), null)
  }
  const goal = (formula: Formula, where: string): Value => {
    const f = reckon(formula, where)
    return (e): number | Live => (f.moving ? live((t) => f.at(localOf(e), t)) : f.at(localOf(e), null))
  }

  for (const a of plan.actors) {
    const where = `${name}, actor ${a.id}`
    if (!/^[A-Za-z_]\w*$/.test(a.id)) throw new Error(`${where}: a name is letters, digits and underscores`)
    if (cast.has(a.id) || a.id === 'camera') throw new Error(`${where}: the name is taken, use another`)
    if (Object.keys(a.props).some(k => ['image', 'region', 'matteMode', 'shader', 'take', 'treat', 'front', 'back', 'slots'].includes(k))) throw new Error(`${where}: use a declared source or face and omit internal properties`)
    if (a.region !== undefined && a.kind !== 'image' && a.kind !== 'take') throw new Error(`${where}: region requires an image or a take`)
    if (a.timeMap !== undefined && a.kind !== 'take') throw new Error(`${where}: timeMap requires a take`)
    if (a.matteMode !== undefined && (a.matte === undefined || !['alpha', 'inverse', 'luma'].includes(a.matteMode)))
      throw new Error(`${where}: matteMode requires a matte and alpha, inverse or luma`)
    if (a.kind !== 'text' && (a.bend || a.enter || a.underline || a.followPath)) throw new Error(`${where}: bend, enter, followPath and underline need text`)
    if (a.enter) {
      const { style, at, time, spread, sense } = a.enter
      if (!['fall', 'fold', 'roll', 'fan'].includes(style) || ![at, time, spread].every(Number.isFinite) || time <= 0 || spread < 0 || ![-1, 1].includes(sense)) throw new Error(`${where}: enter needs fall, fold, roll or fan, at, positive time, nonnegative spread and sense 1 or -1`)
    }
    if (a.underline) {
      const { draw, erase, time, width, bend, color } = a.underline
      if (![draw, erase, time, width, bend].every(Number.isFinite) || erase <= draw || time <= 0 || width <= 0 || !HEX.test(color)) throw new Error(`${where}: underline needs draw before erase, positive time and width, bend and a hex color`)
    }
    const words = a.words === undefined ? [] : [a.words].flat()
    const n = a.count ?? Math.max(1, words.length)
    const [from, until] = [reckon(a.from, `${where}.from`), reckon(a.until, `${where}.until`)]
    const locals = Array.from({ length: n }, (_, i) => {
      const l: Local = { i, n, u: n > 1 ? i / (n - 1) : 0, rnd: (k) => hash(w.spec.seed, a.id, i, k) * 2 - 1, e: null }
      const [born, gone] = [from.at(l, null), until.at(l, null)]
      if (gone <= born) throw new Error(`${where}: "until" (${gone.toFixed(2)} s) is not after "from" (${born.toFixed(2)} s)`)
      return { ...l, born, gone }
    })
    const relative = (id: string | undefined, i: number): Actor | undefined => {
      if (id === undefined) return undefined
      const all = copies(id, where)
      return all[all.length === 1 ? 0 : i % all.length]
    }
    const options = Object.entries(a.props).map(([k, v]) => [k, isColour(v) ? v : reckon(v, `${where}.${k}`)] as const)
    const route = a.followPath
    const travel = route && { points: route.points, position: reckon(route.position, where), weight: reckon(route.weight, where) }
    const made = locals.map((l): Actor => {
      const props = Object.fromEntries(options.map(([k, v]) => [k, typeof v === 'string' || Array.isArray(v) ? colour(v, l.i, `${where}.${k}`) : v.at(l, null)]))
      const common: Common & { id: string; parent?: Actor } = { ...props, id: n > 1 ? `${a.id}[${l.i}]` : a.id, parent: relative(a.parent, l.i), clip: relative(a.clip, l.i), matte: relative(a.matte, l.i), matteMode: a.matteMode, hidden: hidden.has(a.id) }
      if (common.matte) {
        for (let node: Actor | null | undefined = common.parent; node; node = node.parent) {
          if (node === common.matte) throw new Error(`${where}: a matte cannot contain the layer it masks`)
        }
      }
      if (a.kind === 'group') return w.group(common)
      if (a.kind === 'shape') return w.shape(common)
      if (a.kind === 'glass') {
        numbers(common, where, 'radius', 'night', 'lean', 'phase', 'profile', 'depth', 'refraction', 'softness', 'tiltX', 'tiltY')
        const { radius, profile, depth, refraction, softness } = common
        if (!(radius > 0 && profile >= 2 && profile <= 6 && depth >= 0.5 && depth <= 1 && refraction > 0 && refraction <= 1 && softness > 0)) throw new Error(`${where}: invalid glass radius, profile, depth, refraction or softness`)
        return glass(w, common)
      }
      if (a.kind === 'solid') {
        numbers(common, where, 'r', 'depth', 'bevel')
        const { r, depth, bevel, ...body } = common
        if (!(r > 0 && depth > 0 && bevel >= 0 && bevel < r && bevel * 2 <= depth)) throw new Error(`${where}: disc needs positive r and depth and a bevel from 0 to half its depth, below r`)
        const face = relative(a.face, l.i)
        return w.solid({ ...body, geometry: { type: 'disc', r, depth, bevel }, front: face, back: face })
      }
      if (a.kind === 'image') {
        if (!a.source || !/^assets\/[\w-]+\.(png|webp|jpe?g)$/i.test(a.source)) throw new Error(`${where}: image needs an asset path`)
        if (a.region === undefined) {
          numbers(common, where, 'w', 'h')
          if (!(common.w > 0 && common.h > 0)) throw new Error(`${where}: image needs positive w and h`)
        }
        return w.shape({ ...common, image: a.source, region: a.region })
      }
      if (a.kind === 'piece') {
        if (!a.source || !Object.hasOwn(pieces, a.source)) throw new Error(`${where}: unknown piece "${a.source}"`)
        return place(w, pieces[a.source], common).root
      }
      if (a.kind === 'take') {
        if (!a.source || !Object.hasOwn(takes, a.source)) throw new Error(`${where}: unknown take "${a.source}"`)
        const take = takes[a.source]
        const clip = play(w, take, { ...common, part: a.region, timeMap: a.timeMap })
        if (a.timeMap === undefined) {
          const progress = ramp(l.born, l.gone)
          clip.screen.add({ frame: t => progress(t) * (take.shots.length - 1) })
        }
        return clip.root
      }
      if (a.kind !== 'text') throw new Error(`${where}: unknown actor kind "${a.kind}"`)
      if (words.length === 0) throw new Error(`${where}: text needs "words"`)
      if (a.font === undefined) throw new Error(`${where}: text needs a "font"`)
      const face = w.face(a.font)
      const spans = (text: string) => {
        const axes = face.settle(Object.fromEntries(Object.entries(props).filter((p): p is [string, number] => p[0] in face.axes && typeof p[1] === 'number')))
        const tracking = props.tracking === undefined ? 0 : props.tracking
        if (typeof tracking !== 'number') throw new Error(`${where}: tracking must be numeric`)
        return flow(face, text, axes, () => axes, { tracking, leading: 1, align: 'left', wrap: Infinity }).width
      }
      const size = a.size !== undefined
        ? reckon(a.size, `${where}.size`).at(l, null)
        : reckon(a.width!, `${where}.width`).at(l, null) / Math.max(...words.map((s) => spans(s.replace(/\{[^}]*\}/g, '000'))))
      const said = words[l.i % words.length]
      const parts = said.split(/\{([^}]*)\}/)
      const chunks = parts.map((p, k) => k % 2 ? reckon(p, `${where}.words`) : p)
      const content = parts.length === 1 ? said : (t: number) => chunks.map(p => typeof p === 'string' ? p : String(Math.round(p.at(l, t) * 100) / 100)).join('')
      const line = w.text(content, { ...common, font: a.font, size, align: a.align ?? 'center', ...(parts.length === 1 ? {} : { slots: said.length + 8 }) })
      if (travel) followPath(line, travel.points, t => travel.position.at(l, t), t => travel.weight.at(l, t))
      if (a.bend) bend(line, a.bend)
      if (a.enter) {
        const { style, at, time, spread, sense } = a.enter
        enter(line, style, at, time, spread, sense)
      }
      return line
    })
    cast.set(a.id, made)
    made.forEach((actor, i) => {
      const { born, gone } = locals[i]
      actor.add({ opacity: (t) => (t >= born && t < gone ? 1 : 0) }, 1, 'mul')
    })
  }

  const targetsOf = (to: Record<string, Formula | string[]>, where: string): Targets =>
    Object.fromEntries(Object.entries(to).map(([p, v]) => [p, isColour(v) ? (e: Element) => colour(v, e.i, `${where}.${p}`) : goal(v, `${where}.${p}`)]))
  const group = (on: string, where: string): Group => {
    const [path, letters] = on.endsWith('.letters') ? [on.slice(0, -8), true] : [on, false]
    const parts = path === 'camera' ? [w.camera] : copies(path, where)
    if (!letters) return new Group(w, parts)
    return new Group(w, parts.flatMap((p) => {
      if (!(p instanceof Text)) throw new Error(`${where}: "${path}" has no letters, it is not text`)
      return p.glyphs.parts
    }))
  }

  for (const a of plan.actors)
    if (a.letters) group(`${a.id}.letters`, `${name}, actor ${a.id}`).set(targetsOf(a.letters, `${name}, letters of ${a.id}`), -10)
  plan.moves.forEach((m, k) => {
    const where = `${name}, move ${k + 1} on ${m.on}`
    const timing: Timing = { at: fixed(m.at, `${where}.at`) }
    if (m.time !== undefined) timing.time = fixed(m.time, `${where}.time`)
    if (m.bounce !== undefined) timing.bounce = fixed(m.bounce, `${where}.bounce`)
    group(m.on, where).to(targetsOf(m.to, where), timing)
  })
  plan.drifts.forEach((d, k) => {
    const where = `${name}, drift ${k + 1} on ${d.on}`
    const field = (v: Formula, key: string): Field => {
      if (typeof v === 'number') return v
      const f = reckon(v, `${where}.${key}`)
      return (t, e) => f.at(localOf(e), t)
    }
    const signals = Object.fromEntries(Object.entries(d.add).map(([p, v]) => [p, field(v, p)]))
    group(d.on, where).add(signals, d.weight === undefined ? 1 : field(d.weight, 'weight'))
  })
  for (const a of plan.actors) {
    if (a.underline) for (const line of cast.get(a.id)!) underline(line as Text, a.underline, false)
  }
  plan.cues.forEach((c, k) => {
    const where = `${name}, cue ${k + 1}`
    const at = reckon(c.at, where).at({ i: 0, n: 1, u: 0, rnd: () => 0, e: null }, null)
    w.cue(at, c.sound, { gain: c.gain ?? 0, ...(c.on === undefined ? {} : { on: single(c.on, where) }) })
  })
}
