// Turns the scene list of a drill into tracks that can be read at any time t (seconds), so
// playing, scrubbing and (later) the video export agree. Ported from the stand-alone 3D planer
// (vorlagen/3d-paket, motion.js). No three.js here: it runs in tests without WebGL.
//
// Timing: transition k lasts exactly scenes[k].durationMs, like the 2D timeline
// (`totalDuration`). After the last scene the motion has an outro of OUTRO seconds (a shot
// still flies into the net); the timeline itself ends at T[n-1].

import { ballOwner } from '../animation/ballOwner'
import { sceneWays, type Way } from '../animation/autoPose'
import { canRotate } from '../items/palette'
import { linePath } from '../lines/arc'
import { pointAtDistance, polylineLength } from '../lines/geometry'
import type { Item, Line, Scene } from '../model/types'
import { actFromLook, FIGURE_3D_TYPES, keeperFromLook, type ItemP3 } from '../model/p3'

const HZ = 30
/** Seconds of motion after the last scene (only when there are at least two scenes). */
export const OUTRO = 1.1
/** Lead time before a pass leaves the foot. */
export const LEAD = 0.43

/** 3D extras of an item (`p3`, file version 80; see src/model/p3.ts). */
export type P3Item = ItemP3
export type MotionItem = Item
export type MotionScene = Pick<Scene, 'durationMs' | 'items' | 'pace'> & { lines?: Line[] }

/** A goal the ball can be shot into: middle of the goal line, opening direction, width, depth. */
export interface GoalInfo {
  x: number
  y: number
  dir: [number, number]
  w: number
  depth: number
}

const hyp = Math.hypot
const cl = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x)
export const sm = (a: number, b: number, x: number) => {
  x = cl((x - a) / (b - a), 0, 1)
  return x * x * (3 - 2 * x)
}

export const isFig = (i: Pick<Item, 'type'>) => FIGURE_3D_TYPES.has(i.type)
export const isGk = (i: MotionItem) =>
  i.p3 && i.p3.gk !== undefined ? !!i.p3.gk : keeperFromLook(i) || /^(tw|tm|gk)$/i.test(i.label || '')
/** Action of the figure in this scene: its own, or the one its 2D pose stands for (header, demand, tackle, keeper dive). */
export const actOf = (i: MotionItem): string | undefined => i.p3?.act ?? actFromLook(i)

export function lerpAng(a: number, b: number, t: number) {
  const d = ((((b - a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI
  return a + d * t
}

/** A way along a drawn line that is not straight, from item to item. */
export interface Curve {
  length: number
  /** Direction (unit vector) at the start and at the end */
  d0: [number, number]
  d1: [number, number]
  /** Place after this share (0–1) of the way between two spots near the ends of the line */
  at: (u: number, a: { x: number; y: number }, z: { x: number; y: number }) => [number, number]
}

/** The drawn way of an item; null when it is (nearly) straight. */
function curveOf(way: Way | undefined): Curve | null {
  if (!way?.path || way.path.points.length < 3) return null
  const points = linePath(way.path)
  const length = polylineLength(points), first = points[0], last = points[points.length - 1]
  if (length < 0.3 || length < hyp(last.x - first.x, last.y - first.y) * 1.002) return null
  const dir = (p: { x: number; y: number }, q: { x: number; y: number }): [number, number] => {
    const l = hyp(q.x - p.x, q.y - p.y) || 1
    return [(q.x - p.x) / l, (q.y - p.y) / l]
  }
  const near = Math.min(0.5, length / 4)
  return {
    length,
    d0: dir(first, pointAtDistance(points, near)),
    d1: dir(pointAtDistance(points, length - near), last),
    // the small gaps between the items and the ends of the line blend out, as in the 2D animation
    at: (u, a, z) => {
      const p = pointAtDistance(points, u * length)
      return [p.x + (a.x - first.x) * (1 - u) + (z.x - last.x) * u, p.y + (a.y - first.y) * (1 - u) + (z.y - last.y) * u]
    },
  }
}

export interface BallLeg {
  k: 'hold' | 'dribble' | 'pass'
  a: MotionItem
  z: MotionItem
  o?: string | null
  o2?: string | null
  t0?: number
  fl?: number
  shot?: boolean
  head?: boolean
  ht?: string
  g?: GoalInfo
  toHead?: number
  /** Drawn bend of the pass or shot */
  curve?: Curve | null
}

export interface FigureEvent {
  t: number
  act: string
  k: number
  dir?: number
  ball?: MotionItem
  D?: number
  auto?: number
  L?: BallLeg
}

export interface FigureState {
  x: number
  y: number
  yaw: number
  v: number
  ph: number
  vis: boolean
  gk: boolean
}

export interface Motion {
  /** Start time (s) of every scene */
  T: number[]
  /** Last moment with motion (s): T[n-1] plus the outro */
  end: number
  seg: (t: number) => number
  balls: Record<string, BallLeg[]>
  events: Record<string, FigureEvent[]>
  figures: string[]
  ballIds: string[]
  fig: (id: string, t: number) => FigureState
  ball: (id: string, t: number) => [number, number, number]
  /** Index of the scene shown at time t */
  sceneAt: (t: number) => number
}

interface Track {
  X: Float32Array
  Y: Float32Array
  YW: Float32Array
  V: Float32Array
  PH: Float32Array
  vis: boolean[]
  gk: boolean
}

/** The ways are looked up in the lines of a scene; the same scene stays the same object (it is remembered by it). */
const full = (s: MotionScene) => (s.lines ? s : { ...s, lines: [] }) as Scene

/**
 * Builds all motion of a drill. `goals` are the goals of the field (the goal items of the drill
 * are added here), `HH` the height of the head at a header (meters).
 */
export function buildMotion(scenes: MotionScene[], fieldGoals: GoalInfo[], HH = 1.86, options: { steps?: boolean; /** Size of the figures in the view */ size?: number; /** Standing players look at the ball instead of the drawn direction */ faceBall?: boolean } = {}): Motion {
  const S = scenes
  const n = S.length
  const T = [0]
  for (let i = 0; i < n - 1; i++) T.push(T[i] + Math.max(0.001, S[i].durationMs / 1000))
  const end = T[n - 1] + (n > 1 ? OUTRO : 0)
  const N = Math.ceil(end * HZ) + 2
  const by = S.map((s) => new Map(s.items.map((i) => [i.id, i as MotionItem])))
  const ids = [...new Set(S.flatMap((s) => s.items.map((i) => i.id)))]
  const at = (id: string, k: number) => by[k].get(id)
  const seg = (t: number) => {
    let i = 0
    while (i < n - 2 && t >= T[i + 1]) i++
    return i
  }
  const sceneAt = (t: number) => (n < 2 ? 0 : t >= T[n - 1] - 1e-6 ? n - 1 : seg(t))
  // Ways as in the 2D animation: the line an item follows and when it moves ("Schritte nacheinander", "Echtes Tempo")
  const ways = S.slice(0, -1).map((s, k) => new Map(sceneWays(full(s), full(S[k + 1]), options.steps === true).map((w) => [w.from.id, w])))
  /** Start and end (seconds) of an item's own movement in transition k */
  const own = (id: string, k: number): [number, number] => {
    const w = ways[k]?.get(id)?.window
    const D = T[k + 1] - T[k]
    return w ? [T[k] + w[0] * D, T[k] + w[1] * D] : [T[k], T[k + 1]]
  }
  /** Moves in the time of its numbered step ("Echtes Tempo" has its own times) */
  const stepped = (id: string, k: number) => {
    const w = ways[k]?.get(id)
    return options.steps === true && !S[k].pace && !!w?.window && w.path != null && w.path.step !== null
  }
  const goals = [...fieldGoals]
  for (const i of S[0]?.items ?? []) if (i.type === 'goal' || i.type === 'minigoal') goals.push(goalOfItem(i))

  const figs = ids.filter((id) => S.some((_s, k) => { const q = at(id, k); return !!q && isFig(q) }))
  const balls = ids.filter((id) => S.some((_s, k) => at(id, k)?.type === 'ball'))
  const events: Record<string, FigureEvent[]> = {}
  const ballLegs: Record<string, BallLeg[]> = {}
  /** The figure that has the ball in scene k (drawn at the edge of its symbol) */
  const near = (b: MotionItem, k: number) => ballOwner(b, S[k].items)?.id ?? null

  /* --- what happens to every ball in every transition --- */
  for (const f of figs) events[f] = []
  for (const b of balls) {
    const L: BallLeg[] = []
    let prevPass = false
    for (let k = 0; k < n - 1; k++) {
      const a = at(b, k), z = at(b, k + 1)
      if (!a || !z) { const q = (a || z)!; L.push({ k: 'hold', a: a || q, z: z || q }); prevPass = false; continue }
      const o = near(a, k), o2 = near(z, k + 1), D = T[k + 1] - T[k]
      const line = ways[k].get(b)?.path
      const curve = line?.type === 'pass' || line?.type === 'shot' ? curveOf(ways[k].get(b)) : null
      const d = curve?.length ?? hyp(a.x - z.x, a.y - z.y)
      let ln: Line | null = null, bs = 4
      for (const l of S[k].lines || []) {
        if ((l.type !== 'pass' && l.type !== 'shot') || !l.points || l.points.length < 2) continue
        const s = l.points[0], e = l.points[l.points.length - 1]
        const q = hyp(s.x - a.x, s.y - a.y) + hyp(e.x - z.x, e.y - z.y)
        if (q < bs) { bs = q; ln = l }
      }
      if (d < 0.35) { L.push({ k: 'hold', a, z, o, o2 }); prevPass = false; continue }
      if (o && o === o2) { L.push({ k: 'dribble', a, z, o }); prevPass = false; continue }
      const g = goals.find((g) => {
        const u = g.dir
        const fx = (z.x - g.x) * u[0] + (z.y - g.y) * u[1], sd = Math.abs(-(z.x - g.x) * u[1] + (z.y - g.y) * u[0])
        return fx < 0.5 && fx > -g.depth - 1 && sd < g.w / 2 + 1
      })
      const shot = !!g || ln?.type === 'shot'
      const head = !!o && actOf(at(o, k)!) === 'header'
      const lead = head ? (prevPass ? 0.02 : 0.5) : Math.min(LEAD, D * 0.42)
      const ht = a.p3?.height || ln?.height || 'flat'
      // A pass into the run waits until it arrives together with the receiver.
      const [bs0, be] = own(b, k)
      const wait = Math.max(lead, Math.min(bs0 - T[k], D - 0.3))
      let fl = D - wait
      if (shot) fl = Math.min(fl, Math.max(0.35, d / (head ? 14 : 21)))
      else if (stepped(b, k)) fl = Math.min(fl, Math.max(be - T[k] - wait, 0.35, d / 30))
      else if (S[k].pace) fl = Math.min(fl, Math.max(be - bs0, 0.35))
      else fl = Math.min(fl * 0.96, Math.max(d / (ht === 'flat' ? 7.5 : 8.5), 0.5))
      fl = Math.max(0.05, fl)
      const e: BallLeg = { k: 'pass', a, z, o, o2, t0: T[k] + wait, fl, shot, head, ht, g, curve }
      L.push(e)
      if (o) events[o].push({ t: e.t0!, act: head ? 'header' : shot || ht === 'high' || d > 24 ? 'kick' : 'pass', dir: curve ? Math.atan2(curve.d0[0], curve.d0[1]) : Math.atan2(z.x - a.x, z.y - a.y), ball: a, k })
      prevPass = true
    }
    for (let k = 1; k < L.length; k++) if (L[k].head && L[k - 1].k === 'pass') { L[k - 1].toHead = 1; L[k - 1].fl = L[k].t0! - L[k - 1].t0! }
    ballLegs[b] = L
  }

  /** Where a figure looks for a moment: at the ball coming from (x, y) between t0 and t1 */
  const gaze: Record<string, { t0: number; t1: number; x: number; y: number }[]> = Object.fromEntries(figs.map((f) => [f, []]))
  for (const b of balls) for (const L of ballLegs[b])
    if (L.k === 'pass' && !L.g && L.o2 && L.o2 !== L.o) gaze[L.o2].push({ t0: L.t0! - 0.3, t1: L.t0! + L.fl!, x: L.a.x, y: L.a.y })

  /* --- actions chosen by hand (3D extras) --- */
  for (const f of figs) for (let k = 0; k < n; k++) {
    const q = at(f, k)
    if (!q) continue
    const act = actOf(q)
    if (!act || act === 'auto' || (act === 'header' && events[f].some((e) => e.k === k))) continue
    const D = k < n - 1 ? T[k + 1] - T[k] : OUTRO
    const e: FigureEvent = { t: T[k] + Math.min(0.45, D * 0.35), act, k, D }
    if (act === 'dive') for (const b of balls) { const L = ballLegs[b][k]; if (L?.k === 'pass') e.t = L.t0! + L.fl! * 0.96 }
    events[f].push(e)
  }
  /* --- goalkeepers react to shots --- */
  for (const b of balls) ballLegs[b].forEach((L, k) => {
    if (L.k !== 'pass' || !L.g) return
    let o: string | null = null, m = 8
    for (const f of figs) {
      const q = at(f, k)
      if (!q || !isGk(q)) continue
      const d = hyp(q.x - L.g.x, q.y - L.g.y)
      if (d < m) { m = d; o = f }
    }
    if (!o) return
    gaze[o].push({ t0: L.t0! - 0.6, t1: L.t0! + L.fl!, x: L.a.x, y: L.a.y })
    if (events[o].some((e) => e.k === k)) return
    events[o].push({ t: L.t0! + L.fl! * 0.96, act: 'dive', k, auto: 1, L })
  })
  for (const f of figs) events[f].sort((a, b) => a.t - b.t)

  /* --- ball position on its own (without dribbling owners) --- */
  function fly(e: BallLeg, t: number, t0: number, t1: number): [number, number, number] {
    const { a, z } = e
    if (e.k === 'hold' || e.k === 'dribble') { const u = sm(t0, t1, t); return [a.x + (z.x - a.x) * u, a.y + (z.y - a.y) * u, 0] }
    const u = (t - e.t0!) / e.fl!, d = e.curve?.length ?? (hyp(z.x - a.x, z.y - a.y) || 1e-6)
    const go = (s: number): [number, number] => (e.curve ? e.curve.at(s, a, z) : [a.x + (z.x - a.x) * s, a.y + (z.y - a.y) * s])
    const h0 = e.head ? HH : 0
    if (u <= 0) return [a.x, a.y, h0 ? (e.t0! - t < 0.03 ? h0 : Math.max(0, h0 * (1 - Math.pow((e.t0! - t) / 0.5, 2)))) : 0]
    if (e.shot) {
      const v = Math.min(1, u), hE = e.head ? 0.35 : cl(d * 0.07, 0.35, 1.55)
      const h = h0 ? h0 + (hE - h0) * v + 0.35 * v * (1 - v) : hE * Math.sin(((v * Math.PI) / 2) * 1.02)
      if (u > 1) {
        const q = (u - 1) * e.fl!
        const hh = Math.max(0, hE - 4.9 * q * q)
        const [nx, ny] = e.curve?.d1 ?? [(z.x - a.x) / d, (z.y - a.y) / d], b = Math.min(0.35, q * 0.6)
        return [z.x + nx * b * 0.5, z.y + ny * b * 0.5, hh]
      }
      return [...go(v), h]
    }
    const v = Math.min(1, u)
    if (e.ht === 'flat') { const s = 1 - Math.pow(1 - v, 1.45); return [...go(s), h0 * (1 - v) ** 2] }
    const H = e.ht === 'high' ? cl(d * 0.17, 2.2, 7) : cl(d * 0.08, 1.0, 2.6)
    if (e.toHead) return [...go(v), 4 * H * v * (1 - v) + HH * v * v]
    const c = 0.8
    if (v < c) { const q = v / c, s = q * 0.9; return [...go(s), 4 * H * q * (1 - q)] }
    const q = (v - c) / (1 - c), s = 0.9 + 0.1 * (1 - (1 - q) * (1 - q))
    return [...go(s), q < 1 ? H * 0.13 * 4 * q * (1 - q) : 0]
  }
  const ballRaw = (b: string, t: number): [number, number, number] => {
    const L = ballLegs[b]
    if (!L.length || t <= 0) {
      const q = by.map((m) => m.get(b)).find(Boolean)!
      return [q.x, q.y, 0]
    }
    const k = seg(Math.min(t, end))
    return fly(L[k], t, T[k], T[k + 1])
  }
  const mainBall = balls[0]

  /* --- figures --- */
  const tracks: Record<string, Track> = {}
  for (const f of figs) {
    const P: MotionItem[] = []
    const vis: boolean[] = []
    let last = by.map((m) => m.get(f)).find(Boolean)!
    for (let k = 0; k < n; k++) { const q = at(f, k); vis.push(!!q); if (q) last = q; P.push(last) }
    const ev = events[f]
    const curves = ways.map((w) => curveOf(w.get(f)))
    const hold = (k: number) => {
      if (k >= n - 1) return 0
      const e = ev.find((e) => e.k === k && (e.act === 'pass' || e.act === 'kick' || e.act === 'header'))
      return e ? Math.min(0.12 + e.t - T[k], (T[k + 1] - T[k]) * (stepped(f, k) ? 0.9 : 0.6)) : 0
    }
    // time in which the figure is on its way in transition k
    const way = (k: number): [number, number] => {
      const [t0, t1] = own(f, k), h = T[k] + hold(k)
      // his run has a lower step number than his pass: he does not wait for it
      const kick = ev.find((e) => e.k === k && e.ball)
      const pass = kick && balls.find((b) => at(b, k) === kick.ball)
      if (pass && stepped(f, k) && stepped(pass, k) && own(pass, k)[0] > t0 + 1e-3) return [t0, t1]
      return h <= t0 ? [t0, t1] : [h, Math.max(h + 0.05, Math.min(T[k + 1], t1 + h - t0))]
    }
    const M: [number, number][] = []
    for (let k = 0; k < n; k++) {
      let m: [number, number] = [0, 0]
      // runs on without a stop only when the ways follow each other directly
      if (k > 0 && k < n - 1 && !hold(k) && T[k] - way(k - 1)[1] < 0.12 && way(k)[0] - T[k] < 0.05) {
        const c0 = curves[k - 1], c1 = curves[k]
        const a = c0 ? c0.d1.map((v) => v * c0.length) : [P[k].x - P[k - 1].x, P[k].y - P[k - 1].y]
        const b = c1 ? c1.d0.map((v) => v * c1.length) : [P[k + 1].x - P[k].x, P[k + 1].y - P[k].y]
        const da = hyp(a[0], a[1]), db = hyp(b[0], b[1])
        const ta = Math.max(0.05, T[k] - way(k - 1)[0]), tb = Math.max(0.05, way(k)[1] - T[k])
        if (da > 0.5 && db > 0.5) {
          const va = da / ta, vb = db / tb, c = (a[0] * b[0] + a[1] * b[1]) / da / db
          const v = Math.min(va, vb) * 1.15 * cl(0.35 + c * 0.75, 0, 1)
          const d = [a[0] / da + b[0] / db, a[1] / da + b[1] / db]
          const l = hyp(d[0], d[1]) || 1
          m = [(d[0] / l) * v, (d[1] / l) * v]
        }
      }
      M.push(m)
    }
    const X = new Float32Array(N), Y = new Float32Array(N)
    for (let i = 0; i < N; i++) {
      const t = i / HZ
      if (n < 2 || t >= T[n - 1]) { X[i] = P[n - 1].x; Y[i] = P[n - 1].y; continue }
      const k = seg(t), h0 = hold(k), [t0, t1] = way(k), D = Math.max(1e-3, t1 - t0)
      const u = cl((t - t0) / D, 0, 1)
      const m0 = h0 ? [0, 0] : M[k], m1 = M[k + 1], a = P[k], b = P[k + 1]
      const curve = curves[k]
      const dist = curve?.length ?? hyp(b.x - a.x, b.y - a.y)
      if (dist > 0.3 && hyp(m0[0], m0[1]) < 0.1 && hyp(m1[0], m1[1]) < 0.1) {
        // start and stop with constant acceleration, steady speed in between
        // (with "Echtes Tempo" everybody needs about the same time to get going)
        const A = S[k].pace ? cl(0.7 / D, 0.05, 0.3) : 0.3
        const tr = (q: number) => (q < A ? (q * q) / (2 * A) : q < 1 - A ? q - A / 2 : 1 - A - ((1 - q) * (1 - q)) / (2 * A))
        const w = tr(u) / (1 - A)
        if (curve) [X[i], Y[i]] = curve.at(w, a, b)
        else {
          X[i] = a.x + (b.x - a.x) * w
          Y[i] = a.y + (b.y - a.y) * w
        }
        continue
      }
      const u2 = u * u, u3 = u2 * u, H0 = 2 * u3 - 3 * u2 + 1, H1 = u3 - 2 * u2 + u, H2 = -2 * u3 + 3 * u2, H3 = u3 - u2
      if (curve) {
        const w = H1 * D * hyp(m0[0], m0[1]) + H2 * curve.length + H3 * D * hyp(m1[0], m1[1])
        ;[X[i], Y[i]] = curve.at(cl(w / curve.length, 0, 1), a, b)
        continue
      }
      X[i] = H0 * a.x + H1 * D * m0[0] + H2 * b.x + H3 * D * m1[0]
      Y[i] = H0 * a.y + H1 * D * m0[1] + H2 * b.y + H3 * D * m1[1]
    }
    const V = new Float32Array(N), FX = new Float32Array(N), FY = new Float32Array(N), PH = new Float32Array(N), YW = new Float32Array(N)
    const vx = new Float32Array(N), vy = new Float32Array(N)
    for (let i = 0; i < N; i++) {
      const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1)
      vx[i] = ((X[b] - X[a]) * HZ) / (b - a || 1)
      vy[i] = ((Y[b] - Y[a]) * HZ) / (b - a || 1)
    }
    const gk = P.some((p) => isGk(p))
    const firstFigs = S[0].items.filter(isFig)
    const rad = Math.PI / 180
    // Direction chosen by hand for 3D, or as drawn; null for symbols without a direction (e.g. a normal coach).
    const toBall = options.faceBall !== false && !!mainBall
    const drawn = (q: MotionItem) => q.p3?.face ?? (canRotate(q) && !toBall ? q.rotation || 0 : null)
    for (let i = 0; i < N; i++) {
      const t = i / HZ, k = n > 1 ? sceneAt(t) : 0, v = hyp(vx[i], vy[i])
      const next = P[Math.min(k + 1, n - 1)]
      const d0 = drawn(P[k]), d1 = drawn(next)
      let bx = 1, by_ = 0
      if (d0 !== null) {
        // standing: looks as drawn, turning evenly to the direction of the next scene
        const u = k < n - 1 ? cl((t - T[k]) / (T[k + 1] - T[k]), 0, 1) : 0
        const r = lerpAng(d0 * rad, (d1 ?? d0) * rad, u)
        bx = Math.cos(r); by_ = Math.sin(r)
      } else {
        if (mainBall) {
          const q = ballRaw(mainBall, t)
          bx = q[0] - X[i]; by_ = q[1] - Y[i]
          if (toBall && hyp(bx, by_) < 0.9) {
            // has the ball: looks to where it goes next (the pass partner)
            for (let s = 0.2; s <= 4; s += 0.2) {
              const w = ballRaw(mainBall, Math.min(end, t + s))
              if (hyp(w[0] - X[i], w[1] - Y[i]) > 1.5) { bx = w[0] - X[i]; by_ = w[1] - Y[i]; break }
            }
          }
        }
        else if (goals[0]) { bx = goals[0].x - X[i]; by_ = goals[0].y - Y[i] }
        else if (firstFigs.length) {
          bx = firstFigs.reduce((s, q) => s + q.x, 0) / firstFigs.length - X[i]
          by_ = firstFigs.reduce((s, q) => s + q.y, 0) / firstFigs.length - Y[i]
        }
        const lb = hyp(bx, by_)
        if (lb < 0.25) { bx = 1; by_ = 0 } else { bx /= lb; by_ /= lb }
      }
      // the receiver of a pass and the goalkeeper at a shot look at the incoming ball
      for (const g of gaze[f]) {
        const w = sm(g.t0, g.t0 + 0.25, t) * (1 - sm(g.t1 + 0.1, g.t1 + 0.5, t)), l = hyp(g.x - X[i], g.y - Y[i])
        if (w <= 0 || l < 0.5) continue
        const r = lerpAng(Math.atan2(by_, bx), Math.atan2(g.y - Y[i], g.x - X[i]), w)
        bx = Math.cos(r); by_ = Math.sin(r)
      }
      let fx = bx, fy = by_
      if (v > 0.15) {
        // running: looks where he runs (a goalkeeper goes short ways sideways)
        const short = gk && v < 4 && hyp(next.x - P[k].x, next.y - P[k].y) < 6
        const w = short ? 0 : sm(0.35, 1.5, v)
        const r = lerpAng(Math.atan2(by_, bx), Math.atan2(vy[i], vx[i]), w)
        fx = Math.cos(r); fy = Math.sin(r)
      }
      const l = hyp(fx, fy) || 1
      FX[i] = fx / l
      FY[i] = fy / l
    }
    const blur = (A: Float32Array, r: number) => {
      const O = new Float32Array(N)
      for (let i = 0; i < N; i++) {
        let s = 0, c = 0
        for (let j = -r; j <= r; j++) { const q = i + j; if (q < 0 || q >= N) continue; const w = r + 1 - Math.abs(j); s += A[q] * w; c += w }
        O[i] = s / c
      }
      return O
    }
    const fx = blur(FX, 6), fy = blur(FY, 6)
    const sp = new Float32Array(N)
    for (let i = 0; i < N; i++) sp[i] = hyp(vx[i], vy[i])
    const spS = blur(sp, 3)
    // phase of the gait; the start differs a little per figure so they do not step in unison
    let ph = ((f.length * 7 + f.charCodeAt(f.length - 1) * 13) % 32) / 32
    const st = (v: number) => (v < 2 ? 1.05 + 0.36 * v : v < 4 ? 1.77 + (v - 2) * 0.42 : 2.61 + Math.min(3.5, v - 4) * 0.36)
    for (let i = 0; i < N; i++) {
      YW[i] = Math.atan2(fx[i], fy[i])
      const l = hyp(fx[i], fy[i]) || 1, vf = (vx[i] * fx[i] + vy[i] * fy[i]) / l
      V[i] = spS[i]
      PH[i] = ph
      const s = vf < -0.25 * spS[i] ? -1 : 1
      ph += (s * spS[i]) / st(spS[i]) / HZ
    }
    tracks[f] = { X, Y, YW, V, PH, vis, gk }
  }

  const rd = (A: Float32Array, x: number) => {
    x = cl(x, 0, N - 1.001)
    const i = Math.floor(x), k = x - i
    return A[i] + (A[i + 1] - A[i]) * k
  }
  const fig = (f: string, t: number): FigureState => {
    const Q = tracks[f], x = t * HZ, i = Math.floor(cl(x, 0, N - 2))
    return {
      x: rd(Q.X, x), y: rd(Q.Y, x),
      yaw: lerpAng(Q.YW[i], Q.YW[i + 1], cl(x - i, 0, 1)),
      v: rd(Q.V, x), ph: rd(Q.PH, x),
      vis: Q.vis[sceneAt(t)], gk: Q.gk,
    }
  }
  /* --- the ball at the foot --- */
  // The symbols of the drawing are much wider than a body: a ball at the edge of a symbol lies at the foot.
  const reach = 0.45 * (options.size ?? 1)
  /** Place at the foot of figure f: on the side where the ball is drawn, while running in front. */
  const atFoot = (f: string, side: number | null, t: number): [number, number] => {
    const q = fig(f, t), ahead = Math.PI / 2 - q.yaw, w = side === null ? 1 : sm(0.3, 1.6, q.v)
    const dir = lerpAng(side ?? ahead, ahead, w)
    const d = reach * (1 + w * 0.45 * Math.abs(Math.sin(q.ph * Math.PI * 2)))
    // while running a little to the right, at the striking foot
    const right = 0.1 * w * (options.size ?? 1)
    return [q.x + Math.cos(dir) * d - Math.sin(dir) * right, q.y + Math.sin(dir) * d + Math.cos(dir) * right]
  }
  /** Direction from the figure to its ball in scene k as drawn; null when the ball lies on the figure */
  const sideOf = (f: string, b: MotionItem, k: number) => {
    const q = at(f, k)
    return q && hyp(b.x - q.x, b.y - q.y) > 0.2 ? Math.atan2(b.y - q.y, b.x - q.x) : null
  }
  /** Where every ball lies when scene k is reached */
  const rest: Record<string, [number, number][]> = {}
  for (const b of balls) {
    const R: [number, number][] = [], L = ballLegs[b]
    for (let k = 0; k < n; k++) {
      const q = at(b, k), before = L[k - 1]
      if (!q) { R.push(R[k - 1] ?? [0, 0]); continue }
      const shotIn = before?.k === 'pass' && before.g
      const o = shotIn ? null : near(q, k)
      // a ball left lying does not move when its player runs away
      if (!o && before?.k === 'hold' && before.o) R.push(R[k - 1])
      else R.push(o ? atFoot(o, sideOf(o, q, k), T[k]) : [q.x, q.y])
    }
    rest[b] = R
    L.forEach((leg, k) => {
      if (leg.k !== 'pass') return
      const from = leg.o && !leg.head ? atFoot(leg.o, sideOf(leg.o, leg.a, k), leg.t0!) : R[k]
      const e = leg.o ? events[leg.o].find((e) => e.ball === leg.a && e.k === k) : undefined
      leg.a = { ...leg.a, x: from[0], y: from[1] }
      leg.z = { ...leg.z, x: R[k + 1][0], y: R[k + 1][1] }
      if (e) e.ball = leg.a
      if (e && !leg.curve) e.dir = Math.atan2(leg.z.x - leg.a.x, leg.z.y - leg.a.y)
    })
  }
  const ball = (b: string, t: number): [number, number, number] => {
    const L = ballLegs[b], R = rest[b]
    if (n < 2) return at(b, 0) ? [R[0][0], R[0][1], 0] : ballRaw(b, t)
    const k = t <= 0 ? 0 : seg(Math.min(t, end)), e = L[k]
    if (!at(b, k) || !at(b, k + 1)) return ballRaw(b, t)
    if (e.k === 'pass') {
      if (e.o && !e.head && t < e.t0!) { const q = atFoot(e.o, sideOf(e.o, at(b, k)!, k), t); return [q[0], q[1], 0] }
      return fly(e, t, T[k], T[k + 1])
    }
    const o = e.o ?? null
    if (o && (e.k === 'dribble' || o === e.o2)) {
      const s0 = sideOf(o, e.a, k), s1 = sideOf(o, e.z, k + 1)
      const u = cl((t - T[k]) / (T[k + 1] - T[k]), 0, 1)
      const q = atFoot(o, s0 === null || s1 === null ? (u < 0.5 ? s0 : s1) : lerpAng(s0, s1, u), Math.min(t, T[n - 1]))
      return [q[0], q[1], 0]
    }
    // lying ball: moves only the last bit when a player takes it
    const u = sm(T[k + 1] - 0.35, T[k + 1], t)
    return [R[k][0] + (R[k + 1][0] - R[k][0]) * u, R[k][1] + (R[k + 1][1] - R[k][1]) * u, 0]
  }
  return { T, end, seg, balls: ballLegs, events, figures: figs, ballIds: balls, fig, ball, sceneAt }
}

/** Goal item → middle of its goal line, opening direction, size (meters). */
export function goalOfItem(i: Pick<Item, 'type' | 'size' | 'rotation' | 'x' | 'y'>) {
  const mini = i.type === 'minigoal'
  const size = i.size || 1
  const d = (mini ? 0.8 : 2) * size
  const a = ((i.rotation || 0) * Math.PI) / 180
  const dir: [number, number] = [Math.cos(a), Math.sin(a)]
  return {
    x: i.x + (dir[0] * d) / 2,
    y: i.y + (dir[1] * d) / 2,
    dir,
    depth: d,
    w: (mini ? 1.8 : 7.32) * size,
    h: (mini ? 1.05 : 2.44) * (mini ? size : Math.max(0.8, Math.min(1, size))),
  }
}
