// Human player figures: skinned meshes with one material (skin, kit, boots, hair and eyes told
// apart per vertex), poses sampled from motion clips. Ported from the stand-alone 3D planer
// (vorlagen/3d-paket, players.js). Bodies: MakeHuman (CC0); run and kick motions: CMU Graphics Lab
// Motion Capture Database; everything else drawn by the planer itself.

import * as THREE from 'three'
import { MeshoptDecoder } from 'meshoptimizer'
import { sharedGpu } from './sharedGpu'

const NB = 21

export interface Clip {
  n: number
  o: number
  q: Int16Array
  h: Int16Array
}
interface Variant {
  lods: THREE.BufferGeometry[]
  J: THREE.Vector3[]
  inv: THREE.Matrix4[]
}

/** Loaded once per page and kept (CPU side); GPU copies are freed with each 3D view. */
export let clips: Record<string, Clip> = {}
let variants: Variant[] = []
let parents: number[] = []
let skinTex: THREE.Texture
let clothTex: THREE.Texture
let digitTex: THREE.CanvasTexture
let loaded: Promise<void> | null = null

async function texture(src: string, srgb: boolean) {
  const i = new Image()
  i.src = src
  await i.decode()
  const t = new THREE.Texture(i)
  t.needsUpdate = true
  t.anisotropy = 4
  t.generateMipmaps = true
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Atlas with the digits 0–9, drawn here. */
function digits() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 160
  const g = c.getContext('2d')!
  g.fillStyle = '#000'
  g.fillRect(0, 0, 1024, 160)
  g.fillStyle = '#fff'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = '800 150px "Barlow Condensed","Arial Narrow",sans-serif'
  for (let i = 0; i < 10; i++) {
    g.save()
    g.translate((i + 0.5) * 102.4, 86)
    const w = g.measureText('' + i).width
    g.scale(Math.min(1.15, 86 / w), 1)
    g.fillText('' + i, 0, 0)
    g.restore()
  }
  const t = new THREE.CanvasTexture(c)
  t.anisotropy = 4
  return t
}

/** Unpacks the model file; servers may already have removed the gzip layer. */
export async function gunzipIfNeeded(bytes: Uint8Array): Promise<Uint8Array> {
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes
  if (typeof DecompressionStream !== 'undefined') {
    const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'))
    return new Uint8Array(await new Response(stream).arrayBuffer())
  }
  const { gunzipSync } = await import('fflate')
  return gunzipSync(bytes)
}

export function loadPlayers(model: () => Promise<Uint8Array>, skinUrl: string, clothUrl: string) {
  loaded ??= decodePlayers(model, skinUrl, clothUrl).catch((e) => {
    loaded = null
    throw e
  })
  return loaded
}

async function decodePlayers(model: () => Promise<Uint8Array>, skinUrl: string, clothUrl: string) {
  await MeshoptDecoder.ready
  const raw = await gunzipIfNeeded(await model())
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength)
  const hl = view.getUint32(0, true)
  const H = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + hl)))
  const base = 4 + hl
  const at = ([o, l]: [number, number]) => raw.subarray(base + o, base + o + l)
  const dv = (n: number, s: number, r: [number, number]) => {
    const o = new Uint8Array(n * s)
    MeshoptDecoder.decodeVertexBuffer(o, n, s, at(r))
    return o.buffer
  }
  ;[skinTex, clothTex] = await Promise.all([texture(skinUrl, false), texture(clothUrl, false)])
  clothTex.wrapS = clothTex.wrapT = THREE.RepeatWrapping
  digitTex = digits()
  for (const t of [skinTex, clothTex, digitTex]) sharedGpu.add(t)
  parents = H.anim.parents
  variants = H.V.map((v: any) => {
    const g = new THREE.BufferGeometry(), n = v.n, ib = new Uint8Array(v.ni * 4)
    MeshoptDecoder.decodeIndexBuffer(ib, v.ni, 4, at(v.i))
    g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(dv(n, 8, v.p)), 4, true))
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(dv(n, 4, v.nr)), 4, true))
    g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(dv(n, 4, v.uv)), 2, true))
    g.setAttribute('part', new THREE.BufferAttribute(new Uint8Array(dv(n, 4, v.a)), 4, false))
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(dv(n, 4, v.j)), 4, false))
    g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(dv(n, 4, v.w)), 4, true))
    const idx = new THREE.BufferAttribute(new Uint32Array(ib.buffer), 1)
    const lods = v.lod.map(([s, c]: [number, number]) => {
      const q = new THREE.BufferGeometry()
      for (const k in g.attributes) q.setAttribute(k, g.attributes[k])
      q.setIndex(idx)
      q.setDrawRange(s, c)
      q.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 2.6)
      q.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -0.1, -1), new THREE.Vector3(1, 2, 1))
      sharedGpu.add(q)
      return q
    })
    return {
      lods,
      J: v.joints.map((j: number[]) => new THREE.Vector3(j[0], j[1], j[2])),
      inv: v.joints.map((j: number[]) => new THREE.Matrix4().makeTranslation(-j[0], -j[1], -j[2])),
    }
  })
  const A = at(H.anim.at)
  const ab = A.buffer.slice(A.byteOffset, A.byteOffset + A.length) as ArrayBuffer
  const next: Record<string, Clip> = {}
  for (const k in H.anim.clips) {
    const c = H.anim.clips[k]
    next[k] = { ...c, q: new Int16Array(ab, c.o, c.n * NB * 4), h: new Int16Array(ab, c.o + c.n * NB * 8, c.n * 3) }
  }
  clips = next
}

/** Frees the GPU copies of the shared figure data (the CPU data stays for the next opening). */
export function releasePlayerGpu() {
  for (const v of variants) for (const g of v.lods) g.dispose()
  skinTex?.dispose()
  clothTex?.dispose()
  digitTex?.dispose()
}

/* ---- one material for the whole figure: skin, kit, boots, hair and eyes are told apart per vertex ---- */
const common = `varying vec3 vR;varying vec3 vRN;varying vec4 vPt;varying vec3 vAX;varying vec3 vAY;`
const kitU = () => ({
  uShirt: { value: new THREE.Color() }, uTrim: { value: new THREE.Color() }, uShorts: { value: new THREE.Color() },
  uSocks: { value: new THREE.Color() }, uSkin: { value: new THREE.Color() }, uHair: { value: new THREE.Color() },
  uBoot: { value: new THREE.Color() }, uIris: { value: new THREE.Color() }, uNum: { value: new THREE.Vector4(-1, -1, 0, 0) },
  uGk: { value: 0 }, uBeard: { value: 0.4 }, uSel: { value: 0 }, uDim: { value: 0 },
  uSkinT: { value: null as THREE.Texture | null }, uCloth: { value: null as THREE.Texture | null }, uDig: { value: null as THREE.Texture | null },
})
type KitUniforms = ReturnType<typeof kitU>

function vertex(s: string) {
  return s
    .replace('#include <common>', `#include <common>\nattribute vec4 part;uniform float uGk;${common}`)
    .replace('#include <uv_vertex>', '#include <uv_vertex>\nvR=position*2.2;vRN=normal;vPt=vec4(part.x,part.y/255.,part.z/255.,part.w/255.);')
    .replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\n#ifdef USE_SKINNING\nmat3 sM3=mat3(skinMatrix);vAX=normalMatrix*sM3[0];vAY=normalMatrix*sM3[1];\n#endif')
    .replace('#include <begin_vertex>', 'vec3 transformed=position*2.2;if(uGk>.5){if(part.x>8.5&&part.x<9.5)transformed+=normal*.0075;else if(part.x>7.5&&part.x<8.5)transformed+=normal*.0085;}')
}

function playerMaterial() {
  const U = kitU()
  U.uSkinT.value = skinTex
  U.uCloth.value = clothTex
  U.uDig.value = digitTex
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.8, metalness: 0, sheen: 1, sheenRoughness: 0.55, sheenColor: 0xffffff, side: THREE.DoubleSide, shadowSide: THREE.FrontSide, envMapIntensity: 1 })
  m.defines = { ...m.defines, USE_UV: '' }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U)
    s.vertexShader = vertex(s.vertexShader)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${common}
uniform vec3 uShirt,uTrim,uShorts,uSocks,uSkin,uHair,uBoot,uIris;uniform vec4 uNum;uniform float uGk,uBeard,uSel,uDim;uniform sampler2D uSkinT,uCloth,uDig;
float gRough,gSheen,gBump,gSSS;float pid;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float dig(float d,vec2 p){if(d<-.5||p.x<0.||p.x>1.||p.y<0.||p.y>1.)return 0.;return texture2D(uDig,vec2((d+p.x)/10.,p.y)).r;}
float aastep(float e,float x){float w=fwidth(x)*.75+1e-5;return smoothstep(e-w,e+w,x);}`)
      .replace('#include <color_fragment>', `
pid=floor(vPt.x+.5);float ax=vPt.y,ao=vPt.z;gRough=.8;gSheen=0.;gBump=0.;gSSS=0.;vec3 col=vec3(1.);
bool gkA=uGk>.5&&pid>7.5&&pid<8.5,gkH=uGk>.5&&pid>8.5;
if(pid<.5||(pid>7.5&&!gkA&&!gkH)){vec3 t=texture2D(uSkinT,vec2(vUv.x,1.-vUv.y)*vec2(1.,-1.)+vec2(0.,1.)).rgb;float lum=dot(uSkin,vec3(.3,.6,.1));
 col=uSkin*(t.r/.80);col=mix(col,col*vec3(1.02,.62,.56),t.g*(.55+.5*lum));float hr=smoothstep(.02,.9,t.b);float yb=max(smoothstep(1.665,1.69,vR.y),smoothstep(.05,.03,vR.z));
 col=mix(col,uHair*.62,hr*mix(uBeard,.86,yb));gRough=.50+.10*t.r-.10*t.g;gSSS=1.;if(uGk<.5||pid<.5)gBump=0.;}
else if(pid<1.5||gkA){col=uShirt;float tr=pid<1.5?ax:0.;
 float bk=vRN.z<0.?1.:0.;
 if(pid<1.5){
  float cuff=aastep(.35,tr);float isHem=step(vR.y,.95);col=mix(col,uTrim,cuff*(1.-isHem));
  if(uNum.x>-1.5&&(uNum.x>-.5||uNum.y>-.5)){vec2 q;float a=0.;float two=step(-.5,uNum.x)*step(-.5,uNum.y);float hh=mix(.10,.235,bk),yy=mix(1.315,1.165,bk);
   if(abs(vRN.z)>.25&&abs(vR.x)<.17){float wd=hh*.56;float xx=(bk>.5?-vR.x:vR.x)-(bk>.5?0.:.075);q=vec2(xx/wd,(vR.y-yy)/hh);
    if(two>.5)a=max(dig(uNum.x,q+vec2(1.,0.)),dig(uNum.y,q));else a=dig(uNum.y>-.5?uNum.y:uNum.x,q+vec2(.5,0.));}
   col=mix(col,uTrim,smoothstep(.35,.65,a));gRough=mix(.8,.55,a);} }
 gSheen=1.;gBump=1.;gRough=.78;}
else if(pid<2.5){col=uShorts;gSheen=1.;gBump=.9;gRough=.76;}
else if(pid<3.5){col=uSocks;col=mix(col,uTrim,step(.452,vR.y)*step(vR.y,.468));col*=.93+.10*sin(atan(vR.z,abs(vR.x)-.17)*70.);gSheen=.7;gBump=.22;gRough=.92;}
else if(pid<4.5){col=mix(uBoot,vec3(.93),step(.5,ax));gRough=ax>.5?.7:.30;}
else if(pid<5.5){col=mix(uBoot*.35,vec3(.06),.6);gRough=.5;}
else if(pid<6.5){vec2 q=(vUv*40.-20.);float s=vn(vec2(q.x*70.,q.y*3.));float s2=vn(vec2(q.x*160.+9.,q.y*5.));float ed=vPt.w,sn=s*.62+s2*.38;if(ed<.10+.62*sn||(ax>.02&&sn<ax*.80))discard;
 col=uHair*(.50+.55*s+.45*ax)*(.75+.5*s2);gRough=.52;gSSS=.0;}
else if(pid<7.5){float a=ax*1.5;float ir=smoothstep(.50,.46,a),pu=smoothstep(.21,.18,a);float rim=smoothstep(.36,.49,a);col=mix(vec3(.62,.58,.55),mix(uIris*1.25,uIris*.35,rim),ir);col=mix(col,vec3(.012),pu);gRough=.08;}
if(gkH){col=mix(vec3(.93),uTrim,step(.5,vRN.y)*.85);gRough=.72;gBump=.25;gSheen=.3;}
ao=mix(1.,ao,.92);float aoD=pow(clamp(ao,0.,1.),1.15);
col*=mix(vec3(1.),mix(vec3(aoD),vec3(pow(aoD,.62),pow(aoD,.95),pow(aoD,1.05)),gSSS),.62);
diffuseColor.rgb=col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if(gBump>0.){vec3 w=abs(vRN);w=pow(w,vec3(4.));w/=w.x+w.y+w.z;vec2 a=texture2D(uCloth,vR.xy*1.9).rg-.5,b=texture2D(uCloth,vR.zy*1.9+.37).rg-.5,c=texture2D(uCloth,vR.xz*1.9+.71).rg-.5;
 vec3 g=vec3(a.x,a.y,0.)*w.z+vec3(0.,b.y,b.x)*w.x+vec3(c.x,0.,c.y)*w.y;float amp=pid<1.5?mix(.55,1.05,smoothstep(1.34,1.05,vR.y))+.35*smoothstep(.17,.26,abs(vR.x)):1.;
 vec3 AX=normalize(vAX),AY=normalize(vAY),AZ=cross(AX,AY);normal=normalize(normal-(AX*g.x+AY*g.y+AZ*g.z)*gBump*amp*.85*(gl_FrontFacing?1.:-1.));}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
material.sheenColor=vec3(.045)*gSheen+diffuseColor.rgb*.10*gSheen;material.specularColor*=pid<.5||pid>7.5?.75:1.;`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
reflectedLight.indirectDiffuse*=mix(1.,vPt.z,.75);reflectedLight.indirectSpecular*=vPt.z*vPt.z;reflectedLight.directSpecular*=smoothstep(.1,.6,vPt.z);
{float fr=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);reflectedLight.indirectDiffuse+=gSSS*fr*uSkin*vec3(.10,.045,.03);}`)
      .replace('#include <opaque_fragment>', `outgoingLight=mix(outgoingLight,outgoingLight*.55+vec3(1.,.62,.2)*.5*pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.),uSel);\n#include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => 'player'
  m.userData.U = U
  return m
}

function depthMaterial(U: KitUniforms) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })
  m.defines = { USE_UV: '' }
  m.onBeforeCompile = (s) => {
    s.uniforms.uGk = U.uGk
    s.vertexShader = vertex(s.vertexShader)
  }
  m.customProgramCacheKey = () => 'playerD'
  return m
}

const SKINS = ['#d9a486', '#cb9170', '#ad7a56', '#86553a', '#603c28', '#3f271b']
const HAIRS = ['#17110d', '#2a1a10', '#4a2f1b', '#7b5430', '#b98d52', '#120e0c']
/** Look per variant: skin, hair colour, beard, iris */
const LOOKS: [number, number, number, string][] = [
  [0, 3, 0.42, '#5b7f97'], [5, 0, 0.25, '#2a1709'], [1, 1, 0.55, '#4a3018'], [3, 0, 0.2, '#2e1a0c'],
  [1, 5, 0.1, '#24150b'], [0, 4, 0.62, '#6b8a6a'], [4, 0, 0.55, '#2a1709'], [2, 1, 0.65, '#38220f'],
  [0, 2, 0.12, '#4f7088'], [1, 2, 0.7, '#59421f'], [2, 0, 0.35, '#2e1a0c'], [0, 1, 0.55, '#47687c'],
]
const LOOKV = [0, 1, 2, 3, 4, 5, 1, 2, 5, 0, 3, 2]
export const NLOOK = LOOKS.length

const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1)

export class Pose {
  q = new Float32Array(NB * 4)
  h = new Float32Array(3)
  clear() {
    this.q.fill(0)
    this.h.fill(0)
  }
}

/** Samples a clip (looping or clamped) and mixes it into the pose accumulator. */
export function sample(c: Clip, f: number, loop: boolean, out: Pose, w: number, mirror = false) {
  const n = c.n
  let i0: number, i1: number, k: number
  if (loop) { f = ((f % n) + n) % n; i0 = Math.floor(f); i1 = (i0 + 1) % n; k = f - i0 }
  else { f = Math.min(n - 1, Math.max(0, f)); i0 = Math.floor(f); i1 = Math.min(n - 1, i0 + 1); k = f - i0 }
  const Q = c.q, o = out.q
  for (let b = 0; b < NB; b++) {
    let s = b
    if (mirror && b > 4) s = b > 12 ? b - 8 : b + 8
    const a = (i0 * NB + s) * 4, e = (i1 * NB + s) * 4
    let d = 0
    for (let j = 0; j < 4; j++) d += Q[a + j] * Q[e + j]
    const sg = d < 0 ? -1 : 1
    const x = (Q[a] * (1 - k) + Q[e] * k * sg) / 32767
    let y = (Q[a + 1] * (1 - k) + Q[e + 1] * k * sg) / 32767
    let z = (Q[a + 2] * (1 - k) + Q[e + 2] * k * sg) / 32767
    const t = (Q[a + 3] * (1 - k) + Q[e + 3] * k * sg) / 32767
    if (mirror) { y = -y; z = -z }
    const p = b * 4, dd = o[p] * x + o[p + 1] * y + o[p + 2] * z + o[p + 3] * t, g = dd < 0 ? -w : w
    o[p] += x * g; o[p + 1] += y * g; o[p + 2] += z * g; o[p + 3] += t * g
  }
  for (let j = 0; j < 3; j++) {
    const v = (c.h[i0 * 3 + j] * (1 - k) + c.h[i1 * 3 + j] * k) / 8000
    out.h[j] += v * w * (mirror && j === 0 ? -1 : 1)
  }
}

/** Pose b replaces a with bone group weights: lower / upper body. */
export function mix(a: Pose, b: Pose, wl: number, wu: number) {
  for (let i = 0; i < NB; i++) {
    const w = i >= 1 && (i <= 8 || (i >= 13 && i <= 16)) ? wu : wl
    if (w <= 0) continue
    const p = i * 4
    nrm(a.q, p)
    nrm(b.q, p)
    let d = 0
    for (let j = 0; j < 4; j++) d += a.q[p + j] * b.q[p + j]
    const s = d < 0 ? -1 : 1
    for (let j = 0; j < 4; j++) a.q[p + j] = a.q[p + j] * (1 - w) + b.q[p + j] * w * s
  }
  for (let j = 0; j < 3; j++) a.h[j] = a.h[j] * (1 - wl) + b.h[j] * wl
}

function nrm(q: Float32Array, p: number) {
  const l = Math.hypot(q[p], q[p + 1], q[p + 2], q[p + 3]) || 1
  for (let j = 0; j < 4; j++) q[p + j] /= l
}

export interface KitColors {
  shirt: string
  trim: string
  shorts: string
  socks: string
  boot?: string
  gk: boolean
  num: string | null
}

export class Figure {
  group = new THREE.Group()
  inner = new THREE.Group()
  mat = playerMaterial()
  U: KitUniforms = this.mat.userData.U
  depth = depthMaterial(this.U)
  bones = Array.from({ length: NB }, () => new THREE.Bone())
  pose = new Pose()
  lod = 1
  look = 0
  V!: Variant
  mesh?: THREE.SkinnedMesh
  sk?: THREE.Skeleton
  off: THREE.Vector3[] = []
  /** Last drawn place on the ground (world x, z) and turn */
  pos: [number, number] | null = null
  yaw = 0

  constructor(look = 0) {
    this.group.add(this.inner)
    for (const b of this.bones) b.matrixAutoUpdate = false
    this.setLook(look)
  }

  setLook(l: number) {
    l = ((l % NLOOK) + NLOOK) % NLOOK
    this.look = l
    const V = (this.V = variants[LOOKV[l]])
    const [sk, h, bd, ir] = LOOKS[l]
    if (this.mesh) this.inner.remove(this.mesh)
    this.sk?.dispose()
    this.mesh = new THREE.SkinnedMesh(V.lods[this.lod], this.mat)
    this.mesh.customDepthMaterial = this.depth
    this.mesh.castShadow = this.mesh.receiveShadow = true
    this.mesh.frustumCulled = false
    this.mesh.bindMode = 'detached'
    this.sk = new THREE.Skeleton(this.bones, V.inv)
    this.mesh.bind(this.sk, new THREE.Matrix4())
    this.mesh.bindMatrixInverse.identity()
    this.inner.add(this.mesh)
    this.off = V.J.map((j, i) => (parents[i] < 0 ? j.clone() : j.clone().sub(V.J[parents[i]])))
    this.U.uSkin.value.set(SKINS[sk])
    this.U.uHair.value.set(HAIRS[h])
    this.U.uBeard.value = bd
    this.U.uIris.value.set(ir)
  }

  setLod(l: number) {
    if (l !== this.lod && this.mesh) {
      this.lod = l
      this.mesh.geometry = this.V.lods[l]
    }
  }

  kit(k: KitColors) {
    const U = this.U
    U.uShirt.value.set(k.shirt)
    U.uTrim.value.set(k.trim)
    U.uShorts.value.set(k.shorts)
    U.uSocks.value.set(k.socks)
    U.uBoot.value.set(k.boot || '#16181c')
    U.uGk.value = k.gk ? 1 : 0
    const n = k.num == null || k.num === '' ? null : Math.max(0, Math.min(99, parseInt(k.num, 10)))
    if (n == null || isNaN(n)) U.uNum.value.set(-1, -1, 0, 0)
    else U.uNum.value.set(n > 9 ? Math.floor(n / 10) : -1, n % 10, 0, 0)
  }

  /** Writes bone matrices directly in model space (the skeleton is evaluated here, not by the scene graph). */
  apply(root: THREE.Matrix4) {
    const P = this.pose
    for (let i = 0; i < NB; i++) {
      nrm(P.q, i * 4)
      _q.fromArray(P.q, i * 4)
      if (i === 0) _v.fromArray(P.h)
      else _v.copy(this.off[i])
      _m.compose(_v, _q, _s)
      const b = this.bones[i]
      if (i === 0) b.matrixWorld.multiplyMatrices(root, _m)
      else b.matrixWorld.multiplyMatrices(this.bones[parents[i]].matrixWorld, _m)
    }
  }

  bonePos(i: number, o: THREE.Vector3) {
    return o.setFromMatrixPosition(this.bones[i].matrixWorld)
  }

  dispose() {
    this.mat.dispose()
    this.depth.dispose()
    this.sk?.dispose()
  }
}
