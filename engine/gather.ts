import type { Edit } from './edit.ts'
import { ramp } from './motion/signals.ts'
import type { Area } from './proof.ts'
import type { Actor, World } from './world.ts'

export function gather(w: World, edit: Edit, parent: Actor, still: boolean): Area[] {
  const [width, height] = w.frame
  const unit = Math.min(width, height)
  const { beats } = edit.header
  const result = beats.length - 2
  const reveal = beats[result].from
  const end = beats[result].to
  const stage = w.group({ parent, x: width * w.pick(0.214, 0, 0), y: height * w.pick(0, 0.136, 0.16) })
  const copy = {
    x: width * w.pick(-0.268, 0, 0), y: height * w.pick(0, -0.287, -0.305),
    w: width * w.pick(0.37, 0.85, 0.84), h: height * w.pick(0.58, 0.24, 0.225),
  }
  const title = { x: 0, y: edit.logo ? height * 0.107 : 0, w: width * 0.68, h: height * 0.37 }
  const spread = unit * w.pick(0.272, 0.258, 0.208)
  const step = 360 / result
  const turn = w.group({ parent: stage })
  const time = Math.min(1.14, ...beats.map(b => (b.to - b.from) * 0.77))
  for (const [i, beat] of beats.slice(0, result + 1).entries()) {
    const { path, w: iw, h: ih, focus: [x, y, fw, fh] } = edit.media[edit.sources[i] - 1]
    const final = i === result
    const size = unit / Math.max(fw, fh)
    const offset = final ? 0 : -(i - 1) * step
    const orbit = w.group({ parent: final ? stage : turn, rz: offset, order: final ? -1 : i })
    const item = w.group({ parent: orbit, opacity: 0 })
    const image = { parent: item, image: path, w: iw, h: ih, x: (iw - fw) / 2 - x, y: (ih - fh) / 2 - y }
    w.shape({ ...image, y: image.y + fh * 0.042, blur: fh * 0.047, opacity: 0.23, duo: 1, duoA: edit.ink, duoB: edit.ink })
    w.shape(image)
    const large = size * w.pick(0.86, 0.88, final ? 0.625 : 0.76)
    const small = size * w.pick(0.61, 0.57, 0.49) * Math.sqrt(2 / result)
    const solo = { x: 0, scale: large, rz: -47 }
    const joined = { x: spread, scale: small, rz: -36 }
    const plate = { x: 0, scale: large, rz: 0 }
    if (still) {
      item.set({ opacity: 1, ...(final ? plate : i ? joined : solo) }, beat.from)
      if (!i) item.set({ ...joined, rz: -36 - step * 0.54 }, beats[1].from)
      item.set({ opacity: 0 }, final ? end : reveal)
      if (!final) turn.set({ rz: (i - 1) * step + 36 }, beat.from)
      continue
    }
    const at = beat.from - time * 0.41
    if (final) {
      const drift = ramp(reveal, end)
      item.set({ opacity: 1, scale: large * 0.14, rz: -115, rx: 37 }, at + time * 0.21)
        .to({ ...plate, rx: 0 }, { at: at + time * 0.21, time, front: 0.06, bounce: 0.09 })
        .add({ scale: t => large * 0.09 * drift(t), rz: t => 14 * drift(t) })
        .to({ x: width, y: height * 0.82, rz: 104, scale: large * 1.55 }, { at: end - time * 0.32, time, front: 0, bounce: 0 })
      turn.to({ rz: (i - 1) * step + w.pick(137, -30, -30) }, { at, time: time * 1.24, front: 0, bounce: 0 })
      continue
    }
    turn.to({ rz: (i - 1) * step + 23 }, { at, time, front: 0, bounce: 0 })
    const coast = ramp(beat.from, beat.to)
    turn.add({ rz: t => 25 * coast(t) })
    if (i) orbit.set({ rz: offset + step - 97 }, at).to({ rz: offset }, { at, time, front: 0, bounce: 0 })
    item.set({ opacity: 1, x: unit * (i ? 1.33 : 0.12), rz: -117, scale: large * 0.46, ry: 32 }, at)
      .to({ ...(i ? joined : solo), ry: 0 }, { at, time, front: 0.04, bounce: 0.12 })
    if (!i) item.to({ ...joined, rz: -36 - step * 0.54 }, { at: beats[1].from - time * 0.41, time, front: 0, bounce: 0.07 })
    item.to({ x: spread * 0.48 }, { at: reveal - time * 0.49, time: time * 0.46, front: 0, bounce: 0 })
      .to({ x: Math.hypot(width, height), scale: small * (i % 2 ? 1.84 : 0.61), rz: 72, ry: -25 },
        { at: reveal - time * 0.16, time: time * 1.2, front: 0, bounce: 0 })
      .set({ opacity: 0 }, reveal + time * 0.67)
  }
  return beats.map((_, i) => i > result ? title : copy)
}
