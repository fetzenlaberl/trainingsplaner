// Tilted ground drawn by the graphics card (WebGL 2): the flat picture of the pitch is laid on
// a real plane in 3D. The card smooths the picture towards the back (mipmaps, anisotropic
// filtering), so lines and text on the grass stay sharp and run exactly with the perspective,
// and the near side is sampled from a picture with more pixels instead of being stretched.
// Same camera model as `projectPoint` (and the CSS transform of the on-screen 3D view), so
// stored cameras look the same. Without WebGL 2 the callers fall back to the triangle warp.

import { cameraDistance, fitProjected, type FitArea } from './perspective'

/** How a source picture (logical size `width` × `height`) is placed in the output. */
export interface GroundView {
  /** Logical size of the source picture, the unit of `dist` */
  width: number
  height: number
  tilt: number
  turn: number
  dist: number
  /** Output size in pixels */
  outWidth: number
  outHeight: number
  /** Scale and center offset of the projected picture in the output (see `fitProjected`) */
  fit: { scale: number; offsetX: number; offsetY: number }
}

/** The usual placement: the tilted picture (or only `area` of it) fitted into the output. */
export function groundView(
  width: number,
  height: number,
  tilt: number,
  outWidth: number,
  outHeight: number,
  turn = 0,
  dist = cameraDistance(width, height),
  area: FitArea | null = null,
): GroundView {
  return { width, height, tilt, turn, dist, outWidth, outHeight, fit: fitProjected(width, height, tilt, outWidth, outHeight, turn, dist, area) }
}

/**
 * Clip-space position (x, y, z, w) of a source point for WebGL. Dividing by w gives the
 * same output spot as `projectPoint` placed with `fit`; because w carries the depth, the GPU
 * maps the picture perspective-correct over a single quad.
 */
export function clipPosition(x: number, y: number, v: GroundView): [number, number, number, number] {
  const tilt = (v.tilt * Math.PI) / 180
  const turn = (v.turn * Math.PI) / 180
  const px = x - v.width / 2
  const py = y - v.height / 2
  const cx = px * Math.cos(turn) - py * Math.sin(turn)
  const cy = px * Math.sin(turn) + py * Math.cos(turn)
  const ry = cy * Math.cos(tilt)
  const rz = cy * Math.sin(tilt)
  // projectPoint: (cx, ry) * d / (d - rz). Here w = (d - rz) / d, so the GPU's division by w
  // does the same; x and y are first placed in output pixels, then turned into clip space.
  const w = (v.dist - rz) / v.dist
  const outX = (v.outWidth / 2 + v.fit.offsetX) * w + v.fit.scale * cx
  const outY = (v.outHeight / 2 + v.fit.offsetY) * w + v.fit.scale * ry
  // Output pixels (premultiplied by w) → clip space: x right, y up.
  const clipX = (outX / v.outWidth) * 2 - w
  const clipY = w - (outY / v.outHeight) * 2
  return [clipX, clipY, 0, w]
}

/** Output spot of a source point (what the GPU shows after dividing by w). */
export function outputPoint(x: number, y: number, v: GroundView): { x: number; y: number } {
  const [cx, cy, , w] = clipPosition(x, y, v)
  return { x: ((cx / w + 1) / 2) * v.outWidth, y: ((1 - cy / w) / 2) * v.outHeight }
}

/**
 * Largest pixels-per-source-pixel in the output (at the near edge). A source drawn with this
 * pixel ratio (times the screen's) is never stretched on screen.
 */
export function nearMagnification(v: GroundView): number {
  let best = 0
  const corners: [number, number][] = [
    [0, 0],
    [v.width, 0],
    [v.width, v.height],
    [0, v.height],
  ]
  for (const [x, y] of corners) {
    const w = clipPosition(x, y, v)[3]
    best = Math.max(best, v.fit.scale / w)
  }
  return best
}

/**
 * Pixel ratio for the flat picture so the near side stays sharp: screen ratio × near
 * magnification, at least the screen ratio, at most `maxRatio`, and the longer side never
 * larger than `maxSide` pixels (texture limit and speed).
 */
export function sharpPixelRatio(v: GroundView, screenRatio: number, maxSide: number, maxRatio = 4): number {
  const wanted = Math.max(screenRatio, screenRatio * nearMagnification(v))
  const bySide = maxSide / Math.max(1, v.width, v.height)
  return Math.max(1, Math.min(wanted, maxRatio, bySide))
}

const VERTEX = `#version 300 es
in vec4 aPos;
in vec2 aUv;
out vec2 vUv;
void main() {
  vUv = aUv;
  gl_Position = aPos;
}`

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform float uDepth;
uniform vec2 uNearFar;
uniform vec2 uSize;
out vec4 outColor;
void main() {
  // 0 at the near edge of the picture, 1 at the far edge (screen depth of this pixel).
  float w = 1.0 / gl_FragCoord.w;
  float t = clamp((w - uNearFar.x) / max(1e-5, uNearFar.y - uNearFar.x), 0.0, 1.0);
  // Depth: slightly blurred towards the back (coarser texture level) ...
  vec4 c = texture(uTex, vUv, uDepth * t * t * 1.4);
  // ... with a light haze ...
  vec3 haze = vec3(0.78, 0.84, 0.86) * c.a;
  c.rgb = mix(c.rgb, haze, uDepth * 0.2 * t * t);
  // ... and darker corners of the view, like a camera lens.
  vec2 p = gl_FragCoord.xy / uSize - 0.5;
  float v = smoothstep(0.32, 0.8, length(p * vec2(1.0, 1.25)));
  c.rgb *= 1.0 - uDepth * 0.3 * v;
  outColor = c;
}`

/** Extra looks of the 3D ground (only with WebGL). */
export interface GroundEffects {
  /** Haze and blur towards the back, darker corners */
  depth: boolean
}

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

/** Draws tilted ground pictures into its own canvas with WebGL 2. */
export class GroundRenderer {
  readonly canvas: HTMLCanvasElement
  private gl: WebGL2RenderingContext
  private program: WebGLProgram
  private texture: WebGLTexture
  private buffer: WebGLBuffer
  private aPos: number
  private aUv: number
  private uDepth: WebGLUniformLocation | null
  private uNearFar: WebGLUniformLocation | null
  private uSize: WebGLUniformLocation | null
  private anisotropy: { ext: EXT_texture_filter_anisotropic; max: number } | null
  /** Largest texture side the card takes */
  readonly maxTextureSize: number

  /** Returns null when WebGL 2 is not available (old devices, tests). */
  static create(canvas?: HTMLCanvasElement, preserve = false): GroundRenderer | null {
    if (typeof document === 'undefined') return null
    const target = canvas ?? document.createElement('canvas')
    let gl: WebGL2RenderingContext | null = null
    try {
      gl = target.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: true, preserveDrawingBuffer: preserve })
    } catch {
      gl = null
    }
    if (!gl) return null
    try {
      return new GroundRenderer(target, gl)
    } catch {
      return null
    }
  }

  private constructor(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext) {
    this.canvas = canvas
    this.gl = gl
    const vs = compile(gl, gl.VERTEX_SHADER, VERTEX)
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT)
    const program = gl.createProgram()
    if (!vs || !fs || !program) throw new Error('WebGL shader')
    gl.attachShader(program, vs)
    gl.attachShader(program, fs)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('WebGL link')
    this.program = program
    this.aPos = gl.getAttribLocation(program, 'aPos')
    this.aUv = gl.getAttribLocation(program, 'aUv')
    this.uDepth = gl.getUniformLocation(program, 'uDepth')
    this.uNearFar = gl.getUniformLocation(program, 'uNearFar')
    this.uSize = gl.getUniformLocation(program, 'uSize')
    const buffer = gl.createBuffer()
    const texture = gl.createTexture()
    if (!buffer || !texture) throw new Error('WebGL buffer')
    this.buffer = buffer
    this.texture = texture
    const ext = gl.getExtension('EXT_texture_filter_anisotropic')
    this.anisotropy = ext ? { ext, max: gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number } : null
    this.maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number
  }

  /** The context was lost (e.g. the GPU was reset); the caller should make a new renderer. */
  get lost(): boolean {
    return this.gl.isContextLost()
  }

  /**
   * Draws `source` tilted as described by `view` into the renderer's canvas (resized to the
   * output size). Returns false if nothing could be drawn.
   */
  draw(
    source: TexImageSource & { width: number; height: number },
    view: GroundView,
    background: string | null = null,
    effects: GroundEffects = { depth: false },
  ): boolean {
    const gl = this.gl
    if (gl.isContextLost() || source.width <= 0 || source.height <= 0) return false
    if (source.width > this.maxTextureSize || source.height > this.maxTextureSize) return false
    const outW = Math.max(1, Math.round(view.outWidth))
    const outH = Math.max(1, Math.round(view.outHeight))
    if (this.canvas.width !== outW) this.canvas.width = outW
    if (this.canvas.height !== outH) this.canvas.height = outH
    gl.viewport(0, 0, outW, outH)
    if (background) {
      const c = parseColor(background)
      gl.clearColor(c[0], c[1], c[2], 1)
    } else {
      gl.clearColor(0, 0, 0, 0)
    }
    gl.clear(gl.COLOR_BUFFER_BIT)

    gl.useProgram(this.program)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.texture)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (this.anisotropy) gl.texParameterf(gl.TEXTURE_2D, this.anisotropy.ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(16, this.anisotropy.max))

    // One quad over the whole picture: corners in clip space with depth in w, texture 0..1.
    const v = { ...view, outWidth: outW, outHeight: outH }
    const corners: [number, number, number, number][] = [
      [0, 0, 0, 0],
      [view.width, 0, 1, 0],
      [0, view.height, 0, 1],
      [view.width, view.height, 1, 1],
    ]
    const data: number[] = []
    const depths: number[] = []
    for (const [x, y, u, t] of corners) {
      const clip = clipPosition(x, y, v)
      depths.push(clip[3])
      data.push(...clip, u, t)
    }
    gl.uniform1i(gl.getUniformLocation(this.program, 'uTex'), 0)
    gl.uniform1f(this.uDepth, effects.depth ? 1 : 0)
    gl.uniform2f(this.uNearFar, Math.min(...depths), Math.max(...depths))
    gl.uniform2f(this.uSize, outW, outH)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW)
    gl.enableVertexAttribArray(this.aPos)
    gl.vertexAttribPointer(this.aPos, 4, gl.FLOAT, false, 24, 0)
    gl.enableVertexAttribArray(this.aUv)
    gl.vertexAttribPointer(this.aUv, 2, gl.FLOAT, false, 24, 16)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    return true
  }
}

/** #rgb / #rrggbb → 0..1 values; anything else counts as black. */
function parseColor(color: string): [number, number, number] {
  const hex = color.trim().replace('#', '')
  const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex
  if (!/^[0-9a-f]{6}$/i.test(full)) return [0, 0, 0]
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255) as [number, number, number]
}

let shared: GroundRenderer | null | undefined

/** One off-screen renderer for exports (kept, because creating a context is slow). */
export function sharedGroundRenderer(): GroundRenderer | null {
  if (shared === undefined || (shared && shared.lost)) shared = GroundRenderer.create(undefined, true)
  return shared
}
