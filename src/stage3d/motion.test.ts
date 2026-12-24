import { describe, expect, it } from 'vitest'
import { totalDuration } from '../animation/interpolate'
import { lineWindows } from '../animation/stepTiming'
import type { Item, ItemType, Line } from '../model/types'
import { fieldLayout } from './field'
import { buildMotion, OUTRO, type MotionScene } from './motion'

const item = (id: string, type: ItemType, x: number, y: number, extra: Partial<Item> = {}): Item => ({
  id, type, x, y, rotation: 0, size: 1, shape: 'circle', color: '#dc2626', label: '', name: '', highlight: false, ...extra,
})
const scene = (items: Item[], durationMs = 2000, lines: Line[] = []): MotionScene => ({ durationMs, items, lines })
const passLine = (from: [number, number], to: [number, number], height?: Line['height']): Line => ({
  id: 'l' + from.join() + to.join(), type: 'pass', points: [{ x: from[0], y: from[1] }, { x: to[0], y: to[1] }],
  smooth: false, color: '#fff', pattern: 'solid', weight: 'medium', step: null, ...(height ? { height } : {}),
})
const goals = fieldLayout('full', undefined).goals

/** Two players pass the ball from A to B, then A runs forward. */
function passDrill(): MotionScene[] {
  return [
    scene([item('a', 'player', 30, 30), item('b', 'player', 45, 30), item('ball', 'ball', 30.6, 30)], 2000, [passLine([30.6, 30], [44.4, 30])]),
    scene([item('a', 'player', 30, 30), item('b', 'player', 45, 30), item('ball', 'ball', 44.4, 30)], 1500),
    scene([item('a', 'player', 40, 20), item('b', 'player', 45, 30), item('ball', 'ball', 44.4, 30)]),
  ]
}

describe('buildMotion', () => {
  it('gives the same result for the same time', () => {
    const m1 = buildMotion(passDrill(), goals)
    const m2 = buildMotion(passDrill(), goals)
    for (const t of [0, 0.4, 1.234, 2.5, 3.6, 4.1]) {
      expect(m1.fig('a', t)).toEqual(m1.fig('a', t))
      expect(m1.fig('a', t)).toEqual(m2.fig('a', t))
      expect(m1.ball('ball', t)).toEqual(m2.ball('ball', t))
    }
  })

  it('keeps the timeline of the 2D animation and adds the outro separately', () => {
    const scenes = passDrill()
    const m = buildMotion(scenes, goals)
    expect(m.T).toEqual([0, 2, 3.5])
    expect(m.T[m.T.length - 1] * 1000).toBeCloseTo(totalDuration(scenes as never))
    expect(m.end).toBeCloseTo(3.5 + OUTRO)
    // very short scenes are not stretched
    const short = buildMotion([scene([item('a', 'player', 1, 1)], 200), scene([item('a', 'player', 2, 1)])], goals)
    expect(short.T).toEqual([0, 0.2])
  })

  it('puts every player on his position at the start of each scene', () => {
    const scenes = passDrill()
    const m = buildMotion(scenes, goals)
    scenes.forEach((s, k) => {
      for (const i of s.items.filter((q) => q.type === 'player')) {
        const p = m.fig(i.id, m.T[k])
        expect(p.x).toBeCloseTo(i.x, 1)
        expect(p.y).toBeCloseTo(i.y, 1)
      }
    })
  })

  it('brings the ball to the receiver', () => {
    const m = buildMotion(passDrill(), goals)
    const [x, y, h] = m.ball('ball', m.T[1])
    expect(Math.hypot(x - 44.4, y - 30)).toBeLessThan(0.2)
    expect(h).toBeCloseTo(0, 2)
    // on the way it is between passer and receiver
    const mid = m.ball('ball', 1.2)
    expect(mid[0]).toBeGreaterThan(31)
    expect(mid[0]).toBeLessThan(44.4)
    // the passer kicks it
    expect(m.events.a.some((e) => e.act === 'pass')).toBe(true)
  })

  it('lifts a high pass into the air', () => {
    const scenes = passDrill()
    scenes[0].lines = [passLine([30.6, 30], [44.4, 30], 'high')]
    const m = buildMotion(scenes, goals)
    const leg = m.balls.ball[0]
    const top = m.ball('ball', leg.t0! + leg.fl! * 0.45)[2]
    expect(top).toBeGreaterThan(1.5)
  })

  it('works with a drill of only one scene', () => {
    const m = buildMotion([scene([item('a', 'player', 10, 10), item('ball', 'ball', 11, 10)])], goals)
    expect(m.T).toEqual([0])
    expect(m.end).toBe(0)
    expect(m.fig('a', 0)).toMatchObject({ x: 10, y: 10, vis: true })
    expect(m.fig('a', 5).x).toBe(10)
    // the ball at the edge of the symbol lies at the foot
    expect(m.ball('ball', 3)[0]).toBeCloseTo(10.45)
  })

  it('works with scenes without a ball', () => {
    const m = buildMotion([scene([item('a', 'player', 10, 10)]), scene([item('a', 'player', 20, 10)])], goals)
    expect(m.ballIds).toEqual([])
    expect(m.fig('a', 2).x).toBeCloseTo(20, 1)
    const half = m.fig('a', 1)
    expect(half.x).toBeGreaterThan(10)
    expect(half.x).toBeLessThan(20)
    expect(Number.isFinite(half.yaw)).toBe(true)
  })

  it('hides an object that is missing in a scene and keeps it in place', () => {
    const scenes = [
      scene([item('a', 'player', 10, 10), item('c', 'cone', 5, 5)]),
      scene([item('c', 'cone', 5, 5)]),
      scene([item('a', 'player', 30, 10), item('c', 'cone', 5, 5)]),
    ]
    const m = buildMotion(scenes, goals)
    expect(m.fig('a', 0).vis).toBe(true)
    expect(m.fig('a', 2.5).vis).toBe(false)
    expect(m.fig('a', 4).vis).toBe(true)
    expect(m.fig('a', 4).x).toBeCloseTo(30, 1)
    // a ball missing in a scene stays where it was
    const b = buildMotion([scene([item('ball', 'ball', 3, 3)]), scene([]), scene([item('ball', 'ball', 3, 3)])], goals)
    expect(b.ball('ball', 2.5)).toEqual([3, 3, 0])
  })

  it('lets the goalkeeper dive at a shot on goal', () => {
    const scenes = [
      scene([item('s', 'player', 90, 34), item('tw', 'player', 104, 34, { label: 'TW' }), item('ball', 'ball', 90.6, 34)], 1500),
      scene([item('s', 'player', 90, 34), item('tw', 'player', 104, 34, { label: 'TW' }), item('ball', 'ball', 105.5, 32)]),
    ]
    const m = buildMotion(scenes, goals)
    expect(m.balls.ball[0].shot).toBe(true)
    expect(m.events.tw.some((e) => e.act === 'dive')).toBe(true)
    expect(m.fig('tw', 0).gk).toBe(true)
  })

  it('uses p3 for goalkeeper and actions, and 2D poses where p3 is missing', () => {
    const scenes = [
      scene([
        item('tw', 'player', 104, 34, { label: 'TW', p3: { gk: false } }),
        item('f', 'figure', 60, 30, { pose: 'keeperCatch' }),
        item('h', 'figure', 50, 20, { pose: 'demand' }),
        item('c', 'player', 40, 20, { p3: { act: 'cheer' } }),
      ]),
      scene([item('tw', 'player', 104, 34), item('f', 'figure', 60, 30), item('h', 'figure', 50, 20), item('c', 'player', 40, 20)]),
    ]
    const m = buildMotion(scenes, goals)
    expect(m.fig('tw', 0).gk).toBe(false)
    expect(m.fig('f', 0).gk).toBe(true)
    expect(m.events.h.some((e) => e.act === 'demand')).toBe(true)
    expect(m.events.c.some((e) => e.act === 'cheer')).toBe(true)
  })

  it('does not break on unknown item types or empty scenes', () => {
    const odd = item('x', 'spaceship' as ItemType, 1, 1)
    const m = buildMotion([scene([odd]), scene([])], goals)
    expect(m.figures).toEqual([])
    expect(buildMotion([scene([])], []).figures).toEqual([])
  })
})

describe('fieldLayout', () => {
  it('shows the right half with its goal for halfRight', () => {
    const f = fieldLayout('halfRight', undefined)
    expect(f.ox).toBeCloseTo(78.75)
    expect(f.halfOnly).toBe(true)
    expect(f.goals).toHaveLength(1)
    expect(f.goals[0]).toMatchObject({ x: 105, dir: [-1, 0] })
    expect(fieldLayout('half', undefined).goals[0]).toMatchObject({ x: 0, dir: [1, 0] })
  })

  it('uses the own size of an empty field and has no goals there', () => {
    const f = fieldLayout('empty', { area: { length: 30, width: 20 } })
    expect([f.L, f.W, f.goals.length]).toEqual([30, 20, 0])
  })
})

describe('ball at the foot', () => {
  const gap = (m: ReturnType<typeof buildMotion>, id: string, t: number) => {
    const f = m.fig(id, t), b = m.ball('ball', t)
    return Math.hypot(f.x - b[0], f.y - b[1])
  }
  const big = { size: 1.5 }
  // Ball drawn right at the edge of a symbol of the usual size: 2.05 m from its middle
  const player = (id: string, x: number, y = 30, extra: Partial<Item> = {}) => item(id, 'player', x, y, { ...big, ...extra })
  const ball = (x: number, y = 30) => item('ball', 'ball', x, y)
  const smooth = (m: ReturnType<typeof buildMotion>) => {
    let most = 0
    for (let t = 0; t < m.T[m.T.length - 1]; t += 0.02) {
      const a = m.ball('ball', t), b = m.ball('ball', t + 0.02)
      most = Math.max(most, Math.hypot(a[0] - b[0], a[1] - b[1]))
    }
    return most
  }

  it('stays there while standing and dribbling, in any direction', () => {
    for (const [x, y] of [[50, 30], [10, 30], [30, 60]]) {
      const m = buildMotion([scene([player('a', 30), ball(32.05)], 4000), scene([player('a', x, y), ball(x + 2.05, y)])], goals)
      expect(m.balls.ball[0].k).toBe('dribble')
      for (let t = 0; t <= 4; t += 0.1) expect(gap(m, 'a', t)).toBeLessThan(0.8)
      expect(smooth(m)).toBeLessThan(0.45)
    }
  })

  it('goes from foot to foot without a jump, also with "Echtes Tempo"', () => {
    for (const pace of [undefined, 'run' as const]) {
      const first = { ...scene([player('a', 20), player('c', 40), ball(22)], 2500), ...(pace ? { pace } : {}) }
      const m = buildMotion([first, scene([player('a', 20), player('c', 40), ball(38)], 2000), scene([player('a', 20), player('c', 50), ball(52)])], goals)
      expect(gap(m, 'a', 0)).toBeCloseTo(0.45)
      expect(gap(m, 'c', 2.5)).toBeCloseTo(0.45)
      expect(gap(m, 'c', 3.5)).toBeLessThan(0.8)
      expect(smooth(m)).toBeLessThan(1)
    }
  })

  it('leaves a ball lying when the player runs away, and a loose ball where it is', () => {
    const m = buildMotion([scene([player('a', 30), ball(32)]), scene([player('a', 50), ball(32)])], goals)
    expect(m.ball('ball', 1.5)).toEqual(m.ball('ball', 0))
    const loose = buildMotion([scene([player('a', 30), ball(40)]), scene([player('a', 20), ball(40)])], goals)
    expect(loose.ball('ball', 1)).toEqual([40, 30, 0])
  })
})

describe('steps and drawn ways', () => {
  const line = (id: string, type: Line['type'], points: [number, number][], step: number | null = null, extra: Partial<Line> = {}): Line => ({
    id, type, points: points.map(([x, y]) => ({ x, y })), smooth: false, color: '#fff', pattern: 'solid', weight: 'medium', step, ...extra,
  })
  const a0 = item('a', 'player', 20, 30), b0 = item('b', 'player', 40, 30), ball0 = item('ball', 'ball', 20.6, 30)
  /** ① pass from a to b, ② a runs forward */
  const passThenRun = (lines = [line('p', 'pass', [[20.6, 30], [39.4, 30]], 1), line('r', 'run', [[20, 30], [35, 50]], 2)]): MotionScene[] => [
    scene([a0, b0, ball0], 6000, lines),
    scene([{ ...a0, x: 35, y: 50 }, b0, { ...ball0, x: 39.4 }]),
  ]

  it('runs the numbered lines one after the other', () => {
    const drill = passThenRun(), m = buildMotion(drill, [], 1.86, { steps: true })
    const start = lineWindows(drill[0].lines!).get('r')![0] * 6
    expect(start).toBeGreaterThan(1)
    // the passer waits for his step, the pass is on its way before
    expect(m.fig('a', start - 0.05).x).toBeCloseTo(20, 1)
    expect(m.balls.ball[0].t0!).toBeLessThan(start)
    expect(m.fig('a', (start + 6) / 2).x).toBeCloseTo(27.5, 0)
    expect(m.fig('a', 6).x).toBeCloseTo(35, 1)
  })

  it('lets the pass wait for a run with a lower number', () => {
    const drill = passThenRun([line('p', 'pass', [[20.6, 30], [39.4, 30]], 2), line('r', 'run', [[20, 30], [35, 50]], 1)])
    const m = buildMotion(drill, [], 1.86, { steps: true })
    const [end] = lineWindows(drill[0].lines!).get('p')!
    expect(m.balls.ball[0].t0!).toBeCloseTo(end * 6, 1)
    expect(m.fig('a', end * 6).x).toBeCloseTo(35, 0)
  })

  it('moves as before without steps and bends', () => {
    const drill = passThenRun(), plain = passThenRun([line('p', 'pass', [[20.6, 30], [39.4, 30]])])
    const m = buildMotion(drill, []), n = buildMotion(plain, [], 1.86, { steps: true })
    for (let t = 0; t < 6; t += 0.25) expect(m.fig('a', t)).toEqual(n.fig('a', t))
  })

  it('runs along bends and corners and looks where it runs', () => {
    const bend = line('r', 'run', [[20, 30], [40, 30], [40, 50]])
    const m = buildMotion([scene([a0], 4000, [bend]), scene([{ ...a0, x: 40, y: 50 }])], [])
    const half = m.fig('a', 2)
    expect(half.x).toBeCloseTo(40, 0)
    expect(half.y).toBeCloseTo(30, 0)
    expect(m.fig('a', 1).y).toBeCloseTo(30, 1)
    // yaw: 0 = along y, 90° = along x
    expect(Math.sin(m.fig('a', 1).yaw)).toBeCloseTo(1, 1)
    expect(Math.cos(m.fig('a', 3).yaw)).toBeCloseTo(1, 1)
    expect(m.fig('a', 4).y).toBeCloseTo(50, 1)
  })

  it('keeps running through a scene on a bend without a jump', () => {
    const bend = line('r', 'run', [[20, 30], [30, 20], [40, 30]], null, { smooth: true })
    const m = buildMotion([scene([a0], 2500, [bend]), scene([{ ...a0, x: 40, y: 30 }], 2000), scene([{ ...a0, x: 45, y: 45 }])], [])
    for (let t = 0; t < 4.5; t += 0.05) {
      const p = m.fig('a', t), q = m.fig('a', t + 0.05)
      expect(Math.hypot(p.x - q.x, p.y - q.y) / 0.05).toBeLessThan(16)
    }
    expect(m.fig('a', 1.25).y).toBeLessThan(24)
  })

  it('bends a pass as drawn and still brings it to the receiver', () => {
    const drill = passThenRun([line('p', 'pass', [[20.6, 30], [30, 22], [39.4, 30]], null, { arc: true })])
    const m = buildMotion(drill, []), leg = m.balls.ball[0]
    expect(m.ball('ball', leg.t0! + leg.fl! * 0.4)[1]).toBeLessThan(24)
    expect(Math.hypot(m.ball('ball', 5.9)[0] - 40, m.ball('ball', 5.9)[1] - 30)).toBeLessThan(1)
  })
})
