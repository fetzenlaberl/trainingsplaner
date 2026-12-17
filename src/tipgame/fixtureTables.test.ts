import { describe, expect, it } from 'vitest'
import { COMPETITIONS, feedFromData, loadTables, parseEspnStandings, parseFootballDataStandings, placeOf } from './fixtureSources'
import { groupFixtures, placeTitle, teamPlace } from './fixtures'

const stats = (rank: number, gp: number, w: number, d: number, l: number, gf: number, ga: number, pts: number) => [
  { name: 'rank', value: rank },
  { name: 'gamesPlayed', value: gp },
  { name: 'wins', value: w },
  { name: 'ties', value: d },
  { name: 'losses', value: l },
  { name: 'pointsFor', value: gf },
  { name: 'pointsAgainst', value: ga },
  { name: 'points', value: pts },
]

const espnTable = {
  children: [
    {
      name: 'Premier League',
      standings: {
        entries: [
          { team: { displayName: 'Chelsea', abbreviation: 'CHE' }, stats: stats(2, 16, 10, 3, 3, 30, 15, 33) },
          { team: { displayName: 'Arsenal', abbreviation: 'ARS' }, stats: stats(1, 16, 11, 3, 2, 33, 10, 36) },
        ],
      },
    },
  ],
}

describe('tables', () => {
  it('reads an ESPN table, sorted by place', () => {
    const [g] = parseEspnStandings(espnTable)
    expect(g.name).toBeUndefined()
    expect(g.rows.map((r) => [r.rank, r.team, r.short, r.points])).toEqual([
      [1, 'Arsenal', 'ARS', 36],
      [2, 'Chelsea', 'CHE', 33],
    ])
    expect(g.rows[0]).toMatchObject({ played: 16, won: 11, drawn: 3, lost: 2, goalsFor: 33, goalsAgainst: 10 })
  })
  it('keeps conferences apart (MLS, Argentina)', () => {
    const json = {
      children: [
        { name: 'Eastern Conference', standings: { entries: [{ team: { displayName: 'Inter Miami CF' }, stats: [{ name: 'rank', displayValue: '3' }] }] } },
        { name: 'Western Conference', standings: { entries: [{ team: { displayName: 'LA Galaxy' }, stats: [] }] } },
      ],
    }
    const groups = parseEspnStandings(json)
    expect(groups.map((g) => g.name)).toEqual(['Eastern Conference', 'Western Conference'])
    expect(placeOf({ MLS: groups }, 'Inter Miami CF', ['MLS'])).toMatchObject({ comp: 'MLS', group: 'Eastern Conference', row: { rank: 3 } })
    expect(groups[1].rows[0].rank).toBe(1)
  })
  it('reads football-data.org, only the overall table', () => {
    const json = {
      standings: [
        { type: 'TOTAL', table: [{ position: 1, team: { name: 'FC Bayern München', shortName: 'Bayern', tla: 'FCB' }, playedGames: 15, won: 13, draw: 2, lost: 0, points: 41, goalsFor: 50, goalsAgainst: 10 }] },
        { type: 'HOME', table: [{ position: 1, team: { name: 'X' } }] },
      ],
    }
    expect(parseFootballDataStandings(json)).toEqual([{ rows: [{ rank: 1, team: 'Bayern', short: 'FCB', played: 15, won: 13, drawn: 2, lost: 0, goalsFor: 50, goalsAgainst: 10, points: 41 }] }])
  })
  it('loads tables of all competitions and skips the ones without', async () => {
    const urls: string[] = []
    const { tables, sources } = await loadTables(async (url) => {
      urls.push(url)
      if (url.includes('/eng.1/')) return espnTable
      if (url.includes('/tur.1/')) throw new Error('HTTP 500')
      return {}
    })
    expect(urls).toHaveLength(COMPETITIONS.length)
    expect(urls[0]).toBe('https://site.api.espn.com/apis/v2/sports/soccer/eng.1/standings')
    expect(Object.keys(tables)).toEqual(['PL'])
    expect(sources).toEqual({ PL: 'ESPN' })
  })
  it('finds the place of a team in the match competition, else in its league', () => {
    const tables = { PL: parseEspnStandings(espnTable), CL: [{ rows: [{ rank: 7, team: 'Arsenal', played: 6, won: 4, drawn: 1, lost: 1, goalsFor: 12, goalsAgainst: 5, points: 13 }] }] }
    expect(teamPlace(tables, { name: 'Arsenal', league: 'Premier League' }, 'Champions League')?.row.rank).toBe(7)
    expect(teamPlace(tables, { name: 'Chelsea', league: 'Premier League' }, 'Champions League')?.row.rank).toBe(2)
    expect(teamPlace(tables, { name: 'chelsea' }, 'Premier League')?.comp).toBe('PL')
    expect(teamPlace(tables, { name: 'Chelsea' }, 'Pokal')).toBeNull()
    expect(placeTitle(teamPlace(tables, { name: 'Arsenal' }, 'Premier League')!)).toBe('1. Platz Premier League · 36 Pkt. aus 16 Sp. · Tore 33:10')
  })
  it('reads the tables from the feed file and still takes files without them', () => {
    const base = { version: 1, fetchedAt: 'x', from: '2026-12-01T00:00:00Z', to: '2026-12-30T00:00:00Z', sources: {}, fixtures: [] }
    expect(feedFromData(base)?.tables).toEqual({})
    const feed = feedFromData({ ...base, tables: { PL: [{ rows: [{ rank: 1, team: 'Arsenal', points: 36 }, { team: '' }] }, { rows: [] }], X: 'y' }, tablesAt: '2026-12-17T12:00:00Z' })
    expect(feed?.tables).toEqual({ PL: [{ rows: [{ rank: 1, team: 'Arsenal', played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 36 }] }] })
    expect(feed?.tablesAt).toBe('2026-12-17T12:00:00Z')
  })
})

describe('more leagues', () => {
  it('are off by default and have an ESPN source', () => {
    const extra = COMPETITIONS.filter((c) => c.extra)
    expect(extra.map((c) => c.key)).toEqual(expect.arrayContaining(['TUR', 'ARG', 'MLS', 'BRA']))
    expect(extra.every((c) => c.espn)).toBe(true)
    expect(new Set(COMPETITIONS.map((c) => c.key)).size).toBe(COMPETITIONS.length)
  })
  it('come after the big competitions', () => {
    const f = (comp: string) => ({ id: comp, comp, kickoff: '2026-12-19T14:00:00Z', home: 'A', away: 'B', result: null, status: 'scheduled' as const })
    expect(groupFixtures([f('MLS'), f('ARG'), f('XYZ'), f('PL'), f('TUR')]).map((g) => g.key)).toEqual(['PL', 'TUR', 'ARG', 'MLS', 'XYZ'])
  })
})
