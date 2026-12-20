import { beforeEach, describe, expect, it } from 'vitest'
import { isTeamGame, loadTeamGame, TAB_ORDER, useViewStore } from './viewStore'

describe('view store', () => {
  beforeEach(() => localStorage.clear())

  it('orders the tabs as wished, games last', () => {
    expect(TAB_ORDER).toEqual(['editor', 'library', 'board', 'journal', 'teams', 'scouting', 'sessions', 'tipgame', 'teambuilding'])
  })

  it('remembers the last game for the Teambuilding tab', () => {
    expect(loadTeamGame()).toBe('schocken')
    useViewStore.getState().setView('darts')
    expect(useViewStore.getState().teamGame).toBe('darts')
    expect(loadTeamGame()).toBe('darts')
    useViewStore.getState().setView('journal')
    expect(useViewStore.getState().teamGame).toBe('darts')
    expect(isTeamGame('quiz')).toBe(true)
    expect(isTeamGame('tipgame')).toBe(false)
  })
})
