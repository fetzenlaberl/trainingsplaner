import { describe, expect, it } from 'vitest'
import { ARENA_DEPTH, ARENA_GAP, ARENA_MARGIN, arenaBlocks, arenaViewport, parseArena, DEFAULT_ARENA_COLORS } from './arena'
import { getViewport } from './dimensions'
import { parseSurround } from './surround'
import { POSITION_BADGES, ITEM_TEMPLATES } from '../items/palette'
import { paletteGroup } from '../items/paletteGroups'

const size = { length: 105, width: 68 }

describe('arena', () => {
  it('makes the view bigger only for whole fields', () => {
    const v = arenaViewport('full', size)
    const o = ARENA_GAP + ARENA_DEPTH + ARENA_MARGIN
    expect(v).toEqual({ x: -o, y: -o, width: 105 + 2 * o, height: 68 + 2 * o })
    expect(arenaViewport('halfLeft', size)).toBeNull()
    expect(getViewport('full', undefined, { kind: 'arena' })).toEqual(v)
  })
  it('divides the rim into blocks of about 9 m and three per corner', () => {
    const blocks = arenaBlocks(size)
    expect(blocks.length).toBeGreaterThan(30)
    expect(blocks.every((b) => b.t1 > b.t0)).toBe(true)
  })
  it('keeps only valid, non-default colors', () => {
    expect(parseArena({ colors: DEFAULT_ARENA_COLORS })).toEqual({})
    expect(parseArena({ colors: ['#ff0000', '#00ff00'], rim: '#112233' })).toEqual({ colors: ['#ff0000', '#00ff00'], rim: '#112233' })
    expect(parseArena({ colors: ['red', '#00ff00'], rim: 'x' })).toEqual({})
    expect(parseSurround({ kind: 'arena', colors: ['#ff0000', '#00ff00'] })).toEqual({ kind: 'arena', colors: ['#ff0000', '#00ff00'] })
  })
})

describe('position badges', () => {
  it('has every wanted position once, each as a badge template in its own group', () => {
    const wanted = 'TM RV ROV RB LV LOV LB IV CB RIV LIV ZIV ZDM CM DM AM ZM ZOM ZM6 ZM8 ZM10 F9 ST RM RW RF LM LW LF MS'.split(' ')
    const labels = POSITION_BADGES.map((p) => p.label)
    for (const w of wanted) expect(labels).toContain(w)
    expect(new Set(labels).size).toBe(labels.length)
    const templates = ITEM_TEMPLATES.filter((t) => t.key.startsWith('pos-'))
    expect(templates).toHaveLength(labels.length)
    expect(templates.every((t) => t.item.shape === 'badge' && paletteGroup(t) === 'positions')).toBe(true)
  })
})
