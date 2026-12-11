import { describe, expect, it } from 'vitest'
import { BACKUP_FORMAT, parseBackup, serializeBackup } from '../library/library'
import { createMatch, matchFromData, matchScore, type Match } from './match'
import { opponentPlayersFromData, tagFromData, tagsFromData } from './matchTagData'
import {
  addGoalTag,
  addTag,
  canChangeMode,
  canTag,
  createOpponent,
  importOpponents,
  sortedOpponents,
  createTag,
  removeEventAndTags,
  removeTag,
  setTagPlace,
  tagCounts,
  tagStamp,
  tagText,
  tagToastText,
  updateTag,
  OPPONENT_TEAM,
} from './matchTags'
import { TAG_ACTIONS, splitButtons, tagLabel } from './tagActions'

const team = { id: 't', name: 'U13', color: '#fff', players: [], createdAt: 1, updatedAt: 1 }
const KICKOFF = 1_000_000

function baseMatch(): Match {
  return {
    ...createMatch(team, 1),
    id: 'm',
    durationMin: 90,
    players: [
      { playerId: 'p10', name: 'Max', number: '10', role: 'starter' },
      { playerId: 'p7', name: 'Ali', number: '7', role: 'starter' },
    ],
    live: { phase: 'first', kickoffAt: KICKOFF },
  }
}

const valid = { id: 'x', side: 'own', playerId: 'p10', action: 'pass', result: 'plus', half: 1, minute: '12', createdAt: 5 }

describe('tag catalogue', () => {
  it('has unique ids and results for every action', () => {
    expect(new Set(TAG_ACTIONS.map((a) => a.id)).size).toBe(TAG_ACTIONS.length)
    for (const a of TAG_ACTIONS) expect(a.results.length).toBeGreaterThan(0)
    expect(tagLabel('pass', 'minus')).toBe('Pass −')
    expect(tagLabel('recovery', 'done')).toBe('Ballgewinn')
    expect(splitButtons(TAG_ACTIONS.find((a) => a.id === 'shot')!)).toBe(false)
  })
})

describe('loading tags', () => {
  it('keeps valid tags and leaves out broken ones one by one', () => {
    expect(tagFromData(valid)).toEqual(valid)
    expect(tagFromData({ ...valid, result: 'goal' })).toBeNull() // not a pass result
    expect(tagFromData({ ...valid, action: 'dance' })).toBeNull()
    expect(tagFromData({ ...valid, half: 5 })).toBeNull()
    expect(tagFromData({ ...valid, side: 'home' })).toBeNull()
    // team actions never belong to a player
    expect(tagFromData({ ...valid, action: 'press', result: 'won' })).toBeNull()
    expect(tagFromData({ ...valid, action: 'press', result: 'won', playerId: null })).not.toBeNull()
    // place only with both coordinates inside the pitch; note shortened
    expect(tagFromData({ ...valid, x: 50, y: 70 })).toEqual(valid)
    expect(tagFromData({ ...valid, x: 50, y: 30, note: ' a '.repeat(100), ms: 1234.4 })).toMatchObject({ x: 50, y: 30, ms: 1234 })
    expect(tagFromData({ ...valid, note: 'x'.repeat(300) })?.note).toHaveLength(200)
  })

  it('drops tags of unknown players and broken opponent players', () => {
    const opponents = opponentPlayersFromData([{ id: 'o9', number: ' 9 ', name: 'Kurt' }, { id: 'o9', number: '4' }, { id: 'o1', number: '' }, 'x'])
    expect(opponents).toEqual([{ id: 'o9', number: '9', name: 'Kurt' }])
    const tags = tagsFromData(
      [valid, { ...valid, id: 'y', playerId: 'gone' }, { ...valid, id: 'z', side: 'opponent', playerId: 'o9' }, { ...valid, id: 'w', side: 'opponent', playerId: null }, 42],
      new Set(['p10']),
      new Set(['o9']),
    )
    expect(tags.map((t) => t.id)).toEqual(['x', 'z', 'w'])
    expect(tagsFromData('nope', new Set(), new Set())).toEqual([])
  })

  it('reads the tagging fields of a stored match and keeps older matches as they were', () => {
    const stored = { ...baseMatch(), tags: [valid, { broken: true }], tagMode: 'scouting', opponentPlayers: [{ id: 'o9', number: '9' }], tagDirection: 'left' }
    const m = matchFromData(stored)!
    expect(m.tags).toEqual([valid])
    expect(m.tagMode).toBe('scouting')
    expect(m.opponentPlayers).toEqual([{ id: 'o9', number: '9' }])
    expect(m.tagDirection).toBe('left')
    const old = matchFromData({ ...baseMatch(), tagMode: 'other' })!
    expect('tags' in old || 'tagMode' in old || 'opponentPlayers' in old).toBe(false)
  })
})

describe('backup with tags', () => {
  it('reads version 29 backups and round-trips tags in version 30', () => {
    const m = { ...baseMatch(), tags: [tagFromData(valid)!], tagMode: 'team' as const }
    const v29 = JSON.stringify({ format: BACKUP_FORMAT, version: 29, entries: [], sessions: [], teams: [], days: [], matches: [baseMatch()] })
    expect(parseBackup(v29).matches).toEqual([baseMatch()])
    const text = serializeBackup({ entries: [], sessions: [], teams: [], days: [], matches: [m] })
    expect(JSON.parse(text).version).toBeGreaterThanOrEqual(30)
    expect(parseBackup(text).matches).toEqual([m])
  })
})

describe('live tagging', () => {
  it('takes minute, half and time from the live clock', () => {
    const m = baseMatch()
    expect(tagStamp(m, KICKOFF + 30_000)).toEqual({ minute: '1', half: 1, ms: 30_000 })
    expect(tagStamp(m, KICKOFF + 46 * 60_000 + 5)).toEqual({ minute: '45+2', half: 1, ms: 46 * 60_000 + 5 })
    expect(tagStamp({ ...m, live: { phase: 'halftime', kickoffAt: null } }, 0)).toEqual({ minute: '45', half: 1 })
    expect(tagStamp({ ...m, live: { phase: 'second', kickoffAt: KICKOFF } }, KICKOFF + 60_000)).toEqual({ minute: '47', half: 2, ms: 60_000 })
    expect(tagStamp({ ...m, live: { phase: 'ended', kickoffAt: null } }, 0)).toEqual({ minute: '90', half: 2 })
    const before = { ...m, live: undefined }
    expect(canTag(before)).toBe(false)
    expect(tagStamp(before, 0)).toBeNull()
  })

  it('adds, changes, counts and describes tags', () => {
    let m = baseMatch()
    const stamp = tagStamp(m, KICKOFF + 600_000)!
    const pass = createTag(stamp, 'own', 'p10', 'pass', 'plus', 7)
    m = { ...m, ...addTag(m, pass) }
    const press = createTag(stamp, 'opponent', null, 'press', 'won', 8)
    m = { ...m, ...addTag(m, press) }
    m = { ...m, ...addTag(m, createTag(stamp, 'own', 'p10', 'duel', 'minus', 9)) }
    expect(tagCounts(m.tags!)).toEqual(new Map([['p10', 2], [OPPONENT_TEAM, 1]]))
    expect(tagText(m, pass)).toBe('10 Max · Pass +')
    expect(tagToastText(m, pass)).toBe('✓ 10 Pass +')
    expect(tagToastText(m, press)).toBe('✓ Gegner Pressing erfolgreich')
    m = { ...m, ...updateTag(m, pass.id, { result: 'minus', note: 'zu ungenau' }) }
    expect(m.tags![0]).toMatchObject({ result: 'minus', note: 'zu ungenau' })
    m = { ...m, ...updateTag(m, pass.id, { note: '' }) }
    expect('note' in m.tags![0]).toBe(false)
    expect(canChangeMode(m)).toBe(true)
    expect(canChangeMode({ tags: [{ ...press, playerId: 'o9' }] })).toBe(false)
  })

  it('a goal tag creates exactly one goal event, linked to the tag', () => {
    const m = baseMatch()
    const shot = createTag(tagStamp(m, KICKOFF + 600_000)!, 'own', 'p10', 'shot', 'goal', 7)
    const after = { ...m, ...addGoalTag(m, shot, 'p7') }
    expect(after.events).toHaveLength(1)
    expect(after.events[0]).toMatchObject({ kind: 'goal', minute: '11', playerId: 'p10', otherId: 'p7' })
    expect(after.tags![0].eventId).toBe(after.events[0].id)
    expect(matchScore(after)).toEqual({ for: 1, against: 0 })
    const against = { ...m, ...addGoalTag(m, { ...shot, side: 'opponent', playerId: null }, 'p7') }
    expect(against.events[0]).toMatchObject({ kind: 'opponentGoal', playerId: null, otherId: null })
  })

  it('removing a goal tag removes the goal only when asked to, and the other way round', () => {
    const m = baseMatch()
    const shot = createTag(tagStamp(m, KICKOFF)!, 'own', 'p10', 'shot', 'goal', 7)
    const withGoal = { ...m, ...addGoalTag(m, shot, null), goalsFor: 1 }
    const both = { ...withGoal, ...removeTag(withGoal, shot.id, true) }
    expect(both.tags).toEqual([])
    expect(both.events).toEqual([])
    expect(both.goalsFor).toBe(0)
    const onlyTag = { ...withGoal, ...removeTag(withGoal, shot.id, false) }
    expect(onlyTag.tags).toEqual([])
    expect(onlyTag.events).toHaveLength(1)
    const eventId = withGoal.events[0].id
    const eventOnly = { ...withGoal, ...removeEventAndTags(withGoal, eventId, false) }
    expect(eventOnly.events).toEqual([])
    expect(eventOnly.tags![0].eventId).toBeUndefined()
    expect({ ...withGoal, ...removeEventAndTags(withGoal, eventId, true) }.tags).toEqual([])
  })
})

describe('opponent players', () => {
  it('imports numbers and names, skipping empty and known numbers', () => {
    const { players, added } = importOpponents([createOpponent('9', 'Kurt')], [
      { number: '9', name: 'Doppelt' },
      { number: '', name: 'Ohne Nummer' },
      { number: ' 4 ', name: '' },
      { number: '11', name: 'Lena' },
    ])
    expect(added).toBe(2)
    expect(sortedOpponents(players).map((p) => [p.number, p.name])).toEqual([
      ['4', undefined],
      ['9', 'Kurt'],
      ['11', 'Lena'],
    ])
  })
})

describe('place of a tag', () => {
  it('sets, moves and removes the place', () => {
    const tag = { ...tagFromData(valid)!, x: 1, y: 2 }
    let m: Pick<Match, 'tags'> = { tags: [tag] }
    m = setTagPlace(m, 'x', { x: 80, y: 30 })
    expect(m.tags![0]).toMatchObject({ x: 80, y: 30 })
    m = setTagPlace(m, 'x', null)
    expect('x' in m.tags![0] || 'y' in m.tags![0]).toBe(false)
  })
})
