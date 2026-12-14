import { describe, expect, it } from 'vitest'
import { applySchedule, parseSchedule } from './scheduleImport'
import {
  competitionColor,
  createTipGame,
  currentDay,
  dayDeadline,
  dayWinners,
  DEFAULT_RULES,
  findTeam,
  kickoffText,
  leagueTable,
  maxMatchPoints,
  ranking,
  shortName,
  started,
  tipGameFromData,
  tipPoints,
  withoutDay,
  withoutPlayer,
  withCompetitionColor,
  withTip,
  type TipGame,
} from './tipGame'

let n = 0
const id = (prefix: string) => `${prefix}${++n}`

function sample(): TipGame {
  const g = createTipGame('g', 1, '2026/27')
  return {
    ...g,
    teams: [
      { id: 'a', name: 'SV Alpha', short: 'SVA', color: '#dc2626' },
      { id: 'b', name: 'FC Beta', short: 'FCB', color: '#2563eb' },
      { id: 'c', name: 'Union Gamma', short: 'UG', color: '#16a34a' },
    ],
    days: [
      {
        id: 'd1',
        name: '1. Spieltag',
        matches: [
          { id: 'm1', home: 'a', away: 'b', date: '2026-08-01', time: '15:30', result: { home: 2, away: 1 } },
          { id: 'm2', home: 'c', away: 'a', date: '2026-08-02', time: '', result: { home: 0, away: 0 } },
        ],
      },
      { id: 'd2', name: '2. Spieltag', matches: [{ id: 'm3', home: 'b', away: 'c', date: '2026-08-08', time: '18:00', result: null }] },
    ],
    players: [
      { id: 'p', name: 'Pia' },
      { id: 'q', name: 'Quentin' },
      { id: 'r', name: 'Rudi' },
    ],
    tips: {
      m1: { p: { home: 2, away: 1 }, q: { home: 1, away: 0 }, r: { home: 0, away: 1 } },
      m2: { p: { home: 1, away: 1 }, q: { home: 0, away: 0 } },
      m3: { p: { home: 1, away: 2 } },
    },
  }
}

describe('tip game points', () => {
  it('gives the old default points: tendency 3, home and away goals 1 each, only with the right tendency', () => {
    const r = DEFAULT_RULES
    expect(tipPoints(r, { home: 2, away: 1 }, { home: 2, away: 1 })).toEqual({ points: 5, tendency: true, exact: true })
    expect(tipPoints(r, { home: 2, away: 0 }, { home: 2, away: 1 }).points).toBe(4)
    expect(tipPoints(r, { home: 1, away: 0 }, { home: 2, away: 1 }).points).toBe(3)
    expect(tipPoints(r, { home: 1, away: 1 }, { home: 0, away: 0 }).points).toBe(3)
    // wrong tendency: no points, not even for the right away goals
    expect(tipPoints(r, { home: 0, away: 1 }, { home: 2, away: 1 })).toEqual({ points: 0, tendency: false, exact: false })
    expect(tipPoints({ ...r, difference: 2 }, { home: 3, away: 2 }, { home: 2, away: 1 }).points).toBe(5)
    expect(maxMatchPoints(r)).toBe(5)
  })

  it('ranks the players with shared ranks', () => {
    const rows = ranking(sample())
    expect(rows.map((r) => [r.name, r.rank, r.points, r.tipped, r.tendencies, r.exact, r.quote, r.daysTipped, r.dayWins])).toEqual([
      ['Pia', 1, 8, 2, 2, 1, 100, 2, 1],
      ['Quentin', 1, 8, 2, 2, 1, 100, 1, 1],
      ['Rudi', 3, 0, 1, 0, 0, 0, 1, 0],
    ])
    // Same points, exact and tendencies → same rank; more points → ahead
    const g = withTip(sample(), 'm1', 'q', { home: 3, away: 1 }, 2)
    expect(ranking(g).map((r) => [r.name, r.rank, r.points])).toEqual([
      ['Quentin', 1, 9],
      ['Pia', 2, 8],
      ['Rudi', 3, 0],
    ])
    expect(dayWinners(sample(), sample().days[0])).toEqual(['p', 'q'])
    expect(dayWinners(sample(), sample().days[1])).toEqual([])
  })

  it('builds the league table from the results', () => {
    const g = sample()
    expect(leagueTable(g).map((r) => [r.teamId, r.rank, r.played, r.won, r.drawn, r.lost, r.goalsFor, r.goalsAgainst, r.points])).toEqual([
      ['a', 1, 2, 1, 1, 0, 2, 1, 4],
      ['c', 2, 1, 0, 1, 0, 0, 0, 1],
      ['b', 3, 1, 0, 0, 1, 1, 2, 0],
    ])
    expect(leagueTable(g, 'home').find((r) => r.teamId === 'a')).toMatchObject({ played: 1, points: 3 })
    expect(leagueTable(g, 'away').find((r) => r.teamId === 'a')).toMatchObject({ played: 1, points: 1 })
  })
})

describe('tip game data', () => {
  it('stores tips and removes them with players and days', () => {
    let g = withTip(sample(), 'm3', 'q', { home: 120, away: 1.4 }, 5)
    expect(g.tips.m3.q).toEqual({ home: 99, away: 1 })
    g = withTip(g, 'm3', 'q', null, 6)
    expect(g.tips.m3).toEqual({ p: { home: 1, away: 2 } })
    expect(withoutPlayer(sample(), 'p', 7).tips).toEqual({ m1: { q: { home: 1, away: 0 }, r: { home: 0, away: 1 } }, m2: { q: { home: 0, away: 0 } } })
    const less = withoutDay(sample(), 'd2', 8)
    expect(less.days.map((d) => d.id)).toEqual(['d1'])
    expect(less.tips.m3).toBeUndefined()
  })

  it('reads stored data and drops broken parts', () => {
    const g = sample()
    expect(tipGameFromData(JSON.parse(JSON.stringify(g)))).toEqual(g)
    const broken = JSON.parse(JSON.stringify(g))
    broken.days[0].matches.push({ id: 'x', home: 'a', away: 'zzz', date: 'bad', time: '', result: null })
    broken.tips.m1.ghost = { home: 1, away: 1 }
    broken.tips.m2.q = { home: -1, away: 0 }
    broken.rules = { tendency: 'drei' }
    const read = tipGameFromData(broken)!
    expect(read.days[0].matches.map((m) => m.id)).toEqual(['m1', 'm2'])
    expect(read.tips.m1.ghost).toBeUndefined()
    expect(read.tips.m2).toEqual({ p: { home: 1, away: 1 } })
    expect(read.rules).toEqual(DEFAULT_RULES)
    expect(tipGameFromData({ name: 'x' })).toBeNull()
  })

  it('keeps a color per competition', () => {
    let g = { ...sample(), league: 'Liga' }
    g.days[0].matches[0].competition = 'Pokal'
    g = withCompetitionColor(g, 'Pokal', '#eab308', 5)
    g = withCompetitionColor(g, 'Liga', '#dc2626', 6)
    expect(competitionColor(g, g.days[0].matches[0])).toBe('#eab308')
    expect(competitionColor(g, g.days[0].matches[1])).toBe('#dc2626')
    expect(tipGameFromData(JSON.parse(JSON.stringify(g)))!.colors).toEqual({ Pokal: '#eab308', Liga: '#dc2626' })
    expect(tipGameFromData({ ...JSON.parse(JSON.stringify(g)), colors: { Pokal: 'rot', Liga: '#DC2626' } })!.colors).toEqual({ Liga: '#dc2626' })
    g = withCompetitionColor(withCompetitionColor(g, 'Pokal', null, 7), 'Liga', null, 8)
    expect(g.colors).toBeUndefined()
    expect(competitionColor(g, g.days[0].matches[0])).toBeUndefined()
  })

  it('knows short names, teams, kick-offs and the current day', () => {
    expect(shortName('SV Zettelberg')).toBe('SZ')
    expect(shortName('Rapid')).toBe('RAP')
    expect(shortName('1. FC Köln-Süd')).toBe('1FK')
    expect(findTeam(sample(), 'fc beta')?.id).toBe('b')
    expect(findTeam(sample(), 'UG')?.id).toBe('c')
    const m = sample().days[0].matches[0]
    expect(started(m, '2026-08-01T15:29')).toBe(false)
    expect(started(m, '2026-08-01T15:30')).toBe(true)
    expect(dayDeadline(sample().days[0])).toBe('2026-08-01T15:30')
    expect(kickoffText(m)).toBe('Sa 01.08. 15:30')
    expect(currentDay(sample())?.id).toBe('d2')
  })
})

describe('fixture list import', () => {
  it('reads day headings, matches with date, time and result', () => {
    const text = [
      '1. Spieltag',
      'Sa 12.09. 15:30 SV Alpha - FC Beta 2:1',
      'Union Gamma – Neustadt (So, 13.09.2026)',
      '',
      'Spieltag 2',
      '19.09.26 18:00 FC Beta vs Union Gamma',
      'Neustadt gegen SV Alpha 16:00 Uhr',
      'Hier steht Werbung',
    ].join('\n')
    const p = parseSchedule(text, sample(), '2026-08-01')
    expect(p.days).toEqual([
      {
        name: '1. Spieltag',
        matches: [
          { home: 'SV Alpha', away: 'FC Beta', date: '2026-09-12', time: '15:30', result: { home: 2, away: 1 } },
          { home: 'Union Gamma', away: 'Neustadt', date: '2026-09-13', time: '', result: null },
        ],
      },
      {
        name: '2. Spieltag',
        matches: [
          { home: 'FC Beta', away: 'Union Gamma', date: '2026-09-19', time: '18:00', result: null },
          { home: 'Neustadt', away: 'SV Alpha', date: '', time: '16:00', result: null },
        ],
      },
    ])
    expect(p.newTeams).toEqual(['Neustadt'])
    expect(p.unread).toEqual(['Hier steht Werbung'])
  })

  it('picks the year of the season', () => {
    const p = parseSchedule('Alpha - Beta 03.02.', { teams: [], days: [] }, '2026-09-01')
    expect(p.days[0].matches[0].date).toBe('2027-02-03')
    expect(parseSchedule('Alpha - Beta 20.11.', { teams: [], days: [] }, '2027-03-01').days[0].matches[0].date).toBe('2026-11-20')
  })

  it('reads CSV and adds the days and teams', () => {
    const csv = ['Spieltag;Datum;Zeit;Heim;Gast;Ergebnis', '3;26.09.2026;15:00;SV Alpha;Union Gamma;', '3;26.09.2026;17:00;Neustadt;FC Beta;1:1'].join('\n')
    const g0 = sample()
    const p = parseSchedule(csv, g0, '2026-08-01')
    expect(p.days).toEqual([
      {
        name: '3. Spieltag',
        matches: [
          { home: 'SV Alpha', away: 'Union Gamma', date: '2026-09-26', time: '15:00', result: null },
          { home: 'Neustadt', away: 'FC Beta', date: '2026-09-26', time: '17:00', result: { home: 1, away: 1 } },
        ],
      },
    ])
    const g = applySchedule(g0, p, 9, id)
    expect(g.days.map((d) => d.name)).toEqual(['1. Spieltag', '2. Spieltag', '3. Spieltag'])
    expect(g.teams.map((t) => t.name)).toEqual(['SV Alpha', 'FC Beta', 'Union Gamma', 'Neustadt'])
    const neu = g.teams[3]
    expect(g.days[2].matches[1]).toMatchObject({ home: neu.id, away: 'b', result: { home: 1, away: 1 } })
    // Appending to an existing day
    const more = applySchedule(g, parseSchedule('1. Spieltag\nNeustadt - FC Beta', g, '2026-08-01'), 10, id)
    expect(more.days[0].matches).toHaveLength(3)
  })
})
