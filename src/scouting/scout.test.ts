import { describe, expect, it } from 'vitest'
import { AREAS, ageOf, ageText, areaAverage, bornInput, clubSinceText, createReport, createScout, dateText, daysBetween, filterScouts, linesOf, overallAverage, parseBorn, parseClubSince, positionList, reportSummary, scoutFromData, sortedReports, sortScouts, type ScoutPlayer, type ScoutReport } from './scout'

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

describe('observation reports', () => {
  const r = (id: string, date: string, mark: number, extra: Partial<ScoutReport> = {}): ScoutReport => ({ ...createReport(id, date, null), mark, ...extra })

  it('sums up reports: count, average, areas, last seen, trend', () => {
    const x = p('a', { reports: [r('1', '2026-10-01', 3, { minutes: 90, areas: { technique: 4 } }), r('2', '2026-11-20', 5, { minutes: 45, areas: { technique: 5, athletics: 3 } }), r('3', '2026-11-01', 0)] })
    const s = reportSummary(x)
    expect([s.count, s.average, s.areas, s.last, s.minutes]).toEqual([3, 4, { technique: 4.5, athletics: 3 }, '2026-11-20', 135])
    expect(s.marks).toEqual([
      { date: '2026-10-01', mark: 3 },
      { date: '2026-11-20', mark: 5 },
    ])
    expect(sortedReports(x).map((y) => y.id)).toEqual(['2', '3', '1'])
    expect(daysBetween('2026-11-20', '2026-12-12')).toBe(22)
    expect(dateText('2026-11-20')).toBe('20.11.2026')
  })

  it('sorts by last seen and finds words in reports', () => {
    const list = [p('a', { name: 'A', reports: [r('1', '2026-10-01', 3)] }), p('b', { name: 'B', reports: [r('2', '2026-11-01', 3, { notes: 'Starker Antritt' })] }), p('c', { name: 'C' })]
    expect(sortScouts(list, 'seen').map((y) => y.id)).toEqual(['b', 'a', 'c'])
    expect(filterScouts(list, { text: 'antritt', status: 'all', position: '' }).map((y) => y.id)).toEqual(['b'])
  })

  it('cleans reports when loading', () => {
    const raw = { ...p('a'), reports: [{ ...r('1', '2026-10-01', 4), minutes: 400, position: 'XX', areas: { technique: 9, tactics: 2 } }, { id: 'bad', date: '1.10.2026' }] }
    const x = scoutFromData(JSON.parse(JSON.stringify(raw)))!
    expect(x.reports).toEqual([{ ...r('1', '2026-10-01', 4), minutes: null, position: null, areas: { tactics: 2 } }])
    expect('reports' in scoutFromData(JSON.parse(JSON.stringify(p('b'))))!).toBe(false)
  })
})

describe('Stammdaten und Rollen', () => {
  it('prüft die neuen Felder beim Laden', () => {
    const x = scoutFromData({ id: 'a', name: 'A', nationality: ' Österreich ', origin: 'Krems', clubSince: '2021-07', roles: ['st-deep', 'quatsch'], oefbLink: 'https://ofb.at/x', tmLink: 'javascript:alert(1)', videoLink: 5 })!
    expect(x).toMatchObject({ nationality: 'Österreich', origin: 'Krems', clubSince: '2021-07', roles: ['st-deep'], oefbLink: 'https://ofb.at/x' })
    expect(x.tmLink).toBeUndefined()
    expect(x.videoLink).toBeUndefined()
    expect(scoutFromData({ id: 'b', clubSince: '2021-13' })!.clubSince).toBeUndefined()
  })

  it('liest alte Spieler ohne die neuen Felder unverändert', () => {
    const old = scoutFromData({ id: 'o', name: 'Alt', club: 'SV' })!
    expect(old.roles).toBeUndefined()
    expect(old.nationality).toBeUndefined()
  })

  it('liest Verein-seit-Angaben', () => {
    expect(parseClubSince('7/2021')).toBe('2021-07')
    expect(parseClubSince('07.2021')).toBe('2021-07')
    expect(parseClubSince('2021')).toBe('2021')
    expect(parseClubSince('13.2021')).toBe('')
    expect(clubSinceText('2021-07')).toBe('07.2021')
  })

  it('findet nach Nationalität und Rolle', () => {
    const list = [p('a', { name: 'A', nationality: 'Slowakei' }), p('b', { name: 'B', roles: ['am-playmaker'] })]
    expect(filterScouts(list, { text: 'slowakei', status: 'all', position: '' }).map((x) => x.id)).toEqual(['a'])
    expect(filterScouts(list, { text: 'spielmacher', status: 'all', position: '' }).map((x) => x.id)).toEqual(['b'])
  })
})

describe('Fähigkeitskatalog nach der Vorlage', () => {
  it('hat fünf Bereiche mit eindeutigen Merkmalen', () => {
    expect(AREAS.map((a) => a.key)).toEqual(['technique', 'tactics', 'athletics', 'defence', 'personality'])
    const keys = AREAS.flatMap((a) => a.criteria.map((c) => c.key))
    expect(new Set(keys).size).toBe(keys.length)
    expect(keys).toEqual(expect.arrayContaining(['setPieces', 'oneTwo', 'runsBehind', 'counterPressing', 'winner', 'repeatSprint']))
  })

  it('nicht bewertete Bereiche und Merkmale zählen nicht mit', () => {
    const x = p('a', { ratings: { firstTouch: 4, passing: 4 } })
    expect(areaAverage(x, 'defence')).toBeNull()
    expect(overallAverage(x)).toBe(4)
  })

  it('lädt alte Noten und neue Merkmale, unbekannte fallen weg', () => {
    const x = scoutFromData({ id: 'a', ratings: { passing: 5, pressing: 2, setPieces: 1, quatsch: 3 }, reports: [{ id: 'r', date: '2026-01-02', areas: { defence: 4, technique: 3 } }] })!
    expect(x.ratings).toEqual({ passing: 5, pressing: 2, setPieces: 1 })
    expect(x.reports![0].areas).toEqual({ technique: 3, defence: 4 })
  })
})
