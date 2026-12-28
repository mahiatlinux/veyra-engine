import { ramp } from './motion/signals.ts'
import type { Signal } from './motion/track.ts'
import type { Actor, World } from './world.ts'

type Wipe = {
  progress: Signal
  angle: number | Signal
  profile: readonly number[]
  relief?: Signal
  parent?: Actor
}

const unit = ramp(0, 1)

export function wipe(w: World, { progress, angle, profile, relief = () => 1, parent }: Wipe) {
  const lead = [...profile]
  if (lead.length < 2 || !lead.every(Number.isFinite)) throw new Error('a wipe needs at least two finite displacements')
  const [width, height] = w.frame
  const high = Math.max(0, ...lead)
  const low = Math.min(0, ...lead)
  const last = lead.length - 1

  let edge: { t: number; x: number; y: number; span: number; offset: number; depth: number; amount: number }
  function sample(t: number) {
    if (edge && edge.t === t && !w.drafting) return edge
    const radians = (typeof angle === 'number' ? angle : angle(t)) * Math.PI / 180
    const motion = progress(t)
    const depth = relief(t)
    if (!Number.isFinite(radians) || !Number.isFinite(motion) || !Number.isFinite(depth) || depth < 0 || depth > 1)
      throw new Error(`wipe at ${t}s needs finite motion, angle and relief from 0 to 1`)
    const amount = unit(motion)
    const x = Math.cos(radians)
    const y = Math.sin(radians)
    const travel = width * Math.abs(x) + height * Math.abs(y)
    const span = width * Math.abs(y) + height * Math.abs(x)
    const offset = amount * (travel + high - low) - travel / 2 - high
    edge = { t, x, y, span, offset, depth, amount }
    return edge
  }

  function distance(t: number, x: number, y: number) {
    const e = w.within(layer.clock, t, sample)
    const u = unit(0.5 + (y * e.x - x * e.y) / e.span) * last
    const i = Math.min(last - 1, Math.floor(u))
    const shift = lead[i] + (lead[i + 1] - lead[i]) * (u - i)
    return e.offset + shift * e.depth - (x * e.x + y * e.y)
  }

  function phase(t: number, x: number, y: number, before: number, after: number) {
    const length = before + after
    if (!Number.isFinite(length) || before < 0 || after < 0 || length === 0)
      throw new Error('wipe pickup and follow-through need a positive combined width')
    return unit((distance(t, x, y) + before) / length)
  }

  const treat = `
const float profile[${lead.length}] = float[](${lead.map(v => v.toExponential()).join(',')});
vec4 treat(vec4 color, vec2 uv, float t) {
  if (edgeAmount >= 1.) return color;
  vec2 p = (uv - .5) * vec2(${width}., ${height}.);
  vec2 axis = vec2(edgeX, edgeY);
  float u = clamp(.5 + dot(p, vec2(-axis.y, axis.x)) / edgeSpan, 0., 1.) * ${last}.;
  int i = min(int(u), ${last - 1});
  float shift = mix(profile[i], profile[i + 1], u - float(i));
  float d = edgeOffset + shift * edgeDepth - dot(p, axis);
  return color * clamp(.5 + edgeSide * d / max(fwidth(d), .0001), 0., 1.);
}`
  function mask(side: number) {
    const uniforms = { edgeX: 0, edgeY: 0, edgeSpan: 0, edgeOffset: 0, edgeDepth: 0, edgeAmount: 0, edgeSide: side }
    const face = w.group({ parent, treat, uniforms })
    const amount = (t: number) => side === 1 ? sample(t).amount : 1 - sample(t).amount
    face.add({
      edgeX: t => sample(t).x, edgeY: t => sample(t).y, edgeSpan: t => sample(t).span,
      edgeOffset: t => sample(t).offset, edgeDepth: t => sample(t).depth, edgeAmount: amount,
    })
    return face.add({ opacity: t => amount(t) > 0 ? 1 : 0 }, 1, 'mul')
  }
  const layer = mask(1)
  let reverse: typeof layer
  return {
    layer, distance, phase,
    get opposite() {
      if (!reverse) reverse = mask(-1)
      return reverse
    },
  }
}
