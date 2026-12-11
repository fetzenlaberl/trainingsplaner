import { describe, expect, it } from 'vitest'
import { BACKUP_FORMAT, parseBackup, serializeBackup } from '../library/library'
import { moveAction, orderedActions, tagActionSetFromData, toggleAction, visibleActions } from './tagActionSet'
import { TAG_ACTIONS } from './tagActions'
import { teamFromData, type Team } from './team'

const ids = (list: { id: string }[]) => list.map((a) => a.id)

describe('action sets of a team', () => {
  it('shows every action in catalogue order without a set', () => {
    expect(ids(visibleActions(undefined))).toEqual(ids(TAG_ACTIONS))
  })

  it('hides and shows actions, at least one stays', () => {
    let set = toggleAction(null, 'cross')
    expect(set).toEqual({ order: [], hidden: ['cross'] })
    expect(ids(visibleActions(set))).not.toContain('cross')
    expect(ids(orderedActions(set))).toContain('cross')
    set = toggleAction(set, 'cross')
    expect(set).toBe(null)
    for (const a of TAG_ACTIONS) set = toggleAction(set, a.id)
    expect(visibleActions(set)).toHaveLength(1)
  })

  it('moves actions and forgets an order that is the catalogue again', () => {
    let set = moveAction(null, 'duel', -1)
    expect(ids(visibleActions(set)).slice(0, 2)).toEqual(['duel', 'pass'])
    set = moveAction(set, 'duel', 1)
    expect(set).toBe(null)
    expect(moveAction(null, 'pass', -1)).toBe(null)
  })

  it('reads stored sets and leaves out unknown actions; new catalogue actions come at the end', () => {
    expect(tagActionSetFromData({ order: ['shot', 'kick', 'shot'], hidden: ['press', 7] })).toEqual({
      order: ['shot', ...ids(TAG_ACTIONS).filter((id) => id !== 'shot')],
      hidden: ['press'],
    })
    expect(tagActionSetFromData({ order: [], hidden: [] })).toBe(null)
    expect(tagActionSetFromData('x')).toBe(null)
    expect(ids(orderedActions({ order: ['shot'], hidden: [] }))).toEqual(['shot', ...ids(TAG_ACTIONS).filter((id) => id !== 'shot')])
  })

  it('travels with the team in the backup (version 31 and later) and old backups still load', () => {
    const team = { id: 't', name: 'U13', color: '#fff', players: [], createdAt: 1, updatedAt: 1, tagActions: { order: [], hidden: ['cross'] } } as Team
    expect(teamFromData(team)?.tagActions).toEqual({ order: [], hidden: ['cross'] })
    expect(teamFromData({ ...team, tagActions: { hidden: ['nope'] } })?.tagActions).toBeUndefined()
    const text = serializeBackup({ entries: [], sessions: [], teams: [team], days: [] })
    const data = JSON.parse(text)
    expect(data.version).toBeGreaterThanOrEqual(31)
    expect(parseBackup(text).teams[0].tagActions).toEqual({ order: [], hidden: ['cross'] })
    expect(parseBackup(JSON.stringify({ ...data, version: 30 })).teams[0].tagActions).toEqual({ order: [], hidden: ['cross'] })
    expect(data.format).toBe(BACKUP_FORMAT)
  })
})
