import { beforeEach, describe, expect, it } from 'vitest'
import { interpolateScenes } from '../animation/interpolate'
import { emptyDrill, parseDrill, serializeDrill } from '../model/serialize'
import type { Item, Line, Scene } from '../model/types'
import { useDrillStore } from '../store/drillStore'
import { apexHeight, ballHeightAt, ballLiftScale, hasBallHeight } from './ballHeight'

const store = () => useDrillStore.getState()
const lines = () => store().scenes[store().sceneIndex].lines

describe('ball flight height', () => {
  beforeEach(() => store().loadDrill(emptyDrill()))

  it('rises with the length of the line, up to a limit', () => {
    expect(apexHeight(undefined, 40)).toBe(0)
    expect(apexHeight('flat', 40)).toBe(0)
    expect(apexHeight('mid', 10)).toBeCloseTo(1.2)
    expect(apexHeight('mid', 60)).toBe(3)
    expect(apexHeight('high', 20)).toBe(5)
    expect(apexHeight('high', 80)).toBe(12)
  })

  it('flies a parabola: on the ground at both ends, highest in the middle', () => {
    expect(ballHeightAt('high', 80, 0)).toBe(0)
    expect(ballHeightAt('high', 80, 0.5)).toBe(12)
    expect(ballHeightAt('high', 80, 1)).toBe(0)
    expect(ballHeightAt('high', 80, 0.25)).toBeCloseTo(9)
    expect(ballLiftScale(0)).toBe(1)
    expect(ballLiftScale(12)).toBeCloseTo(1.6)
  })

  it('applies to passes and shots only', () => {
    expect(hasBallHeight('pass')).toBe(true)
    expect(hasBallHeight('shot')).toBe(true)
    expect(hasBallHeight('run')).toBe(false)
    expect(hasBallHeight('dribble')).toBe(false)
  })

  it('is given to new passes and changed on several lines as one undo step', () => {
    const pass = store().addLine('pass', { x: 0, y: 0 }, { x: 40, y: 0 }, '#fff', { height: 'high' })
    const run = store().addLine('run', { x: 0, y: 0 }, { x: 40, y: 0 }, '#fff', { height: 'high' })
    expect(lines()[0].height).toBe('high')
    expect(lines()[1].height).toBeUndefined()
    store().setLinesHeight([pass, run], 'mid')
    expect(lines().map((l) => l.height)).toEqual(['mid', undefined])
    store().setLinesHeight([pass], 'flat')
    expect(lines()[0].height).toBeUndefined()
    store().undo()
    expect(lines()[0].height).toBe('mid')
  })

  it('is saved; older files and flat passes have none, unknown heights are rejected', () => {
    const drill = emptyDrill()
    const line: Line = { id: 'l1', type: 'pass', points: [{ x: 0, y: 0 }, { x: 30, y: 0 }], smooth: true, color: '#fff', pattern: 'solid', weight: 'thin', step: null, height: 'high' }
    drill.scenes[0].lines = [line, { ...line, id: 'l2', height: undefined }]
    const back = parseDrill(serializeDrill(drill)).scenes[0].lines
    expect(back.map((l) => l.height)).toEqual(['high', undefined])
    const data = JSON.parse(serializeDrill(drill))
    data.scenes[0].lines[0].height = 'sky'
    expect(() => parseDrill(JSON.stringify(data))).toThrow()
  })

  it('lifts a ball flying along a lofted pass in the animation, but not players', () => {
    const ball: Item = { id: 'b', type: 'ball', x: 0, y: 0, rotation: 0, size: 1, shape: 'circle', color: '#fff', label: '', name: '', highlight: false }
    const player: Item = { ...ball, id: 'p', type: 'player', x: 0, y: 5 }
    const pass: Line = { id: 'l', type: 'pass', points: [{ x: 0, y: 0 }, { x: 40, y: 0 }], smooth: false, color: '#fff', pattern: 'solid', weight: 'thin', step: null, height: 'high' }
    const from: Scene = { durationMs: 1000, items: [ball, player], lines: [pass], zones: [] }
    const to: Scene = { durationMs: 1000, items: [{ ...ball, x: 40 }, { ...player, x: 10 }], lines: [], zones: [] }
    const middle = interpolateScenes(from, to, 0.5)
    expect(middle[0].lift).toBeCloseTo(10)
    expect(middle[0].x).toBeCloseTo(20)
    expect(middle[1].lift).toBeUndefined()
    expect(interpolateScenes({ ...from, lines: [{ ...pass, height: undefined }] }, to, 0.5)[0].lift).toBeUndefined()
  })
})
