export type GL = WebGL2RenderingContext
export type Target = { fb: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number }

export function anisotropy(gl: GL, target: number): void {
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic')
  if (aniso) gl.texParameterf(target, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8)
}

export class Program {
  readonly handle: WebGLProgram
  private readonly gl: GL
  private readonly spots = new Map<string, WebGLUniformLocation | null>()

  constructor(gl: GL, vertex: string, fragment: string, label: string) {
    this.gl = gl
    this.handle = gl.createProgram()
    gl.bindAttribLocation(this.handle, 0, 'aCorner')
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(shader)
        if (!log) throw new Error(`shader of ${label} failed to compile without a log`)
        const match = /ERROR: \d+:(\d+)/.exec(log)
        const line = match && source.split('\n')[Number(match[1]) - 1]
        throw new Error(`shader of ${label}: ${log.trim()}${line ? `\n  at: ${line}` : ''}`)
      }
      gl.attachShader(this.handle, shader)
    }
    gl.linkProgram(this.handle)
    if (!gl.getProgramParameter(this.handle, gl.LINK_STATUS)) throw new Error(`shader link of ${label}: ${gl.getProgramInfoLog(this.handle)}`)
  }

  at(name: string): WebGLUniformLocation | null {
    let spot = this.spots.get(name)
    if (spot === undefined) {
      spot = this.gl.getUniformLocation(this.handle, name)
      this.spots.set(name, spot)
    }
    return spot
  }
}

export function makeTarget(gl: GL, w: number, h: number, format: 'half' | 'byte', mipped: boolean): Target {
  const tex = gl.createTexture()
  const levels = mipped ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texStorage2D(gl.TEXTURE_2D, levels, format === 'half' ? gl.RGBA16F : gl.RGBA8, w, h)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipped ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  const fb = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error(`cannot render to a ${w}x${h} ${format} target`)
  return { fb, tex, w, h }
}
