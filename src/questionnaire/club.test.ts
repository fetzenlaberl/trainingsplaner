import { describe, expect, it } from 'vitest'
import { clubFromData, clubFromFile, clubToFile, emptyClub, focusCounts, hasClubPart, principleAverages } from './club'
import { emptyAnswer, emptyData, formFromData } from './questionnaire'

describe('club part', () => {
  it('is empty by default and repairs broken data', () => {
    expect(hasClubPart(emptyClub())).toBe(false)
    const c = clubFromData({ mountain: { start: 14, min: 0, max: 'x' }, principles: [{ text: 'Kurze Abstände' }, { code: 'P2', text: '' }, 7], virtues: [{ name: 'Virtus', meaning: 'Mut' }], coach: { stations: ['A', 5, ' B '] } })
    expect(c.mountain).toMatchObject({ start: 14, min: null, max: null })
    expect(c.principles).toEqual([{ code: 'P1', text: 'Kurze Abstände' }])
    expect(c.coach.stations).toEqual(['A', 'B'])
    expect(hasClubPart(c)).toBe(true)
  })

  it('goes through a file and refuses other files', () => {
    const c = clubFromData({ motto: 'Aufwand', principles: [{ code: 'P1', text: 'Hilf dem Ball' }] })
    expect(clubFromFile(clubToFile(c))).toEqual(c)
    expect(clubFromFile('{"kind":"other"}')).toBeNull()
    expect(clubFromFile('kein json')).toBeNull()
  })

  it('averages the ratings with the weakest first and counts the focus', () => {
    const principles = [
      { code: 'P1', text: 'a' },
      { code: 'P2', text: 'b' },
      { code: 'P3', text: 'c' },
    ]
    const a = { ...emptyAnswer('1', 0), principleRatings: { P1: 5, P2: 2 }, principleFocus: ['P2'] }
    const b = { ...emptyAnswer('2', 0), principleRatings: { P1: 4, P2: 1 }, principleFocus: ['P2', 'P3'] }
    const avg = principleAverages([a, b], principles)
    expect(avg.map((r) => [r.code, r.average])).toEqual([['P2', 1.5], ['P1', 4.5], ['P3', null]])
    expect(focusCounts([a, b], principles)[0]).toMatchObject({ code: 'P2', count: 2 })
  })

  it('is part of the form data and survives a repair', () => {
    const d = emptyData()
    d.club = clubFromData({ motto: 'x', principles: [{ code: 'P1', text: 'y' }] })
    expect(formFromData(JSON.parse(JSON.stringify(d))).club.principles).toHaveLength(1)
    const f = formFromData({ answers: [{ id: 'a', principleRatings: { P1: 9, P2: 3 }, principleFocus: ['P1', 'P2', 'P3', 'P4'] }] })
    expect(f.answers[0].principleRatings).toEqual({ P2: 3 })
    expect(f.answers[0].principleFocus).toHaveLength(3)
  })
})
