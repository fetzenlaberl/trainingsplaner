import { describe, expect, it } from 'vitest'
import { parseDrill, serializeDrill, emptyDrill, FILE_VERSION } from './serialize'
import { actFromPose, figureLookOf, keeperFromPose, parseCamera3d, parseItemP3 } from './p3'
import type { Drill, Item } from './types'
import { nextSceneFrom } from '../animation/scenes'

const player = (extra: Partial<Item> = {}): Item => ({
  id: 'p1', type: 'player', x: 10, y: 20, rotation: 0, size: 1, shape: 'circle', color: '#dc2626', label: '7', name: '', highlight: false, ...extra,
})
const ball = (extra: Partial<Item> = {}): Item => ({ ...player(), id: 'b1', type: 'ball', color: '#ffffff', label: '', ...extra })
const cam = { p: [0, 30, 60] as [number, number, number], t: [0, 0, 0] as [number, number, number] }

function drillWith(): Drill {
  const d = emptyDrill()
  return {
    ...d,
    p3: { view: cam },
    scenes: [
      { durationMs: 2000, items: [player({ p3: { act: 'header', gk: false, look: 3, face: 90 } }), ball({ p3: { height: 'high' } })], lines: [], zones: [], p3: { cam } },
      { durationMs: 2000, items: [player({ x: 15 }), ball()], lines: [], zones: [] },
    ],
  }
}

describe('3D extras in the file (version 80)', () => {
  it('saves and loads them', () => {
    expect(FILE_VERSION).toBeGreaterThanOrEqual(80)
    const back = parseDrill(serializeDrill(drillWith()))
    expect(back.p3).toEqual({ view: cam })
    expect(back.scenes[0].p3).toEqual({ cam })
    expect(back.scenes[0].items[0].p3).toEqual({ act: 'header', gk: false, look: 3, face: 90 })
    expect(back.scenes[0].items[1].p3).toEqual({ height: 'high' })
    expect(back.scenes[1].p3).toBeUndefined()
    expect(back.scenes[1].items[0].p3).toBeUndefined()
  })

  it('drops wrong values and unknown fields, and writes no empty p3', () => {
    const raw = JSON.parse(serializeDrill(drillWith()))
    raw.p3 = { view: { p: [0, 1], t: [0, 0, 0] }, v: 45 }
    raw.scenes[0].p3 = { cam: { p: ['x', 1, 2], t: [0, 0, 0] } }
    raw.scenes[0].items[0].p3 = { act: 'moonwalk', gk: 'ja', look: 15.4, face: -90, extra: 1 }
    raw.scenes[0].items[1].p3 = { height: 'flat', act: 'header' }
    const back = parseDrill(JSON.stringify(raw))
    expect(back.p3).toBeUndefined()
    expect(back.scenes[0].p3).toBeUndefined()
    expect(back.scenes[0].items[0].p3).toEqual({ look: 3, face: 270 })
    expect(back.scenes[0].items[1].p3).toBeUndefined()
    expect(JSON.parse(serializeDrill(back)).scenes[0].items[1].p3).toBeUndefined()
  })

  it('opens a drill of the standalone 3D planner (version 45 with p3)', () => {
    const d = drillWith()
    const raw = { format: 'trainingsplaner-drill', version: 45, ...d }
    const back = parseDrill(JSON.stringify(raw))
    expect(back.scenes[0].items[0].p3?.act).toBe('header')
    expect(back.p3?.view).toEqual(cam)
  })

  it('still loads older files without p3', () => {
    const d = emptyDrill()
    const back = parseDrill(JSON.stringify({ format: 'trainingsplaner-drill', version: 79, ...d }))
    expect(back.p3).toBeUndefined()
    expect(serializeDrill(back)).not.toContain('"p3"')
  })
})

describe('3D extras helpers', () => {
  it('checks cameras', () => {
    expect(parseCamera3d({ p: [1, 2, 3], t: [1, 2, 3] })).toBeUndefined()
    expect(parseCamera3d({ p: [0, 5000, 3], t: [0, 0, 0] })).toBeUndefined()
    expect(parseCamera3d({ p: [0.123, 5, 3], t: [0, 0, 0] })).toEqual({ p: [0.12, 5, 3], t: [0, 0, 0] })
  })
  it('keeps only ball flight at balls and no figure extras', () => {
    expect(parseItemP3({ height: 'mid', gk: true, look: 2 }, true)).toEqual({ height: 'mid' })
    expect(parseItemP3({ height: 'mid', act: 'auto' }, false)).toBeUndefined()
  })
  it('maps 2D poses to actions and goalkeepers', () => {
    expect(actFromPose('header')).toBe('header')
    expect(actFromPose('tackle')).toBe('slide')
    expect(actFromPose('keeperDive')).toBe('dive')
    expect(actFromPose('demand')).toBe('demand')
    expect(actFromPose('run')).toBeUndefined()
    expect(keeperFromPose('keeperCatch')).toBe(true)
    expect(keeperFromPose('shoot')).toBe(false)
  })
  it('picks a stable look from the id unless one is chosen', () => {
    expect(figureLookOf({ id: 'a' })).toBe(figureLookOf({ id: 'a' }))
    expect(figureLookOf({ id: 'a', p3: { look: 5 } })).toBe(5)
  })
  it('starts a new scene without the per-scene action and ball flight', () => {
    const scene = drillWith().scenes[0]
    const next = nextSceneFrom(scene)
    expect(next.items[0].p3).toEqual({ gk: false, look: 3, face: 90 })
    expect(next.items[1].p3).toBeUndefined()
  })
})
