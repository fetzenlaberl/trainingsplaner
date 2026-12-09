import { describe, expect, it } from 'vitest'
import type { Item, Line, Scene } from '../model/types'
import { frameAt, interpolateScenes } from './interpolate'
import { faceWeight, lineWindows, suggestedDuration, windowProgress } from './stepTiming'
import { findPathLine } from './interpolate'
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
  it('gives each step the time of its longest way (ball three times as fast); plain lines do not count', () => {
    // Pass 20 m = 6.67 "player meters", run 10 m: step 1 gets 40 %, step 2 60 %.
    const w = lineWindows(from.lines)
    expect([...w.keys()]).toEqual(['p', 'r'])
    expect(w.get('p')![0]).toBe(0)
    expect(w.get('p')![1]).toBeCloseTo(0.4)
    expect(w.get('r')![0]).toBeCloseTo(0.4)
    expect(w.get('r')![1]).toBeCloseTo(1)
    expect(windowProgress(0.25, [0, 0.5])).toBe(0.5)
    expect(windowProgress(0.1, [0.5, 1])).toBe(0)
    expect(windowProgress(0.9, [0, 0.5])).toBe(1)
  })

  it('runs step 1 first, then step 2; items without a numbered line use the whole time', () => {
    const mid = interpolateScenes(from, to, 0.25, { steps: true })
    expect(at(mid, 'ball')).toEqual([12.5, 0])
    expect(at(mid, 'a')).toEqual([0, 0])
    expect(at(mid, 'd')).toEqual([47.5, 0])
    const late = interpolateScenes(from, to, 0.75, { steps: true })
    expect(at(late, 'ball')).toEqual([20, 0])
    expect(at(late, 'a')).toEqual([0, 5.83])
    // Without the option everything moves together as before.
    expect(at(interpolateScenes(from, to, 0.25), 'a')).toEqual([0, 2.5])
    expect(at(frameAt([from, to], 250, { steps: true }).items, 'ball')).toEqual([12.5, 0])
  })

  it('is on for new drills, off for older files, and saved', () => {
    expect(emptyDrill().stepTiming).toBe(true)
    const old = { ...emptyDrill() } as Record<string, unknown>
    delete old.stepTiming
    expect(drillFromData(old).stepTiming).toBeUndefined()
    expect(parseDrill(serializeDrill(emptyDrill())).stepTiming).toBe(true)
    expect(parseDrill(serializeDrill(emptyDrill())).faceRun).toBe(true)
    expect(drillFromData(old).faceRun).toBe(true)
    delete old.faceRun
    expect(drillFromData(old).faceRun).toBeUndefined()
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

describe('tempo, facing and fitting durations', () => {
  it('lets a pass in the same step arrive before a run of the same length', () => {
    const lines = [line('p', 'pass', [0, 0], [30, 0], 1), line('r', 'run', [0, 5], [30, 5], 1)]
    const w = lineWindows(lines)
    expect(w.get('r')).toEqual([0, 1])
    expect(w.get('p')![1]).toBeCloseTo(1 / 3)
  })

  it('turns a running player into the running direction and back', () => {
    expect(faceWeight(0)).toBe(0)
    expect(faceWeight(0.5)).toBe(1)
    expect(faceWeight(1)).toBe(0)
    const a: Scene = { durationMs: 1000, items: [item('a', 0, 0)], lines: [], zones: [] }
    const b: Scene = { ...a, items: [item('a', 0, 10)] }
    // Facing 0° (towards +x) while running towards +y: looks at 90° in the middle, 0° at both ends.
    expect(interpolateScenes(a, b, 0.5, { face: true })[0].rotation).toBeCloseTo(90)
    expect(interpolateScenes(a, b, 0.5)[0].rotation).toBe(0)
    expect(interpolateScenes(a, b, 1, { face: true })[0].rotation).toBe(0)
    // A ball does not turn.
    const ballA: Scene = { ...a, items: [item('x', 0, 0, 'ball')] }
    expect(interpolateScenes(ballA, { ...a, items: [item('x', 0, 10, 'ball')] }, 0.5, { face: true })[0].rotation).toBe(0)
  })

  it('suggests a length from the ways: steps add up, rounded up to half seconds, 1–10 s', () => {
    // Steps: pass 20 m (6.67) + run 10 m = 16.67 m at 5 m/s = 3.33 s → 3.5 s; defender 10 m alone = 2 s.
    expect(suggestedDuration(from, to, true, findPathLine)).toBe(3500)
    // All at once: the longest way counts (run 10 m = 2 s, pass 20 m / 3).
    expect(suggestedDuration(from, to, false, findPathLine)).toBe(2000)
    const still: Scene = { ...from, lines: [] }
    expect(suggestedDuration(still, still, true, findPathLine)).toBe(1000)
    expect(suggestedDuration(from, undefined, true, findPathLine)).toBe(1000)
  })
})
