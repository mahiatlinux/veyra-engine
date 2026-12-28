import { film } from '../../engine/index.ts'
import { mark } from '../../engine/mark.ts'
import { accent, lift } from '../../engine/motion/signals.ts'
import original from '../riffle/film.ts'

export default film(original.header, (w, cast, takes) => {
  original.build(w, cast, takes)
  const [width, height] = w.frame
  const actor = (id: string) => w.actors.find(a => a.id === id)!
  const turns = [1.59, 3.73, 5.51, 8.24, 11.19, 12.99, 13.55]
  const rush = (t: number) => Math.max(...turns.map(at => lift(t, at, 0.34)))
  const follow = (t: number) => lift(t, 9.33, 0.71) - lift(t, 10.45, 0.66)
  w.camera.add({
    shutter: t => 0.09 + 0.47 * rush(t),
    zoom: t => 0.057 * rush(t) + 0.033 * lift(t, 6.98, 1.29) + 0.056 * lift(t, 9.84, 1.21),
    rz: t => 2.5 * lift(t, 1.58, 0.37) - 2.1 * lift(t, 5.42, 0.51) + 1.9 * lift(t, 8.21, 0.47),
    x: t => -0.029 * width * follow(t),
    y: t => 0.035 * height * (lift(t, 3.65, 0.51) - lift(t, 8.22, 0.38)),
  })
  for (let i = 0; i < 4; i++) {
    const direction = i % 2 ? 1 : -1
    const lane = (t: number) => Math.sin(1.73 * t + 2.2 * i)
    actor('pearl' + i).add({
      z: t => 110 * lane(t) + 185 * direction * rush(t),
      x: t => width * 0.024 * lane(t),
      y: t => 49 * Math.cos(t * 1.73 + i) - 92 * direction * lift(t, 3.82, 0.57),
      lean: t => 0.29 * Math.cos(t * 1.97 + i) + 0.22 * direction * rush(t),
    })
  }
  const opener = actor('opener')
  opener.add({ ry: t => -9 * lift(t, 0, 0.74), y: t => -28 * lift(t, 0.87, 0.76), blur: t => 11 * lift(t, 1.59, 0.21) })
  const chat = actor('query').parent!.parent!
  chat.add({
    ry: t => 4.8 * (lift(t, 1.99, 0.85) - lift(t, 3.2, 0.81)),
    rz: t => 1.1 * Math.sin(3.55 * t) * lift(t, 2.69, 1.28),
    y: t => -31 * lift(t, 3.09, 0.93),
    z: t => 85 * lift(t, 2.87, 0.93),
    blur: t => 3 * lift(t, 1.64, 0.21) + 3.7 * lift(t, 5.12, 0.23),
  })
  const reply = actor('grazie')
  mark(w, reply, {
    from: [-384, 242], to: [384, 191], bend: 14, width: 13, color: '#2f7bf6',
    draw: { at: 4.31, time: 0.47, front: 0.05, bounce: 0 },
    erase: { at: 4.98, time: 0.32, front: 0.16, bounce: 0 },
  })
  reply.add({ rz: t => -2.8 * lift(t, 4.24, 0.69), y: t => -28 * lift(t, 4.62, 0.72) })
  actor('runs').add({ x: t => -width * 0.024 * lift(t, 6.48, 0.97) })
  actor('phone').add({ x: t => width * 0.02 * lift(t, 6.68, 0.75) })
  accent(actor('local'), { at: 8.29, span: 0.26, by: { blur: 12 } })
  actor('dial').add({ blur: t => 12 * lift(t, 8.21, 0.21) + 12 * lift(t, 11.23, 0.18) })
  actor('private').add({ y: t => -9 * lift(t, 12.26, 0.54) })
  accent(actor('name').parent!, { at: 13.86, span: 0.83, by: { z: 68 } })
})
