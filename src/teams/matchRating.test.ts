import { describe, expect, it } from 'vitest'
import { createMatch, type Match, type MatchEvent } from './match'
import type { MatchTag } from './matchTagData'
import { matchRatings, ratingBand, ratingRole, ratingsNow, ratingText, tagRatingKey } from './matchRating'

const team = { id: 't', name: 'KM', color: '#fff', players: [], createdAt: 1, updatedAt: 1 }
let n = 0
const tag = (p: Partial<MatchTag>): MatchTag => ({ id: `t${n++}`, side: 'own', playerId: 'st', action: 'shot', result: 'onTarget', half: 1, minute: '10', createdAt: n, ...p })
const ev = (p: Partial<MatchEvent>): MatchEvent => ({ id: `e${n++}`, minute: '10', kind: 'goal', playerId: null, otherId: null, ...p })

function match(events: MatchEvent[], tags: MatchTag[], score: [number | null, number | null] = [null, null]): Match {
  return {
    ...createMatch(team, 1),
    players: [
      { playerId: 'tw', name: 'Tom', number: '1', role: 'starter' },
      { playerId: 'iv', name: 'Ivo', number: '4', role: 'starter' },
      { playerId: 'zm', name: 'Zak', number: '8', role: 'starter' },
      { playerId: 'st', name: 'Sam', number: '9', role: 'starter' },
      { playerId: 'sub', name: 'Ben', number: '14', role: 'bench' },
      { playerId: 'idle', name: 'Ole', number: '15', role: 'bench' },
    ],
    events,
    tags,
    goalsFor: score[0],
    goalsAgainst: score[1],
  }
}
const positions = { tw: 'TW', iv: 'IV', zm: 'ZOM8', st: 'MS9', sub: 'ST', idle: null } as const
const byId = (list: ReturnType<typeof matchRatings>) => new Map(list.map((r) => [r.playerId, r]))

describe('matchRating', () => {
  it('maps positions to role groups', () => {
    expect(ratingRole('ET')).toBe('keeper')
    expect(ratingRole('LOV')).toBe('defence')
    expect(ratingRole('ZDM6')).toBe('midfield')
    expect(ratingRole('MSF9')).toBe('attack')
    expect(ratingRole(null)).toBeNull()
  })

  it('maps tags to rating keys', () => {
    expect(tagRatingKey({ action: 'shot', result: 'goal' })).toBe('shotOnTarget')
    expect(tagRatingKey({ action: 'shot', result: 'wide' })).toBeNull()
    expect(tagRatingKey({ action: 'pass', result: 'plus' })).toBeNull()
    expect(tagRatingKey({ action: 'error', result: 'toGoal' })).toBe('errorGoal')
    expect(tagRatingKey({ action: 'keeper', result: 'bigSave' })).toBe('bigSave')
  })

  it('works out the example of the concept: striker with goal, shots, missed chance, losses and a win', () => {
    const m = match(
      [ev({ kind: 'goal', playerId: 'st', otherId: 'zm', minute: '30' })],
      [tag({}), tag({}), tag({ action: 'chance', result: 'missed' }), tag({ action: 'loss', result: 'done' }), tag({ action: 'loss', result: 'done' })],
    )
    const r = byId(matchRatings(m, { positions }))
    // 6.5 + 0.8 (goal × 0.8) + 0.2 + (−0.3) + (−0.4) + 0.2 (win) = 7.0
    expect(r.get('st')!.rating).toBe(7)
    // assist × 1.25 for midfield + win
    expect(r.get('zm')!.rating).toBe(7.5)
    // clean sheet and win for keeper and defender
    expect(r.get('tw')!.rating).toBe(7)
    expect(ratingBand(7).name).toBe('gut')
    expect(ratingText(7)).toBe('7,0')
  })

  it('charges goals against only to keeper and defence on the pitch, and skips short appearances', () => {
    const m = match(
      [
        ev({ kind: 'sub', playerId: 'iv', otherId: 'sub', minute: '85' }),
        ev({ kind: 'opponentGoal', minute: '88' }),
        ev({ kind: 'red', playerId: 'zm', minute: '50' }),
      ],
      [tag({ playerId: 'tw', action: 'error', result: 'toGoal' })],
    )
    const r = byId(matchRatings(m, { positions }))
    expect(r.get('tw')!.items.map((i) => i.key)).toEqual(['errorGoal', 'goalAgainst'])
    expect(r.get('iv')!.items).toEqual([])
    expect(r.get('sub')!.minutes).toBe(5)
    expect(r.get('sub')!.rating).toBeNull()
    expect(r.get('zm')!.rating).toBe(5.5)
    expect(r.has('idle')).toBe(false)
  })

  it('keeps the rating between 3 and 10', () => {
    const many = Array.from({ length: 20 }, () => ev({ kind: 'goal', playerId: 'st' }))
    expect(byId(matchRatings(match(many, []), { positions })).get('st')!.rating).toBe(10)
    const errors = Array.from({ length: 10 }, () => tag({ playerId: 'iv', action: 'error', result: 'penalty' }))
    expect(byId(matchRatings(match([], errors), { positions })).get('iv')!.rating).toBe(3)
  })

  it('gives no win or clean sheet while the match is still running', () => {
    const m = { ...match([], []), live: { phase: 'first' as const, kickoffAt: 0 } }
    const r = byId(ratingsNow(m, positions, 20 * 60_000))
    expect(r.get('tw')!.rating).toBe(6.5)
    expect(r.get('tw')!.minutes).toBe(21)
  })
})
