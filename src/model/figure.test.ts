import { describe, expect, it } from 'vitest'
import { ITEM_TEMPLATES, KEEPER_POSES, TEAM_COLORS } from '../items/palette'
import { FIGURE_POSE_ORDER } from '../components/PlayerFigures'
import { isStanding } from '../perspective/upright'
import { emptyDrill, parseDrill, serializeDrill } from './serialize'
import type { Item } from './types'

const figure: Item = {
  id: 'f1',
  type: 'figure',
  x: 10,
  y: 20,
  rotation: 180,
  size: 1.6,
  shape: 'circle',
  color: '#2563eb',
  label: '7',
  name: 'Max',
  highlight: false,
  pose: 'shoot',
}

describe('player figures', () => {
  it('are saved with their pose', () => {
    const drill = emptyDrill()
    drill.scenes[0].items.push(figure)
    expect(parseDrill(serializeDrill(drill)).scenes[0].items[0]).toEqual(figure)
  })

  it('reject unknown poses', () => {
    const drill = emptyDrill()
    drill.scenes[0].items.push({ ...figure, pose: 'dance' as never })
    expect(() => parseDrill(serializeDrill(drill))).toThrow()
  })

  it('come in fifteen poses in the sidebar, goalkeepers in yellow, and stand upright in 3D', () => {
    const figures = ITEM_TEMPLATES.filter((t) => t.item.type === 'figure')
    expect(figures.map((t) => t.item.pose)).toEqual(FIGURE_POSE_ORDER)
    for (const t of figures) expect(t.item.color === TEAM_COLORS.keeper).toBe(KEEPER_POSES.includes(t.item.pose!))
    expect(isStanding('figure')).toBe(true)
  })

  it('save every pose', () => {
    const drill = emptyDrill()
    drill.scenes[0].items = FIGURE_POSE_ORDER.map((pose, i) => ({ ...figure, id: `f${i}`, pose }))
    expect(parseDrill(serializeDrill(drill)).scenes[0].items.map((i) => i.pose)).toEqual(FIGURE_POSE_ORDER)
  })

  it('saves flag poles, leaning poles on discs and the goal seen from the front', () => {
    const drill = emptyDrill()
    drill.scenes[0].items.push(
      { ...figure, id: 'p1', type: 'discPole', pose: undefined, lean: 'back' },
      { ...figure, id: 'p2', type: 'flagPole', pose: undefined },
      { ...figure, id: 'p3', type: 'goalFront', pose: undefined },
    )
    const items = parseDrill(serializeDrill(drill)).scenes[0].items
    expect(items.map((i) => i.type)).toEqual(['discPole', 'flagPole', 'goalFront'])
    expect(items[0].lean).toBe('back')
    expect(['discPole', 'flagPole', 'goalFront'].every((t) => isStanding(t as Item['type']))).toBe(true)
    const leans = ITEM_TEMPLATES.filter((t) => t.item.type === 'discPole').map((t) => t.item.lean)
    expect(leans).toEqual(['left', 'right', 'front', 'back'])
    const views = emptyDrill()
    views.scenes[0].items.push({ ...figure, type: 'goalFront', pose: undefined, view: 'left' }, { ...figure, id: 'f2', type: 'goalFront', pose: undefined, view: 'front' })
    const loaded = parseDrill(serializeDrill(views)).scenes[0].items
    expect(loaded[0].view).toBe('left')
    expect('view' in loaded[1]).toBe(false)
    expect(ITEM_TEMPLATES.filter((t) => t.item.type === 'goalFront').map((t) => t.item.view)).toEqual([undefined, 'back', 'right'])
    const symbols = emptyDrill()
    symbols.scenes[0].items.push({ ...figure, type: 'player', pose: undefined, symbol: 'outline' }, { ...figure, id: 'm1', type: 'minigoalFront', pose: undefined, view: 'back' })
    const loadedSymbols = parseDrill(serializeDrill(symbols)).scenes[0].items
    expect(loadedSymbols[0].symbol).toBe('outline')
    expect(loadedSymbols[1]).toMatchObject({ type: 'minigoalFront', view: 'back' })
    const badSymbol = emptyDrill()
    badSymbol.scenes[0].items.push({ ...figure, type: 'player', symbol: 'dots' as never })
    expect(() => parseDrill(serializeDrill(badSymbol))).toThrow()
    const badView = emptyDrill()
    badView.scenes[0].items.push({ ...figure, type: 'goalFront', view: 'top' as never })
    expect(() => parseDrill(serializeDrill(badView))).toThrow()
    const broken = emptyDrill()
    broken.scenes[0].items.push({ ...figure, type: 'discPole', lean: 'up' as never })
    expect(() => parseDrill(serializeDrill(broken))).toThrow()
  })
})
