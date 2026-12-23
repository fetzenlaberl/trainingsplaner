import { describe, expect, it } from 'vitest'
import { ARENA_COLOR_PRESETS, arenaLayout, arenaRing, arenaViewport, DEFAULT_ARENA_COLORS, parseArena } from './arena'
import { getViewport } from './dimensions'
import { parseSurround } from './surround'
import { emptyDrill, parseDrill, serializeDrill } from '../model/serialize'

const PITCH = { length: 105, width: 68 }

describe('football stadium (arena)', () => {
  it('lays out the rings from the grass outwards', () => {
    const l = arenaLayout(PITCH)
    expect(l.grass).toEqual({ x: -5, y: -4, width: 115, height: 76 })
    expect(l.radius).toBe(6)
    expect(l.board).toEqual({ from: 0, to: 0.4 })
    expect(l.moat.to).toBeCloseTo(1.6)
    expect(l.lower.from).toBe(3)
    expect(l.lower.to).toBeCloseTo(3 + 8 * 1.2)
    expect(l.concourse.to - l.concourse.from).toBeCloseTo(1.4)
    expect(l.upper.to - l.upper.from).toBeCloseTo(6 * 1.2)
    const roof = l.roof.to - l.roof.from
    expect(roof).toBeGreaterThanOrEqual(4)
    expect(roof).toBeLessThanOrEqual(8)
    expect(l.rows).toHaveLength(14)
    expect(l.lights).toHaveLength(4)
    expect(l.lights.every((light) => light.lamps.length === 5)).toBe(true)
  })

  it('puts 6 stairs on each long side, 8 on each end and 3 in each corner', () => {
    const l = arenaLayout(PITCH)
    expect(l.stairs).toHaveLength(2 * 6 + 2 * 8 + 4 * 3)
    // Every stair runs outwards, from the front of the lower tier to the back of the upper tier
    for (const s of l.stairs) {
      const length = Math.hypot(s.to.x - s.from.x, s.to.y - s.from.y)
      expect(length).toBeCloseTo(l.upper.to - l.lower.from)
    }
  })

  it('shares the corner centers between all rings', () => {
    const l = arenaLayout(PITCH)
    const inner = arenaRing(l, 0)
    const outer = arenaRing(l, 10)
    expect(inner).toHaveLength(outer.length)
    // First point of the top-left corner lies straight left of its center
    expect(inner[0].x).toBeCloseTo(l.centers[0].x - 6)
    expect(outer[0].x).toBeCloseTo(l.centers[0].x - 16)
    expect(outer[0].y).toBeCloseTo(l.centers[0].y)
  })

  it('makes the view bigger only for whole fields', () => {
    const big = arenaViewport('full', PITCH)!
    const l = arenaLayout(PITCH)
    expect(big.x).toBeCloseTo(-5 - l.outer)
    expect(big.width).toBeCloseTo(115 + 2 * l.outer)
    expect(arenaViewport('half', PITCH)).toBeNull()
    expect(getViewport('full', undefined, { kind: 'arena' })).toEqual(big)
    expect(getViewport('half', undefined, { kind: 'arena' })).toEqual(getViewport('half'))
  })

  it('checks the colors read from a file', () => {
    const night = ARENA_COLOR_PRESETS[1].colors
    expect(parseArena({ arenaColors: night })).toEqual({ arenaColors: night })
    expect(parseArena({ arenaColors: { ...DEFAULT_ARENA_COLORS } })).toEqual({})
    expect(parseArena({ arenaColors: { ...night, roof: 'red' } })).toEqual({})
    expect(parseArena({ arenaColors: { seatA: '#ffffff' } })).toEqual({})
    expect(parseArena({ arenaColors: 'blue' })).toEqual({})
    expect(parseArena({ arenaColors: { ...night, seatA: '#ABCDEF' } }).arenaColors?.seatA).toBe('#abcdef')
    // The first published arena stored two seat colors and a rim; the seat colors carry over
    expect(parseArena({ colors: ['#c81e1e', '#e23a3a'], rim: '#AABBCC' }).arenaColors).toMatchObject({ seatA: '#c81e1e', seatB: '#e23a3a', stairs: '#aabbcc' })
    expect(parseArena({ colors: ['#c81e1e'] })).toEqual({})
    expect(parseSurround({ kind: 'arena', colors: ['#c81e1e', '#e23a3a'] })?.arenaColors?.seatA).toBe('#c81e1e')
  })

  it('reads the surround kind arena', () => {
    const gold = ARENA_COLOR_PRESETS[2].colors
    expect(parseSurround({ kind: 'arena' })).toEqual({ kind: 'arena' })
    expect(parseSurround({ kind: 'arena', arenaColors: gold, text: 'X', lanes: 4 })).toEqual({ kind: 'arena', arenaColors: gold })
    expect(parseSurround({ kind: 'colosseum' })).toBeUndefined()
  })

  it('keeps the stadium through saving and loading', () => {
    const drill = emptyDrill()
    drill.pitch = { ...drill.pitch, surround: { kind: 'arena', arenaColors: ARENA_COLOR_PRESETS[3].colors } }
    const back = parseDrill(serializeDrill(drill))
    expect(back.pitch.surround).toEqual({ kind: 'arena', arenaColors: ARENA_COLOR_PRESETS[3].colors })
  })
})
