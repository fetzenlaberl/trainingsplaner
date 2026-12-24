import { describe, expect, it } from 'vitest'
import { getViewport, type FieldType } from '../field/dimensions'
import { toView, viewRect } from '../field/orientation'
import { emptyDrill } from '../model/serialize'
import type { Camera, Drill } from '../model/types'
import { projectPoint } from '../perspective/perspective'
import { drillPose, drillViewAt, hasDrillCamera, type DrillPose } from './drillCamera'
import { fieldLayout } from './field'

type Vec = [number, number, number]
const drillWith = (camera: Camera, fieldType: FieldType = 'full', orientation: 'landscape' | 'portrait' = 'landscape', cams: (Camera | undefined)[] = [undefined]): Drill => {
  const d = emptyDrill()
  return { ...d, fieldType, camera, pitch: { ...d.pitch, orientation }, scenes: cams.map((c, i) => ({ ...d.scenes[0], id: `s${i}`, durationMs: 2000, ...(c ? { camera: c } : {}) })) }
}
/** Corners of the visible field in the 3D world and on the field */
const corners = (fieldType: FieldType) => {
  const f = fieldLayout(fieldType, undefined), hw = f.halfOnly ? f.L / 4 : f.L / 2
  return ([[-hw, -f.W / 2], [hw, -f.W / 2], [hw, f.W / 2], [-hw, f.W / 2]] as const).map(([x, z]) => ({ world: [x, 0, z] as Vec, field: { x: x + f.ox, y: z + f.oy } }))
}
/** Place in the picture (right, down; 1 = half the height) */
function see(pose: DrillPose, p: Vec) {
  const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
  const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const f = sub(pose.target, pose.position), r0 = cross(f, [0, 1, 0]), l = Math.hypot(...f), rl = Math.hypot(...r0)
  const r = r0.map((v) => v / rl) as Vec, u = cross(r, f.map((v) => v / l) as Vec), q = sub(p, pose.position), depth = dot(q, f) / l
  return { x: dot(q, r) / depth / pose.tan, y: -dot(q, u) / depth / pose.tan }
}
/** Shape of the four corners: middle and size taken out */
const shape = (ps: { x: number; y: number }[]) => {
  const xs = ps.map((p) => p.x), ys = ps.map((p) => p.y), w = Math.max(...xs) - Math.min(...xs)
  return ps.map((p) => ({ x: (p.x - Math.min(...xs)) / w, y: (p.y - Math.min(...ys)) / w }))
}

describe('camera of the drill in the 3D figure view', () => {
  it('shows the field in the same shape as the normal 3D view', () => {
    let worst = 0
    let closest = 0
    for (const fieldType of ['full', 'half', 'halfRight'] as FieldType[])
      for (const orientation of ['landscape', 'portrait'] as const)
        for (const tilt of [15, 45, 75]) for (const turn of [-90, -30, 0, 60, 180]) for (const distance of [1, 1.6, 4]) {
          const drill = drillWith({ on: true, tilt, turn, distance }, fieldType, orientation)
          const vr = viewRect(getViewport(fieldType), orientation), c = corners(fieldType)
          const pose = drillPose(drillViewAt(drill, 0, 1.6), orientation === 'portrait', 1.6, c.map((p) => p.world))
          const side = Math.max(vr.width, vr.height)
          const flat = c.map((p) => { const v = toView(p.field, orientation); return projectPoint(v.x - vr.x, v.y - vr.y, vr.width, vr.height, tilt, turn, distance * side) })
          const a = shape(flat), b = shape(c.map((p) => see(pose, p.world)))
          const off = Math.max(...a.map((p, i) => Math.hypot(p.x - b[i].x, p.y - b[i].y)))
          if (distance === 1) closest = Math.max(closest, off)
          else worst = Math.max(worst, off)
        }
    // share of the field's width in the picture; the very closest camera looks a little different
    expect(worst).toBeLessThan(0.04)
    expect(closest).toBeLessThan(0.12)
  })

  it('keeps the whole field in the picture in every window', () => {
    for (const aspect of [0.5, 1, 1.8]) for (const tilt of [15, 45, 75]) for (const turn of [0, 45, -90]) {
      const drill = drillWith({ on: true, tilt, turn }), c = corners('full')
      const pose = drillPose(drillViewAt(drill, 0, aspect), false, aspect, c.map((p) => p.world))
      const seen = c.map((p) => see(pose, p.world))
      const wide = Math.max(...seen.map((p) => Math.abs(p.x) / aspect)), high = Math.max(...seen.map((p) => Math.abs(p.y)))
      expect(Math.max(wide, high)).toBeCloseTo(0.92, 1)
      expect(Math.max(wide, high)).toBeLessThan(1)
    }
  })

  it('looks straight down when the scene is flat, upright as drawn', () => {
    for (const orientation of ['landscape', 'portrait'] as const) {
      const view = drillViewAt(drillWith({ on: false, tilt: 45, turn: 70 }, 'full', orientation), 0, 1.6)
      expect(view.tilt).toBe(0)
      expect(view.turn).toBe(0)
      const pose = drillPose(view, orientation === 'portrait', 1.6, corners('full').map((p) => p.world))
      // the left goal: left in landscape, at the bottom in portrait
      const goal = see(pose, [-52.5, 0, 0])
      expect(orientation === 'portrait' ? goal.y : -goal.x).toBeGreaterThan(0.5)
    }
  })

  it('glides between the cameras of the scenes without a jump', () => {
    const drill = drillWith({ on: true, tilt: 45, turn: 0 }, 'full', 'landscape', [undefined, { on: true, tilt: 70, turn: 90, distance: 1.2 }, { on: false, tilt: 45, turn: 0 }])
    expect(drillViewAt(drill, 0, 1.6)).toMatchObject({ tilt: 45, turn: 0 })
    expect(drillViewAt(drill, 2000, 1.6)).toMatchObject({ tilt: 70, turn: 90 })
    expect(drillViewAt(drill, 4000, 1.6)).toMatchObject({ tilt: 0, turn: 0 })
    const pts = corners('full').map((p) => p.world)
    let last = drillPose(drillViewAt(drill, 0, 1.6), false, 1.6, pts)
    for (let t = 20; t <= 4000; t += 20) {
      const next = drillPose(drillViewAt(drill, t, 1.6), false, 1.6, pts)
      expect(Math.hypot(...next.position.map((v, i) => v - last.position[i]))).toBeLessThan(6)
      last = next
    }
  })

  it('is offered when the drill or a scene uses the 3D view', () => {
    const on = { on: true, tilt: 45, turn: 0 }, off = { on: false, tilt: 45, turn: 0 }
    expect(hasDrillCamera([{}], off)).toBe(false)
    expect(hasDrillCamera([{}], undefined)).toBe(false)
    expect(hasDrillCamera([{}], on)).toBe(true)
    expect(hasDrillCamera([{}, { camera: on }], off)).toBe(true)
    expect(hasDrillCamera([{ camera: off }], on)).toBe(false)
  })
})
