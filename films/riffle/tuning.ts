import { ramp } from '../../engine/motion/signals.ts'
import type { Actor, World } from '../../engine/world.ts'

const efforts = ['Instant', 'Light', 'Medium', 'High', 'Extra high', 'Max']
const ink = '#101010'
const secondary = '#6e6e72'
const clear = '#00000000'

export function tuning(w: World, parent: Actor, from: number, to: number) {
  const start = from + 0.82
  const release = to - 0.45
  const drag = ramp(start, release)
  const travel = (t: number) => 139 * (1 - Math.cos(Math.PI * drag(t)))
  const heading = w.group({ parent, y: -42 })
  const type = { parent: heading, font: 'ui', size: 22, tracking: -0.008, align: 'left' }
  const model = w.text('Smart', { ...type, wght: 600, color: ink })
  const label = w.text(efforts[0], { ...type, id: 'effort', wght: 500, color: secondary, x: model.size(0)[0] + 22 * 0.42 })
  const right = (t: number) => label.num('x', t) + label.size(t)[0]
  heading.add({ x: (t) => -(right(t) + 27) / 2 })
  const icon = { fill: clear, open: true }
  w.shape({ ...icon, parent: heading, stroke: secondary, strokeWidth: 2.2, scale: 17 / 24, points: [[[-2.5, -6], [3.5, 0], [-2.5, 6]]] })
    .add({ x: (t) => right(t) + 18.5 })
  const reset = w.group({ parent, x: 151, y: -42, scale: 23 / 24 })
  const arc = Array.from({ length: 65 }, (_, i): [number, number] => {
    const angle = -2.724 + 5.655 * i / 64
    return [0.27 + 8 * Math.cos(angle), 8 * Math.sin(angle)]
  })
  const arrow = w.shape({ ...icon, parent: reset, stroke: '#b2b2b6', strokeWidth: 1.9,
    points: [[[-7.4, -7.5], [-7.4, -3.1], [-3, -3.1]], arc] })
  const track = w.shape({ id: 'slider', parent, y: 31, w: 350, h: 70, radius: 35, fill: '#e8e8eb', fill2: '#f4f4f5',
    gradMix: 1, stroke: '#ffffffcc', strokeWidth: 1, elev: 4 })
  const mask = w.shape({ parent: track, w: 326, h: 48, radius: 24, fill: clear })
  w.shape({ parent: mask, clip: mask, w: 326, h: 48, radius: 24, fill: '#2f7bf6', x: -278 }).add({ x: travel })
  for (const [i, name] of efforts.entries()) {
    const dot = w.shape({ parent: track, x: -139 + 278 * i / 5, w: 12, h: 12, radius: 6, fill: '#ffffff80' })
    if (i === 0) continue
    const reached = start + (release - start) * Math.acos(1 - 2 * (i - 0.5) / 5) / Math.PI
    const at = (Math.ceil(reached * w.spec.fps) - 0.5) / w.spec.fps
    dot.set({ fill: '#a9a9ae' }, from).set({ fill: '#ffffff80' }, at)
    if (i === 1) arrow.set({ stroke: ink }, at)
    label.say(at, name)
    w.cue(at, 'click-tap-soft', { gain: -8, rate: 0.9 + i * 0.05 })
  }
  w.shape({ parent: track, x: -139, w: 40, h: 40, radius: 20, fill: '#ffffff' })
    .add({ x: travel }).to({ scale: 1.06 }, { at: start - 0.09, time: 0.16, bounce: 0 })
    .to({ scale: 1 }, { at: release, time: 0.42, bounce: 0.3 })
}
