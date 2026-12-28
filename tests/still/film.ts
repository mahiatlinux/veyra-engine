import { film, ramp } from '../../engine/index.ts'

export default film({
  title: 'Still', duration: 1, fps: 60, seed: 'still', ground: '#dfeaf0',
  character: { arrive: 0.4, bounce: 0, front: 0.5, irregular: 0, mass: 0, phase: 1, ambient: 0 },
  fonts: {}, mode: 'continuous', density: 2,
  beats: [{ name: 'all', from: 0, to: 1, idea: '', words: '', focus: [], carries: [], hold: true }],
}, (w) => {
  w.shape({ id: 'floor', w: 9000, h: 5000, rx: 90, y: 300, z: -700, fill: '#5f7f9a', shade: '#20465a', catches: 0.5 })
  w.solid({ id: 'ball', geometry: { type: 'sphere', r: 140 }, x: -300, z: -500, casts: 1 })
  w.solid({ id: 'bar', geometry: { type: 'slab', w: 420, h: 90, depth: 60, radius: 40, bevel: 12 }, x: 260, z: 250, casts: 1 })
  w.camera.set({ rx: 13, aperture: 34, grain: 0 }, 0)
  w.camera.set({ bloom: 0.1, fringe: 1 }, 0).set({ bloom: 0 }, 0.1).set({ fringe: 0 }, 0.2)
  w.camera.add({ ry: (t) => 26 * ramp(0.5, 1)(t) - 13 * ramp(0, 0.1)(t) })
})
