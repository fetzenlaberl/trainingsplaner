import { describe, expect, it } from 'vitest'
import { createMatch, type Match } from '../teams/match'
import type { MatchTag } from '../teams/matchTagData'
import { createScout } from './scout'
import { reportIdFor, scoutForOpponent, tagLine, takeOpponent } from './scoutFromMatch'

const team = { id: 't', name: 'U17', color: '#fff', players: [], createdAt: 1, updatedAt: 1 }
let n = 0
const tag = (p: Partial<MatchTag>): MatchTag => ({ id: `t${n++}`, side: 'opponent', playerId: 'o9', action: 'pass', result: 'plus', half: 1, minute: '10', createdAt: n, ...p })
const match: Match = {
  ...createMatch(team, 1),
  id: 'm1',
  date: '2027-03-06',
  opponent: 'SV Nord',
  venue: 'home',
  goalsFor: 1,
  goalsAgainst: 2,
  tagMode: 'scouting',
  opponentPlayers: [
    { id: 'o9', number: '9', name: 'Anton' },
    { id: 'o4', number: '4' },
  ],
  tags: [tag({}), tag({ result: 'minus' }), tag({ action: 'shot', result: 'goal' }), tag({ playerId: 'o4' })],
}

describe('opponent player into focus', () => {
  it('writes his tag numbers into a report of the match', () => {
    expect(tagLine(match, match.opponentPlayers![0])).toMatch(/^Pass/)
    const p = takeOpponent(null, match, 'U17', match.opponentPlayers![0], 'sc1', 5)
    expect([p.id, p.name, p.club]).toEqual(['sc1', 'Anton', 'SV Nord'])
    expect(p.reports).toHaveLength(1)
    expect(p.reports![0]).toMatchObject({ id: reportIdFor('m1', 'o9'), date: '2027-03-06', match: 'U17 – SV Nord 1:2' })
    expect(p.reports![0].notes).toContain('Rückennummer 9.')
    expect(p.reports![0].notes).toContain('Spielanalyse:')
    expect(takeOpponent(null, match, 'U17', match.opponentPlayers![1], 'sc2', 5).name).toBe('Nr. 4')
  })

  it('finds the linked or same-named player and updates instead of doubling the report', () => {
    const first = takeOpponent(null, match, 'U17', match.opponentPlayers![0], 'sc1', 5)
    first.reports![0].notes += '\nStark im Kopfball'
    expect(scoutForOpponent([first], match, match.opponentPlayers![0])).toMatchObject({ linked: true })
    const again = takeOpponent(first, match, 'U17', match.opponentPlayers![0], 'x', 9)
    expect(again.reports).toHaveLength(1)
    expect(again.reports![0].notes.endsWith('Stark im Kopfball')).toBe(true)
    const named = { ...createScout('s', 1), name: 'anton', club: 'sv nord' }
    expect(scoutForOpponent([named], match, match.opponentPlayers![0])).toMatchObject({ player: { id: 's' }, linked: false })
    expect(scoutForOpponent([named], match, match.opponentPlayers![1])).toBeNull()
  })
})
