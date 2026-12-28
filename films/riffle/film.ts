import { film, keystrokes, type World, type Actor } from '../../engine/index.ts'
import { glass } from '../../engine/glass.ts'
import { tuning } from './tuning.ts'

const ink = '#101010'
const white = '#fcfcfc'
const blue = '#2f7bf6'
const question = '“Thank you” in Italian?'
const end = 15.5
const pulse = (i: number) => Math.round(i * 60 * 60 / 127.95) / 60

function halves(w: World, parent: Actor, fill: string) {
  const edge = Math.asin(3 / 40)
  return [-1, 1].map(side => {
    const ring = Array.from({ length: 65 }, (_, i): [number, number] => {
      const a = edge + i * (Math.PI - 2 * edge) / 64
      return [side * (9 + 40 * Math.cos(a)), side * 40 * Math.sin(a)]
    })
    return w.shape({ parent, points: [ring], fill })
  })
}

const story = [
  [0, 'connection', 'No signal.', 'signal'],
  [4, 'request', question, 'query'],
  [8, 'translation', 'Grazie!', 'grazie'],
  [12, 'where', 'AI that runs on your phone.', 'phone'],
  [18, 'thinking', 'Think it through.', 'slider'],
  [24, 'privacy', 'Your chats stay here.', 'private'],
  [28, 'name', 'riffle', 'name'],
] as const

export default film({
  title: 'riffle', duration: end, fps: 60, seed: 'piazza', ground: white, density: 4, mode: 'continuous', grid: 'grid.json',
  character: { arrive: 0.43, bounce: 0.065, front: 0.31, irregular: 0.18, mass: 0.13, phase: 0.52, ambient: 0.32 },
  fonts: { ui: 'wixmadefortext', face: 'zalandosans', reply: 'librecasloncondensed-italic' },
  beats: story.map(([i, name, words, focus], j) => ({
    name, from: pulse(i), to: j === story.length - 1 ? end : pulse(story[j + 1][0]), idea: words,
    words, focus: [focus], carries: ['pearl0'], hold: name === 'name',
  })),
}, (w) => {
  const [width, height] = w.frame
  const tall = height > width
  const wide = width > height
  const B = pulse
  const camera = w.camera
  camera.set({ grain: 0.016, shutter: 0.4, zoom: 1.07 }, -1)
    .to({ zoom: 1 }, { at: 0, time: 0.95 })
    .to({ zoom: 1.075 }, { at: B(5), time: 1.25 })
    .to({ zoom: 0.99 }, { at: B(8) - 0.11, time: 0.55 })
    .to({ zoom: 1.1 }, { at: B(10), time: 0.85 })
    .to({ zoom: 1, ground: '#030303' }, { at: B(12) - 0.16, time: 0.4, bounce: 0 })
    .to({ ground: white }, { at: B(18) - 0.27, time: 0.36, bounce: 0 })
    .add({ x: t => Math.sin(t * 1.75) * 7, y: t => Math.cos(t * 2.3) * 6, zoom: t => 0.013 * Math.sin(t * 1.6) })

  const pearls = [[-0.44, -0.37, 300], [0.48, 0.28, 370], [0.26, -0.56, 186], [-0.29, 0.57, 204]] as const
  for (const [k, [x, y, r]] of pearls.entries()) {
    const side = x > 0 ? 1 : -1
    const pearl = glass(w, { id: 'pearl' + k, x: x * width, y: y * height, radius: r, order: -5,
      night: 0, lean: -side * 0.34, phase: k * 2.3 + 0.7, profile: 2.5, depth: 2 / 3,
      refraction: 0.7, softness: 1, tiltX: 0.5, tiltY: -0.42 })
    pearl.set({ scale: 1.64 }, -0.5)
      .to({ scale: 1, rz: 36 }, { at: -0.1 + k * 0.06, time: 1.18 })
      .to({ x: width * side * 0.55, y: height * y * 0.66, rz: 98 }, { at: B(4) - 0.22 + k * 0.046, time: 0.72 })
      .to({ x: width * x, y: height * y, scale: 0.89, rz: 166 }, { at: B(8) - 0.12, time: 0.81 })
      .to({ x: -width * x, y: -height * y, night: 1, rz: 213 }, { at: B(12) - 0.28 + k * 0.031, time: 0.75 })
      .to({ scale: 1.26, rz: 246 }, { at: B(14), time: 1.37 })
      .to({ scale: 0.82, y: height * y * 1.21, night: 0, rz: 302 }, { at: B(18) - 0.29, time: 0.65 })
      .to({ x: width * side * 0.65, scale: 0.4 }, { at: B(24) - 0.19, time: 0.4 })
      .to({ x: width * x, y: height * y, scale: 1.04, rz: 418 }, { at: B(28) - 0.18, time: 1.06 })
      .add({ x: t => 38 * Math.cos(t * 1.4 + k), y: t => 43 * Math.sin(t * 1.2 + k), rz: t => 12 * Math.sin(t * 1.33 + k) })
  }

  const type = (words: string, id: string, parent: Actor, y: number, cap: number, color: string, at: number) => {
    const letters = w.text(words, { id, parent, y, font: 'face', size: cap, color, wght: 630, tracking: -0.052 })
    const fit = Math.min(1, width * 0.84 / letters.size(0)[0])
    letters.set({ scale: fit, opacity: 0 }, -1).set({ opacity: 1 }, at)
    letters.glyphs.set({ y: cap * 1.03, rx: -64, blur: cap * 0.045, opacity: 0 }, at - 0.2)
      .to({ y: 0, rx: 0, blur: 0, opacity: 1 }, { at: e => at + 0.15 * e.u + 0.016 * e.rnd(), time: 0.47 })
    return letters
  }

  const opener = w.group({ id: 'opener' })
  const bars = w.group({ parent: opener, y: tall ? -167 : -188, scale: 1.15 })
  for (let i = 0; i < 4; i++) {
    const h = 54 + 38 * i
    const bar = w.shape({ parent: bars, w: 40, h, radius: 19.5, x: (i - 1.5) * 59, y: 80 - h / 2, fill: ink })
    bar.set({ h: 40, y: 60 }, -0.5)
      .to({ h, y: 80 - h / 2 }, { at: -0.16 + i * 0.044, time: 0.46, bounce: 0.21 })
      .to({ h: 40, y: 60, fill: i ? '#c4c6cb' : blue }, { at: B(1) + (3 - i) * 0.094, time: 0.28 })
      .to({ x: 0, scale: i ? 0.01 : 3.2 }, { at: B(3) - 0.12 + i * 0.028, time: 0.33 })
    if (i) w.cue(B(1) + (3 - i) * 0.094, 'digital-blip-subtle', { gain: -9 })
  }
  const signal = type('No signal.', 'signal', opener, 91, 340, ink, -0.21)
  signal.glyphs.to({ y: 560, rx: 48, blur: 30 }, { at: e => B(3) + e.u * 0.13, time: 0.47 })
  bars.to({ x: width * 0.31, y: 23 }, { at: B(3) + 0.07, time: 0.41 })
  opener.to({ scale: 0.03, opacity: 0 }, { at: B(4) - 0.17, time: 0.17, bounce: 0 })
  w.cue(B(3) + 0.1, 'swish-medium', { gain: -4 })

  const unit = width * 0.804 / 374
  const chat = w.group({ scale: unit, order: 2, opacity: 0 })
  chat.set({ opacity: 1, ry: -22, rz: -6, x: width * 0.36, scale: 0.04 }, B(3) - 0.01)
    .to({ x: 0, scale: unit, ry: 0, rz: 0 }, { at: B(3) + 0.11, time: 0.57 })
    .to({ y: -height * (tall ? 0.153 : 0.265), scale: unit * 0.94 }, { at: B(8) - 0.07, time: 0.49 })
    .to({ y: -height * 0.84, rz: 8 }, { at: B(11) - 0.12, time: 0.46 })
  const box = w.shape({ parent: chat, w: 374, h: 100, radius: 26, fill: '#f4f4f5', stroke: '#ffffff', strokeWidth: 1, elev: 18, shade: '#19243f30' })
  const query = w.text(question, { parent: box, id: 'query', x: -170, y: -22, align: 'left', color: ink, font: 'ui', size: 18, wght: 465, tracking: -0.008, typed: 0 })
  const keys = keystrokes(question, 0, 1, 'italian')
  for (const [k, t] of keys.entries()) {
    const at = B(4) + t / keys.at(-1)! * (B(7) - B(4) - 0.23)
    query.set({ typed: k + 1 }, at)
    if (k % 3 === 0) w.cue(at, 'keyboard-letter-soft', { gain: -11 })
  }
  const caret = w.shape({ parent: box, x: -169, y: -22, w: 1.3, h: 21, fill: blue })
  caret.add({ x: t => query.caret(t)[0] }).set({ opacity: 0 }, B(8) - 0.14)
  const tools = w.group({ parent: box, y: 24 })
  for (const rz of [0, 90]) w.shape({ parent: tools, x: -159, w: 16, h: 1.95, radius: 0.97, rz, fill: ink })
  w.text('Smart', { parent: tools, x: -129, align: 'left', color: ink, font: 'ui', size: 16.5, wght: 620 })
  w.text('Instant', { parent: tools, x: -73, align: 'left', color: '#6e6e72', font: 'ui', size: 16.5, wght: 495 })
  const send = w.shape({ parent: tools, x: 161, w: 40, h: 40, radius: 20, fill: '#e4e4e6' })
  send.to({ fill: ink }, { at: B(4), time: 0.24 })
    .to({ scale: 0.85 }, { at: B(8) - 0.20, time: 0.14 })
    .to({ scale: 1.07 }, { at: B(8) - 0.1, time: 0.24 })
  const arrow = w.group({ parent: send, clip: send })
  for (const points of [[[[0, 9], [0, -8]]], [[[-7, -1], [0, -8], [7, -1]]]] as [number, number][][][])
    w.shape({ parent: arrow, open: true, points, fill: '#00000000', stroke: white, strokeWidth: 2.4 })
  arrow.to({ y: -24 }, { at: B(8) - 0.11, time: 0.18 })
  w.cue(B(8) - 0.085, 'keyboard-return-medium', { gain: -4 })
  const bubbleWidth = query.size(4)[0] + 32
  tools.to({ sy: 0.01, opacity: 0 }, { at: B(8) - 0.09, time: 0.16 })
  box.to({ w: bubbleWidth, h: 46, radius: 22, x: (374 - bubbleWidth) * 0.36, fill: '#efeff0', elev: 1 }, { at: B(8) - 0.06, time: 0.4 })
  query.to({ x: -bubbleWidth / 2 + 16, y: 0 }, { at: B(8) - 0.06, time: 0.4 })

  const answer = w.text('Grazie!', { font: 'reply', id: 'grazie', wght: 565, tracking: -0.036, color: ink, size: 422, y: height * 0.085, opacity: 0 })
  const fit = Math.min(1, width * 0.76 / answer.size(0)[0])
  answer.set({ opacity: 1, scale: fit }, B(8) - 0.06)
  answer.glyphs.set({ x: -360, y: 132, scale: 0.01, rz: 25 }, B(8) - 0.5)
    .to({ x: 0, y: 0, scale: 1, rz: 0 }, { at: e => B(8) + 0.31 * e.u, time: 0.49, bounce: 0.11 })
  answer.to({ scale: fit * 1.23, y: 0, rz: -5 }, { at: B(11) - 0.17, time: 0.52 })
    .to({ scale: 6.3, opacity: 0, blur: 13 }, { at: B(12) - 0.24, time: 0.29, bounce: 0 })
  w.cue(B(8) + 0.1, 'pop-medium-bubble', { gain: -5 })
  w.cue(B(12) - 0.28, 'bass-sub-drop-short', { gain: -4 })

  const local = w.group({ id: 'local' })
  const first = type('AI that runs', 'runs', local, -95, wide ? 229 : 174, white, B(12) - 0.1)
  first.set({ y: 0 }, B(12) - 0.29).to({ y: -108 }, { at: B(13) + 0.11, time: 0.47 })
  type('on your phone.', 'phone', local, 106, wide ? 229 : 174, white, B(14) - 0.26)
  local.to({ y: -height * 0.83, rx: 32, scale: 0.76 }, { at: B(18) - 0.31, time: 0.53 })
  w.cue(B(14) - 0.14, 'swipe-fast-soft', { gain: -5 })

  const dial = w.group({ id: 'dial', y: height, order: 3 })
  dial.to({ y: 0 }, { at: B(18) - 0.34, time: 0.51 })
  const label = type('Think it through.', 'thinking', dial, tall ? -263 : -282, 158, ink, B(18) - 0.32)
  const control = w.group({ parent: dial, scale: Math.min(width * 0.82 / 350, height * 0.53 / 132), y: tall ? 61 : 92 })
  tuning(w, control, B(18), B(24))
  label.to({ y: -height * 0.72, scale: 0.5 }, { at: B(24) - 0.34, time: 0.42 })
  dial.to({ y: -height * 0.72, scale: 0.38 }, { at: B(24) - 0.16, time: 0.48 })
  w.cue(B(18) - 0.17, 'swipe-fast-firm', { gain: -6 })

  const radius = Math.hypot(width, height)
  const iris = w.shape({ id: 'iris', order: 5, w: radius * 1.24, h: radius * 1.24, radius, scale: 0, fill: blue, x: width * 0.31, y: tall ? 188 : 239 })
  iris.to({ scale: 1, x: 0, y: 0 }, { at: B(24) - 0.18, time: 0.39, bounce: 0 })
    .to({ scale: 0.02, fill: ink }, { at: B(28) - 0.31, time: 0.48, bounce: 0 })
    .to({ scale: 0 }, { at: B(28) + 0.08, time: 0.1 })
  const privateGroup = w.group({ order: 6 })
  type('Your chats', 'chats', privateGroup, wide ? -118 : -93, 260, white, B(24) - 0.025)
  type('stay here.', 'private', privateGroup, wide ? 121 : 91, 260, white, B(24) + 0.14)
  privateGroup.to({ scale: 0.01, rz: -12, opacity: 0 }, { at: B(28) - 0.37, time: 0.3, bounce: 0 })
  w.cue(B(24), 'pop-large-in', { gain: -4 })

  const brand = w.group({ scale: wide ? 1.18 : 0.87, order: 8, opacity: 0 })
  const mark = w.group({ parent: brand, scale: 2.02, order: 4 })
  const [top, bottom] = halves(w, mark, ink)
  brand.set({ opacity: 1 }, B(28) - 0.12)
  for (const [i, part] of [top, bottom].entries()) {
    const direction = i ? 1 : -1
    part.set({ x: direction * 152, y: direction * 43, ry: direction * 68, scale: 0.03 }, B(27))
      .to({ x: 0, y: 0, ry: 0, scale: 1 }, { at: B(28) - 0.16 + i * 0.06, time: 0.46 })
  }
  mark.to({ x: -253, y: -38, scale: 1.92 }, { at: B(28) + 0.31, time: 0.51 })
  type('riffle', 'name', brand, -42, 237, ink, B(28) + 0.42).set({ x: 114 }, 0)
  const android = w.text('AI chat for Android', { parent: brand, font: 'ui', color: '#50545a', size: tall ? 56 : 51, wght: 520, tracking: -0.025, y: 182, opacity: 0 })
  android.to({ y: 127, opacity: 1 }, { at: B(29) + 0.14, time: 0.5 })
  w.cue(B(28), 'sting-airy-short', { gain: -3 })
  w.cue(B(29) - 0.05, 'click-tap-soft', { gain: -5 })
})
