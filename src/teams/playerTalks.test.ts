import { describe, expect, it } from 'vitest'
import { mergeTeamData } from './teamMerge'
import { createTeam } from './team'
import { emptyProfile, hasProfile, profileFromData } from './playerProfile'
import {
  addTalk,
  agreementLines,
  agreementsWithoutGoal,
  MAX_TALKS,
  observationsForTalk,
  peopleText,
  previousTalk,
  removeTalk,
  sortedTalks,
  talkState,
  togglePerson,
  updateTalk,
} from './playerTalks'

describe('player talks', () => {
  it('adds, edits, sorts and removes talks', () => {
    let p = addTalk(addTalk(addTalk(emptyProfile(), '2026-09-01', 'a'), '2026-12-01', 'b'), '2026-12-01', 'c')
    expect(sortedTalks(p.talks).map((t) => t.id)).toEqual(['c', 'b', 'a'])
    expect(previousTalk(p.talks, 'c')?.id).toBe('b')
    expect(previousTalk(p.talks, 'a')).toBeUndefined()
    p = updateTalk(p, 'a', { agreed: 'Mehr reden' })
    expect(p.talks?.[0].agreed).toBe('Mehr reden')
    p = removeTalk(removeTalk(p, 'a'), 'b')
    expect(hasProfile(p)).toBe(true)
    expect(removeTalk(p, 'c')).toEqual(emptyProfile())
  })

  it('finds the latest and the next planned talk', () => {
    const p = ['2026-09-01', '2026-12-26', '2027-02-01', '2027-01-05'].reduce((q, d) => addTalk(q, d, d), emptyProfile())
    const { last, next } = talkState(p.talks, '2026-12-26')
    expect([last?.id, next?.id]).toEqual(['2026-12-26', '2027-01-05'])
    expect(talkState(undefined, '2026-12-26')).toEqual({ last: undefined, next: undefined })
  })

  it('stops at the limit', () => {
    let p = emptyProfile()
    for (let i = 0; i <= MAX_TALKS; i++) p = addTalk(p, '2026-09-01')
    expect(p.talks).toHaveLength(MAX_TALKS)
  })

  it('keeps the people in a fixed order', () => {
    expect(togglePerson(['staff'], 'player')).toEqual(['player', 'staff'])
    expect(togglePerson(['player', 'staff'], 'player')).toEqual(['staff'])
    expect(peopleText(['staff', 'parents'])).toBe('Eltern, Trainerteam')
  })

  it('shows the notes between the previous talk and this one', () => {
    const p = addTalk(addTalk(emptyProfile(), '2026-09-10', 'a'), '2026-12-01', 'b')
    const notes = ['2026-09-09', '2026-09-10', '2026-11-01', '2026-12-02'].map((date) => ({ id: date, date, text: 'x' }))
    const [a, b] = p.talks!
    expect(observationsForTalk([...notes, { id: 'e', date: '2026-11-02', text: ' ' }], b, a).map((o) => o.id)).toEqual(['2026-11-01', '2026-09-10'])
    expect(observationsForTalk(notes, a).map((o) => o.id)).toEqual(['2026-09-10', '2026-09-09'])
  })

  it('splits agreements into lines and leaves out those that are goals', () => {
    const agreed = '- Linker Fuß\n\n • Pünktlich sein\nLinker Fuß\n3-mal laufen'
    expect(agreementLines(agreed)).toEqual(['Linker Fuß', 'Pünktlich sein', '3-mal laufen'])
    expect(agreementsWithoutGoal(agreed, [{ id: 'g', text: 'Pünktlich sein ', due: '', doneAt: '' }])).toEqual(['Linker Fuß', '3-mal laufen'])
  })

  it('reads stored talks, drops broken ones and leaves old profiles unchanged', () => {
    const p = profileFromData({ talks: [{ id: 'a', date: '2026-12-01', people: ['staff', 'x', 'player'], discussed: 'Gut', agreed: 5 }, { id: 'b', date: 'bald' }, 3] })
    expect(p?.talks).toEqual([{ id: 'a', date: '2026-12-01', people: ['player', 'staff'], discussed: 'Gut', agreed: '' }])
    expect(profileFromData({ strengths: 'Schnell' })).not.toHaveProperty('talks')
  })

  it('joins talks written on two devices', () => {
    const base = createTeam(1, '#dc2626')
    const team = (id: string, updatedAt: number) => ({
      ...base,
      updatedAt,
      players: [{ id: 'p', name: 'Ben', number: '4', position: null, starter: false, profile: addTalk(emptyProfile(), '2026-12-01', id) }],
    })
    const merged = mergeTeamData(team('a', 1), team('b', 2), 3) as ReturnType<typeof team>
    expect(merged.players[0].profile.talks?.map((t) => t.id).sort()).toEqual(['a', 'b'])
  })
})
