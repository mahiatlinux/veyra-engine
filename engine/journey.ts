import { demo } from './demo.ts'
import type { Edit, Material } from './edit.ts'
import type { Cast } from './film.ts'
import { toOklab } from './motion/color.ts'
import { gather } from './gather.ts'
import { glass } from './glass.ts'
import { enter } from './letters.ts'
import { underline } from './mark.ts'
import { hash } from './motion/signals.ts'
import type { Takes } from './ui.ts'
import { matchSource, proof, type Area, type Placement } from './proof.ts'
import type { Actor, Element, World } from './world.ts'

const silk = `vec4 paint(vec4 c, vec2 uv, vec2 p, float t) {
  vec2 q = turn(bias + 0.18*sin(t*.91)) * ((uv-.5)*2.);
  float a = q.y + .33*sin(q.x*2.5 + t*.59 + phase) + .21*cos(q.x*1.5 - phase);
  float h = abs(a) + q.x*q.x*.14 + .065*sin(t*.88 - q.x*3.);
  float u = (h - .58) * folds + .3*q.x + phase*.16;
  float k = fract(u);
  float edge = smoothstep(.0,.06,k)*(1.-smoothstep(.08,.95,k));
  float light = smoothstep(.35,1.04,h)*(.09+.88*edge);
  float glint = pow(max(0.,cos(u*6.283185 - .53)),18.) * smoothstep(.57,.94,h);
  float calm = smoothstep(.16, .58, abs(uv.y - .5));
  vec3 base = mix(c.rgb,uFill2.rgb,light*mix(.14,1.35,calm));
  glint *= calm;
  return vec4(mix(base,vec3(1.,.96,.88),glint*.68),1.);
}`

const waveform = `vec4 paint(vec4 c, vec2 uv, vec2 p, float t) {
  vec2 z = uv - .5;
  float lane = z.y > 0. ? 1. : -1.;
  float k = floor(p.x / 16.);
  float s = k * .14 + lane * (t * 3.8 + phase);
  float power = sin(s*.4 + bias) * cos(s*1.7+t) * .52 + sin(s*.73 + t * 2.3) * .48;
  float peak = .044 + .126 * abs(power);
  float line = abs(fract(p.x / 16.) - .5);
  float mask = smoothstep(.5 - peak - .002, .5 - peak + .002, abs(z.y)) * (1.-smoothstep(.23,.29,line));
  return vec4(mix(c.rgb,uFill2.rgb,mask*(.43 + abs(power)*.52)),1.);
}`

const weave = `vec4 paint(vec4 c, vec2 uv, vec2 p, float t) {
  vec2 q = turn(bias)*((uv-.5)*2.);
  float lines = abs(fract((q.x + q.y*.39)*folds*3.4 + phase + t*.26)-.5);
  float d = abs(q.y + .26*q.x + .1*sin(phase+t*.55));
  float weight = smoothstep(.76,1.21,d)*(1.-smoothstep(.18,.21,lines));
  return vec4(mix(c.rgb, uFill2.rgb, weight*.68),1.);
}`

const engraving = `vec4 paint(vec4 c, vec2 uv, vec2 p, float t) {
  vec2 q = turn(bias)*((uv-.5)*2.);
  q.y += .13*sin(q.x*4.+phase+t*.38) + .18*sin(q.x*2.4-t*.41);
  q.x += .18*sin(q.y*3.7+phase*.7);
  float d = length(q*vec2(.95,1.19));
  float level = (d+.04*sin(atan(q.y,q.x)*6. + d*7. + t*.3))*folds*10.;
  float thickness = clamp(fwidth(level),.006,.5);
  float line = 1.-smoothstep(.025,.025+thickness,abs(fract(level)-.5));
  float weight = smoothstep(.57,1.12,d)*mix(.21,1.,smoothstep(.19,.47,abs(uv.y-.5)));
  return vec4(mix(c.rgb,uFill2.rgb,weight*(.04+.86*line)),1.);
}`

type Stop = { x: number; y: number; zoom: number }
function route(w: World, edit: Edit): Stop[] {
  const [width, height] = w.frame
  let x = 0
  let y = 0
  return edit.path.map((_, i) => {
    const zoom = 0.85 + hash(edit.header.seed, i, 'lens') * 0.3
    if (i > 0) {
      const angle = edit.path[i - 1]
      const theta = w.pick(angle, Math.PI / 2 - angle, angle)
      x += width * Math.cos(theta) * 1.06
      y += height * Math.sin(theta) * 1.06
    }
    return { x, y, zoom }
  })
}

function headline(w: World, edit: Edit, parent: Actor, area: Area, i: number, still: boolean) {
  const { header, weight, motif } = edit
  const { words, from, to } = header.beats[i]
  const ending = i === header.beats.length - 1
  const fine = motif === 'contour'
  const font = w.face('display')
  const tracking = fine ? -0.033 : -0.036
  const desired = Math.min(area.w * 0.29, area.h * 0.73)
  const wrap = ending ? Infinity : desired * (area.w > area.h * 1.65 ? 6.6 : 4.3)
  const line = w.text(words, { parent, id: `line${i}`, size: desired, wrap, leading: 1, font: 'display', wght: weight, tracking,
    x: area.x, y: area.y, color: toOklab(header.ground)[0] > 0.62 ? edit.ink : edit.paper })
  const [width, height] = line.size(0)
  const fit = Math.min(1, area.w / width, area.h / (height + (font.descent + 0.04) * desired))
  line.set({ scale: fit }, 0)
  const depth = height * fit
  const marks = edit.effects.marks.filter(m => m.beat === i)
  for (const m of marks) underline(line, m, still)
  if (!marks.length && !ending && !edit.logo && motif !== 'coin' && i === 0 && !edit.media.length && edit.demo === 'none') {
    const rule = w.shape({ parent, x: area.x, y: area.y + depth * 0.5 + desired * fit * 0.36, w: width * fit * 0.76, h: Math.max(3, desired * fit * (fine ? 0.013 : 0.038)), fill: edit.accent })
    if (!still) rule.set({ sx: 0.001, ax: 0 }, from - 0.36).to({ sx: 1, ax: 0.5 }, { at: from + 0.025, time: 0.65, bounce: 0 })
      .to({ ax: 1, sx: 0.001 }, { at: to - 0.23, time: 0.32, bounce: 0 })
  }
  if (still) return line
  const speed = header.character.arrive
  const sense = Math.cos(edit.path[i]) > 0.45 ? 1 : -1
  const lead = i === 0 ? -speed * 0.41 : from - speed * 0.55
  const spread = Math.min((to - from) * 0.24, 0.03 * words.length, speed * 0.65)
  const entrance = edit.effects.entrances[i]
  if (entrance === 'rise' || entrance === 'stretch') {
    const near = hash(header.seed, i, 'origin')
    const delay = (e: Element) => Math.abs(e.u - near) * spread + 0.025 * e.rnd('phase')
    const stretch = entrance === 'stretch'
    line.glyphs.set({
      y: (e: Element) => desired * (stretch ? 0 : 0.18 + 0.34 * e.u + e.rnd('y') * 0.15) * sense,
      x: (e: Element) => (e.u - 0.5) * desired * (stretch ? -2.3 : 0.53), blur: desired * (fine ? 0.015 : 0.04),
      rx: fine ? -9 : stretch ? 0 : -35, rz: (e: Element) => e.rnd('tilt') * (fine ? 4 : 12), scale: stretch ? 1.37 : 0.62,
    }, lead - 0.2)
    line.glyphs.to({ y: 0, x: 0, rx: 0, rz: 0, blur: 0, scale: 1 }, { at: (e) => lead + delay(e), time: speed })
  } else {
    const time = Math.min(speed, (to - from) * 0.45)
    const start = i === 0 ? -time * (entrance === 'roll' ? 0.51 : 0.22) : from - time * 0.16
    enter(line, entrance, start, time, spread, sense)
  }
  line.add({ scale: (t) => fit * 0.025 * Math.sin((t - from) * 1.38) })
  if (!ending) {
    line.glyphs.to({ y: -desired * sense * 0.42, ry: -23 * sense, blur: desired * 0.025 },
      { at: (e) => to - (motif === 'coin' ? 0.29 : 0.19) + e.u * 0.13, time: speed, bounce: 0 })
  }
  return line
}

function coin(w: World, parent: Actor, edit: Edit, still: boolean) {
  const face = w.shape({ hidden: true, w: 600, h: 600, fill: edit.accent, radius: 300 })
  for (let k = 0; k < 5; k++) {
    const d = 564 - k * 12
    w.shape({ parent: face, w: d, h: d, radius: d / 2, fill: '#00000000', stroke: edit.paper, strokeWidth: 2 })
  }
  const { logo } = edit
  if (logo) w.shape({ parent: face, w: logo.w, h: logo.h, image: logo.path, scale: 410 / Math.hypot(logo.w, logo.h) })
  else w.text([...edit.header.title][0], { parent: face, font: 'display', wght: edit.weight, size: 380, color: edit.paper })
  const medallion = w.solid({ parent, geometry: { type: 'disc', r: 300, depth: 54, bevel: 10 }, front: face, back: face, color: '#d5bf95', metal: 0.82, rough: 0.22, coat: 0.55, ry: -16, rx: -8 })
  if (!still) {
    medallion.add({ rx: (t) => 16 * Math.sin(2 * t), rz: (t) => 7 * Math.sin(t), y: (t) => 32 * Math.cos(2 * t) })
    edit.header.beats.forEach((b, i) => medallion.to({ ry: i === edit.header.beats.length - 1 ? 360 * i : 360 * i + 21 * Math.cos(i * 3) }, { at: b.from - 0.3, time: 0.91, front: 0.05, bounce: 0.04 }))
  }
}

export function journey(w: World, edit: Edit, cast: Cast, takes: Takes, still: boolean) {
  const { header, media, logo, motif } = edit
  const { beats, character, seed } = header
  const print = motif === 'contour'
  const [width, height] = w.frame
  const camera = w.camera
  const stops = route(w, edit)
  const moving = !still
  const example = edit.demo
  const field = w.group({ id: 'field', order: -10 })
  field.add({ x: (t) => camera.num('x', t), y: (t) => camera.num('y', t), scale: (t) => 1 / camera.num('zoom', t) - 1 })
  const panes = edit.effects.glass
  const surface = panes ? null : w.shape({ id: 'surface', parent: field, w: width * 1.04, h: height * 1.04, fill: header.ground, fill2: edit.accent,
    shader: print ? engraving : motif === 'product' ? weave : example === 'voice' ? waveform : silk, uniforms: { bias: (hash(seed, 'angle') - 0.5) * 0.8, phase: 0, folds: 1.3 + hash(seed, 'folds') * 2.7 } })
  if (panes) {
    const { tint, scale, ...optics } = panes
    const night = toOklab(header.ground)[0] > 0.62 ? 0 : 1
    for (const [i, [x, y, r]] of [[-0.43, -0.39, 250], [0.44, 0.37, 302], [0.27, -0.51, 134], [-0.29, 0.53, 162]].entries()) {
      const phase = hash(seed, 'light', i) * 6.28
      const pane = glass(w, { parent: field, id: 'glass' + i, x: width * x, y: height * y, radius: r * scale, fill: tint, night,
        ...optics, lean: phase, phase, tiltX: 0.36, tiltY: -0.49 })
      if (still) continue
      pane.add({ x: t => 42 * Math.sin(t * 1.6 + phase), y: t => 55 * Math.cos(t * 1.3 + phase),
        tiltY: t => 0.27 * Math.sin(t * 1.9 + phase), lean: t => 0.33 * Math.cos(t * 1.35 + phase) })
      for (const [j, b] of beats.entries()) {
        const side = j % 2 ? -1 : 1
        pane.to({ x: side * width * x, y: side * height * y, rz: 76 * j, scale: 0.8 + 0.43 * hash(seed, i, j) },
          { at: b.from - character.arrive * (0.72 - 0.06 * i), time: character.arrive * 1.67, bounce: 0.035, front: 0.18 })
      }
    }
  }
  const objects = edit.sources.slice(0, -1).map(n => media[n - 1])
  const collage = print && objects.length >= 3 && objects.every(m => m && m.kind === 'image' && !m.base)
    ? gather(w, edit, w.group({ parent: field, order: 1 }), still) : null
  const front = w.group({ order: 10 })
  front.add({ x: (t) => field.num('x', t), y: (t) => field.num('y', t), scale: (t) => field.num('scale', t) - 1 })
  const mark = w.group({ id: 'mark', parent: front, order: 2 })
  if (motif === 'coin') coin(w, mark, edit, still)
  else if (logo) w.shape({ parent: mark, w: logo.w, h: logo.h, image: logo.path, scale: Math.min(240 / logo.w, 110 / logo.h) })
  camera.set({ grain: print ? 0.035 : 0.024, shutter: 0.46, zoom: stops[0].zoom }, -1)
  if (moving) camera.add({ zoom: (t) => 0.027 * Math.sin(t * 1.36), x: (t) => 16 * Math.sin(1.7 * t), y: (t) => 12 * Math.cos(t * 1.11) })
  const illustrate = example !== 'none'
  const illustrations: Area[] = []
  const first = illustrate ? 0 : edit.sources.findIndex(n => n > 0)
  const placements: { item: Material; first: number; areas: Placement[] }[] = []
  for (const [i, b] of beats.entries()) {
    const last = i === beats.length - 1
    const stop = stops[i]
    const start = b.from - Math.min(0.45, character.arrive * 0.64)
    const move = { at: start, time: character.arrive * 1.48, bounce: 0.03, front: 0.18 }
    const item = collage ? undefined : objects[i]
    const hasMedia = item !== undefined
    const split = !last && (illustrate || hasMedia || motif === 'coin')
    const product = hasMedia && motif === 'product'
    const recording = product && item.kind === 'take'
    const horizontal = w.spec.format === '16:9' && (product || !((hasMedia || illustrate) && i > first && (i - first) % 2 === 1))
    const side = (product || i % 2 ? 1 : -1) * (Math.sin(edit.path[0]) >= 0 ? 1 : -1)
    const copy = collage ? collage[i] : recording ? { x: 0, y: -height * 0.319, w: width * 0.82, h: height * 0.225 } : split
      ? horizontal ? { x: -side * width * (product ? 0.301 : 0.266), y: 0, w: width * (product ? 0.302 : 0.364), h: height * 0.59 }
        : { x: 0, y: -height * 0.304, w: width * 0.8, h: height * 0.214 }
      : { x: 0, y: last && (logo || motif === 'coin') ? height * 0.107 : 0, w: width * (last ? 0.68 : print ? 0.732 : 0.76), h: height * (last ? 0.37 : 0.5) }
    const subject = recording ? { x: 0, y: height * 0.135, w: width * 0.94, h: height * 0.605 } : horizontal ? { x: side * width * (product ? 0.172 : 0.207), y: 0, w: width * (product ? 0.57 : 0.466), h: height * (product ? 0.81 : 0.705) }
      : { x: 0, y: height * (product ? 0.104 : 0.133), w: width * (product ? 0.905 : 0.81), h: height * 0.526 }
    const pin = motif === 'coin' && split && !hasMedia ? { x: subject.x, y: subject.y, scale: Math.min(subject.w, subject.h) / (i % 2 ? 790 : 648) }
      : hasMedia && motif === 'coin' ? { x: width * 0.401, y: -height * 0.427, scale: w.pick(0.20, 0.155, 0.133) }
      : { x: 0, y: (last ? -0.174 : 0.407) * height, scale: motif === 'coin' ? 0.34 : last ? 1 : 0.49 }
    if (illustrate && !last) illustrations.push(subject)
    if (still || !i) {
      camera.set(stop, b.from)
      if (surface) surface.set({ phase: i * 1.76 }, b.from)
      mark.set(pin, b.from)
    } else {
      camera.to(stop, move)
      mark.to(pin, { ...move, at: start - 0.045 })
      if (surface) surface.to({ phase: i * 1.76 }, { ...move, time: move.time * 1.7 })
    }
    const parent = w.group({ id: `station${i}`, x: stop.x, y: stop.y, scale: 1 / stop.zoom, opacity: 0 })
    parent.set({ opacity: 1 }, still ? b.from : b.from - 0.36).set({ opacity: 0 }, still ? b.to : b.to + 0.5)
    const label = headline(w, edit, parent, copy, i, still)
    if (item) {
      const prior = placements.at(-1)
      const area = { ...subject, label, target: matchSource(item, cast, b.words) }
      if (prior && prior.item === item && prior.first + prior.areas.length === i) prior.areas.push(area)
      else placements.push({ item, first: i, areas: [area] })
    }
  }
  if (illustrate) demo(w, edit, front, illustrations, first, still)
  for (const group of placements) proof(w, edit, front, group.item, group.areas, group.first, cast, takes, still)
}
