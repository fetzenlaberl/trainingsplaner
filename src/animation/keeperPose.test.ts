import { describe, expect, it } from 'vitest'
import type { BallHeight, Item, ItemType, Line, LineType, Scene } from '../model/types'
import { frameAt, totalDuration } from './interpolate'
import { withPacedDurations } from './pace'

const item = (id: string, x: number, y: number, real?: string, type: ItemType = 'player'): Item => ({
  id, type, x, y, rotation: 180, size: type === 'ball' ? 1 : 1.6, shape: 'circle', color: '#dc2626', label: '', name: '', highlight: false, ...(real ? { real: { id: real } } : {}),
})
const line = (type: LineType, from: Item, to: Item, height?: BallHeight): Line => ({
  id: type, type, points: [{ x: from.x, y: from.y }, { x: to.x, y: to.y }], smooth: false, color: '#fff', pattern: 'solid', weight: 'medium', step: null, ...(height ? { height } : {}),
})
const keeper = (real = 'K_tw_bereit') => item('k', 104, 34, real)
const ball = (x: number, y = 34) => item('b', x, y, undefined, 'ball')

/** Scenes in which the ball goes from place to place; the first way is a shot. */
function play(balls: Item[], height?: BallHeight, first: LineType = 'shot', real?: string): Scene[] {
  return withPacedDurations(
    balls.map((b, i) => ({
      durationMs: 1000,
      pace: 'run',
      items: [item('s', 88, 34, 'P_stehen'), keeper(real), b],
      lines: balls[i + 1] ? [line(i === 0 ? first : 'pass', b, balls[i + 1], i === 0 ? height : undefined)] : [],
      zones: [],
    })),
    false,
  )
}
const at = (scenes: Scene[], ms: number, face = true, pose = true) => {
  const { items } = frameAt(scenes, ms, { pose, face })
  return { keeper: items.find((i) => i.id === 'k')!, ball: items.find((i) => i.id === 'b')! }
}

describe('goalkeeper with "Haltung automatisch"', () => {
  it('goes down for a flat ball and catches a high one', () => {
    const flat = play([ball(90), ball(102.5)])
    expect(at(flat, 0).keeper.real?.id).toBe('K_tw_bereit')
    expect(at(flat, flat[0].durationMs - 100).keeper.real?.id).toBe('K_tw_flach')
    const high = play([ball(90), ball(102.5)], 'mid')
    expect(at(high, high[0].durationMs - 100).keeper.real?.id).toBe('K_tw_fangen')
    expect(at(flat, flat[0].durationMs - 100, true, false).keeper.real?.id).toBe('K_tw_bereit')
  })

  it('dives to the side of the ball, also without "Blickrichtung", and stays beaten at the end', () => {
    // Picture: with rotation 0 the dive goes up on the screen (-90°).
    for (const [y, rotation] of [[30, 0], [38, 180]]) {
      const goal = play([ball(90), ball(104, y)])
      const save = at(goal, goal[0].durationMs - 100, false).keeper
      expect(save.real?.id).toBe('K_tw_hecht')
      expect(save.rotation).toBeCloseTo(rotation)
      const end = at(goal, totalDuration(goal))
      expect(end.keeper.real?.id).toBe('K_tw_hecht')
      expect(end.keeper.rotation).toBeCloseTo(rotation)
      expect(end.ball.opacity).toBe(1)
    }
  })

  it('holds the ball through the next scenes and throws it out', () => {
    const s = play([ball(90), ball(102.5), ball(102.5), ball(70)])
    const caught = s[0].durationMs + 300
    expect(at(s, caught)).toMatchObject({ keeper: { real: { id: 'K_tw_halten' } }, ball: { opacity: 0 } })
    const third = s[0].durationMs + s[1].durationMs
    expect(at(s, third + 100)).toMatchObject({ keeper: { real: { id: 'K_tw_abwurf' } }, ball: { opacity: 1 } })
    expect(at(s, third + 900)).toMatchObject({ keeper: { real: { id: 'K_tw_bereit' } }, ball: { opacity: 1 } })
    expect(at(s, totalDuration(s)).keeper.real?.id).toBe('K_tw_bereit')
    const end = play([ball(90), ball(102.5)])
    expect(at(end, totalDuration(end))).toMatchObject({ keeper: { real: { id: 'K_tw_halten' } }, ball: { opacity: 0 } })
  })

  it('leaves flat back passes, shots far away and a pose chosen by hand alone', () => {
    const back = play([ball(90), ball(102.5)], undefined, 'pass')
    expect(at(back, back[0].durationMs - 50).keeper.real?.id).toBe('K_tw_bereit')
    expect(at(back, totalDuration(back)).ball.opacity).toBe(1)
    const other = play([ball(60), ball(5)])
    expect(at(other, other[0].durationMs - 50).keeper.real?.id).toBe('K_tw_bereit')
    const own = play([ball(90), ball(102.5)], undefined, 'shot', 'K_tw_fangen')
    expect(at(own, own[0].durationMs - 50).keeper.real?.id).toBe('K_tw_fangen')
    expect(own[0].items[1].real).toEqual({ id: 'K_tw_fangen' })
  })

  it('catches a high cross', () => {
    const cross = play([ball(80, 10), ball(102.5)], 'high', 'pass')
    expect(at(cross, cross[0].durationMs - 100).keeper.real?.id).toBe('K_tw_fangen')
    expect(at(cross, totalDuration(cross)).ball.opacity).toBe(0)
  })
})
