import { describe, expect, it } from 'vitest'
import { emptyDrill, parseDrill, serializeDrill } from '../model/serialize'
import type { Item, ItemType, Line, LineType, Pace, Scene } from '../model/types'
import { buildMotion } from '../stage3d/motion'
import { useDrillStore } from '../store/drillStore'
import { frameAt } from './interpolate'
import { pacedTimes, withPacedDurations } from './pace'

const item = (id: string, x: number, y = 10, type: ItemType = 'player'): Item => ({
  id, type, x, y, rotation: 0, size: type === 'ball' ? 1 : 1.5, shape: 'circle', color: '#dc2626', label: '', name: '', highlight: false,
})
const line = (type: LineType, x1: number, x2: number, y = 10, step: number | null = null): Line => ({
  id: `${type}${x1}-${x2}-${y}`, type, points: [{ x: x1, y }, { x: x2, y }], smooth: false, color: '#fff', pattern: 'solid', weight: 'medium', step,
})
const scene = (items: Item[], pace?: Pace, lines: Line[] = []): Scene => ({ durationMs: 1000, items, lines, zones: [], ...(pace ? { pace } : {}) })
const at = (scenes: Scene[], ms: number, id: string, steps = false) => frameAt(scenes, ms, { steps }).items.find((i) => i.id === id)!

describe('"Echtes Tempo"', () => {
  const ways = (pace?: Pace) => withPacedDurations([scene([item('short', 0), item('long', 0, 30)], pace), scene([item('short', 10), item('long', 50, 30)])], false)

  it('lets 10 m and 50 m run equally fast; the short way arrives first and waits', () => {
    const scenes = ways('run')
    expect(scenes[0].durationMs).toBe(10_000)
    expect(at(scenes, 1000, 'short').x).toBeCloseTo(5)
    expect(at(scenes, 1000, 'long').x).toBeCloseTo(5)
    expect(at(scenes, 2500, 'short').x).toBeCloseTo(10)
    expect(at(scenes, 6000, 'long').x).toBeCloseTo(30)
    expect(ways('sprint')[0].durationMs).toBe(6700)
    expect(ways('jog')[0].durationMs).toBe(16_700)
  })

  it('changes nothing in scenes with a fixed length', () => {
    const scenes = ways()
    expect(scenes[0].durationMs).toBe(1000)
    expect(at(scenes, 500, 'short').x).toBeCloseTo(5)
    expect(at(scenes, 500, 'long').x).toBeCloseTo(25)
  })

  it('keeps the chosen length when nobody moves', () => {
    const still = [scene([item('a', 0)], 'run'), scene([item('a', 0)])]
    expect(withPacedDurations(still, false)).toBe(still)
  })

  it('moves a dribbled ball with its player and a pass faster than the players', () => {
    // Drawn at the edge of the symbol: 2 m from the middle of the player.
    const dribble = withPacedDurations([scene([item('a', 0), item('b', 2, 10, 'ball')], 'run'), scene([item('a', 20), item('b', 22, 10, 'ball')])], false)
    for (const ms of [0, 700, 2100, 4000]) expect(at(dribble, ms, 'b').x - at(dribble, ms, 'a').x).toBeCloseTo(2)
    const pass = [scene([item('a', 0), item('c', 28), item('b', 1, 10, 'ball')], 'run', [line('pass', 1, 27)]), scene([item('a', 0), item('c', 28), item('b', 27, 10, 'ball')])]
    expect(pacedTimes(pass[0], pass[1], false)!.total).toBeCloseTo(26 / 14)
  })

  it('times a pass into the run so that ball and receiver arrive together', () => {
    const [first, second] = [scene([item('a', 0), item('c', 20, 30), item('b', 1, 10, 'ball')], 'run'), scene([item('a', 0), item('c', 40, 30), item('b', 39, 30, 'ball')])]
    const { times } = pacedTimes(first, second, false)!
    expect(times.get('c')).toEqual([0, 4])
    expect(times.get('b')![1]).toBeCloseTo(4)
    expect(times.get('b')![0]).toBeGreaterThan(0.5)
  })

  it('runs numbered steps one after the other', () => {
    const lines = [line('run', 0, 10, 10, 1), line('run', 0, 20, 30, 2)]
    const scenes = withPacedDurations([scene([item('a', 0), item('b', 0, 30)], 'run', lines), scene([item('a', 10), item('b', 20, 30)])], true)
    expect(scenes[0].durationMs).toBe(6000)
    expect(at(scenes, 2000, 'a', true).x).toBeCloseTo(10)
    expect(at(scenes, 2000, 'b', true).x).toBeCloseTo(0)
    expect(at(scenes, 4000, 'b', true).x).toBeCloseTo(10)
  })

  it('gives "3D-Figuren" the same times', () => {
    const m = buildMotion(ways('run'), [])
    expect(m.fig('short', 2.2).x).toBeCloseTo(10, 0)
    expect(m.fig('short', 5).v).toBeLessThan(0.05)
    expect(Math.abs(m.fig('long', 5).x - 25)).toBeLessThan(1)
    // Nobody is much faster than the pace.
    for (let t = 0; t < 10; t += 0.1) for (const id of ['short', 'long']) expect(m.fig(id, t).v).toBeLessThan(8)
  })

  it('is on in new drills and follows every edit', () => {
    const store = () => useDrillStore.getState()
    const start = emptyDrill()
    expect(start.scenes[0].pace).toBe('run')
    useDrillStore.setState({ scenes: [scene([item('a', 0)], 'run')], sceneIndex: 0, past: [], future: [] })
    store().addScene()
    expect(store().scenes[1].pace).toBe('run')
    store().moveItem('a', 20, 10)
    expect(store().scenes[0].durationMs).toBe(4000)
    store().undo()
    store().redo()
    expect(store().scenes[0].durationMs).toBe(4000)
    store().selectScene(0)
    store().setPace('sprint')
    expect(store().scenes[0].durationMs).toBe(2700)
    store().setPace(undefined, true)
    store().setSceneDuration(2700 - 100)
    expect(store().scenes.map((s) => s.pace)).toEqual([undefined, undefined])
    expect(store().scenes[0].durationMs).toBe(2600)
  })

  it('gives a template its real length as soon as it is opened', () => {
    const template = { ...emptyDrill(), scenes: [scene([item('a', 0)], 'run'), scene([item('a', 30)], 'run')] }
    useDrillStore.getState().loadDrill(template)
    expect(useDrillStore.getState().scenes[0].durationMs).toBe(6000)
    expect(template.scenes[0].durationMs).toBe(1000)
  })

  it('is saved and loaded; other values fall away', () => {
    const file = (pace: unknown) => parseDrill(serializeDrill({ ...emptyDrill(), scenes: [{ ...scene([]), pace: pace as Pace }] })).scenes[0].pace
    expect(file('sprint')).toBe('sprint')
    expect(file('toString')).toBeUndefined()
  })
})
