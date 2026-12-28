import { anisotropy, makeTarget, Program, type GL, type Target } from './gl.ts'
import { GlyphSheets, TIGHT, WIDE } from './glyphs.ts'
import { SolidRoom } from './solids.ts'
import * as S from './shaders.ts'
import { apply, invert, multiply, type Mat, type Vec3 } from '../motion/matrix.ts'
import { CAMERA_FAR, CAMERA_NEAR, Cluster, Shape, Solid, Text, type Actor, type Blend, type Camera, type Part, type World } from '../world.ts'
import type { Rgba } from '../motion/color.ts'

const MODES: Record<Blend, number> = { normal: 0, add: 1, multiply: 2, screen: 3, difference: 4, exclusion: 5, overlay: 6 }
const CORNERS = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])
const CELL = 21
const HAZE_TEXELS = 12
const SHADOWS = [[0.1, 0.22, 0.2, 1], [0.45, 0.8, 0.15, 0.96], [1.15, 2.3, 0.13, 0.9]] as const
const SPREAD = [1, 2, 3, 4].map((k) => 1.1673039782614187 ** -k)

export type Picture = { tex: WebGLTexture; w: number; h: number }
type Pass = { alpha: number; blur: number; target: Target; haze: (x: number, y: number, z: number) => number }
type Matte = { target: Target; mode: 'alpha' | 'luma' | 'inverse' }
const CLEAR = () => 0
const FLATTEN = 0.999

function cropPicture(gl: GL, source: Picture, [x, y, width, height]: NonNullable<Shape['region']>): Picture {
  const left = Math.floor(x), top = Math.floor(y)
  const w = Math.ceil(x + width) - left, h = Math.ceil(y + height) - top
  if (w === source.w && h === source.h) return source
  const { tex, fb } = makeTarget(gl, w, h, 'byte', true)
  gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, source.tex, 0)
  gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, left, top, w, h)
  gl.deleteFramebuffer(fb)
  gl.generateMipmap(gl.TEXTURE_2D)
  anisotropy(gl, gl.TEXTURE_2D)
  return { tex, w, h }
}

export class Compositor {
  readonly gl: GL
  readonly world: World
  camera: Camera
  readonly width: number
  readonly height: number
  private readonly scale: number
  private readonly sheets: GlyphSheets
  private readonly programs = new Map<string, Program>()
  private readonly linked = new Map<string, Program>()
  private readonly readsBack = new Set<Shape>()
  private readonly pool: Target[] = []
  private readonly faces = new Map<string, Target>()
  private readonly stage: Target
  private readonly gathered: Target
  private readonly graded: Target
  private readonly packed: Target
  private readonly backdrop: Target
  private readonly cells: WebGLBuffer
  private readonly corners: WebGLBuffer
  private readonly pictures: Map<string, Picture>
  private readonly regions = new Map<Shape, Picture>()
  private readonly solids: SolidRoom | null
  private readonly cuts: number[]
  private view: Mat = new Float64Array(16)
  private lens: [number, number, number, number] = [0, 1, 1, 0]
  private light: Vec3 = [0, 0, 1]
  private bend: { by: Mat; silhouette: boolean } | null = null
  private t = 0
  private frameTime = 0

  constructor(gl: GL, world: World, scale: number, pictures: Map<string, Picture>, solids: SolidRoom | null, cuts: number[] = []) {
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('this GPU cannot render to float targets')
    gl.getExtension('OES_texture_float_linear')
    this.gl = gl
    this.world = world
    this.cuts = cuts
    const crops = new Map<string, Picture>()
    for (const a of world.actors) {
      if (!(a instanceof Shape)) continue
      if (a.shader !== null && /\bback\(/.test(a.shader)) this.readsBack.add(a)
      if (a.region) {
        const [x, y, width, height] = a.region
        const pic = pictures.get(a.image!)
        if (!pic) throw new Error(`${a.id}: image "${a.image}" was not loaded`)
        if (x + width > pic.w || y + height > pic.h)
          throw new Error(`${a.id}: region ${a.region} is outside ${a.image} (${pic.w} x ${pic.h})`)
        const key = `${a.image}|${a.region}`
        let crop = crops.get(key)
        if (!crop) {
          crop = cropPicture(gl, pic, a.region)
          crops.set(key, crop)
        }
        this.regions.set(a, crop)
      }
    }
    this.camera = world.camera
    this.scale = scale
    this.width = gl.canvas.width
    this.height = gl.canvas.height
    this.pictures = pictures
    this.solids = solids
    this.sheets = new GlyphSheets(gl)
    this.stage = makeTarget(gl, this.width, this.height, 'half', false)
    this.gathered = makeTarget(gl, this.width, this.height, 'half', true)
    this.graded = makeTarget(gl, this.width, this.height, 'byte', false)
    this.packed = makeTarget(gl, this.width / 4, this.height * 1.5, 'byte', false)
    this.backdrop = makeTarget(gl, this.width, this.height, 'half', true)
    const corners = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, corners)
    gl.bufferData(gl.ARRAY_BUFFER, CORNERS, gl.STATIC_DRAW)
    this.cells = gl.createBuffer()
    this.corners = corners
  }

  private program(key: string, make: () => [string, string], label: string): Program {
    let p = this.programs.get(key)
    if (!p) {
      const source = make()
      const signature = JSON.stringify(source)
      p = this.linked.get(signature)
      if (!p) {
        p = new Program(this.gl, ...source, label)
        this.linked.set(signature, p)
      }
      this.programs.set(key, p)
    }
    this.gl.useProgram(p.handle)
    return p
  }

  private prepare(): void {
    const { gl } = this
    if (this.solids) this.solids.release()
    gl.bindVertexArray(null)
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.CULL_FACE)
    gl.disable(gl.SCISSOR_TEST)
    gl.disable(gl.STENCIL_TEST)
    gl.enable(gl.BLEND)
    gl.blendEquation(gl.FUNC_ADD)
    gl.colorMask(true, true, true, true)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.corners)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.vertexAttribDivisor(0, 0)
    for (let i = 1; i < 8; i++) gl.disableVertexAttribArray(i)
  }

  private use(target: Target): void {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, target.fb)
    this.gl.viewport(0, 0, target.w, target.h)
  }

  private texture(p: Program, name: string, unit: number, tex: WebGLTexture): void {
    this.gl.activeTexture(this.gl.TEXTURE0 + unit)
    this.gl.bindTexture(this.gl.TEXTURE_2D, tex)
    this.gl.uniform1i(p.at(name), unit)
  }

  private mixWith(mode: Blend): void {
    const { gl } = this
    if (mode === 'add') gl.blendFunc(gl.ONE, gl.ONE)
    else if (mode === 'screen') gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR)
    else if (mode === 'multiply') gl.blendFunc(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA)
    else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  }

  private look(t: number, sample: [number, number], lamp: [number, number], within: [number, number], samples: number): void {
    const cam = this.camera
    const n = (k: string) => cam.num(k, t)
    const [fw, fh] = this.world.frame
    const distance = cam.distance(t)
    const focal = distance * n('zoom')
    const aperture = n('aperture')
    const focus = Math.max(1, distance - n('focus'))
    const camera = cam.matrix(t)
    const eye = invert(camera)
    const [lx, ly] = [sample[0] * aperture, sample[1] * aperture]
    const lensShift = new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, -lx / focus, -ly / focus, 1, 0, -lx, -ly, 0, 1])
    const projection = new Float64Array([
      (2 * focal) / fw, 0, 0, 0,
      0, (2 * focal) / fh, 0, 0,
      0, 0, -(CAMERA_FAR + CAMERA_NEAR) / (CAMERA_FAR - CAMERA_NEAR), -1,
      0, 0, (-2 * CAMERA_FAR * CAMERA_NEAR) / (CAMERA_FAR - CAMERA_NEAR), 0,
    ])
    this.view = multiply(projection, multiply(lensShift, eye))
    this.lens = [aperture, focal * this.scale, focus, samples === 1 ? 1 : 1.15 / Math.sqrt(samples)]
    const { key } = this.world.lighting
    const height = Math.hypot(key.x, key.y, key.z)
    const across = Math.hypot(key.x, key.z)
    const [ux, uz] = across > 1e-6 ? [key.z / across, -key.x / across] : [1, 0]
    const [p, q] = [lamp[0] * key.spread, lamp[1] * key.spread]
    this.light = [key.x + ux * p + (key.y * uz * q) / height, key.y + ((key.z * ux - key.x * uz) * q) / height, key.z + uz * p - (key.y * ux * q) / height]
    if (this.solids) {
      lensShift[9] = -lensShift[9]
      lensShift[13] = -lensShift[13]
      projection[8] = within[0] / this.width
      projection[9] = within[1] / this.height
      this.solids.look(camera, multiply(projection, lensShift), this.light)
    }
  }

  private placeUniforms(p: Program, model: Mat): void {
    const { gl } = this
    gl.uniformMatrix4fv(p.at('uView'), false, new Float32Array(this.view))
    gl.uniformMatrix4fv(p.at('uModel'), false, new Float32Array(model))
    gl.uniform4f(p.at('uLens'), ...this.lens)
    gl.uniform2f(p.at('uFrame'), this.width, this.height)
  }

  private clipUniforms(p: Program, a: Actor): void {
    const { gl, t } = this
    const chain: Actor[] = []
    for (let k: Actor | null = a; k && k.num('free', t) === 0; k = k.parent) if (k.clip) chain.push(k.clip)
    if (chain.length > S.MAX_CLIPS) throw new Error(`${a.id} sits inside ${chain.length} clips; the limit is ${S.MAX_CLIPS}`)
    gl.uniform1i(p.at('uClips'), chain.length)
    chain.forEach((c, i) => {
      const [w, h] = c.size(t)
      gl.uniformMatrix4fv(p.at(`uClipInv[${i}]`), false, new Float32Array(invert(c.matrix(t))))
      gl.uniform4f(p.at(`uClipBox[${i}]`), w / 2, h / 2, (0.5 - c.num('ax', t)) * w, (0.5 - c.num('ay', t)) * h)
      gl.uniform1f(p.at(`uClipRadius[${i}]`), c instanceof Shape ? c.num('radius', t) : 0)
    })
  }

  private shine(a: Actor, m: Mat): number {
    const lit = a.num('lit', this.t)
    if (lit === 0) return 1
    const { key, ambient } = this.world.lighting
    const normal = surfaceNormal(m)
    const eye = invert(this.camera.matrix(this.t))
    const facing = apply(eye, normal[0], normal[1], normal[2])[2] - eye[14] < 0 ? -1 : 1
    const far = Math.hypot(key.x, key.y, key.z)
    const fall = (facing * (normal[0] * key.x + normal[1] * key.y + normal[2] * key.z)) / (Math.hypot(...normal) * far)
    const lamp = (cos: number) => ambient + (1 - ambient) * Math.max(0, cos)
    return 1 + (lamp(fall) / lamp(key.z / far) - 1) * lit
  }

  private snapshot(from: Target, mips: boolean): void {
    const { gl } = this
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.fb)
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.backdrop.fb)
    gl.blitFramebuffer(0, 0, this.width, this.height, 0, 0, this.width, this.height, gl.COLOR_BUFFER_BIT, gl.NEAREST)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.backdrop.tex)
    if (mips) gl.generateMipmap(gl.TEXTURE_2D)
    this.use(from)
  }

  private outside(model: Mat, x0: number, y0: number, x1: number, y1: number): boolean {
    const m = multiply(this.view, model)
    const c = [apply(m, x0, y0, 0), apply(m, x1, y0, 0), apply(m, x1, y1, 0), apply(m, x0, y1, 0)]
    return (
      c.every((p) => p[3] < CAMERA_NEAR) || c.every((p) => p[3] > CAMERA_FAR) ||
      c.every((p) => p[0] < -p[3]) || c.every((p) => p[0] > p[3]) ||
      c.every((p) => p[1] < -p[3]) || c.every((p) => p[1] > p[3])
    )
  }

  private drawShape(a: Shape, model: Mat, pass: Pass): void {
    const { gl, t } = this
    const n = (k: string) => a.num(k, t)
    const poly = a.contours.length > 0
    const mode = MODES[a.blend]
    const needsBack = mode >= 4 || this.readsBack.has(a)
    const picture = a.region ? this.regions.get(a) : a.image ? this.pictures.get(a.take ? `${a.image}#${a.shot(this.frameTime)}` : a.image) : null
    if (a.image && !picture) throw new Error(`${a.id}: image "${a.image}" was not loaded`)
    const [w, h] = [n('w'), n('h')]
    if (w <= 0 || h <= 0) return
    const [ox, oy] = [(0.5 - n('ax')) * w, (0.5 - n('ay')) * h]
    const scale = Math.hypot(model[0], model[1], model[2])
    const blur = Math.hypot(pass.blur, pass.haze(model[12], model[13], model[14])) / scale
    const strokeWidth = n('strokeWidth')
    let box = [ox - w / 2, oy - h / 2, ox + w / 2, oy + h / 2]
    let points: Float32Array | null = null
    let counts: number[] = []
    if (poly) {
      const flat = this.pointsOf(a, t)
      points = flat.points
      counts = flat.counts
      if (points.length < 4) return
      const xs = points.filter((_, i) => i % 2 === 0)
      const ys = points.filter((_, i) => i % 2 === 1)
      box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
    }
    const reach = blur * 2 + (poly ? n('radius') + strokeWidth : 0) + 4 / scale + this.lens[0] * 0.1
    const elev = n('elev')
    const shade = a.col('shade', t)
    const lit = this.shine(a, model)
    const layers = elev > 0 && shade[3] > 0
      ? SHADOWS.map(([dy, soft, alpha, grow]) => ({ dy: dy * elev, blur: Math.hypot(soft * elev, blur), alpha: alpha * shade[3], spread: -(1 - grow) * elev, shadow: true }))
      : []
    layers.push({ dy: 0, blur, alpha: 1, spread: 0, shadow: false })
    for (const l of layers) {
      const grow = reach + l.blur * 2
      if (this.outside(model, box[0] - grow, box[1] + l.dy - grow, box[2] + grow, box[3] + l.dy + grow)) continue
      const back = !l.shadow && needsBack
      const paint = l.shadow ? null : a.shader
      if (back) this.snapshot(pass.target, paint !== null)
      const key = `shape|${poly}|${a.image !== null}|${back}|${paint ? a.id : ''}`
      const p = this.program(key, () => [S.SHAPE_VERTEX, S.shapeFragment({ poly, image: a.image !== null, back, paint, uniforms: paint ? a.uniforms : [] })], a.id)
      let m = model
      if (l.dy !== 0) {
        m = model.slice()
        for (let r = 0; r < 3; r++) m[12 + r] += model[4 + r] * l.dy
      }
      this.placeUniforms(p, m)
      this.clipUniforms(p, a)
      this.mixWith(l.shadow ? 'normal' : a.blend)
      gl.uniform4f(p.at('uQuad'), box[0] - grow, box[1] - grow, box[2] + grow, box[3] + grow)
      gl.uniform4f(p.at('uBox'), poly ? (box[0] + box[2]) / 2 : ox, poly ? (box[1] + box[3]) / 2 : oy, poly ? (box[2] - box[0]) / 2 : w / 2, poly ? (box[3] - box[1]) / 2 : h / 2)
      const r = n('radius')
      gl.uniform4f(p.at('uRadii'), ...(poly ? [r, r, r, r] : a.corners.map((c) => c * r)) as [number, number, number, number])
      gl.uniform1f(p.at('uSmooth'), n('smooth'))
      gl.uniform4f(p.at('uShade'), shade[0], shade[1], shade[2], l.shadow ? 1 : 0)
      gl.uniform4f(p.at('uFill'), ...a.col('fill', t))
      gl.uniform4f(p.at('uFill2'), ...a.col('fill2', t))
      gl.uniform4f(p.at('uStroke'), ...a.col('stroke', t))
      gl.uniform4f(p.at('uGrad'), (n('gradAngle') * Math.PI) / 180, n('gradFrom'), n('gradTo'), n('gradMix'))
      gl.uniform1f(p.at('uRound'), n('gradRound'))
      gl.uniform1f(p.at('uStrokeWidth'), strokeWidth)
      gl.uniform1f(p.at('uBlur'), l.blur)
      gl.uniform1f(p.at('uSpread'), l.spread)
      gl.uniform1f(p.at('uAlpha'), pass.alpha * l.alpha)
      gl.uniform1f(p.at('uLit'), l.shadow ? 1 : lit)
      gl.uniform1f(p.at('uTime'), t)
      gl.uniform1i(p.at('uMode'), l.shadow ? 0 : mode)
      if (points) {
        gl.uniform2fv(p.at('uPoints'), points)
        const eight = Array.from({ length: 8 }, (_, i) => counts[i] ?? 0)
        gl.uniform4i(p.at('uCounts'), eight[0], eight[1], eight[2], eight[3])
        gl.uniform4i(p.at('uCounts2'), eight[4], eight[5], eight[6], eight[7])
        gl.uniform1i(p.at('uOpen'), a.contours[0].open ? 1 : 0)
      }
      if (picture) this.imageUniforms(p, a, picture, w, h)
      if (paint) for (const u of a.uniforms) gl.uniform1f(p.at(u), n(u))
      if (back) this.texture(p, 'uBack', 2, this.backdrop.tex)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
  }

  private imageUniforms(p: Program, a: Shape, pic: Picture, w: number, h: number): void {
    const { gl, t } = this
    const n = (k: string) => a.num(k, t)
    this.texture(p, 'uImage', 1, pic.tex)
    let x = 0, y = 0, width = pic.w, height = pic.h
    if (a.region) {
      [x, y, width, height] = a.region
      x -= Math.floor(x)
      y -= Math.floor(y)
    }
    const insetX = Math.min(1, width) / 2, insetY = Math.min(1, height) / 2
    gl.uniform4f(p.at('uBounds'), (x + insetX) / pic.w, (y + insetY) / pic.h, (x + width - insetX) / pic.w, (y + height - insetY) / pic.h)
    if (a.take) gl.uniform4f(p.at('uCrop'), (n('cropX') - w / 2) / a.take.w, (n('cropY') - h / 2) / a.take.h, w / a.take.w, h / a.take.h)
    else {
      const cover = a.imageScale(t, w, h, pic)
      const cw = w / cover, ch = h / cover
      gl.uniform4f(p.at('uCrop'), (x + n('imgX') * (width - cw)) / pic.w, (y + n('imgY') * (height - ch)) / pic.h, cw / pic.w, ch / pic.h)
    }
    gl.uniform2f(p.at('uImageSize'), pic.w, pic.h)
    gl.uniform1f(p.at('uImageMix'), n('img'))
    gl.uniform4f(p.at('uTone'), n('gray'), n('contrast'), n('bright'), n('invert'))
    gl.uniform4f(p.at('uDuo'), n('duo'), n('mosaic'), 0, 0)
    gl.uniform3f(p.at('uDuoA'), ...a.col('duoA', t).slice(0, 3) as [number, number, number])
    gl.uniform3f(p.at('uDuoB'), ...a.col('duoB', t).slice(0, 3) as [number, number, number])
  }

  private pointsOf(a: Shape, t: number): { points: Float32Array; counts: number[] } {
    const total = a.contours.reduce((s, c) => s + c.count, 0)
    const points = new Float32Array(total * 2)
    for (let i = 0; i < total; i++) {
      points[i * 2] = a.num(`p${i}x`, t)
      points[i * 2 + 1] = a.num(`p${i}y`, t)
    }
    const counts = a.contours.map((c) => c.count)
    const [from, to] = [a.num('trimFrom', t), a.num('trimTo', t)]
    if (!a.contours[0].open || (from <= 0 && to >= 1)) return { points, counts }
    const lengths = [0]
    for (let i = 1; i < total; i++) lengths.push(lengths[i - 1] + Math.hypot(points[i * 2] - points[i * 2 - 2], points[i * 2 + 1] - points[i * 2 - 1]))
    const at = (k: number): [number, number] => {
      const want = Math.min(1, Math.max(0, k)) * lengths[total - 1]
      let i = 1
      while (i < total - 1 && lengths[i] < want) i++
      const f = (want - lengths[i - 1]) / Math.max(1e-9, lengths[i] - lengths[i - 1])
      return [points[i * 2 - 2] + (points[i * 2] - points[i * 2 - 2]) * f, points[i * 2 - 1] + (points[i * 2 + 1] - points[i * 2 - 1]) * f]
    }
    if (to <= from) return { points: new Float32Array(0), counts: [0] }
    const kept = [...at(from)]
    for (let i = 0; i < total; i++) {
      const u = lengths[i] / lengths[total - 1]
      if (u > from && u < to) kept.push(points[i * 2], points[i * 2 + 1])
    }
    kept.push(...at(to))
    return { points: new Float32Array(kept), counts: [kept.length / 2] }
  }

  private drawText(a: Text, model: Mat, pass: Pass): void {
    const { gl, t } = this
    const layout = a.layout(t)
    const typed = a.num('typed', t)
    const px = a.fontSize
    const base = a.axesAt(t)
    const color = a.col('color', t)
    const scale = Math.hypot(model[0], model[1], model[2])
    const away = Math.max(CAMERA_NEAR, multiply(this.view, model)[15])
    const haze = (this.lens[0] * this.lens[1] * Math.abs(away - this.lens[2])) / (away * this.lens[2])
    const onScreen = ((scale * this.lens[1]) / away) * Math.min(1, HAZE_TEXELS / Math.max(1e-6, haze))
    const piled = a.cells.some((cell) => cell.moved('loose') && cell.num('loose', t) !== 0)
    const letters: { depth: number; tier: number; data: number[] }[] = []
    for (const g of layout.glyphs) {
      if (g.index >= typed || g.char === ' ') continue
      const cell = a.cells[g.index]
      if (!cell) throw new Error(`${a.id} shows ${layout.glyphs.length} characters but was given ${a.cells.length} slots`)
      const n = (k: string) => cell.num(k, t)
      const alpha = n('opacity')
      const s = n('scale')
      if (alpha <= 0.002 || s === 0) continue
      const c = cell.moved('color') ? cell.col('color', t) : color
      const axes = a.cellAxes(g.index, t, base)
      const grow = Math.max(s * Math.abs(n('sx')), s * Math.abs(n('sy')))
      const m = cell.local(t, a.spot(g, t, layout))
      for (let k = 0; k < 8; k++) m[k] *= px
      const whole = multiply(model, m)
      const reach = 1 + WIDE + g.advance
      if (this.outside(whole, -reach, -reach, reach, reach)) continue
      const soft = Math.hypot(n('blur'), pass.blur / scale, pass.haze(whole[12], whole[13], whole[14]) / scale)
      const tile = this.sheets.tile(a.face, g.gid, axes, px * onScreen * Math.min(4, Math.max(0.25, grow)), soft > px * 0.07 ? WIDE : TIGHT, a.outline)
      if (!tile) continue
      const shine = this.shine(a, whole)
      const adv = g.advance / 2
      const cap = a.face.capHeight / 2
      letters.push({
        depth: piled ? -apply(this.view, whole[12], whole[13], whole[14])[3] : 0, tier: tile.tier,
        data: [m[0], m[1], m[2], tile.layer, m[4], m[5], m[6], 0, m[12], m[13], m[14], 0, tile.x - adv, tile.y + cap, tile.span, 0, c[0] * shine, c[1] * shine, c[2] * shine, c[3] * alpha, Math.min(soft / px / Math.max(0.01, grow), WIDE * 0.5)],
      })
    }
    if (letters.length === 0) return
    if (piled) letters.sort((p, q) => p.depth - q.depth)
    const runs: { tier: number; list: number[] }[] = []
    for (const { tier, data } of letters) {
      const run = piled ? (runs.at(-1)?.tier === tier ? runs.at(-1) : undefined) : runs.find((r) => r.tier === tier)
      if (run) run.list.push(...data)
      else runs.push({ tier, list: data })
    }
    const mode = MODES[a.blend]
    if (mode >= 4) this.snapshot(pass.target, false)
    const p = this.program('glyph', () => [S.GLYPH_VERTEX, S.GLYPH_FRAGMENT], a.id)
    this.placeUniforms(p, model)
    this.clipUniforms(p, a)
    this.mixWith(a.blend)
    gl.uniform1f(p.at('uAlpha'), pass.alpha)
    gl.uniform1i(p.at('uMode'), mode)
    this.texture(p, 'uBack', 2, this.backdrop.tex)
    gl.uniform1i(p.at('uTiles'), 3)
    const names = [['iU', 4], ['iV', 4], ['iO', 4], ['iRect', 4], ['iColor', 4], ['iSoft', 1]] as const
    const spots = names.map(([name]) => gl.getAttribLocation(p.handle, name))
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cells)
    let offset = 0
    names.forEach(([, size], i) => {
      gl.enableVertexAttribArray(spots[i])
      gl.vertexAttribPointer(spots[i], size, gl.FLOAT, false, CELL * 4, offset)
      gl.vertexAttribDivisor(spots[i], 1)
      offset += size * 4
    })
    for (const { tier, list } of runs) {
      this.sheets.bind(tier, 3)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STREAM_DRAW)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, list.length / CELL)
    }
    for (const s of spots) {
      gl.vertexAttribDivisor(s, 0)
      gl.disableVertexAttribArray(s)
    }
  }

  private drawLayer(source: WebGLTexture, a: Actor, alpha: number, target: Target, matte: Matte | null, flip: boolean, treat: string | null, ink: Rgba | null = null): void {
    const { gl, t } = this
    const mode = MODES[a.blend]
    if (mode >= 4) this.snapshot(target, false)
    this.use(target)
    const p = this.program(`layer|${treat ? a.id : ''}`, () => [S.FULL_VERTEX, S.layerFragment(treat, treat ? a.uniforms : [])], a.id)
    this.mixWith(a.blend)
    this.texture(p, 'uSource', 1, source)
    this.texture(p, 'uBack', 2, this.backdrop.tex)
    this.texture(p, 'uMatte', 4, (matte?.target ?? this.graded).tex)
    gl.uniform1i(p.at('uMatteMode'), matte ? { alpha: 1, luma: 2, inverse: 3 }[matte.mode] : 0)
    gl.uniform4f(p.at('uInk'), ...(ink ?? [0, 0, 0, 0]))
    gl.uniform1f(p.at('uAlpha'), alpha)
    gl.uniform1f(p.at('uFlip'), flip ? 1 : 0)
    gl.uniform1f(p.at('uTime'), t)
    gl.uniform1i(p.at('uMode'), mode)
    gl.uniform2f(p.at('uFrame'), this.width, this.height)
    if (treat) for (const u of a.uniforms) gl.uniform1f(p.at(u), a.num(u, t))
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  private borrow(): Target {
    const target = this.pool.pop() ?? makeTarget(this.gl, this.width, this.height, 'half', false)
    this.use(target)
    this.gl.clearColor(0, 0, 0, 0)
    this.gl.clear(this.gl.COLOR_BUFFER_BIT)
    return target
  }

  private flow(a: Cluster, model: Mat, scale: number): number {
    const melt = a.num('melt', this.t)
    if (melt <= 0) return 0
    const depth = apply(this.view, model[12], model[13], model[14])[3]
    const reach = (melt / 2) * scale * (this.lens[1] / Math.max(CAMERA_NEAR, depth))
    return reach < 0.5 ? 0 : reach
  }

  private melt(layer: Target, reach: number): void {
    const { gl } = this
    const across = this.borrow()
    const step = reach / 8
    this.snapshot(layer, true)
    gl.disable(gl.BLEND)
    for (const [from, to, set] of [[this.backdrop, across, 0], [across, layer, 1]] as const) {
      this.use(to)
      const p = this.program('melt', () => [S.FULL_VERTEX, S.MELT_FRAGMENT], 'melt')
      this.texture(p, 'uSource', 1, from.tex)
      gl.uniform2f(p.at('uStep'), set ? 0 : step / this.width, set ? step / this.height : 0)
      gl.uniform1f(p.at('uLevel'), set ? 0 : Math.max(0, Math.log2(step)))
      gl.uniform1i(p.at('uSet'), set)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
    gl.enable(gl.BLEND)
    this.pool.push(across)
  }

  private drawActor(a: Actor, outer: Pass): void {
    const { t } = this
    const alpha = a.num('opacity', t)
    if (alpha <= 0.002 || a.num('scale', t) === 0 || a.num('sx', t) === 0 || a.num('sy', t) === 0) return
    const model = a.matrix(t)
    const scale = Math.hypot(model[0], model[1], model[2])
    const blur = Math.hypot(outer.blur, a.num('blur', t) * scale)
    const flow = a instanceof Cluster ? this.flow(a, model, scale) : 0
    if (!a.isolate && flow === 0) {
      this.drawSelf(a, model, { alpha: alpha * outer.alpha, blur, target: outer.target, haze: outer.haze })
      return
    }
    const own = this.borrow()
    this.drawSelf(a, model, { alpha: 1, blur, target: own, haze: outer.haze })
    if (flow > 0) this.melt(own, flow)
    let matte: Target | null = null
    if (a.matte) {
      matte = this.borrow()
      this.drawActor(a.matte, { alpha: 1, blur: 0, target: matte, haze: CLEAR })
    }
    this.drawLayer(own.tex, a, alpha * outer.alpha, outer.target, matte && { target: matte, mode: a.matteMode }, false, a.treat)
    this.pool.push(own)
    if (matte) this.pool.push(matte)
  }

  private drawSelf(a: Actor, model: Mat, pass: Pass): void {
    this.use(pass.target)
    if (a instanceof Shape) {
      this.drawShape(a, model, pass)
      if (!this.bend && (a.num('catches', this.t) > 0 || a.num('mirrors', this.t) > 0)) this.drawFall(a, model, pass)
    }
    else if (a instanceof Text) this.drawText(a, model, pass)
    else if (a instanceof Solid) this.drawSolids([a], pass)
    const inside = (c: Actor) => c.num('free', this.t) === 0 && !(a instanceof Solid && c instanceof Solid)
    for (const c of this.ordered(a.children.filter(inside))) this.drawActor(c, pass)
  }

  private drawSolids(pile: Solid[], pass: Pass): void {
    for (const a of pile)
      for (const f of [a.front, a.back]) if (f !== null && typeof f !== 'string') this.paintFace(f)
    this.solids!.surround(this.camera.col('ground', this.t))
    const tex = this.solids!.draw(pile, this.t, this.bend && this.bend.by, this.bend !== null && this.bend.silhouette)
    this.prepare()
    this.drawLayer(tex, pile[0], pass.alpha, pass.target, null, true, null)
  }

  private drawFall(a: Shape, model: Mat, pass: Pass): void {
    const { t } = this
    const inner = new Set<Actor>([a])
    for (const p of a.family().parts) inner.add(p as Actor)
    for (let p = a.parent; p; p = p.parent) inner.add(p)
    const casts = (k: Actor): boolean => k.num('casts', t) > 0
    const under = (k: Actor): boolean => k.parent !== null && k.num('free', t) === 0 && (casts(k.parent) || under(k.parent))
    const casters = this.ordered(this.world.actors.filter((k) => casts(k) && !inner.has(k) && !under(k)))
    if (casters.length === 0) return
    const away = surfaceNormal(model)
    const size = Math.hypot(...away)
    const eye = apply(this.camera.matrix(t), 0, 0, 0)
    const foot = [model[12], model[13], model[14]]
    const side = Math.sign(away.reduce((s, v, k) => s + v * (eye[k] - foot[k]), 0))
    const [nx, ny, nz] = away.map((v) => (v / size) * side)
    const level = nx * foot[0] + ny * foot[1] + nz * foot[2]
    const height = (x: number, y: number, z: number) => Math.max(0, nx * x + ny * y + nz * z - level)
    const along = (dx: number, dy: number, dz: number): Mat =>
      new Float64Array([1 - dx * nx, -dy * nx, -dz * nx, 0, -dx * ny, 1 - dy * ny, -dz * ny, 0, -dx * nz, -dy * nz, 1 - dz * nz, 0, dx * level, dy * level, dz * level, 1])
    const matte = this.borrow()
    this.drawShape(a, model, { alpha: 1, blur: 0, target: matte, haze: CLEAR })
    const [lx, ly, lz] = this.light
    const reach = nx * lx + ny * ly + nz * lz
    const distance = Math.hypot(lx, ly, lz)
    const soft = (this.world.lighting.key.spread / distance) * this.lens[3]
    const shade = a.col('shade', t)
    const falls = [
      { strength: a.num('mirrors', t), bend: along(2 * nx, 2 * ny, 2 * nz), ink: null, haze: (x: number, y: number, z: number) => height(x, y, z) * 0.06 },
      { strength: reach > 0 ? a.num('catches', t) * shade[3] : 0, bend: along((lx / reach) * FLATTEN, (ly / reach) * FLATTEN, (lz / reach) * FLATTEN), ink: shade, haze: (x: number, y: number, z: number) => (height(x, y, z) * distance * soft) / Math.max(1, reach) },
    ]
    const view = this.view
    for (const { strength, bend, ink, haze } of falls) {
      if (strength === 0) continue
      const layer = this.borrow()
      this.bend = { by: bend, silhouette: ink !== null }
      this.view = multiply(view, bend)
      for (const k of casters) this.drawActor(k, { alpha: k.num('casts', t), blur: 0, target: layer, haze })
      this.view = view
      this.bend = null
      this.drawLayer(layer.tex, a, strength * pass.alpha, pass.target, { target: matte, mode: 'alpha' }, false, null, ink)
      this.pool.push(layer)
    }
    this.pool.push(matte)
    this.use(pass.target)
  }

  private paintFace(f: Actor): void {
    const { gl } = this
    const [w, h] = f.size(this.t)
    const face = this.solids!.face(f.id, w, h)
    const held = { view: this.view, lens: this.lens }
    const m = f.matrix(this.t)
    const flat = new Float64Array([200 / w, 0, 0, 0, 0, 200 / h, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100])
    this.view = liftDepth(multiply(flat, invert(m)))
    this.lens = [0, 1, 1, 0]
    let flatFace = this.faces.get(f.id)
    if (!flatFace) this.faces.set(f.id, (flatFace = makeTarget(gl, face.w, face.h, 'byte', false)))
    this.use(flatFace)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    this.prepare()
    this.drawSelf(f, m, { alpha: 1, blur: 0, target: flatFace, haze: CLEAR })
    const p = this.program('skin', () => [S.FULL_VERTEX, S.SKIN_FRAGMENT], f.id)
    this.use(face)
    gl.disable(gl.BLEND)
    this.texture(p, 'uSource', 1, flatFace.tex)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    gl.enable(gl.BLEND)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, face.tex)
    gl.generateMipmap(gl.TEXTURE_2D)
    this.view = held.view
    this.lens = held.lens
  }

  private farEdge(a: Shape): number {
    const [w, h] = a.size(this.t)
    const m = a.parent && a.num('free', this.t) === 0 ? multiply(invert(a.parent.matrix(this.t)), a.matrix(this.t)) : a.matrix(this.t)
    return Math.min(...[-0.5, 0.5].flatMap((x) => [-0.5, 0.5].map((y) => apply(m, x * w, y * h, 0)[2])))
  }

  private ordered(list: Actor[]): Actor[] {
    const { t } = this
    const depth = (a: Actor) => {
      if (a instanceof Shape && (a.num('catches', t) > 0 || a.num('mirrors', t) > 0)) return this.farEdge(a)
      return a.parent && a.num('free', t) === 0 ? a.num('z', t) : a.place(t)[2]
    }
    if (list.length < 2) return list.filter((a) => !a.hidden)
    const key = new Map(list.map((a) => [a, [a.num('order', t), depth(a)]]))
    return list.filter((a) => !a.hidden).sort((a, b) => {
      const [x, y] = [key.get(a)!, key.get(b)!]
      return x[0] - y[0] || x[1] - y[1]
    })
  }

  private speed(t: number, span: number): number {
    if (!span) return 0
    const seen: Part[] = []
    const hidden = new Set<Actor>()
    for (const a of this.world.actors) {
      if (a.hidden || a.num('opacity', t) <= 0.01 || a.parent && hidden.has(a.parent) && !a.num('free', t)) {
        hidden.add(a)
        continue
      }
      if (!(a instanceof Cluster)) seen.push(a)
      if (!(a instanceof Text)) continue
      const typed = a.num('typed', t)
      for (const c of a.cells) {
        if (c.index >= typed || c.num('opacity', t) <= 0.01 || !c.seat.char.trim()) continue
        if (c.moved('x') || c.moved('y') || c.moved('z') || c.moved('loose') || c.moved('rx') || c.moved('ry') ||
            c.moved('rz') || c.moved('scale') || c.moved('sx') || c.moved('sy')) seen.push(c)
      }
    }
    const from = seen.map(a => this.world.corners(a, t - span / 2))
    const middle = seen.map(a => this.world.corners(a, t))
    const [w, h] = this.world.frame
    let most = 0
    for (const [k, a] of seen.entries()) {
      const p = from[k]
      const m = middle[k]
      const q = this.world.corners(a, t + span / 2)
      const path = p.concat(m, q)
      if (path.every(([x]) => x < -w / 2) || path.every(([x]) => x > w / 2) ||
          path.every(([, y]) => y < -h / 2) || path.every(([, y]) => y > h / 2)) continue
      for (let i = 0; i < 4; i++) {
        if (Math.min(p[i][2], m[i][2], q[i][2]) <= CAMERA_NEAR || Math.max(p[i][2], m[i][2], q[i][2]) >= CAMERA_FAR) continue
        const [x, y] = m[i]
        most = Math.max(most, Math.hypot(x - p[i][0], y - p[i][1]) + Math.hypot(q[i][0] - x, q[i][1] - y))
      }
    }
    return most
  }

  private window(middle: number, span: number, most: number) {
    let start = middle - span / 2, end = middle + span / 2
    for (const cut of this.cuts) {
      if (cut < start) continue
      if (cut > end) break
      if (cut <= middle) start = cut
      else end = cut
    }
    return { center: (start + end) / 2, span: end - start, probe: (end - start) * (1 - 1 / most) }
  }

  private compose(t: number, sample: [number, number], lamp: [number, number], within: [number, number], samples: number): void {
    const { gl } = this
    this.t = t
    this.look(t, sample, lamp, within, samples)
    this.use(this.stage)
    const ground = this.camera.col('ground', t)
    gl.clearColor(ground[0], ground[1], ground[2], 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    this.prepare()
    const freed = this.world.actors.filter((a) => !a.parent || a.num('free', t) > 0)
    const pass = { alpha: 1, blur: 0, target: this.stage, haze: CLEAR }
    const plain = (a: Actor): a is Solid => a instanceof Solid && a.children.length === 0 && a.blend === 'normal' && !a.isolate && a.num('opacity', t) > 0.999 && a.num('scale', t) !== 0
    const pile: Solid[] = []
    const flush = () => {
      if (!pile.length) return
      this.drawSolids(pile, pass)
      pile.length = 0
    }
    for (const a of this.ordered(freed)) {
      if (!plain(a)) {
        flush()
        this.drawActor(a, pass)
        continue
      }
      if (pile.length && pile[0].num('order', t) !== a.num('order', t)) flush()
      pile.push(a)
    }
    flush()
  }

  render(frame: number, most: number): void {
    const { gl } = this
    const cam = this.camera
    const middle = frame / this.world.spec.fps
    this.frameTime = middle
    const fps = this.world.spec.fps
    const boost = cam.num('shutterBoost', middle)
    let shutter = cam.num('shutter', middle)
    if (most > 1 && boost > 0) {
      const read = this.window(middle, 1 / fps, most)
      const displacement = this.speed(read.center, read.probe) / (read.probe * fps)
      const u = Math.min(1, Math.max(0, (displacement - 4) / 28))
      shutter += boost * u * u * (3 - 2 * u)
    }
    const { center, span, probe } = this.window(middle, most === 1 ? 0 : shutter / fps, most)
    const samples = most === 1 ? 1 : this.samples(center, probe, most)
    this.use(this.gathered)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    for (let i = 0; i < samples; i++) {
      const t = Math.max(0, center + ((i + 0.5) / samples - 0.5) * span)
      const pair = i >> 1
      const spot = (far: number, around: number): [number, number] => {
        const r = samples === 1 ? 0 : Math.sqrt((pair * far + 0.5) % 1) * (i % 2 ? -1 : 1)
        const turn = pair * around * Math.PI * 2
        return [r * Math.cos(turn), r * Math.sin(turn)]
      }
      this.compose(t, spot(SPREAD[0], SPREAD[1]), spot(SPREAD[2], SPREAD[3]), spot(SPREAD[1], SPREAD[2]), samples)
      this.use(this.gathered)
      const p = this.program('gather', () => [S.FULL_VERTEX, S.GATHER_FRAGMENT], 'gather')
      gl.blendFunc(gl.ONE, gl.ONE)
      this.texture(p, 'uSource', 1, this.stage.tex)
      gl.uniform1f(p.at('uWeight'), 1 / samples)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
    this.grade(frame, middle)
  }

  private samples(middle: number, span: number, most: number): number {
    const cam = this.camera
    const apertured = cam.num('aperture', middle) > 0.5
    const shadowed = this.world.actors.some((a) => a instanceof Shape && a.num('catches', middle) > 0)
    const wanted = Math.max(shadowed ? 64 : 1, apertured ? 32 : 1, Math.ceil((this.speed(middle, span) * this.scale) / 1.5), this.world.actors.some((a) => a.kind === 'solid' && a.num('opacity', middle) > 0) ? 16 : 1)
    return Math.min(most, Math.max(2, wanted + (wanted % 2)))
  }

  private grade(frame: number, t: number): void {
    const { gl } = this
    const n = (k: string) => this.camera.num(k, t)
    const bloom = n('bloom')
    this.use(this.graded)
    const p = this.program('grade', () => [S.FULL_VERTEX, S.GRADE_FRAGMENT], 'grade')
    gl.disable(gl.BLEND)
    this.texture(p, 'uSource', 1, this.gathered.tex)
    if (bloom > 0) gl.generateMipmap(gl.TEXTURE_2D)
    gl.uniform4f(p.at('uGrade'), n('exposure'), n('contrast'), n('saturation'), n('grain'))
    gl.uniform4f(p.at('uGlow'), bloom, n('bloomFrom'), 0, 0)
    gl.uniform2f(p.at('uEdge'), n('vignette'), n('fringe'))
    gl.uniform1f(p.at('uFrameIndex'), frame % 997)
    gl.uniform2f(p.at('uFrame'), this.width, this.height)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  planar(into: Uint8Array): void {
    const { gl } = this
    this.use(this.packed)
    const p = this.program('pack', () => [S.FULL_VERTEX, S.PACK_FRAGMENT], 'pack')
    gl.disable(gl.BLEND)
    this.texture(p, 'uSource', 1, this.graded.tex)
    gl.uniform2i(p.at('uSize'), this.width, this.height)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    this.read(this.packed, into)
  }

  colour(): ImageData {
    const { gl } = this
    const out = new ImageData(this.width, this.height)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.graded.fb)
    this.read(this.graded, out.data)
    return out
  }

  private read(target: Target, into: Uint8Array | Uint8ClampedArray): void {
    const { gl } = this
    gl.readPixels(0, 0, target.w, target.h, gl.RGBA, gl.UNSIGNED_BYTE, into)
    const error = gl.getError()
    if (error !== gl.NO_ERROR) throw new Error(`WebGL error ${error} while rendering at ${this.t.toFixed(3)} s`)
  }
}

function surfaceNormal(m: Mat): Vec3 {
  return [m[1] * m[6] - m[2] * m[5], m[2] * m[4] - m[0] * m[6], m[0] * m[5] - m[1] * m[4]]
}

function liftDepth(view: Mat): Mat {
  const m = view.slice()
  m[2] = m[6] = m[10] = m[14] = 0
  m[3] = m[7] = m[11] = 0
  return m
}
