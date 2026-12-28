import type { Edit } from './edit.ts'
import type { Cast } from './film.ts'
import { hash, ramp } from './motion/signals.ts'
import { fromOklab, toHex, toOklab } from './motion/color.ts'
import { flow } from './type.ts'
import { place, play, type Takes } from './ui.ts'
import type { Actor, World } from './world.ts'

function paperProp(w: World, parent: Actor, words: string, edit: Edit, still: boolean, land: number): boolean {
  const { paper, ink, accent } = edit
  const block = w.group({ parent, scale: Math.min(w.frame[1] / 1520, w.frame[0] / 1160, 1) })
  if (/\b(mail|emails?|inbox|messages?|send|deliver|post|forward|pass|share)\b/i.test(words)) {
    const letter = w.group({ parent: block, y: -65 })
    const card = { parent: letter, w: 760, h: 420, radius: 20, strokeWidth: 9, stroke: ink }
    w.shape({ ...card, fill: ink, x: 15, y: 16 })
    w.shape({ ...card, fill: paper })
    w.shape({ parent: letter, points: [[[-370,-205],[0,81],[370,-205]]], open: true, stroke: ink, strokeWidth: 9 })
    if (!still) {
      if (/\b(send|deliver|post|forward|pass|share)\b/i.test(words)) {
        letter.set({ x: -320, y: 15, rz: -11 }, land)
          .to({ x: 0, y: -65, rz: 0 }, { at: land, time: .32 })
          .to({ x: 2150, y: -810, rz: -25 }, { at: land + .58, time: .61, front: .08, bounce: 0 })
      } else {
        letter.set({ y: -530, rz: -19 }, land).to({ y: -65, rz: 0 }, { at: land, time: .44, bounce: .1 })
        letter.add({ y: t => 22 * Math.sin((t - land) * 4), rz: t => 3 * Math.sin((t - land) * 3) })
      }
    }
    return true
  }
  if (/\b(times?|hours?|seconds?|minutes?|faster|schedule|calendar|days?|today|late|deadline|wait|clock)\b/i.test(words)) {
    w.shape({ parent: block, w: 756, h: 756, radius: 378, fill: paper, stroke: ink, strokeWidth: 12 })
    for (let k = 0; k < 60; k++) {
      const big = k % 5 === 0
      const tick = w.group({ parent: block, rz: k * 6 })
      w.shape({ parent: tick, w: big ? 27 : 7, h: big ? 54 : 21, y: big ? -312 : -330, fill: ink })
    }
    for (const hand of [0, 1]) {
      const axis = w.group({ parent: block, rz: hand ? 40 : -84 })
      const reach = hand ? 195 : 276
      w.shape({ parent: axis, w: hand ? 47 : 34, h: reach, y: -reach / 2, radius: 18, fill: hand ? ink : accent })
      if (!still) axis.add({ rz: t => (hand ? 18 : 156) * (t - land) })
    }
    return true
  }
  if (/\b(tabs?|pages?|files?|docs?|folders?|windows?|browser|notes?|sources?)\b/i.test(words)) {
    for (let j = 3; j >= 0; j--) {
      const folder = w.group({ parent: block, y: -58, rz: j * 11 - 16 })
      const fill = [paper, accent, ink, paper][j]
      w.shape({ parent: folder, w: 342, h: 115, radius: 33, x: -196, y: -167, stroke: ink, strokeWidth: 9, fill })
      w.shape({ parent: folder, w: 734, h: 350, radius: 32, stroke: ink, strokeWidth: 9, fill })
      if (!still) folder.set({ rz: 0, y: 0 }, land)
        .to({ rz: j * 11 - 16, y: -58 }, { at: land + j * .023, time: .32 })
        .add({ rz: t => 4 * Math.sin((t - land) * 4 + j), y: t => 33 * Math.cos((t - land) * 5 + j) })
    }
    return true
  }
  return false
}

const PRINT = `
vec4 paint(vec4 c, vec2 uv, vec2 p, float time){
  float t = floor(time * 15.) / 15.;
  vec2 grid = turn(.35) * p / pitch;
  vec2 pos = turn(-.35) * (floor(grid) + .5) * pitch / 540.;
  float r = length(pos);
  float a = atan(pos.y, pos.x) + angle;
  float q = r-.055*sin(a*arms+.5*cos(t*3.));
  float value;
  if (plate < .5) {
    value = .6 + .48*sin(8.*q-3.*t);
  } else if (plate < 1.5) {
    value = .48+.61*sin(a*arms-r*3.+t*2.);
  } else if (plate < 2.5) {
    value = .55+.6*cos(9.*pos.y+4.*sin(pos.x*3.-t)+2.*cos(pos.y*4.+t));
  } else if (plate < 3.5) {
    value = .5+.7*sin(3.*a + .6*t + 6.*sin(q*3.-t));
  } else {
    vec2 cell = floor(pos * 1.3);
    vec2 v = fract(pos * 1.3) - .5;
    float petals = 5.+floor(7.*hash21(cell));
    float bloom = .34+.092*sin(petals*atan(v.y,v.x)+t*4.);
    value = 10.*min(bloom-length(v),length(v)-.12);
  }
  float err = hash21(floor(grid))-.5;
  float d = length(fract(grid)-.5)-.66*value-.1*err;
  float edge = max(.025,.52*fwidth(grid.x));
  float dots = 1.-smoothstep(-edge, edge, d);
  float tone = mix(clamp(value,0.,1.), dots, 1.-smoothstep(.35,.96,edge));
  vec2 gap = abs(p-vec2(copyX,caption)) - vec2(safeX,safeY);
  float margin = max(gap.x,gap.y)+9.*err;
  float cut = smoothstep(0.,14.,margin);
  if (safeX == 0.) cut = 1.-smoothstep(62.,121.,abs(p.y));
  return vec4(mix(c.rgb,uFill2.rgb,tone*amount*cut),1.);
}`

export function montage(w: World, edit: Edit, cast: Cast, takes: Takes, still: boolean): void {
  const { header, ink, paper, accent, media, logo, weight, fingerprint } = edit
  const [width, height] = w.frame
  const tall = height > width
  const beats = header.beats
  const brand = beats.at(-1)!.words
  const rand = (...keys: (string | number)[]) => hash(header.seed, fingerprint, ...keys)
  const [light, red, blue, alpha] = toOklab(accent)
  const onAccent = light > .62 ? ink : paper
  const twist = 2.2 + .8 * rand('foil')
  const foil = toHex(fromOklab([.83, red * Math.cos(twist) - blue * Math.sin(twist), blue * Math.cos(twist) + red * Math.sin(twist), alpha]))
  const style = Math.floor(rand('plate') * 5)
  const font = { font: 'display', wght: weight, tracking: -.032, leading: 1.02 }
  const face = w.face(font.font)
  const axes = face.settle({ wght: weight })
  const unit = 126
  const cut = (t: number) => Math.round(t * header.fps) / header.fps - .5 / header.fps
  w.camera.set({ grain: .023, shutter: .28 }, 0)
  const field = w.shape({
    id: 'screenprint', w: width + 4, h: height + 4, shader: PRINT,
    uniforms: { angle: 0, arms: 5 + Math.floor(rand('arms') * 10), pitch: 16, plate: 0, amount: 1, caption: 0, copyX: 0, safeX: 0, safeY: 0 },
  })
  const stamp = w.shape({ id: 'mark', w: unit, h: unit, radius: unit / 2, order: 5, fill: paper })
  if (logo) {
    const scale = Math.min(94 / logo.w, 94 / logo.h)
    w.shape({ parent: stamp, w: logo.w, h: logo.h, image: logo.path, scale })
  } else {
    const initial = w.text([...brand.trim()][0], { hidden: true, parent: stamp, ...font, size: 100 })
    const [glyph] = initial.outlines()
    const size = 64 / Math.max(glyph.w, glyph.h)
    initial.set({ scale: size, x: -glyph.x * size, y: -glyph.y * size }, 0)
    w.shape({ parent: stamp, w: unit, h: unit, fill: ink, matte: initial })
  }
  let reel = 0
  for (const [i, beat] of beats.entries()) {
    const { words, from, to } = beat
    const dt = to - from
    const final = i === beats.length - 1
    const product = edit.sources[i] > 0
    const split = product && width > height && reel % 2 === 0
    const land = cut(from)
    const card = w.group({ opacity: 0 }).set({ opacity: 0 }, cut(to))
    const prop = !product && !final && paperProp(w, card, words, edit, still, land)
    const typeWall = !prop && !product && !final && i % 4 === 1
    const initials = !prop && !product && !final && i % 4 === 2
    const title = final || (!product && !typeWall && !initials)
    const angle = Math.cos(edit.path[i] + .6) > 0 ? 1 : -1
    const bg = final ? ink : [accent, paper, ink, foil][(i + style) % 4]
    const fg = bg === ink ? paper : bg === accent ? onAccent : ink
    const spot = bg === accent ? fg : bg === foil ? ink : accent
    const plate = (i + style) % 5
    const measure = (wrap: number) => flow(face, words, axes, () => axes, { ...font, align: 'center', wrap })
    const all = measure(Infinity)
    const widthLimit = tall || split ? 5.65 : 11.6
    const rows = title && !prop && !final ? Math.max(2, Math.ceil(all.width / widthLimit)) : Math.ceil(all.width / widthLimit)
    let wrap = all.width + .01
    let best = Infinity
    for (const glyph of all.glyphs) {
      if (glyph.char !== ' ') continue
      const limit = glyph.x - font.tracking + .01
      const group = measure(limit)
      const penalty = Math.abs(group.lines.length - rows) * 100 + group.width - Math.min(...group.lines.map(l => l.width))
      if (penalty < best && group.lines.length <= rows) {
        wrap = limit
        best = penalty
      }
    }
    const line = w.text(words, { id: 'line' + i, parent: card, ...font, size: 200, color: fg, wrap: wrap * 200, order: 3 })
    const [lw, lh] = line.size(0)
    const twin = title && !prop && !final && line.layout(0).lines.length === 2
    const fit = Math.min(width * (split ? .38 : final ? .66 : title ? .83 : .74) / lw, height * (split ? .68 : prop ? .174 : twin ? .56 : title ? .35 : .26) / (lh + 45), final ? .95 : title ? 1.72 : 1.05)
    const x = split ? -width * .253 : final ? 108 : 0
    const y = final || split || twin ? 0 : (prop ? height * .283 : 132) + lh * fit / 2
    const cap = lh * fit
    const press = {
      fill: bg, fill2: spot, amount: final || initials || prop ? 0 : typeWall ? .22 : 1, plate,
      copyX: x, caption: y, safeX: twin ? 0 : split ? width : -180, safeY: cap * .52 + fit * 51,
      pitch: 9 + 18 * rand('pitch', i), angle: rand('rotation', i) * 6.28,
    }
    if (!still && i > 0) {
      const diameter = Math.hypot(width, height) + 20
      const wipe = w.shape({ order: 4, fill: bg, w: diameter, h: diameter, radius: diameter / 2, scale: 0 })
      const edge = Math.min(header.character.arrive * .44, (from - beats[i - 1].from) * .22)
      wipe.to({ scale: 1 }, { at: land - edge, time: edge, bounce: 0, front: .26 })
        .set({ scale: 1 }, land)
        .to({ scale: 0 }, { at: land, time: .22, bounce: 0, front: .09 })
      w.cue(land - edge / 2, 'click-clip-soft', { gain: -8 })
    }
    field.set(press, land)
    const markX = final ? -lw * fit / 2 - 24 : 0
    stamp.set({ scale: final ? 1.25 : 1, x: markX, fill: bg === paper || prop ? foil : paper }, land)
    card.set({ opacity: 1 }, land)
    line.set({ scale: fit, x, y }, 0)
    const gap = 118 / fit + 6
    if (twin) line.glyphs.set({ y: e => e.line ? gap : -gap }, 0)
    if (!still) {
      const travel = ramp(from, final ? from + Math.min(.68, dt / 2) : to)
      line.add({ scale: t => fit * .034 * (travel(t) - .5) })
      line.glyphs.set({ sy: .75, rz: e => 7 * e.rnd() }, land)
        .to({ rz: 0, sy: 1 }, { at: e => land + e.u * Math.min(.08, dt * .1), time: .21, bounce: .12 })
      if (final) {
        stamp.set({ x: 0 }, land).to({ x: markX }, { at: land, time: .27 })
        line.set({ x: x - markX }, land).to({ x }, { at: land, time: .27 })
      }
      else stamp.add({ scale: t => .08 * Math.sin((t - land) * 4.8) }, t => t >= land && t < land + dt ? 1 : 0)
    }
    if (final || prop || twin) continue
    if (initials) {
      const shape = w.text(brand[0], { ...font, size: 1240, hidden: true, x: angle * width * .34, y: -height * .32, rz: angle * 12 })
      if (!still) shape.add({ rz: t => angle * (t - from) * 14, y: t => 75 * (t - from) })
      w.shape({ parent: card, w: width + 4, h: height + 4, matte: shape, fill: spot })
    }
    if (product) {
      const material = media[edit.sources[i] - 1]
      const [left, top, mw, mh] = material.focus
      const whole = reel < media.length && !tall
      const bounds = whole ? { x: 0, y: 0, mw: material.w, mh: material.h } : { x: left, y: top, mw, mh }
      const scale = Math.min(width * (split ? .437 : .81) / bounds.mw, height * (split ? .81 : .405) / bounds.mh)
      const parent = w.group({ parent: card, x: split ? width * .244 : 0, y: split ? 0 : -height * .242, scale })
      const frame = { parent, w: bounds.mw + 24 / scale, h: bounds.mh + 24 / scale, radius: material.radius + 12 / scale }
      w.shape({ ...frame, x: 16 / scale, y: 19 / scale, fill: ink })
      w.shape({ ...frame, fill: paper })
      const clip = w.shape({ parent, w: bounds.mw, h: bounds.mh, radius: material.radius, fill: paper })
      const common = {
        id: 'proof' + i, parent, clip, w: material.w, h: material.h,
        x: (material.w - bounds.mw) / 2 - bounds.x, y: (material.h - bounds.mh) / 2 - bounds.y,
      }
      if (material.kind === 'piece') place(w, cast[material.id], common)
      else if (material.kind === 'take') {
        const take = takes[material.id]
        const follow = ramp(from, to)
        play(w, take, common).screen.add({ frame: t => (take.shots.length - 1) * follow(t) })
      } else w.shape({ ...common, image: material.path })
      if (!still) parent.set({ rz: -8 * angle }, land).to({ rz: 2 * angle }, { at: from, time: .48 })
        .add({ scale: t => .08 * scale * (ramp(from, to)(t) - .5) })
      reel++
      if (split) continue
    } else if (typeWall) {
      const mural = w.group({ hidden: true, rz: -angle * 11 })
      const first = w.text(brand, { parent: mural, ...font, size: 600 })
      const [bw] = first.size(0)
      const pitch = bw + 112
      const rows = Math.ceil(height / 920)
      const cols = Math.ceil(width / (pitch * 2)) + 1
      for (let row = -rows; row <= rows; row++) {
        const scroll = row % 2 === 0 ? 1 : -1
        for (let j = -cols; j <= cols; j++) {
          const stencil = j === 0 && row === 0 ? first : w.text(brand, { ...font, size: 600, parent: mural, x: j * pitch, y: row * 508 })
          if (!still) stencil.add({ x: t => scroll * ((t - from) * 390 % pitch) })
        }
      }
      w.shape({ w: width + 4, h: height + 4, parent: card, matte: mural, fill: spot })
    }
    const pad = 47
    const strip = { parent: card, w: lw * fit + 2 * pad, h: lh * fit + Math.max(90, 110 * fit) }
    if (typeWall) w.shape({ ...strip, x: 10, y: y + 24, fill: fg, order: 1 })
    if (title) {
      w.shape({ parent: card, w: width + 4, h: strip.h, y: y + 14, fill: bg, order: 2 })
    } else {
      w.shape({ ...strip, y: y + 14, fill: bg, order: 2 })
    }
  }
}
