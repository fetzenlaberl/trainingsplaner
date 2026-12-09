import { describe, expect, it } from 'vitest'
import type { Item, Line, Scene } from '../model/types'
import { frameAt, interpolateScenes } from './interpolate'
import { stepWindows, windowProgress } from './stepTiming'
import { drillFromData, emptyDrill, parseDrill, serializeDrill } from '../model/serialize'

function item(id: string, x: number, y: number, type: Item['type'] = 'player'): Item {
  return { id, type, x, y, rotation: 0, size: 1, shape: 'circle', color: '#fff', label: '', name: '', highlight: false }
}

function line(id: string, type: Line['type'], from: [number, number], to: [number, number], step: number | null): Line {
  return { id, type, points: [{ x: from[0], y: from[1] }, { x: to[0], y: to[1] }], smooth: false, color: '#fff', pattern: 'solid', weight: 'medium', step }
}

// Pass ① from A to B, then A runs ② forward; a defender moves without a line.
const from: Scene = {
  durationMs: 1000,
  items: [item('a', 0, 0), item('ball', 0, 0, 'ball'), item('d', 50, 0)],
  lines: [line('p', 'pass', [0, 0], [20, 0], 1), line('r', 'run', [0, 0], [0, 10], 2), line('m', 'line', [0, 30], [60, 30], 5)],
  zones: [],
}
const to: Scene = { ...from, items: [item('a', 0, 10), item('ball', 20, 0, 'ball'), item('d', 40, 0)], lines: [] }
const at = (frame: Item[], id: string) => {
  const it = frame.find((i) => i.id === id)!
  return [Math.round(it.x * 100) / 100, Math.round(it.y * 100) / 100]
}

describe('step timing', () => {
  it('gives each moving step an equal share; plain lines do not count', () => {
    expect([...stepWindows(from.lines)]).toEqual([
      [1, [0, 0.5]],
      [2, [0.5, 1]],
    ])
    expect(windowProgress(0.25, [0, 0.5])).toBe(0.5)
    expect(windowProgress(0.1, [0.5, 1])).toBe(0)
    expect(windowProgress(0.9, [0, 0.5])).toBe(1)
  })

  it('runs step 1 first, then step 2; items without a numbered line use the whole time', () => {
    const mid = interpolateScenes(from, to, 0.25, { steps: true })
    expect(at(mid, 'ball')).toEqual([10, 0])
    expect(at(mid, 'a')).toEqual([0, 0])
    expect(at(mid, 'd')).toEqual([47.5, 0])
    const late = interpolateScenes(from, to, 0.75, { steps: true })
    expect(at(late, 'ball')).toEqual([20, 0])
    expect(at(late, 'a')).toEqual([0, 5])
    // Without the option everything moves together as before.
    expect(at(interpolateScenes(from, to, 0.25), 'a')).toEqual([0, 2.5])
    expect(at(frameAt([from, to], 250, { steps: true }).items, 'ball')).toEqual([10, 0])
  })

  it('is on for new drills, off for older files, and saved', () => {
    expect(emptyDrill().stepTiming).toBe(true)
    const old = { ...emptyDrill() } as Record<string, unknown>
    delete old.stepTiming
    expect(drillFromData(old).stepTiming).toBeUndefined()
    expect(parseDrill(serializeDrill(emptyDrill())).stepTiming).toBe(true)
  })
})

describe('scenes from steps', () => {
  // Pass ① A → B, then B dribbles ② forward with the ball, A runs ② too; a fixed marking line stays.
  const fixedLine = { ...line('f', 'line', [0, 40], [60, 40], null), locked: true as const }
  const start: Scene = {
    durationMs: 1500,
    caption: 'Ablauf',
    items: [item('a', 0, 0), item('ball', 0, 0, 'ball'), item('b', 20, 0)],
    lines: [line('p', 'pass', [0, 0], [20, 0], 1), line('d', 'dribble', [20, 0], [20, 15], 2), line('r', 'run', [0, 0], [10, 10], 2), fixedLine],
    zones: [],
  }

  it('makes one scene per step plus the end, items already where the previous step ended', async () => {
    const { scenesFromSteps, movingSteps } = await import('./scenes')
    expect(movingSteps(start)).toEqual([1, 2])
    const made = scenesFromSteps(start)
    expect(made).toHaveLength(3)
    expect(made[0].caption).toBe('Ablauf')
    expect(made.map((s) => s.lines.map((l) => l.id))).toEqual([['f', 'p'], ['f', 'd', 'r'], ['f']])
    const pos = (s: Scene) => Object.fromEntries(s.items.map((i) => [i.id, [i.x, i.y]]))
    expect(pos(made[1])).toEqual({ a: [0, 0], ball: [20, 0], b: [20, 0] })
    expect(pos(made[2])).toEqual({ a: [10, 10], ball: [20, 15], b: [20, 15] })
    expect(made[2].caption).toBeUndefined()
    expect(scenesFromSteps({ ...start, lines: [fixedLine] })).toEqual([])
  })
})
