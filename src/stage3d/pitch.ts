// Turf, painted lines, goals, equipment, ball, zones, sky and light presets of the 3D figure view.
// Ported from the stand-alone 3D planer (vorlagen/3d-paket, pitch.js); all shapes drawn here.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { FieldType } from '../field/dimensions'
import { sharedGpu } from './sharedGpu'

interface PitchTextures {
  g: THREE.Texture
  n: THREE.Texture
  net: THREE.CanvasTexture
  trees: THREE.Texture[]
}
let T: PitchTextures | null = null
let loading: Promise<void> | null = null

export interface PitchUrls {
  grass: string
  grassn: string
  tree0: string
  tree1: string
}

async function image(src: string, srgb: boolean, maxA: number) {
  const i = new Image()
  i.src = src
  await i.decode()
  const t = new THREE.Texture(i)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = Math.min(8, maxA)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.needsUpdate = true
  return t
}

export function loadPitch(urls: PitchUrls, maxA: number) {
  loading ??= (async () => {
    const [g, n, t0, t1] = await Promise.all([image(urls.grass, true, maxA), image(urls.grassn, false, maxA), image(urls.tree0, true, maxA), image(urls.tree1, true, maxA)])
    for (const t of [t0, t1]) {
      t.wrapT = THREE.ClampToEdgeWrapping
      t.premultiplyAlpha = true
    }
    T = { g, n, net: netTex(), trees: [t0, t1] }
    for (const t of [g, n, T.net, t0, t1]) sharedGpu.add(t)
  })().catch((e) => {
    loading = null
    throw e
  })
  return loading
}

/** Frees the GPU copies of the shared turf pictures (the pictures stay for the next opening). */
export function releasePitchGpu() {
  if (!T) return
  T.g.dispose()
  T.n.dispose()
  T.net.dispose()
  for (const t of T.trees) t.dispose()
}

function tex() {
  if (!T) throw new Error('pitch textures not loaded')
  return T
}

function netTex() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  g.strokeStyle = '#fff'
  g.lineWidth = 9
  g.beginPath()
  g.moveTo(0, 0); g.lineTo(128, 0); g.moveTo(0, 0); g.lineTo(0, 128)
  g.moveTo(0, 128); g.lineTo(128, 128); g.moveTo(128, 0); g.lineTo(128, 128)
  g.stroke()
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

const NOISE = `float gh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+1.),f.x),f.y);}float gf(vec2 p){return gn(p)*.5+gn(p*2.1+7.)*.3+gn(p*4.3+3.)*.2;}`

export interface GroundUniforms {
  uA: { value: THREE.Color }
  uB: { value: THREE.Color }
  uRect: { value: THREE.Vector4 }
  uStripe: { value: number }
  uAngle: { value: number }
  /** Stadium turf on (1) or off (0), its pattern (see turf.ts) and cell size */
  uStad: { value: number }
  uKind: { value: number }
  uCell: { value: THREE.Vector2 }
  /** Special patterns: centre of the pitch, band width, ring edges, boxes (depth, half width, cell size) */
  uMid: { value: THREE.Vector2 }
  uBand: { value: number }
  uRing: { value: THREE.Vector4 }
  /** Width of the plain rings; cosine and sine of the diagonal and the diamond direction */
  uCircle: { value: number }
  uDir: { value: THREE.Vector4 }
  uBox: { value: THREE.Vector4 }
}

export function groundMaterial(U: GroundUniforms) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, envMapIntensity: 0.55 })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uG: { value: tex().g }, uN: { value: tex().n } })
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW;uniform sampler2D uG,uN;uniform vec3 uA,uB;uniform vec4 uRect;uniform float uStripe,uAngle,uStad,uKind;uniform vec2 uCell,uMid;uniform float uBand,uCircle;uniform vec4 uRing,uBox,uDir;vec2 gLean;
float mow(float t,float w){float k=abs(fract(t*.5)-.5)*2.;return smoothstep(.5-w,.5+w,k)*2.-1.;}
${NOISE}\nvec3 gN;`)
      .replace('#include <color_fragment>', `vec2 p=vW.xz;float d=length(vViewPosition);
 vec2 wob=vec2(gn(p*.35),gn(p*.35+9.))*.12;vec3 a=texture2D(uG,p/1.35+wob).rgb,b=texture2D(uG,mat2(.8,.6,-.6,.8)*p/2.9+.3).rgb;vec3 det=mix(a,b,.42);
 vec3 mean=vec3(.052,.128,.023);det/=mean;det=mix(det,vec3(1.),smoothstep(6.,62.,d)*.72);
 float inside=step(uRect.x,p.x)*step(p.x,uRect.z)*step(uRect.y,p.y)*step(p.y,uRect.w);
 float q=mix(p.x,p.y,uAngle)/uStripe;float w=fwidth(q)+.012;float tri=abs(fract(q*.5)-.5)*2.;float st=smoothstep(.5-w,.5+w,tri);st=mix(.5,st,mix(.55,1.,inside));
 vec3 vd=normalize(cameraPosition-vW);float dirS=mix(vd.x,vd.z,1.-uAngle);
 vec3 base=mix(uB,uA,st);base*=1.+(st-.5)*.10*dirS;float big=gf(p*.09),mid=gf(p*.55+4.);base*=.86+.30*big;base=mix(base,base*vec3(1.22,1.06,.72),smoothstep(.55,.85,mid)*.32);
 gLean=vec2(0.);
 vec3 turf=base*mix(vec3(dot(det,vec3(.333))),det,.45);
 if(uKind<3.5||uKind>4.5){
  // The first band starts at the line, as on the flat pitch.
  vec2 c=(p-uRect.xy)/uCell-.5+(vec2(gn(p*2.3),gn(p*2.3+7.))-.5)*.012;vec2 fp=fwidth(p);vec2 fw=fp/uCell+.014;float px=max(fp.x,fp.y);
  float sx=mow(c.x,fw.x),sz=mow(c.y,fw.y);
  gLean=uKind<.5?vec2(0.,sx):uKind<1.5?vec2(sz,0.):uKind<2.5?vec2(sz,sx)*.5:vec2(0.);
  float t=uKind<.5?sx:uKind<1.5?sz:uKind<2.5?(sx+sz)*.5:0.;
  if(uKind>4.5){
   vec2 m=p-uMid;float r=length(m);vec2 tang=vec2(-m.y,m.x)/max(r,.01);
   if(uKind<5.5){sx=mow(dot(m,uDir.xy)/uBand,px/uBand+.03);t=sx;gLean=vec2(-uDir.y,uDir.x)*sx;}
   else if(uKind<6.5){sx=mow(dot(m,uDir.zw)/uBand,px/uBand+.03);sz=mow(dot(m,vec2(uDir.z,-uDir.w))/uBand,px/uBand+.03);t=(sx+sz)*.5;gLean=vec2(-uDir.w,uDir.z)*sx*.5+uDir.wz*sz*.5;}
   else if(uKind<7.5){sx=mow(r/uCircle-.5,px/uCircle+.03);t=sx;gLean=tang*sx;}
   else if(uKind<8.5){
    t=(sx+sz)*.5;gLean=vec2(sz,sx)*.5;
    if(r<uRing.w){float q=r<uRing.y?r/uRing.x:2.+(r-uRing.y)/(uRing.z-uRing.y);sx=q>3.5?-1.:mow(q-.5,px/uRing.x+.03);t=sx*.8;gLean=tang*sx*.8;}
   }else{
    vec2 e=vec2(uMid.x-uRect.x-abs(m.x),m.y+uBox.y);t=sx*.8;gLean=vec2(0.,sx)*.8;
    if(e.x>0.&&e.x<uBox.x&&abs(m.y)<uBox.y){vec2 b=e/uBox.zw-.5,bw=vec2(px)/uBox.zw+.05;sx=mow(b.x,bw.x);sz=mow(b.y,bw.y);t=(sx+sz)*.5;gLean=vec2(sz,sx)*.5;}
   }
  }
  // mown blades lie away from the viewer (light) or towards him (dark)
  float see=clamp(dot(gLean,-normalize(vd.xz+1e-4))*length(vd.xz),-1.,1.);
  vec2 off=max(max(uRect.xy-p,p-uRect.zw),0.);float edge=1.-smoothstep(3.,uStad>.5?9.:40.,max(off.x,off.y))*(uStad>.5?.85:.5);
  float tone=mix(t,see,uStad>.5?.35:.12)*edge;
  vec3 b2=mix(uB,uA,.5+.5*tone);
  if(uStad>.5){
   vec3 fine=texture2D(uG,p/.62+wob).rgb/mean;vec3 blades=mix(vec3(1.),mix(vec3(dot(fine,vec3(.333))),fine,.25),.62*(1.-smoothstep(5.,40.,d)*.8));
   turf=b2*(.93+.14*big)*(1.+.05*(gn(p*vec2(1.7,.23))-.5))*blades;
  }else turf=b2*(.86+.30*big)*mix(vec3(dot(det,vec3(.333))),det,.45);
 }
 diffuseColor.rgb=turf;
 vec3 n1=texture2D(uN,p/1.35+wob).rgb;gN=vec3(n1.b-.5,0.,n1.g-.5)*2.*(1.-smoothstep(4.,45.,d));diffuseColor.rgb*=mix(mix(uStad>.5?.78:.62,uStad>.5?1.12:1.18,n1.r*1.5),1.,smoothstep(4.,40.,d));gN+=vec3(gLean.x,0.,gLean.y)*(uStad>.5?.10:.0);`)
      .replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(gN*.75,0.)).xyz);')
  }
  return m
}

/** Painted lines: thin geometry just above the turf, the blades show through. */
/**
 * Paint lies only millimetres above the turf. From far away the depth buffer cannot tell the two apart (the paint gets
 * holes), so it is drawn a few depth steps nearer; `renderOrder` sorts the paint itself.
 */
export const PAINT_DEPTH = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -16 } as const

export function lineMaterial(color: string, op: number) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.95, transparent: true, opacity: op, depthWrite: false, ...PAINT_DEPTH, envMapIntensity: 0.6 })
  m.onBeforeCompile = (s) => {
    s.uniforms.uN = { value: tex().n }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW;uniform sampler2D uN;${NOISE}`)
      .replace('#include <color_fragment>', `float hh=texture2D(uN,vW.xz/1.35+vec2(gn(vW.xz*.35),gn(vW.xz*.35+9.))*.12).r;float dd=smoothstep(5.,40.,length(vViewPosition));diffuseColor.a*=mix(smoothstep(.02,.30,hh)*.98,.86,dd);diffuseColor.rgb*=mix(.72+.75*hh,.96,dd);`)
  }
  return m
}

type P2 = [number, number]

/** Flat band of width w along the points (on the ground, y = 0). */
export function stripGeo(pts: P2[], w: number, closed = false) {
  const v: number[] = [], ix: number[] = []
  const n = pts.length
  const unit = (d: P2): P2 | null => { const q = Math.hypot(d[0], d[1]); return q ? [d[0] / q, d[1] / q] : null }
  for (let i = 0; i < n; i++) {
    const a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], p = pts[i]
    let d1 = unit([p[0] - a[0], p[1] - a[1]]) || unit([b[0] - p[0], b[1] - p[1]]) || [1, 0]
    const d2 = unit([b[0] - p[0], b[1] - p[1]]) || d1
    if (!d1) d1 = d2
    let nx = -(d1[1] + d2[1]), ny = d1[0] + d2[0]
    const q = Math.hypot(nx, ny) || 1
    nx /= q; ny /= q
    const c = Math.max(0.35, nx * -d1[1] + ny * d1[0]), k = w / 2 / c
    v.push(p[0] + nx * k, 0, p[1] + ny * k, p[0] - nx * k, 0, p[1] - ny * k)
  }
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = i * 2, b = ((i + 1) % n) * 2
    ix.push(a, b, a + 1, b, b + 1, a + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  const nn = new Float32Array(v.length)
  for (let i = 1; i < nn.length; i += 3) nn[i] = 1
  g.setAttribute('normal', new THREE.BufferAttribute(nn, 3))
  g.setIndex(ix)
  return g
}

const arc = (x: number, y: number, r: number, a: number, b: number, n = 40): P2[] =>
  Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [x + Math.cos(t) * r, y + Math.sin(t) * r] })
const rect = (a: number, b: number, c: number, d: number): P2[] => [[a, b], [c, b], [c, d], [a, d]]

interface BoxSpec { pa: number; pw: number; ga?: number; gw?: number; sp: number; d: number }
function box(L: number, W: number, side: number, o: BoxSpec) {
  const f = (x: number, y: number): P2 => (side ? [L - x, y] : [x, y])
  const m = W / 2, g: THREE.BufferGeometry[] = []
  const open = (d: number, h: number) => g.push(stripGeo([f(0, m - h), f(d, m - h), f(d, m + h), f(0, m + h)], 0.12))
  open(o.pa, o.pw)
  if (o.ga && o.gw) open(o.ga, o.gw)
  const s = f(o.sp, m)
  g.push(disc(s[0], s[1], 0.13))
  if (o.d) {
    const a = Math.acos((o.pa - o.sp) / o.d)
    g.push(stripGeo(arc(s[0], s[1], o.d, side ? Math.PI - a : -a, side ? Math.PI + a : a), 0.12))
  }
  return g
}
function disc(x: number, y: number, r: number) {
  const g = new THREE.CircleGeometry(r, 20)
  g.rotateX(-Math.PI / 2)
  g.translate(x, 0, y)
  g.deleteAttribute('uv')
  return g
}

/** Markings of the field (field coordinates, x along the length, z = y across). */
export function fieldLines(type: FieldType, L: number, W: number) {
  if (type === 'empty') return null
  const g: THREE.BufferGeometry[] = []
  const big: BoxSpec = { pa: 16.5, pw: 20.16, ga: 5.5, gw: 9.16, sp: 11, d: 9.15 }
  g.push(stripGeo(rect(0, 0, L, W), 0.12, true))
  if (L === 105) {
    g.push(stripGeo([[L / 2, 0], [L / 2, W]], 0.12), stripGeo(arc(L / 2, W / 2, 9.15, 0, Math.PI * 2, 80), 0.12), disc(L / 2, W / 2, 0.13), ...box(L, W, 0, big), ...box(L, W, 1, big))
    for (const [x, y, a] of [[0, 0, 0], [L, 0, Math.PI / 2], [L, W, Math.PI], [0, W, -Math.PI / 2]]) g.push(stripGeo(arc(x, y, 1, a, a + Math.PI / 2, 10), 0.12))
  } else {
    const k = W / 68
    const o: BoxSpec = { pa: Math.max(6, 16.5 * k * 1.15), pw: Math.min(W / 2 - 1.5, Math.max(6, 20.16 * k)), sp: Math.max(6, 11 * k), d: 0 }
    g.push(stripGeo([[L / 2, 0], [L / 2, W]], 0.1), stripGeo(arc(L / 2, W / 2, Math.max(3, 9.15 * k), 0, Math.PI * 2, 60), 0.1), ...box(L, W, 0, o), ...box(L, W, 1, o))
  }
  return mergeGeometries(g.map((q) => (q.index ? q.toNonIndexed() : q)))
}

/* ---------- equipment ---------- */
const std = (c: THREE.ColorRepresentation, r = 0.5, m = 0, o: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, envMapIntensity: 0.9, ...o })
const cyl = (r: number, h: number, x: number, y: number, z: number, s = 12, r2 = r) => {
  const g = new THREE.CylinderGeometry(r2, r, h, s)
  g.translate(x, y, z)
  return g
}
type P3 = [number, number, number]
function tube(pts: P3[], r = 0.055, s = 10) {
  const gs: THREE.BufferGeometry[] = []
  for (let i = 0; i < pts.length - 1; i++) {
    const a = new THREE.Vector3(...pts[i]), b = new THREE.Vector3(...pts[i + 1])
    const g = new THREE.CylinderGeometry(r, r, a.distanceTo(b), s)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()))
    const mid = a.clone().add(b).multiplyScalar(0.5)
    g.translate(mid.x, mid.y, mid.z)
    gs.push(g)
    const k = new THREE.SphereGeometry(r, s, 6)
    k.translate(...pts[i + 1])
    gs.push(k)
  }
  return mergeGeometries(gs)
}
function netMat() {
  return new THREE.MeshStandardMaterial({ color: '#f4f6f5', map: tex().net, transparent: true, alphaTest: 0.12, side: THREE.DoubleSide, roughness: 0.9, depthWrite: false, opacity: 0.85 })
}
/** Net panel with real-size mesh and a little sag. */
function quad(a: P3, b: P3, c: P3, d: P3, sag = 0, n = 10) {
  const v: number[] = [], u: number[] = [], ix: number[] = []
  const A = [a, b, c, d].map((p) => new THREE.Vector3(...p))
  const w = A[0].distanceTo(A[1]), w2 = A[3].distanceTo(A[2]), h = A[0].distanceTo(A[3])
  const nn = new THREE.Vector3().crossVectors(A[1].clone().sub(A[0]), A[3].clone().sub(A[0])).normalize()
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const s = i / n, t = j / n
    const p = A[0].clone().lerp(A[1], s).lerp(A[3].clone().lerp(A[2], s), t).addScaledVector(nn, sag * Math.sin(Math.PI * s) * Math.sin(Math.PI * t))
    v.push(p.x, p.y, p.z)
    u.push(((s - 0.5) * (w + (w2 - w) * t)) / 0.12, (t * h) / 0.12)
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const q = j * (n + 1) + i
    ix.push(q, q + 1, q + n + 2, q, q + n + 2, q + n + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2))
  g.setIndex(ix)
  g.computeVertexNormals()
  return g
}

/** Goal; origin = middle of the goal line, opens towards +x. */
export function goal(w = 7.32, h = 2.44, dT = 0.9, dB = 2, r = 0.06) {
  const G = new THREE.Group(), z = w / 2 + r
  const fr = new THREE.Mesh(tube([[0, 0, -z], [0, h + r, -z], [0, h + r, z], [0, 0, z]], r, 16), std('#f7f8f6', 0.32))
  const b = new THREE.Mesh(tube([[0, h + r, -z], [-dT, h + r, -z], [-dB, 0.03, -z], [0, 0.03, -z]], r * 0.45, 8), std('#d7dbdc', 0.4, 0.3))
  const c = b.clone()
  c.scale.z = -1
  const cm = (b.material as THREE.MeshStandardMaterial).clone()
  cm.side = THREE.BackSide
  c.material = cm
  const bar = new THREE.Mesh(tube([[-dB, 0.03, -z], [-dB, 0.03, z]], r * 0.45, 8), b.material)
  const net = new THREE.Mesh(
    mergeGeometries([
      quad([-dB, 0.02, -z], [-dB, 0.02, z], [-dT, h + r, z], [-dT, h + r, -z], 0.16),
      quad([-dT, h + r, -z], [-dT, h + r, z], [0, h + r, z], [0, h + r, -z], -0.05),
      quad([0, 0.02, -z], [-dB, 0.02, -z], [-dT, h + r, -z], [0, h + r, -z], 0.03),
      quad([0, 0.02, z], [-dB, 0.02, z], [-dT, h + r, z], [0, h + r, z], -0.03),
    ]),
    netMat(),
  )
  net.castShadow = false
  net.renderOrder = 3
  for (const m of [fr, b, c, bar]) {
    m.castShadow = m.receiveShadow = true
    G.add(m)
  }
  G.add(net)
  return G
}

function M(g: THREE.BufferGeometry, m: THREE.Material) {
  const x = new THREE.Mesh(g, m)
  x.castShadow = x.receiveShadow = true
  return x
}

/** Item types the 3D view shows as equipment (everything else that is no figure or ball is left out). */
export const EQUIPMENT_TYPES = new Set([
  'cone', 'coneFigure', 'disc', 'marker', 'pole', 'discPole', 'slalom', 'flagPole', 'flag', 'dummy', 'poleDummy',
  'figureDummy', 'wall', 'ladder', 'hurdle', 'hurdleRow', 'ring', 'medicineBall', 'jumpBox', 'bench', 'rebounder',
  'bibs', 'bottle', 'agility', 'targetSheet', 'ballNet',
])

export function equipment(type: string, color: string | null) {
  const G = new THREE.Group(), C = color || '#f97316'
  const base = (r = 0.16) => G.add(M(mergeGeometries([cyl(r, 0.03, 0, 0.015, 0, 24, r * 0.96), cyl(r * 0.5, 0.05, 0, 0.05, 0, 20, r * 0.25)]), std('#22272b', 0.85)))
  const v2 = (pr: number[][]) => pr.map((p) => new THREE.Vector2(p[0], p[1]))
  switch (type) {
    case 'cone':
    case 'coneFigure': {
      G.add(M(new THREE.LatheGeometry(v2([[0, 0], [0.135, 0], [0.14, 0.012], [0.118, 0.026], [0.098, 0.034], [0.032, 0.285], [0.022, 0.3], [0.012, 0.3]]), 28), std(C, 0.52, 0, { side: THREE.DoubleSide })))
      const b = M(new THREE.CylinderGeometry(0.057, 0.076, 0.075, 28, 1, true), std('#f5f5f2', 0.5))
      b.position.y = 0.165
      G.add(b)
      break
    }
    case 'disc':
    case 'marker':
      G.add(M(new THREE.LatheGeometry(v2([[0.05, 0.052], [0.062, 0.055], [0.098, 0.012], [0.102, 0], [0.098, 0.004], [0.06, 0.047]]), 28), std(C, 0.5, 0, { side: THREE.DoubleSide })))
      break
    case 'pole':
    case 'discPole':
      G.add(M(cyl(0.0135, 1.6, 0, 0.82, 0), std(C, 0.4)))
      base()
      break
    case 'slalom':
      for (let i = -2; i < 3; i++) G.add(M(cyl(0.0135, 1.6, i * 1.0, 0.82, 0), std(C, 0.4)), M(cyl(0.14, 0.03, i * 1.0, 0.015, 0, 20), std('#22272b', 0.85)))
      break
    case 'flagPole':
    case 'flag': {
      G.add(M(cyl(0.013, 1.6, 0, 0.8, 0), std('#f2f2ee', 0.45)))
      const f = new THREE.PlaneGeometry(0.42, 0.3, 10, 1)
      const p = f.attributes.position
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 13) * 0.028)
      f.translate(0.225, 1.43, 0)
      f.computeVertexNormals()
      G.add(M(f, std(C, 0.75, 0, { side: THREE.DoubleSide })))
      break
    }
    case 'dummy':
    case 'poleDummy':
    case 'figureDummy':
    case 'wall': {
      const s = new THREE.Shape()
      const P = [[0, 1.82], [0.075, 1.8], [0.105, 1.7], [0.085, 1.58], [0.07, 1.53], [0.21, 1.47], [0.27, 1.38], [0.29, 1.05], [0.24, 0.98], [0.215, 0.62], [0.2, 0.22], [0, 0.22]]
      s.moveTo(0, 1.82)
      const r = v2(P.slice(1))
      s.splineThru(r.slice(0, 4))
      for (const p of r.slice(4)) s.lineTo(p.x, p.y)
      for (const p of r.slice(4).reverse().slice(1)) s.lineTo(-p.x, p.y)
      s.splineThru(r.slice(0, 4).reverse().map((p) => new THREE.Vector2(-p.x, p.y)).concat(new THREE.Vector2(0, 1.82)))
      const n = type === 'wall' ? 4 : 1
      for (let i = 0; i < n; i++) {
        const z = (i - (n - 1) / 2) * 0.62
        const g = new THREE.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 10 })
        g.rotateY(Math.PI / 2)
        g.translate(-0.01, 0, z)
        G.add(M(g, std(color || '#e9c21a', 0.6)))
        G.add(M(mergeGeometries([cyl(0.012, 0.24, 0, 0.11, z - 0.12), cyl(0.012, 0.24, 0, 0.11, z + 0.12)]), std('#30363a', 0.5, 0.4)))
        const b = new THREE.BoxGeometry(0.44, 0.035, 0.5)
        b.translate(0, 0.018, z)
        G.add(M(b, std('#24292d', 0.85)))
      }
      break
    }
    case 'ladder': {
      const g: THREE.BufferGeometry[] = [], k: THREE.BufferGeometry[] = []
      for (const z of [-0.21, 0.21]) { const b = new THREE.BoxGeometry(4.6, 0.006, 0.035); b.translate(0, 0.008, z); k.push(b) }
      for (let i = 0; i <= 10; i++) { const b = new THREE.BoxGeometry(0.045, 0.008, 0.42); b.translate(-2.25 + i * 0.45, 0.012, 0); g.push(b) }
      G.add(M(mergeGeometries(k), std('#1d2226', 0.9)), M(mergeGeometries(g), std(color || '#f2c521', 0.6)))
      break
    }
    case 'hurdle':
    case 'hurdleRow': {
      const n = type === 'hurdle' ? 1 : 5
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * 0.9
        G.add(M(tube([[x + 0.13, 0.012, -0.27], [x, 0.012, -0.27], [x, 0.27, -0.27], [x, 0.27, 0.27], [x, 0.012, 0.27], [x + 0.13, 0.012, 0.27]], 0.0125, 8), std(C, 0.45)))
      }
      break
    }
    case 'ring': {
      const g = new THREE.TorusGeometry(0.3, 0.012, 8, 40)
      g.rotateX(Math.PI / 2)
      g.translate(0, 0.013, 0)
      G.add(M(g, std(C, 0.45)))
      break
    }
    case 'medicineBall':
      G.add(M(new THREE.SphereGeometry(0.14, 28, 20).translate(0, 0.14, 0), std(C, 0.75)))
      break
    case 'jumpBox': {
      const b = new THREE.BoxGeometry(0.6, 0.5, 0.75)
      b.translate(0, 0.25, 0)
      G.add(M(b, std('#b98a55', 0.75)))
      break
    }
    case 'bench': {
      const b = new THREE.BoxGeometry(2.4, 0.05, 0.32)
      b.translate(0, 0.42, 0)
      G.add(M(b, std('#c9a26a', 0.7)))
      G.add(M(mergeGeometries([cyl(0.025, 0.4, -1, 0.2, -0.12), cyl(0.025, 0.4, -1, 0.2, 0.12), cyl(0.025, 0.4, 1, 0.2, -0.12), cyl(0.025, 0.4, 1, 0.2, 0.12)]), std('#3a4146', 0.45, 0.5)))
      break
    }
    case 'rebounder': {
      const frame = std('#e8ebea', 0.4)
      G.add(M(tube([[0, 0.05, -0.6], [-0.35, 1.0, -0.6], [-0.35, 1.0, 0.6], [0, 0.05, 0.6], [0, 0.05, -0.6]], 0.02, 8), frame))
      G.add(M(tube([[-0.35, 1, -0.6], [-0.75, 0.03, -0.6]], 0.016, 8), frame), M(tube([[-0.35, 1, 0.6], [-0.75, 0.03, 0.6]], 0.016, 8), frame))
      G.add(new THREE.Mesh(quad([0, 0.05, -0.6], [0, 0.05, 0.6], [-0.35, 1, 0.6], [-0.35, 1, -0.6]), netMat()))
      break
    }
    case 'bibs':
      for (let i = 0; i < 5; i++) {
        const b = new THREE.BoxGeometry(0.34, 0.02, 0.26)
        b.rotateY(i * 0.35)
        b.translate(0, 0.012 + i * 0.02, 0)
        G.add(M(b, std(C, 0.9)))
      }
      break
    case 'bottle':
      G.add(M(mergeGeometries([cyl(0.036, 0.19, 0, 0.095, 0, 18), cyl(0.02, 0.03, 0, 0.205, 0, 12, 0.013)]), std(color || '#dfe7ea', 0.35)))
      break
    case 'agility': {
      // agility ring ladder: six flat hoops in a row
      const g: THREE.BufferGeometry[] = []
      for (let i = 0; i < 6; i++) {
        const t = new THREE.TorusGeometry(0.24, 0.014, 6, 32)
        t.rotateX(Math.PI / 2)
        t.translate((i - 2.5) * 0.55, 0.014, 0)
        g.push(t)
      }
      G.add(M(mergeGeometries(g), std(color || '#f2c521', 0.5)))
      break
    }
    case 'targetSheet': {
      // shooting target hung from a frame: two posts, cross bar and a sheet with rings
      const frame = std('#e8ebea', 0.4)
      G.add(M(tube([[0, 0, -0.9], [0, 1.9, -0.9], [0, 1.9, 0.9], [0, 0, 0.9]], 0.025, 8), frame))
      const c = document.createElement('canvas')
      c.width = c.height = 128
      const g = c.getContext('2d')!
      g.fillStyle = C
      g.fillRect(0, 0, 128, 128)
      g.strokeStyle = '#ffffff'
      g.lineWidth = 7
      for (const r of [52, 34, 16]) { g.beginPath(); g.arc(64, 64, r, 0, Math.PI * 2); g.stroke() }
      const map = new THREE.CanvasTexture(c)
      map.colorSpace = THREE.SRGBColorSpace
      const sheet = new THREE.PlaneGeometry(1.7, 1.6)
      sheet.rotateY(Math.PI / 2)
      sheet.translate(0, 1.05, 0)
      G.add(M(sheet, std('#ffffff', 0.85, 0, { map, side: THREE.DoubleSide })))
      break
    }
    case 'ballNet': {
      // net bag with a few balls
      const g = new THREE.SphereGeometry(0.34, 16, 12)
      g.scale(1, 0.75, 1)
      g.translate(0, 0.26, 0)
      G.add(new THREE.Mesh(g, netMat()))
      const balls: THREE.BufferGeometry[] = []
      for (const [x, y, z] of [[-0.1, 0.11, -0.08], [0.12, 0.11, 0], [-0.02, 0.11, 0.13], [0, 0.31, 0]]) balls.push(new THREE.SphereGeometry(0.11, 16, 12).translate(x, y, z))
      G.add(M(mergeGeometries(balls), std('#f1f2ef', 0.45)))
      G.add(M(cyl(0.02, 0.18, 0, 0.6, 0, 8), std('#22272b', 0.8)))
      break
    }
    default:
      G.add(M(cyl(0.12, 0.03, 0, 0.015, 0, 24), std(C, 0.6)))
  }
  return G
}

/* ---------- ball: classic 12 pentagons / 20 hexagons, drawn into a texture ---------- */
export function ball() {
  const f = (1 + Math.sqrt(5)) / 2, V: number[][] = []
  for (const a of [-1, 1]) for (const b of [-f, f]) V.push([0, a, b], [a, b, 0], [b, 0, a])
  const nz = (v: number[]) => { const l = Math.hypot(v[0], v[1], v[2]); return v.map((x) => x / l) }
  const P = V.map(nz), H: number[][] = []
  const dot = (a: number, b: number) => P[a][0] * P[b][0] + P[a][1] * P[b][1] + P[a][2] * P[b][2]
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++)
    if (dot(i, j) > 0.4 && dot(j, k) > 0.4 && dot(i, k) > 0.4) H.push(nz([0, 1, 2].map((c) => P[i][c] + P[j][c] + P[k][c])))
  const w = 512, h = 256
  const c = document.createElement('canvas'), b = document.createElement('canvas')
  c.width = b.width = w
  c.height = b.height = h
  const g = c.getContext('2d')!, gb = b.getContext('2d')!
  const I = g.createImageData(w, h), B = gb.createImageData(w, h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const th = ((y + 0.5) / h) * Math.PI, ph = ((x + 0.5) / w) * 2 * Math.PI
    const n = [-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)]
    let a = -9, s = -9, pent = false
    const t = (q: number[], pe: boolean, k: number) => {
      const d = (q[0] * n[0] + q[1] * n[1] + q[2] * n[2]) * k
      if (d > a) { s = a; a = d; pent = pe } else if (d > s) s = d
    }
    for (const q of P) t(q, true, 0.9395)
    for (const q of H) t(q, false, 0.9158)
    const e = Math.min(1, Math.max(0, (a - s) / 0.03)), i = (y * w + x) * 4, v = pent ? 26 : 238
    const k = v * (0.45 + 0.55 * e)
    I.data.set([k, k, pent ? k * 1.05 : k * 0.985, 255], i)
    const q = 255 * Math.min(1, (a - s) / 0.05)
    B.data.set([q, q, q, 255], i)
  }
  g.putImageData(I, 0, 0)
  gb.putImageData(B, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 40, 28),
    new THREE.MeshPhysicalMaterial({ map: t, bumpMap: new THREE.CanvasTexture(b), bumpScale: 0.6, roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.35 }),
  )
  m.castShadow = m.receiveShadow = true
  return m
}

/* ---------- surroundings ---------- */
export interface LightPreset {
  sun: P3
  col: string
  int: number
  sky: [string, string, string]
  env: number
  fog: string
  exp: number
  cloud: number
  sunC: string
  night?: number
}
export const LIGHTS: Record<'tag' | 'abend' | 'flutlicht', LightPreset> = {
  tag: { sun: [0.45, 0.85, 0.5], col: '#fff3df', int: 3.3, sky: ['#3f7fc0', '#a9cbe4', '#e4edf0'], env: 0.62, fog: '#cfdfe6', exp: 0.92, cloud: 0.8, sunC: '#fff7e6' },
  abend: { sun: [-0.8, 0.34, 0.42], col: '#ffc98f', int: 3.9, sky: ['#3e6593', '#e2b58f', '#f7d2a4'], env: 0.52, fog: '#e6c6a8', exp: 0.95, cloud: 0.65, sunC: '#ffdca8' },
  flutlicht: { sun: [0.38, 0.86, 0.42], col: '#eef4ff', int: 3.4, sky: ['#060b16', '#0e1a2c', '#1c2b3f'], env: 0.3, fog: '#121c2a', exp: 1.02, cloud: 0.12, sunC: '#000000', night: 1 },
}

export function skyMaterial() {
  const u = {
    a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() },
    s: { value: new THREE.Vector3() }, sc: { value: new THREE.Color() }, cl: { value: 0.6 },
  }
  return new THREE.ShaderMaterial({
    uniforms: u,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 v;uniform vec3 a,b,c,s,sc;uniform float cl;${NOISE}
 void main(){vec3 d=normalize(v);float h=max(d.y,0.);vec3 k=mix(c,b,smoothstep(0.,.16,h));k=mix(k,a,smoothstep(.10,.75,h));float m=max(dot(d,normalize(s)),0.);k+=sc*(pow(m,900.)*6.+pow(m,40.)*.16+pow(m,7.)*.09);
 vec2 p=d.xz/(d.y+.16)*1.15;float n=gf(p*1.2)+.35*gf(p*3.1+5.)-.17;float q=smoothstep(.50,.92,n)*smoothstep(.015,.22,d.y)*cl;float sh=smoothstep(.5,1.05,gf((p+normalize(s).xz*.18)*1.2)+.2);k=mix(k,mix(vec3(1.),b*.86+.12,sh*.55)*mix(vec3(1.),c,.35),q*.85);gl_FragColor=vec4(k,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
  })
}

/** Trees, ball fence and floodlight masts around the field. */
export function surroundings(L: number, W: number) {
  const G = new THREE.Group()
  const R = Math.max(L, W) * 0.5 + 44
  tex().trees.forEach((t, i) => {
    const r = R + (i ? 0 : 26), h = i ? 13 : 21
    const g = new THREE.CylinderGeometry(r, r, h, 72, 1, true)
    const q = t.clone()
    q.repeat.set(Math.max(2, Math.round(r / (i ? 17 : 26))), 1)
    q.needsUpdate = true
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: q, side: THREE.BackSide, transparent: true, premultipliedAlpha: true, alphaTest: 0.3 }))
    m.position.y = h / 2 - 0.6
    m.userData.tree = 1
    m.renderOrder = i - 5
    G.add(m)
  })
  const fx = L / 2 + 9, fz = W / 2 + 8, ps: THREE.BufferGeometry[] = [], rail: THREE.BufferGeometry[] = []
  const post = (x: number, z: number) => ps.push(cyl(0.03, 1.1, x, 0.55, z, 8))
  const run = (a: P2, b: P2) => {
    const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3)
    for (let i = 0; i < n; i++) post(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)
    rail.push(tube([[a[0], 1.1, a[1]], [b[0], 1.1, b[1]]], 0.028, 6), tube([[a[0], 0.55, a[1]], [b[0], 0.55, b[1]]], 0.018, 6))
  }
  run([-fx, -fz], [fx, -fz]); run([fx, -fz], [fx, fz]); run([fx, fz], [-fx, fz]); run([-fx, fz], [-fx, -fz])
  const f = new THREE.Mesh(mergeGeometries([...ps, ...rail]), std('#c9cfd1', 0.45, 0.55))
  f.castShadow = true
  G.add(f)
  const lamps: THREE.BufferGeometry[] = []
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (L / 2 + 13), z = sz * (W / 2 + 12)
    lamps.push(cyl(0.17, 17, x, 8.5, z, 10, 0.09))
    const b = new THREE.BoxGeometry(2.6, 1.1, 0.22)
    b.rotateX(0.45 * (sz > 0 ? 1 : -1))
    b.rotateY(-sx * sz * 0.6)
    b.translate(x, 17, z)
    lamps.push(b)
  }
  const lm = new THREE.Mesh(mergeGeometries(lamps.map((g) => g.toNonIndexed())), std('#9aa3a7', 0.5, 0.4))
  lm.castShadow = false
  G.add(lm)
  const gl: THREE.BufferGeometry[] = []
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (L / 2 + 13), z = sz * (W / 2 + 12)
    const p = new THREE.PlaneGeometry(2.4, 0.95)
    p.rotateY(sz > 0 ? Math.PI : 0)
    p.rotateX(0.45 * (sz > 0 ? 1 : -1))
    p.rotateY(-sx * sz * 0.6)
    p.translate(x, 17, z - sz * 0.16)
    gl.push(p)
  }
  const glow = new THREE.Mesh(mergeGeometries(gl), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5.2, 5.6), side: THREE.DoubleSide, fog: false }))
  glow.userData.glow = 1
  G.add(glow)
  return G
}

/* ---------- zones and text on the turf ---------- */
export interface ZoneLike {
  x: number
  y: number
  width: number
  height: number
  rotation: number
  shape: string
  color: string
  fillColor: string
  fillOpacity: number
  dashed: boolean
  label: string
  corners: { x: number; y: number }[] | null
  noBorder?: boolean
}

export function zone(z: ZoneLike, ox: number, oy: number) {
  const G = new THREE.Group()
  const w = z.width, h = z.height
  let pts: P2[]
  if (z.shape === 'ellipse') pts = arc(0, 0, 1, 0, Math.PI * 2 * (63 / 64), 63).map((p) => [(p[0] * w) / 2, (p[1] * h) / 2])
  else if (z.shape === 'triangle') pts = [[0, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]
  else pts = rect(-w / 2, -h / 2, w / 2, h / 2)
  // corners are relative to the middle of the zone (data model)
  if (z.corners && z.corners.length > 2) pts = z.corners.map((c) => [c.x, c.y])
  if (z.fillOpacity > 0) {
    const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], -p[1])))
    const g = new THREE.ShapeGeometry(s)
    g.rotateX(-Math.PI / 2)
    const p = g.attributes.normal
    for (let i = 0; i < p.count; i++) p.setXYZ(i, 0, 1, 0)
    const m = new THREE.MeshStandardMaterial({
      color: new THREE.Color(z.fillColor || z.color).multiplyScalar(0.95).addScalar(0.035), transparent: true,
      opacity: Math.min(0.85, z.fillOpacity), depthWrite: false, roughness: 1, ...PAINT_DEPTH, envMapIntensity: 0.5,
    })
    const q = new THREE.Mesh(g, m)
    q.receiveShadow = true
    q.position.y = 0.004
    q.renderOrder = 1
    G.add(q)
  }
  if (!z.noBorder) {
    let g: THREE.BufferGeometry
    if (z.dashed) {
      const gs: THREE.BufferGeometry[] = []
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 1.2))
        const f = (t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
        for (let k = 0; k < n; k++) gs.push(stripGeo([f(k / n), f((k + 0.58) / n)], 0.09))
      }
      g = mergeGeometries(gs)
    } else g = stripGeo(pts, 0.09, true)
    const q = new THREE.Mesh(g, lineMaterial(z.color || '#ffffff', 0.95))
    q.position.y = 0.008
    q.receiveShadow = true
    q.renderOrder = 2
    G.add(q)
  }
  if (z.label) {
    const q = turfText(z.label, 99, Math.min(Math.max(h, w) * 0.22, 5))
    // how far the name may move along and across the field and still lie in its zone
    const a = ((z.rotation || 0) * Math.PI) / 180
    Object.assign(q.userData, { w, h, reachX: (Math.abs(Math.cos(a)) * w + Math.abs(Math.sin(a)) * h) / 2, reachY: (Math.abs(Math.sin(a)) * w + Math.abs(Math.cos(a)) * h) / 2 })
    G.add(q)
  }
  G.position.set(z.x - ox, 0, z.y - oy)
  G.rotation.y = -((z.rotation || 0) * Math.PI) / 180
  return G
}

export function turfText(txt: string, maxW: number, h: number) {
  const c = document.createElement('canvas')
  const g = c.getContext('2d')!
  const F = '700 180px "Barlow Condensed","Arial Narrow",sans-serif'
  g.font = F
  const w = Math.ceil(g.measureText(txt).width) + 20
  c.width = w
  c.height = 200
  g.font = F
  g.textBaseline = 'middle'
  g.lineJoin = 'round'
  g.lineWidth = 16
  g.strokeStyle = 'rgba(10,24,12,0.75)'
  g.strokeText(txt, 10, 108)
  g.fillStyle = '#fff'
  g.fillText(txt, 10, 108)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  let H = h, Wd = (h * w) / 200
  if (Wd > maxW) { H *= maxW / Wd; Wd = maxW }
  H *= 1.25
  const p = new THREE.PlaneGeometry(Wd, H)
  p.rotateX(-Math.PI / 2)
  const m = new THREE.Mesh(p, new THREE.MeshStandardMaterial({ map: t, transparent: true, opacity: 0.95, depthWrite: false, roughness: 1, ...PAINT_DEPTH }))
  m.position.y = 0.01
  m.renderOrder = 2
  m.userData = { txt: 1, tw: Wd, th: H, opacity: 0.95 }
  m.receiveShadow = true
  return m
}
