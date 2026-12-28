import * as THREE from 'three'
import type { GL, Target } from './gl.ts'
import type { Picture } from './compositor.ts'
import type { Rgba } from '../motion/color.ts'
import { invert, multiply, type Mat, type Vec3 } from '../motion/matrix.ts'
import { roundedOutline, simplify } from '../path.ts'
import { Solid, type Contours, type World } from '../world.ts'

const SMOOTH = 0.35
const SURROUND = 0.8
const SHADES = 16

type Body = { root: THREE.Group; materials: THREE.MeshPhysicalMaterial[] }
type Face = Target & { map: THREE.Texture }

const upright = (m: Mat): THREE.Matrix4 =>
  new THREE.Matrix4().set(m[0], -m[4], m[8], m[12], -m[1], m[5], -m[9], -m[13], m[2], -m[6], m[10], m[14], 0, 0, 0, 1)

function outlineOf(contours: Contours): THREE.Shape[] {
  const path = new THREE.ShapePath()
  for (const c of contours) {
    c.forEach(([x, y], i) => (i === 0 ? path.moveTo(x, -y) : path.lineTo(x, -y)))
    path.currentPath!.closePath()
  }
  return path.toShapes()
}

export class SolidRoom {
  private readonly gl: GL
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly dark = new THREE.MeshBasicMaterial()
  private readonly camera = new THREE.PerspectiveCamera()
  private readonly key: THREE.DirectionalLight
  private readonly target: THREE.WebGLRenderTarget
  private readonly bodies = new Map<string, Body>()
  private readonly faces = new Map<string, Face>()
  private readonly pictures: Map<string, Picture>
  private readonly room = new THREE.Scene()
  private readonly pmrem: THREE.PMREMGenerator
  private readonly ambient: number
  private readonly surroundings = new Map<string, THREE.Texture>()

  constructor(gl: GL, world: World, width: number, height: number, pictures: Map<string, Picture>) {
    this.gl = gl
    this.pictures = pictures
    this.renderer = new THREE.WebGLRenderer({ canvas: gl.canvas as HTMLCanvasElement, context: gl, antialias: false, alpha: true })
    this.renderer.autoClear = true
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.setClearColor(0, 0)
    this.target = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, samples: 4 })
    this.camera.matrixAutoUpdate = false
    this.camera.matrixWorldAutoUpdate = false
    const light = world.lighting
    for (const p of light.panels) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), new THREE.MeshBasicMaterial({ color: new THREE.Color(p.color).multiplyScalar(p.power), side: THREE.DoubleSide }))
      mesh.position.set(p.x, -p.y, p.z)
      mesh.lookAt(0, 0, 0)
      this.room.add(mesh)
    }
    this.ambient = light.ambient
    this.pmrem = new THREE.PMREMGenerator(this.renderer)
    this.key = new THREE.DirectionalLight(light.key.color, light.key.power)
    this.key.castShadow = true
    this.key.shadow.mapSize.set(2048, 2048)
    this.key.shadow.bias = -0.0005
    this.key.shadow.normalBias = 1
    this.scene.add(this.key, this.key.target)
    this.renderer.resetState()
  }

  release(): void {
    this.renderer.resetState()
  }

  look(camera: Mat, projection: Mat, [x, y, z]: Vec3): void {
    this.camera.matrixWorld.copy(upright(camera))
    this.camera.matrixWorldInverse.copy(upright(invert(camera)))
    this.camera.projectionMatrix.fromArray(Array.from(projection))
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert()
    this.key.position.set(x, -y, z)
  }

  surround(ground: Rgba): void {
    const [r, g, b] = ground.slice(0, 3).map((v) => Math.round(v * SHADES) / SHADES)
    const key = `${r},${g},${b}`
    let known = this.surroundings.get(key)
    if (!known) {
      const colour = new THREE.Color('#ffffff').lerp(new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace), SURROUND)
      this.room.background = colour.multiplyScalar(this.ambient / Math.max(colour.r, colour.g, colour.b))
      this.renderer.resetState()
      known = this.pmrem.fromScene(this.room, 0, 1, 20000).texture
      this.renderer.resetState()
      this.surroundings.set(key, known)
    }
    this.scene.environment = known
  }

  face(id: string, w: number, h: number): Target {
    const known = this.faces.get(id)
    if (known) return known
    const fit = Math.min(2, 2048 / Math.max(w, h))
    const [tw, th] = [Math.round(w * fit), Math.round(h * fit)]
    const rt = new THREE.WebGLRenderTarget(tw, th, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.SRGBColorSpace, depthBuffer: false })
    rt.texture.flipY = false
    rt.texture.wrapT = THREE.RepeatWrapping
    rt.texture.repeat.y = -1
    rt.texture.offset.y = 1
    rt.texture.anisotropy = 8
    this.renderer.initRenderTarget(rt)
    const inner = this.renderer.properties.get(rt) as { __webglFramebuffer: WebGLFramebuffer }
    const tex = this.renderer.properties.get(rt.texture) as { __webglTexture: WebGLTexture }
    const face: Face = { fb: inner.__webglFramebuffer, tex: tex.__webglTexture, w: tw, h: th, map: rt.texture }
    this.faces.set(id, face)
    return face
  }

  private pictureMap(name: string): THREE.Texture {
    const pic = this.pictures.get(name)
    if (!pic) throw new Error(`solid face image "${name}" was not loaded`)
    const tex = new THREE.Texture()
    tex.colorSpace = THREE.SRGBColorSpace
    tex.wrapT = THREE.RepeatWrapping
    tex.repeat.y = -1
    tex.offset.y = 1
    const inner = this.renderer.properties.get(tex) as { __webglTexture: WebGLTexture; __webglInit: boolean }
    inner.__webglTexture = pic.tex
    inner.__webglInit = true
    return tex
  }

  private build(a: Solid): Body {
    const g = a.geometry
    const root = new THREE.Group()
    root.matrixAutoUpdate = false
    const materials: THREE.MeshPhysicalMaterial[] = []
    const add = (geometry: THREE.BufferGeometry, z = 0) => {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshPhysicalMaterial())
      materials.push(mesh.material)
      mesh.position.z = z
      mesh.castShadow = mesh.receiveShadow = true
      root.add(mesh)
      return mesh
    }
    if (g.type === 'sphere') add(new THREE.SphereGeometry(g.r, 128, 96))
    else if (g.type === 'lathe') add(new THREE.LatheGeometry(g.profile.map(([x, y]) => new THREE.Vector2(x, -y)), 160))
    else {
      const contours: Contours =
        g.type === 'extrude' ? g.points.map((ring) => simplify(ring, SMOOTH)) : [g.type === 'slab' ? roundedOutline(g.w, g.h, g.radius) : roundedOutline(g.r * 2, g.r * 2, g.r, 48)]
      const shapes = outlineOf(contours)
      const core = new THREE.ExtrudeGeometry(shapes, { depth: Math.max(0.01, g.depth - g.bevel * 2), bevelEnabled: g.bevel > 0, bevelThickness: g.bevel, bevelSize: g.bevel, bevelOffset: -g.bevel, bevelSegments: 8, curveSegments: 1 })
      core.translate(0, 0, -(g.depth - g.bevel * 2) / 2)
      add(core)
      for (const [face, side] of [[a.front, 1], [a.back, -1]] as const) {
        if (!face) continue
        const inset = contours[0].map(([x, y]) => [x * side, y] as [number, number])
        const flat = new THREE.ShapeGeometry(outlineOf([inset]))
        const p = flat.getAttribute('position')
        const uv = flat.getAttribute('uv')
        const [w, h] = a.size()
        const tuck = 1 - (g.bevel * 2) / Math.min(w, h)
        for (let i = 0; i < p.count; i++) {
          uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5)
          p.setXY(i, p.getX(i) * tuck, p.getY(i) * tuck)
        }
        const mesh = add(flat, side * (g.depth / 2 + 0.15))
        if (side < 0) mesh.rotation.y = Math.PI
        mesh.castShadow = false
        const skin = mesh.material
        skin.map = typeof face === 'string' ? this.pictureMap(face) : this.faces.get(face.id)!.map
        skin.emissiveMap = skin.map
        skin.transparent = true
      }
    }
    const body = { root, materials }
    this.bodies.set(a.id, body)
    return body
  }

  private dress(a: Solid, t: number, bend: Mat | null): Body {
    const body = this.bodies.get(a.id) ?? this.build(a)
    const m = a.matrix(t)
    body.root.matrix.copy(upright(bend ? multiply(bend, m) : m))
    body.root.matrixWorldNeedsUpdate = true
    const [cr, cg, cb] = a.col('color', t)
    const [er, eg, eb] = a.col('emissive', t)
    for (const mat of body.materials) {
      const glow = a.num('glow', t)
      mat.emissiveIntensity = glow
      if (mat.map) {
        mat.color.setScalar(1 - Math.min(1, glow))
        mat.emissive.set(0xffffff)
        mat.envMapIntensity = 1 - 0.6 * Math.min(1, glow)
        mat.metalness = 0
      } else {
        mat.color.setRGB(cr, cg, cb, THREE.SRGBColorSpace)
        mat.emissive.setRGB(er, eg, eb, THREE.SRGBColorSpace)
        mat.metalness = a.num('metal', t)
      }
      mat.roughness = a.num('rough', t)
      mat.clearcoat = a.num('coat', t)
      mat.clearcoatRoughness = 0.08
    }
    this.scene.add(body.root)
    return body
  }

  draw(pile: Solid[], t: number, bend: Mat | null, silhouette: boolean): WebGLTexture {
    const group = pile.flatMap((a) => [a, ...a.family().parts.filter((p): p is Solid => p instanceof Solid)])
    this.renderer.resetState()
    const bodies = group.map((s) => this.dress(s, t, bend))
    const spots = pile.map((a) => a.place(t))
    const [x, y, z] = [0, 1, 2].map((k) => spots.reduce((s, p) => s + p[k], 0) / spots.length)
    const size = Math.max(...pile.map((a, i) => Math.hypot(spots[i][0] - x, spots[i][1] - y, spots[i][2] - z) + Math.max(...a.size()) * Math.hypot(...a.matrix(t).slice(0, 3)) * 1.6)) + 200
    this.key.target.position.set(x, -y, z)
    this.key.position.add(this.key.target.position)
    this.key.target.updateMatrixWorld()
    const s = this.key.shadow.camera
    s.left = s.bottom = -size
    s.right = s.top = size
    s.near = 10
    s.far = 8000
    s.updateProjectionMatrix()
    this.scene.overrideMaterial = silhouette ? this.dark : null
    this.renderer.shadowMap.autoUpdate = !silhouette
    this.renderer.setRenderTarget(this.target)
    this.renderer.render(this.scene, this.camera)
    this.key.position.sub(this.key.target.position)
    for (const b of bodies) this.scene.remove(b.root)
    this.renderer.setRenderTarget(null)
    this.renderer.resetState()
    this.gl.pixelStorei(this.gl.UNPACK_ALIGNMENT, 1)
    return (this.renderer.properties.get(this.target.texture) as { __webglTexture: WebGLTexture }).__webglTexture
  }
}
