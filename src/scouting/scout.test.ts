import { describe, expect, it } from 'vitest'
import { ageOf, ageText, areaAverage, bornInput, createScout, filterScouts, linesOf, overallAverage, parseBorn, positionList, scoutFromData, sortScouts, type ScoutPlayer } from './scout'

const p = (id: string, c: Partial<ScoutPlayer> = {}): ScoutPlayer => ({ ...createScout(id, 1), ...c })

describe('players in focus', () => {
  it('reads birth dates and computes the age', () => {
    expect(parseBorn('14.3.2008')).toBe('2008-03-14')
    expect(parseBorn('2008')).toBe('2008')
    expect(parseBorn('2008-03-14')).toBe('2008-03-14')
    expect(parseBorn('31.02.2008')).toBe('')
    expect(parseBorn('1850')).toBe('')
    expect(bornInput('2008-03-14')).toBe('14.03.2008')
    expect(ageOf('2008-03-14', '2026-03-13')).toBe(17)
    expect(ageOf('2008-03-14', '2026-03-14')).toBe(18)
    expect(ageOf('2008', '2026-01-01')).toBe(18)
    expect(ageText('2008', '2026-12-12')).toBe('18 J. (Jg. 2008)')
    expect(ageText('2008-03-14', '2026-12-12')).toBe('18 J. (14.03.2008)')
  })

  it('averages the areas, each area counting the same', () => {
    const x = p('a', { ratings: { firstTouch: 4, passing: 5, speed: 2 } })
    expect(areaAverage(x, 'technique')).toBe(4.5)
    expect(areaAverage(x, 'tactics')).toBeNull()
    expect(overallAverage(x)).toBe(3.3)
    expect(overallAverage(p('b'))).toBeNull()
  })

  it('filters and sorts', () => {
    const list = [
      p('a', { name: 'Anton', priority: 'B', positions: ['ST'], club: 'SV Nord', born: '2007' }),
      p('b', { name: 'Berta', priority: 'A', positions: ['IV', 'ZDM'], strengths: ['Kopfball'], born: '2009-05-01' }),
      p('c', { name: 'Carl', priority: 'A', status: 'signed', positions: ['IV'] }),
    ]
    expect(filterScouts(list, { text: '', status: 'open', position: '' }).map((x) => x.id)).toEqual(['a', 'b'])
    expect(filterScouts(list, { text: 'kopf', status: 'all', position: 'IV' }).map((x) => x.id)).toEqual(['b'])
    expect(filterScouts(list, { text: 'nord', status: 'all', position: '' }).map((x) => x.id)).toEqual(['a'])
    expect(sortScouts(list, 'priority').map((x) => x.id)).toEqual(['b', 'a', 'c'])
    expect(sortScouts(list, 'age').map((x) => x.id)).toEqual(['b', 'a', 'c'])
    expect(positionList(['IV', 'ZDM'])).toBe('IV (Innenverteidiger), ZDM')
    expect(linesOf(' Kopfball \n\nTempo\n')).toEqual(['Kopfball', 'Tempo'])
  })

  it('cleans what it loads', () => {
    const raw = {
      ...p('a', { name: 'Anton' }),
      born: '14.03.2008',
      height: 300,
      positions: ['ST', 'XX', 'ST', 'IV'],
      ratings: { passing: 4, unknown: 3, speed: 9, drive: 0 },
      traits: ['Ehrgeizig', 'Erfunden'],
      links: ['https://example.org/video', 'javascript:alert(1)'],
      status: 'weird',
      priority: 'Z',
      foot: 'left',
    }
    const x = scoutFromData(JSON.parse(JSON.stringify(raw)))!
    expect([x.born, x.height, x.positions, x.ratings, x.traits, x.links, x.status, x.priority, x.foot]).toEqual(['', null, ['ST', 'IV'], { passing: 4 }, ['Ehrgeizig'], ['https://example.org/video'], 'watch', 'B', 'left'])
    expect(scoutFromData({ name: 'x' })).toBeNull()
  })
})
