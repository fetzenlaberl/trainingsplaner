// The 3D figure view: a real 3D scene with human figures for a drill. three.js runs here without
// React; src/components/Figures3dView.tsx is the thin React shell. This module (with three.js,
// meshoptimizer and the model files) is loaded only when the view opens.
//
// Built from the scene parts of the stand-alone 3D planer (vorlagen/3d-paket, app.js). The view
// only reads the drill. The same time always gives the same picture: the figures' idle motion
// follows the drill time, not the clock.

import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { Drill } from '../model/types'
import { ASSET_URLS, fetchModel } from './assets'
import { drillPose, drillViewAt } from './drillCamera'
import { fieldLayout, type FieldLayout } from './field'
import { buildMotion, goalOfItem, isFig, isGk, type GoalInfo, type Motion, type MotionItem } from './motion'
import * as F from './pitch'
import * as P from './players'
import { sharedGpu, viewClosed, viewOpened } from './sharedGpu'
import { figureLookOf } from '../model/p3'
import { actionArea } from './actionArea'
import { fieldMarks } from './fieldMarks'
import { labelVisibility, placeLabels, type LabelBox, type LabelPlace } from './labelPlace'
import { marksRange } from '../field/pitchMarks'
import { createSigns, type SignSource } from './signs'
import { resolveTurf, type TurfChoice, type TurfPattern } from './turf'

/**
 * 'regie': glides between the cameras remembered in the scenes (`scene.p3.cam`);
 * 'uebung': the camera of the normal 3D view (`drill.camera`, `scene.camera`);
 * 'nah': from the side line, only the area where something moves (`actionArea`).
 */
export type CameraView = 'seite' | 'nah' | 'ende' | 'tief' | 'oben' | 'ball' | 'regie' | 'uebung' | 'frei'
export type LightName = keyof typeof F.LIGHTS
export interface StageOptions {
  light: LightName
  /** Size of the figures (1 = true to life) */
  size: number
  /** Shirt numbers from the label */
  nums: boolean
  turf?: TurfChoice
  pattern?: TurfPattern
  /** Grid, pressing marks, funnel … of the pitch and their labels */
  marks?: boolean
  markLabels?: boolean
  /** Texts, text boxes, crests and pictures */
  texts?: boolean
  /** Standing players look at the ball (default) instead of the direction drawn */
  faceBall?: boolean
}
const DUMMY_TYPES = new Set(['dummy', 'poleDummy', 'figureDummy', 'wall'])
export type Stage3dDrill = Pick<Drill, 'fieldType' | 'pitch' | 'scenes' | 'camera'> & { stepTiming: boolean }

export interface Stage3d {
  setDrill(drill: Stage3dDrill): void
  /** Draws the drill at this time (ms of the timeline; up to the outro after the last scene). */
  renderAt(timeMs: number): void
  /** Chooses a camera; `animate` false jumps there at once (pictures, video). */
  setView(view: CameraView, animate?: boolean): void
  /** Where the camera stands and looks (to give a picture or video the same view) */
  cameraPose(): CameraPose
  /** Puts the camera there (view 'frei'). */
  setCameraPose(pose: CameraPose): void
  setOptions(options: StageOptions): void
  resize(width: number, height: number): void
  /** Length of the timeline and end of the motion (outro included), in ms */
  durations(): { timeline: number; motion: number }
  /** Number of GPU geometries and textures (to check that nothing piles up) */
  memory(): { geometries: number; textures: number }
  /** Resolves when all texts and pictures of the drill are drawn (before saving a picture or video) */
  signsReady(): Promise<void>
  dispose(): void
}

/** Camera place and the point it looks at (world meters). */
export interface CameraPose {
  position: [number, number, number]
  target: [number, number, number]
  /** Opening of the lens relative to the usual one (missing = 1; the view "Wie Übung" has its own) */
  lens?: number
}

/**
 * How much detail to draw: 'low' on small screens (lower pixel density, smaller and simpler
 * shadows, coarser figures from nearer), 'export' for pictures and videos (pixel density 1, finer
 * figures from further away).
 */
export type StageDetail = 'low' | 'normal' | 'export'

/** Detail for a screen of this size: small screens (phones) get the lighter look. */
export function detailForScreen(width: number, height: number): StageDetail {
  return Math.min(width, height) < 700 ? 'low' : 'normal'
}

/** Factor for the distances at which figures switch to coarser meshes (larger = coarser sooner). */
export function lodFactor(detail: StageDetail): number {
  return detail === 'low' ? 1.6 : detail === 'export' ? 1 / 1.4 : 1
}

export interface StageCallbacks {
  /** The camera was moved by hand (the view is now 'frei'). */
  onViewChange?: (view: CameraView) => void
  /** The WebGL context was lost; the shell builds a new view. */
  onContextLost?: () => void
  /** Draws a text, text box, crest or picture (missing = the view leaves them out) */
  drawSign?: SignSource
}

/** Loads three.js data, figures and turf pictures (once per page). */
export async function loadStageAssets() {
  await Promise.all([
    P.loadPlayers(fetchModel, ASSET_URLS.skin, ASSET_URLS.cloth),
    F.loadPitch({ grass: ASSET_URLS.grass, grassn: ASSET_URLS.grassn, tree0: ASSET_URLS.tree0, tree1: ASSET_URLS.tree1 }, 8),
  ])
}

/** True when the browser can draw WebGL 2. */
export function hasWebGl2() {
  try {
    const c = document.createElement('canvas')
    const gl = c.getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch {
    return false
  }
}

/** Furthest place of a camera moved by hand (meters). */
const MAX_DISTANCE = 170

const HIDDEN = new Set(['text', 'textbox', 'image', 'crest', 'goalFront', 'minigoalFront', 'whistle', 'footprints'])

const sm = (a: number, b: number, x: number) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return x * x * (3 - 2 * x)
}
const hash = (s: string) => {
  let h = 7
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return h
}
const lum = (c: string) => {
  const k = new THREE.Color(c)
  return k.r * 0.3 + k.g * 0.6 + k.b * 0.1
}

interface ActSpec { c: string; at?: number; pre: number; post: number; in: number; out: number; loop?: number; up?: number }
const ACT: Record<string, ActSpec> = {
  kick: { c: 'kick', at: 13, pre: 0.42, post: 0.58, in: 0.2, out: 0.3 },
  pass: { c: 'pass', at: 12, pre: 0.34, post: 0.42, in: 0.18, out: 0.26 },
  header: { c: 'header', at: 15.6, pre: 0.5, post: 0.68, in: 0.1, out: 0.2 },
  dive: { c: 'dive', at: 17, pre: 0.56, post: 0.72, in: 0.08, out: 0.35 },
  slide: { c: 'slide', at: 10, pre: 0.33, post: 0.62, in: 0.14, out: 0.35 },
  demand: { c: 'demand', loop: 1, pre: 0, post: 1.5, in: 0.28, out: 0.35, up: 1 },
  cheer: { c: 'cheer', loop: 1, pre: 0.1, post: 2.4, in: 0.22, out: 0.3 },
}

export function createStage3d(canvas: HTMLCanvasElement, callbacks: StageCallbacks = {}, detail: StageDetail = 'normal'): Stage3d {
  const lod = lodFactor(detail)
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  let opt: StageOptions = { light: 'tag', size: 1.35, nums: true }

  /* ---------- renderer ---------- */
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' })
  R.shadowMap.enabled = true
  R.shadowMap.type = detail === 'low' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap
  R.toneMapping = THREE.ACESFilmicToneMapping
  R.setPixelRatio(detail === 'export' ? 1 : Math.min(window.devicePixelRatio || 1, detail === 'low' ? 1.5 : 2))
  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog('#cfdfe6', 70, 260)
  const cam = new THREE.PerspectiveCamera(34, 1, 0.1, 900)
  const ctl = new OrbitControls(cam, canvas)
  ctl.enableDamping = true
  ctl.dampingFactor = 0.09
  ctl.maxPolarAngle = Math.PI * 0.492
  ctl.minDistance = 2.2
  ctl.maxDistance = MAX_DISTANCE
  ctl.screenSpacePanning = false
  ctl.zoomToCursor = true
  const sun = new THREE.DirectionalLight('#fff', 3)
  sun.castShadow = true
  const ms = detail === 'low' ? 1024 : detail === 'export' ? 4096 : 3072
  sun.shadow.mapSize.set(ms, ms)
  sun.shadow.bias = -0.0003
  sun.shadow.normalBias = 0.022
  sun.shadow.radius = 2.2
  scene.add(sun, sun.target)
  const hemi = new THREE.HemisphereLight('#cfe3f5', '#4d6b34', 0.55)
  scene.add(hemi)
  const skyM = F.skyMaterial()
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 40, 24), skyM)
  scene.add(sky)
  const pm = new THREE.PMREMGenerator(R)
  const gU: F.GroundUniforms = { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uRect: { value: new THREE.Vector4() }, uStripe: { value: 5 }, uAngle: { value: 0 }, uStad: { value: 0 }, uKind: { value: 0 }, uCell: { value: new THREE.Vector2(5, 5) }, uMid: { value: new THREE.Vector2() }, uBand: { value: 6 }, uCircle: { value: 5 }, uDir: { value: new THREE.Vector4(1, 0, 1, 0) }, uRing: { value: new THREE.Vector4(1, 2, 3, 4) }, uBox: { value: new THREE.Vector4(1, 1, 1, 1) } }
  const gg = new THREE.CircleGeometry(420, 64)
  gg.rotateX(-Math.PI / 2)
  const ground = new THREE.Mesh(gg, F.groundMaterial(gU))
  ground.receiveShadow = true
  scene.add(ground)

  let drill: Stage3dDrill | null = null
  let field: FieldLayout = fieldLayout('full', undefined)
  let fieldKey = ''
  let world: THREE.Group | null = null
  let envG: THREE.Group | null = null
  let zoneG: THREE.Group | null = null
  let zoneScene = -1
  let marksG: THREE.Group | null = null
  /** Quarter turn the names were laid out for; null = lay them out again */
  let labelTurn: number | null = null
  let labelMeshes: THREE.Mesh[] = []
  let goalsL: GoalInfo[] = []
  let TL: Motion | null = null
  let view: CameraView = 'seite'
  let time = 0
  let frameId = 0
  let disposed = false
  type Stand = { p: THREE.Vector3; t: THREE.Vector3; lens: number }
  let tween: { a: Stand; b: Stand; s: number } | null = null
  /** Opening of the lens relative to the usual one */
  let lens = 1
  const figs = new Map<string, P.Figure>()
  const objs = new Map<string, THREE.Group>()
  const ballsM = new Map<string, THREE.Mesh>()
  const signs = createSigns(scene, callbacks.drawSign, detail === 'low' ? 1024 : 2048, () => schedule())
  const X = (x: number) => x - field.ox
  const Z = (y: number) => y - field.oy

  /* ---------- light ---------- */
  function light() {
    const l = F.LIGHTS[opt.light] || F.LIGHTS.tag, u = skyM.uniforms
    u.a.value.set(l.sky[0]); u.b.value.set(l.sky[1]); u.c.value.set(l.sky[2])
    u.s.value.set(...l.sun); u.sc.value.set(l.sunC); u.cl.value = l.cloud
    sun.color.set(l.col)
    sun.intensity = l.int
    R.toneMappingExposure = l.exp
    ;(scene.fog as THREE.Fog).color.set(l.fog)
    hemi.intensity = l.night ? 0.3 : 0.5
    // reflections come from a small scene with the same sky
    const s = new THREE.Scene()
    s.add(sky.clone())
    const gm = new THREE.MeshBasicMaterial({ color: l.night ? '#141f12' : '#5d7a42' })
    const g = new THREE.Mesh(new THREE.CircleGeometry(500, 24).rotateX(-Math.PI / 2), gm)
    g.position.y = -3
    s.add(g)
    const extra: THREE.Mesh[] = []
    if (l.night) for (const [x, z] of [[-40, -30], [40, -30], [40, 30], [-40, 30]]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(5), new THREE.MeshBasicMaterial({ color: new THREE.Color(40, 42, 46) }))
      b.position.set(x, 34, z)
      s.add(b)
      extra.push(b)
    }
    const e = pm.fromScene(s, 0.03, 0.1, 900).texture
    g.geometry.dispose(); gm.dispose()
    for (const b of extra) { b.geometry.dispose(); (b.material as THREE.Material).dispose() }
    scene.environment?.dispose()
    scene.environment = e
    scene.environmentIntensity = l.env
    envLight()
  }
  function envLight() {
    if (!envG) return
    const l = F.LIGHTS[opt.light]
    envG.traverse((o) => {
      if (o.userData.glow) o.visible = !!l.night
      if (o.userData.tree) ((o as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(l.night ? '#26313f' : opt.light === 'abend' ? '#ffcf9f' : '#e8efe2')
    })
  }

  /* ---------- the static world of a drill ---------- */
  function buildWorld() {
    if (!drill) return
    if (world) { scene.remove(world); disposeTree(world) }
    zoneG = null
    zoneScene = -1
    world = new THREE.Group()
    scene.add(world)
    field = fieldLayout(drill.fieldType, drill.pitch)
    const { L, W } = field
    buildTurf()
    const fl = F.fieldLines(drill.fieldType, L, W)
    if (fl) {
      const m = new THREE.Mesh(fl, F.lineMaterial('#fbfdf8', 0.97))
      m.position.set(-field.ox, 0.008, -field.oy)
      m.receiveShadow = true
      m.renderOrder = 1
      world.add(m)
    }
    marksG = null
    buildMarks()
    goalsL = []
    for (const g of field.goals) {
      goalsL.push(g)
      const m = g.w > 5.5 ? F.goal(g.w, g.h, 0.9, g.depth) : g.w > 4 ? F.goal(g.w, g.h, 0.7, g.depth * 0.8) : F.goal(g.w, g.h, 0.25, g.depth, 0.035)
      m.position.set(X(g.x), 0, Z(g.y))
      m.rotation.y = -Math.atan2(g.dir[1], g.dir[0])
      world.add(m)
    }
    for (const i of drill.scenes[0]?.items ?? []) if (i.type === 'goal' || i.type === 'minigoal') goalsL.push(goalOfItem(i))
    if (envG) { scene.remove(envG); disposeTree(envG) }
    envG = F.surroundings(L, W)
    scene.add(envG)
    envLight()
  }

  /** Color and mowing pattern of the ground (only shader values, nothing is built). */
  function buildTurf() {
    if (!drill) return
    const { L, W } = field
    const turf = resolveTurf(drill.pitch, { length: L, width: W }, opt.turf ?? 'drill', opt.pattern ?? 'drill')
    gU.uA.value.set(turf.light); gU.uB.value.set(turf.dark)
    gU.uStad.value = turf.stadium ? 1 : 0
    gU.uKind.value = turf.kind
    gU.uCell.value.set(...turf.cell)
    const { center, band, ring, rings, angles, box } = turf.geometry
    const rad = Math.PI / 180
    gU.uMid.value.set(X(center[0]), Z(center[1]))
    gU.uBand.value = band
    gU.uCircle.value = ring
    gU.uDir.value.set(Math.cos(angles.diagonal * rad), Math.sin(angles.diagonal * rad), Math.cos(angles.diamond * rad), Math.sin(angles.diamond * rad))
    gU.uRing.value.set(...rings)
    gU.uBox.value.set(box.depth, box.half, ...box.cell)
    gU.uRect.value.set(X(0), Z(0), X(L), Z(W))
    gU.uStripe.value = L > 60 ? 5.25 : L > 24 ? L / Math.round(L / 4) : 2
    gU.uAngle.value = 0
  }

  /** Grid, pressing marks and their labels; replaces only these, the rest of the world stays. */
  function buildMarks() {
    if (!drill || !world) return
    labelTurn = null
    if (marksG) { world.remove(marksG); disposeTree(marksG) }
    marksG = null
    if (!drill.pitch || opt.marks === false) return
    marksG = fieldMarks(drill.fieldType, drill.pitch, { length: field.L, width: field.W }, opt.markLabels !== false)
    marksG.position.set(-field.ox, 0, -field.oy)
    world.add(marksG)
  }

  function zonesFor(k: number) {
    if (!drill || !world || k === zoneScene) return
    zoneScene = k
    labelTurn = null
    if (zoneG) { world.remove(zoneG); disposeTree(zoneG) }
    zoneG = new THREE.Group()
    for (const z of drill.scenes[k]?.zones ?? []) {
      try {
        zoneG.add(F.zone(z, field.ox, field.oy))
      } catch {
        // a zone that cannot be drawn is left out
      }
    }
    world.add(zoneG)
  }

  /* ---------- meshes follow the item list ---------- */
  function kitOf(i: MotionItem): P.KitColors {
    const gk = isGk(i), ref = /referee|assistant/i.test(i.type), coach = i.type === 'coach'
    const sh = /^#[0-9a-f]{3,8}$/i.test(i.color || '') ? i.color : '#dc2626'
    const dark = lum(sh) < 0.06, light_ = lum(sh) > 0.6
    return {
      shirt: sh,
      trim: light_ ? (lum(sh) > 0.85 ? '#1c3f94' : '#20262c') : '#ffffff',
      shorts: i.kit?.shorts || (coach || ref ? '#15181c' : gk ? '#1b2026' : light_ ? '#1c3f94' : dark ? '#14181d' : '#f3f4f2'),
      socks: i.kit?.socks || (coach || ref ? '#15181c' : sh),
      boot: coach ? '#e8eaec' : ['#16181c', '#f2f3f3', '#16181c', '#d8f04a', '#ff5b2e', '#16181c'][hash(i.id) % 6],
      gk,
      num: opt.nums && !coach && !ref && /^\d+$/.test(i.label || '') ? i.label : null,
    }
  }
  const lookOf = (i: MotionItem) => figureLookOf(i) % P.NLOOK
  const eqKey = (i: MotionItem) => [i.type, i.color, i.size].join()

  function sync() {
    if (!drill) return
    const want = new Map<string, MotionItem>()
    for (const s of drill.scenes) for (const i of s.items) if (!want.has(i.id)) want.set(i.id, i)
    for (const [id, f] of figs) if (!want.has(id) || !isFig(want.get(id)!)) { scene.remove(f.group); f.dispose(); figs.delete(id) }
    for (const [id, o] of objs) if (!want.has(id) || o.userData.key !== eqKey(want.get(id)!)) { scene.remove(o); disposeTree(o); objs.delete(id) }
    for (const [id, b] of ballsM) if (want.get(id)?.type !== 'ball') { scene.remove(b); disposeTree(b); ballsM.delete(id) }
    for (const [id, i] of want) {
      try {
        if (isFig(i)) {
          let f = figs.get(id)
          if (!f) { f = new P.Figure(lookOf(i)); figs.set(id, f); scene.add(f.group) }
          const look = ((lookOf(i) % P.NLOOK) + P.NLOOK) % P.NLOOK
          if (f.look !== look) f.setLook(look)
          f.kit(kitOf(i))
        } else if (i.type === 'ball') {
          if (!ballsM.has(id)) { const b = F.ball(); ballsM.set(id, b); scene.add(b) }
        } else if (!HIDDEN.has(i.type) && !objs.has(id) && (i.type === 'goal' || i.type === 'minigoal' || F.EQUIPMENT_TYPES.has(i.type))) {
          let o: THREE.Group
          if (i.type === 'goal' || i.type === 'minigoal') {
            const q = goalOfItem(i)
            o = q.w > 4 ? F.goal(q.w, q.h, 0.9 * (i.size || 1), q.depth) : F.goal(q.w, q.h, 0.22, q.depth, 0.03)
          } else o = F.equipment(i.type, i.color === '#ffffff' && ['cone', 'disc', 'dummy', 'wall'].includes(i.type) ? null : i.color)
          o.userData.key = eqKey(i)
          objs.set(id, o)
          scene.add(o)
        }
        // unknown item types are left out
      } catch {
        // an object that cannot be built never stops the view
      }
    }
  }

  function rebuild() {
    if (!drill) return
    TL = buildMotion(drill.scenes, field.goals, FOOT.header[2] * opt.size, { steps: drill.stepTiming, size: opt.size, faceBall: opt.faceBall !== false })
  }

  /* ---------- poses ---------- */
  const m4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), tmpPose = new P.Pose(), ax = new THREE.Vector3()
  const FOOT: Record<string, number[]> = { header: [0, 0, 1.86] }
  function footCal() {
    const f = new P.Figure(0)
    for (const k of ['kick', 'pass']) {
      const c = ACT[k]
      f.pose.clear()
      P.sample(P.clips[c.c], c.at!, false, f.pose, 1)
      f.apply(new THREE.Matrix4())
      const a = f.bonePos(20, new THREE.Vector3()), b = f.bonePos(19, new THREE.Vector3())
      a.lerp(b, 0.25)
      FOOT[k] = [a.x, a.z + 0.05]
    }
    f.pose.clear()
    P.sample(P.clips.header, ACT.header.at!, false, f.pose, 1)
    f.apply(new THREE.Matrix4())
    const h = new THREE.Vector3(0, 0.1, 0.085).applyMatrix4(f.bones[4].matrixWorld)
    FOOT.header = [h.x, h.z, h.y]
    f.dispose()
  }
  const ballS = () => 1 + (opt.size - 1) * 0.75

  function poseFig(f: P.Figure, id: string, t: number) {
    const TLm = TL!
    const s = TLm.fig(id, t), o = f.pose
    o.clear()
    f.group.visible = s.vis
    if (!s.vis) return
    const v = s.v, C = P.clips
    const live = t + ((hash(id) % 97) / 97) * 4
    const base = s.gk ? C.keeper : null
    // speed → weights of idle, walk, jog, run
    const wi = 1 - sm(0.12, 0.75, v), k1 = sm(1.5, 2.6, v), k2 = sm(3.0, 4.4, v), mv = 1 - wi
    if (wi > 0) {
      if (base) P.sample(base, live * 22, true, o, wi)
      else {
        const alert = drill!.scenes.length > 1 ? 0.55 + 0.45 * Math.sin(hash(id)) : 0.25
        P.sample(C.idle, live * 30, true, o, wi * (1 - alert))
        P.sample(C.ready, live * 24, true, o, wi * alert)
      }
    }
    if (mv > 0) {
      const p = s.ph * 32
      P.sample(C.walk, p, true, o, mv * (1 - k1))
      P.sample(C.jog, p, true, o, mv * k1 * (1 - k2))
      P.sample(C.run, p, true, o, mv * k1 * k2)
    }
    let yaw = s.yaw, dx = 0, dy = 0
    for (const e of TLm.events[id] || []) {
      const A = ACT[e.act]
      if (!A || !C[A.c]) continue
      const post = A.loop ? Math.max(0.6, Math.min(A.post, (e.D || 1.6) - 0.2)) : (e.act === 'dive' || e.act === 'slide') && TLm.end - e.t < A.post + 0.9 ? 9 : A.post
      const q = t - e.t
      if (q < -A.pre || q > post) continue
      const w = Math.min(sm(-A.pre, -A.pre + A.in, q), 1 - sm(post - A.out, post, q))
      let mirror = false
      tmpPose.clear()
      const fr = A.loop ? (q + A.pre) * 30 : A.at! + q * 30 * (q < 0 ? A.at! / (A.pre * 30) : 1)
      if (e.act === 'dive') {
        const bz = e.auto ? e.L?.z : TLm.balls[TLm.ballIds[0]]?.[e.k]?.z
        if (bz) {
          const rx = bz.x - s.x, ry = bz.y - s.y
          const lat = rx * Math.cos(s.yaw) - ry * Math.sin(s.yaw)
          mirror = lat < 0
        }
      }
      P.sample(C[A.c], fr, !!A.loop, tmpPose, 1, mirror)
      if (A.up) P.mix(o, tmpPose, 0, w)
      else P.mix(o, tmpPose, w, w)
      const r = FOOT[e.act]
      if (e.dir != null && e.ball && r) {
        const kw = sm(-A.pre, -0.12, q) * (1 - sm(0.12, A.post, q))
        yaw = lerpAngle(yaw, e.dir, kw * (e.act === 'header' ? 0.75 : 1))
        // boot or forehead really meet the ball
        const cy = Math.cos(e.dir), sy = Math.sin(e.dir), k = opt.size
        const fx = (r[0] * cy + r[1] * sy) * k, fy = (-r[0] * sy + r[1] * cy) * k
        const bx = e.ball.x - Math.sin(e.dir) * 0.11 * ballS(), by = e.ball.y - Math.cos(e.dir) * 0.11 * ballS()
        const at = TLm.fig(id, e.t)
        let ex = bx - (at.x + fx), ey = by - (at.y + fy)
        const l = Math.hypot(ex, ey)
        if (l > 1.6) { ex *= 1.6 / l; ey *= 1.6 / l }
        const w2 = sm(-0.5, -0.05, q) * (1 - sm(0.1, 0.75, q))
        dx += ex * w2
        dy += ey * w2
      }
    }
    const g = opt.size
    m4.makeRotationY(yaw)
    m4.scale(v3.set(g, g, g))
    m4.setPosition(X(s.x + dx), 0.018 * g, Z(s.y + dy))
    f.apply(m4)
    f.pos = [X(s.x + dx), Z(s.y + dy)]
    f.yaw = yaw
  }

  /* ---------- draw one moment ---------- */
  function draw(t: number) {
    if (!drill || !TL) return
    const k = TL.sceneAt(t)
    zonesFor(k)
    const items = new Map(drill.scenes[k].items.map((i) => [i.id, i]))
    for (const [id, f] of figs) {
      if (!TL.figures.includes(id)) { f.group.visible = false; continue }
      poseFig(f, id, t)
      if (f.pos && f.group.visible) {
        const d = cam.position.distanceTo(v3.set(f.pos[0], 1, f.pos[1])) * Math.tan((cam.fov * Math.PI) / 360) * 3.27
        const dl = d * lod
        f.setLod(dl < 4.6 ? 0 : dl < 14 ? 1 : dl < 42 ? 2 : 3)
      }
    }
    const bs = ballS()
    for (const [id, b] of ballsM) {
      const p = TL.ball(id, t)
      b.scale.setScalar(bs)
      b.position.set(X(p[0]), 0.11 * bs + p[2], Z(p[1]))
      b.visible = items.has(id)
      // spin is a function of place, so every frame repeats exactly
      const s0 = TL.balls[id]?.[Math.max(0, TL.seg(Math.min(t, TL.end)))]
      if (s0 && s0.z) {
        const dx = s0.z.x - s0.a.x, dz = s0.z.y - s0.a.y, l = Math.hypot(dx, dz) || 1
        ax.set(dz / l, 0, -dx / l)
        const r = ((p[0] - s0.a.x) * dx + (p[1] - s0.a.y) * dz) / l / (0.11 * bs)
        b.quaternion.setFromAxisAngle(ax, r)
      }
    }
    turnLabels()
    signs.place(t * 1000, drill.stepTiming, drill.pitch?.orientation, field.ox, field.oy, cam, opt.texts !== false)
    for (const [id, o] of objs) {
      const i = items.get(id)
      o.visible = !!i
      if (!i) continue
      if (i.type === 'goal' || i.type === 'minigoal') {
        const g = goalOfItem(i)
        o.position.set(X(g.x), 0, Z(g.y))
      } else {
        // Dummies (and walls) are as tall as the figures, whatever size is drawn
        const g = DUMMY_TYPES.has(i.type) ? opt.size : Math.max(1, opt.size * 0.95) * Math.max(0.7, Math.min(2, (i.size || 1) * 0.5 * (i.type === 'cone' || i.type === 'disc' ? 1.6 : 1)))
        o.scale.setScalar(g)
        o.position.set(X(i.x), 0, Z(i.y))
      }
      o.rotation.y = -((i.rotation || 0) * Math.PI) / 180
    }
    shadowFit()
  }

  /** Names on the turf: turned to the camera in quarter steps, kept apart, faded out in a very flat view. */
  function turnLabels() {
    const az = Math.round(Math.atan2(cam.position.x - ctl.target.x, cam.position.z - ctl.target.z) / (Math.PI / 2)) * (Math.PI / 2)
    if (az !== labelTurn) {
      labelTurn = az
      const side = Math.abs(Math.sin(az)) > 0.5
      const labels: { mesh: THREE.Object3D; box: LabelBox; put: (to: LabelPlace) => void }[] = []
      const add = (mesh: THREE.Object3D, w: number, h: number, box: Omit<LabelBox, 'w' | 'h'>, put: (to: LabelPlace) => void) =>
        labels.push({ mesh, box: { ...box, w: side ? h : w, h: side ? w : h }, put })
      for (const c of marksG?.children ?? []) if (c.userData.mark) {
        c.rotation.y = az
        c.userData.at ??= { x: c.position.x, y: c.position.z }
        add(c, c.userData.w, c.userData.h, { ...c.userData.at, fixed: c.userData.fixed }, (to) => { c.position.x = to.x; c.position.z = to.y })
      }
      for (const z of zoneG?.children ?? []) for (const c of z.children) if (c.userData.txt) {
        const u = c.userData
        c.rotation.y = az - z.rotation.y
        const across = Math.abs(Math.sin(c.rotation.y)) > 0.5
        const k = Math.min(1, ((across ? u.h : u.w) * 0.86) / u.tw, ((across ? u.w : u.h) * 0.8) / u.th)
        c.scale.setScalar(k)
        const x = z.position.x + field.ox, y = z.position.z + field.oy
        add(c, u.tw * k, u.th * k * 0.7, { x, y, reachX: u.reachX, reachY: u.reachY }, (to) => {
          // the way on the field, turned back into the turned zone
          const dx = to.x - x, dy = to.y - y, cos = Math.cos(z.rotation.y), sin = Math.sin(z.rotation.y)
          c.position.set(dx * cos - dy * sin, c.position.y, dx * sin + dy * cos)
        })
      }
      const range = (drill && marksRange(drill.fieldType)) ?? { x0: 0, x1: field.L }
      placeLabels(labels.map((l) => l.box), { ...range, width: field.W }).forEach((to, i) => labels[i].put(to))
      labelMeshes = labels.map((l) => l.mesh as THREE.Mesh)
    }
    for (const m of labelMeshes) {
      m.getWorldPosition(v3)
      const seen = labelVisibility(cam.position.y, cam.position.distanceTo(v3))
      m.visible = seen > 0.02
      ;(m.material as THREE.Material).opacity = m.userData.opacity * seen
    }
  }

  function shadowFit() {
    const l = F.LIGHTS[opt.light].sun
    const { L, W } = field
    const d = cam.position.distanceTo(ctl.target)
    const r = Math.min(Math.hypot(L, W) / 2 + 4, Math.max(8, d * 0.85 + 4))
    const c = ctl.target
    const cx = THREE.MathUtils.clamp(c.x, -L / 2, L / 2), cz = THREE.MathUtils.clamp(c.z, -W / 2, W / 2)
    const all = r >= Math.hypot(L, W) / 2 + 4
    sun.target.position.set(all ? 0 : cx, 0, all ? 0 : cz)
    sun.position.set(l[0], l[1], l[2]).normalize().multiplyScalar(80).add(sun.target.position)
    const s = sun.shadow.camera
    if (Math.abs(s.right - r) > 0.5) {
      s.left = -r; s.right = r; s.top = r; s.bottom = -r; s.near = 10; s.far = 170
      s.updateProjectionMatrix()
    }
  }

  /* ---------- cameras ---------- */
  const portrait = () => cam.aspect < 0.85
  /** Tangent of half the usual opening angle: wider in narrow pictures */
  const usualTan = () => Math.tan(((cam.aspect < 0.8 ? 46 : cam.aspect < 1.2 ? 40 : 34) * Math.PI) / 360)
  function setLens(next: number) {
    lens = next
    const fov = (Math.atan(usualTan() * lens) * 360) / Math.PI
    if (Math.abs(cam.fov - fov) < 1e-6) return
    cam.fov = fov
    cam.updateProjectionMatrix()
  }
  function viewPose(n: CameraView): [number[], number[], number] | null {
    const { L, W } = field
    const D = Math.max(L, W * 1.35) * (field.halfOnly ? 0.62 : 1), tall = portrait(), f = tall ? 1.55 : 1
    let p: number[] = [0, 0, 0], q = [0, 0, 0]
    if (n === 'nah') {
      const a = drill && actionArea(drill.scenes)
      if (!a) return viewPose('seite')
      const d = Math.max(a.x2 - a.x1, (a.y2 - a.y1) * 1.35)
      q = [X((a.x1 + a.x2) / 2), 0, Z((a.y1 + a.y2) / 2)]
      p = [q[0], d * 0.42 + 2, q[2] + d * 0.78 + 4]
    } else if (n === 'seite') p = [0, D * 0.42 * f + 2, D * 0.78 * f + 4]
    else if (n === 'ende') {
      // from behind the (left) goal along the field; on the right half from behind the right goal
      const k = Math.max(W * 1.5, L * 0.72) * (tall ? 1.12 : 1)
      const right = field.halfOnly && field.goals[0]?.x !== 0
      p = [(right ? 1 : -1) * (L / 2 + k * 0.62), k * 0.52 + 2, 0]
      q = [tall ? -L * 0.02 : 0, 0, 0]
    } else if (n === 'tief') { p = [0, 1.9, W / 2 + D * 0.24 * f + 4]; q = [0, 1.1, 0] }
    else if (n === 'oben') {
      const t = 2 * usualTan()
      const hw = field.halfOnly ? L / 2 : L
      p = tall ? [-0.01, (Math.max(hw, W / cam.aspect) / t) * 1.12, 0] : [0, (Math.max(hw / cam.aspect, W) / t) * 1.12, 0.01]
    } else return null
    return [p, q, n === 'tief' ? 1.25 : 0.98]
  }
  /** The corners of the field and its goals: must be in the picture. */
  function fieldPoints(): [number, number, number][] {
    const { L, W } = field
    const hw = field.halfOnly ? L / 4 : L / 2, pts: [number, number, number][] = []
    for (const x of [-hw, hw]) for (const z of [-W / 2, W / 2]) pts.push([x, 0, z])
    for (const g of goalsL) {
      const gx = X(g.x) - g.dir[0] * g.depth
      if (Math.abs(gx) <= hw + 3) pts.push([gx, 2, Z(g.y)])
    }
    return pts
  }
  /** The corners of the area where something moves, up to the heads of the players. */
  function actionPoints(): [number, number, number][] {
    const a = drill && actionArea(drill.scenes)
    if (!a) return fieldPoints()
    return [a.x1, a.x2].flatMap((x) => [a.y1, a.y2].flatMap((y) => [0, 2].map((h): [number, number, number] => [X(x), h, Z(y)])))
  }
  /** Moves the camera along its line of sight until all these points are in the picture. */
  function fit(p: number[], q: number[], m: number, pts = fieldPoints()): [number[], number[]] {
    const c = cam.clone(), P0 = new THREE.Vector3(p[0], p[1], p[2]), Q = new THREE.Vector3(q[0], q[1], q[2]), d = P0.clone().sub(Q)
    c.fov = (Math.atan(usualTan()) * 360) / Math.PI
    c.updateProjectionMatrix()
    const ok = (k: number) => {
      c.position.copy(Q).addScaledVector(d, k)
      c.lookAt(Q)
      c.updateMatrixWorld()
      return pts.every((a) => {
        v3.set(a[0], a[1], a[2]).project(c)
        return v3.z < 1 && Math.abs(v3.x) < m * 0.96 && v3.y < m && v3.y > -m * 0.9
      })
    }
    let lo = 0.2, hi = 6
    for (let i = 0; i < 22; i++) { const k = (lo + hi) / 2; if (ok(k)) hi = k; else lo = k }
    return [Q.clone().addScaledVector(d, hi).toArray(), q]
  }
  function fly(p: number[], q: number[], anim: boolean, toLens = 1) {
    const b = { p: new THREE.Vector3(p[0], p[1], p[2]), t: new THREE.Vector3(q[0], q[1], q[2]), lens: toLens }
    if (!anim || reduce) {
      tween = null
      setLens(b.lens)
      cam.position.copy(b.p)
      ctl.target.copy(b.t)
      ctl.maxDistance = Math.max(MAX_DISTANCE, b.p.distanceTo(b.t))
      ctl.update()
      return
    }
    tween = { a: { p: cam.position.clone(), t: ctl.target.clone(), lens }, b, s: performance.now() }
  }
  function goTo(n: CameraView, anim: boolean) {
    const pose = viewPose(n)
    if (!pose) return
    const [p, q] = fit(pose[0], pose[1], pose[2], n === 'nah' ? actionPoints() : fieldPoints())
    fly(p, q, anim)
  }
  function ballCam(t: number) {
    if (view !== 'ball' || !TL || !TL.ballIds.length) return false
    const id = TL.ballIds[0]
    let x = 0, y = 0, c = 0
    for (let i = -9; i <= 9; i++) {
      const p = TL.ball(id, Math.max(0, Math.min(TL.end, t + i * 0.09 + 0.15)))
      x += p[0]; y += p[1]; c++
    }
    x = X(x / c); y = Z(y / c)
    const tall = portrait(), h = tall ? 13 : 9.5
    ctl.target.set(x, 0.6, y)
    if (tall) cam.position.set(x - h * 1.15, h * 0.72, y * 0.7)
    else cam.position.set(x * 0.8, h * 0.62, y + h * 1.45)
    cam.lookAt(ctl.target)
    return true
  }

  /** "Regie": the camera of the scene shown, gliding to the next scene's camera on the way there. */
  function regieCam(t: number) {
    if (view !== 'regie' || !TL || !drill) return false
    const sc = drill.scenes, n = sc.length
    const first = sc.find((s) => s.p3?.cam)?.p3?.cam
    if (!first) return false
    const k = n < 2 ? 0 : Math.min(n - 1, t >= TL.T[n - 1] ? n - 1 : TL.seg(t))
    const get = (j: number) => {
      for (let i = j; i >= 0; i--) if (sc[i].p3?.cam) return sc[i].p3!.cam!
      return first
    }
    const a = get(k), b = get(Math.min(n - 1, k + 1))
    const u = k < n - 1 ? sm(TL.T[k] + (TL.T[k + 1] - TL.T[k]) * 0.15, TL.T[k + 1], t) : 0
    cam.position.set(a.p[0] + (b.p[0] - a.p[0]) * u, a.p[1] + (b.p[1] - a.p[1]) * u, a.p[2] + (b.p[2] - a.p[2]) * u)
    ctl.target.set(a.t[0] + (b.t[0] - a.t[0]) * u, a.t[1] + (b.t[1] - a.t[1]) * u, a.t[2] + (b.t[2] - a.t[2]) * u)
    cam.lookAt(ctl.target)
    return true
  }

  /** "Wie Übung": the camera of the normal 3D view at time t */
  function drillStand(t: number): Stand | null {
    if (!drill) return null
    const pose = drillPose(drillViewAt(drill, t * 1000, cam.aspect), drill.pitch?.orientation === 'portrait', cam.aspect, fieldPoints())
    return { p: new THREE.Vector3(...pose.position), t: new THREE.Vector3(...pose.target), lens: pose.tan / usualTan() }
  }
  function drillCam(t: number) {
    if (view !== 'uebung' || tween) return false
    const s = drillStand(t)
    if (!s) return false
    setLens(s.lens)
    cam.position.copy(s.p)
    ctl.target.copy(s.t)
    // moved by hand from here: the camera may stay as far away as it is
    ctl.maxDistance = Math.max(MAX_DISTANCE, s.p.distanceTo(s.t))
    cam.lookAt(ctl.target)
    return true
  }

  /* ---------- drawing on demand ---------- */
  function frame() {
    frameId = 0
    if (disposed) return
    let again = false
    if (tween) {
      const u = Math.min(1, (performance.now() - tween.s) / 650), k = u * u * (3 - 2 * u)
      cam.position.lerpVectors(tween.a.p, tween.b.p, k)
      ctl.target.lerpVectors(tween.a.t, tween.b.t, k)
      setLens(tween.a.lens + (tween.b.lens - tween.a.lens) * k)
      ctl.maxDistance = Math.max(MAX_DISTANCE, cam.position.distanceTo(ctl.target))
      if (u >= 1) tween = null
      again = true
    }
    if (!ballCam(time) && !regieCam(time) && !drillCam(time)) {
      if (ctl.update()) again = true
    }
    draw(time)
    // far cameras (portrait phones see the whole field from further away) push the haze back
    const fog = scene.fog as THREE.Fog, away = cam.position.distanceTo(ctl.target)
    fog.near = Math.max(70, away * 0.85)
    fog.far = Math.max(260, away * 2.4)
    R.render(scene, cam)
    if (again) schedule()
  }
  function schedule() {
    if (!frameId && !disposed) frameId = requestAnimationFrame(frame)
  }

  const onChange = () => schedule()
  const onStart = () => {
    tween = null
    if (view !== 'frei') {
      view = 'frei'
      callbacks.onViewChange?.('frei')
    }
  }
  ctl.addEventListener('change', onChange)
  ctl.addEventListener('start', onStart)
  const onLost = (e: Event) => {
    e.preventDefault()
    if (frameId) cancelAnimationFrame(frameId)
    frameId = 0
    callbacks.onContextLost?.()
  }
  canvas.addEventListener('webglcontextlost', onLost)

  footCal()
  light()

  function disposeTree(root: THREE.Object3D) {
    root.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.geometry && !sharedGpu.has(m.geometry)) m.geometry.dispose()
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []
      for (const mat of mats) {
        for (const v of Object.values(mat)) if (v instanceof THREE.Texture && !sharedGpu.has(v)) v.dispose()
        mat.dispose()
      }
    })
  }

  viewOpened()
  return {
    setDrill(next) {
      if (disposed) return
      // called for every frame while playing: nothing to do when the drill is still the same
      const old = drill
      if (old && next.scenes === old.scenes && next.pitch === old.pitch && next.fieldType === old.fieldType && next.camera === old.camera && next.stepTiming === old.stepTiming) return
      const key = JSON.stringify([next.fieldType, next.pitch?.area])
      const fieldChanged = key !== fieldKey
      drill = next
      fieldKey = key
      if (fieldChanged || !world) buildWorld()
      else {
        // turf and marks change without a new field: the camera stays, trees and goals too
        if (next.pitch !== old?.pitch) {
          buildTurf()
          buildMarks()
        }
        goalsL = [...field.goals]
        for (const i of next.scenes[0]?.items ?? []) if (i.type === 'goal' || i.type === 'minigoal') goalsL.push(goalOfItem(i))
        zoneScene = -1
      }
      sync()
      if (next.scenes !== old?.scenes) signs.setScenes(next.scenes)
      rebuild()
      if (fieldChanged && view !== 'ball' && view !== 'frei') goTo(view, false)
      else if (view === 'nah' && next.scenes !== old?.scenes) goTo(view, false)
      schedule()
    },
    renderAt(timeMs) {
      if (disposed) return
      time = Math.max(0, timeMs / 1000)
      if (frameId) cancelAnimationFrame(frameId)
      frame()
    },
    setView(n, animate = true) {
      if (disposed) return
      view = n
      // the ball camera starts from the side view (and stays there when the drill has no ball)
      if (n === 'uebung') {
        const s = drillStand(time)
        if (s) fly(s.p.toArray(), s.t.toArray(), animate, s.lens)
      } else if (n === 'regie') {
        tween = null
        setLens(1)
      } else if (n !== 'frei') goTo(n === 'ball' ? 'seite' : n, animate)
      schedule()
    },
    cameraPose() {
      return { position: cam.position.toArray() as CameraPose['position'], target: ctl.target.toArray() as CameraPose['target'], lens }
    },
    setCameraPose(pose) {
      if (disposed) return
      view = 'frei'
      fly(pose.position, pose.target, false, pose.lens)
      schedule()
    },
    setOptions(next) {
      if (disposed) return
      const old = opt
      opt = { ...next }
      if (old.light !== opt.light) light()
      if (old.turf !== opt.turf || old.pattern !== opt.pattern) buildTurf()
      if (old.marks !== opt.marks || old.markLabels !== opt.markLabels) buildMarks()
      if (old.nums !== opt.nums && drill) sync()
      if (old.size !== opt.size || old.faceBall !== opt.faceBall) rebuild()
      schedule()
    },
    resize(width, height) {
      if (disposed || !width || !height) return
      R.setSize(width, height, false)
      cam.aspect = width / height
      cam.updateProjectionMatrix()
      setLens(lens)
      if (view !== 'frei' && view !== 'ball') goTo(view, false)
      schedule()
    },
    durations() {
      const T = TL?.T ?? [0]
      return { timeline: T[T.length - 1] * 1000, motion: (TL?.end ?? 0) * 1000 }
    },
    signsReady: () => signs.ready(),
    memory() {
      return { geometries: R.info.memory.geometries, textures: R.info.memory.textures }
    },
    dispose() {
      if (disposed) return
      disposed = true
      if (frameId) cancelAnimationFrame(frameId)
      ctl.removeEventListener('change', onChange)
      ctl.removeEventListener('start', onStart)
      ctl.dispose()
      canvas.removeEventListener('webglcontextlost', onLost)
      for (const f of figs.values()) f.dispose()
      figs.clear()
      objs.clear()
      ballsM.clear()
      signs.dispose()
      disposeTree(scene)
      scene.environment?.dispose()
      scene.environment = null
      pm.dispose()
      // the shared figure meshes and pictures only when no other 3D view (e.g. an export) still uses them
      if (viewClosed()) {
        P.releasePlayerGpu()
        F.releasePitchGpu()
      }
      R.renderLists.dispose()
      R.dispose()
      R.forceContextLoss()
    },
  }
}

function lerpAngle(a: number, b: number, t: number) {
  const d = ((((b - a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI
  return a + d * t
}
