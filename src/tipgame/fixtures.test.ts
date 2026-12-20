import { describe, expect, it, vi } from 'vitest'
import { feedFromData, parseEspn, parseFootballData, parseOpenfootball, tipWeek, zonedToUtc, type Fixture } from './fixtureSources'
import { addFixtures, applyFixtureResults, fetchFixtures, fetchStampText, fixtureDays, groupFixtures, localKickoff, resultsDueAt, waitingForResult } from './fixtures'
import { createTipGame } from './tipGame'

const iso = (ms: number) => new Date(ms).toISOString()

describe('tip week', () => {
  it('runs from Tuesday 04:00 to Tuesday 04:00 in Vienna', () => {
    // Sunday 13 Dec 2026, 09:36 in Vienna
    const w = tipWeek(Date.parse('2026-12-13T08:36:00Z'))
    expect(iso(w.from)).toBe('2026-12-08T03:00:00.000Z')
    expect(iso(w.to)).toBe('2026-12-15T03:00:00.000Z')
    expect(iso(tipWeek(Date.parse('2026-12-13T08:36:00Z'), 1).from)).toBe('2026-12-15T03:00:00.000Z')
  })
  it('puts Tuesday before 04:00 into the week before', () => {
    expect(iso(tipWeek(Date.parse('2026-12-15T02:59:00Z')).from)).toBe('2026-12-08T03:00:00.000Z')
    expect(iso(tipWeek(Date.parse('2026-12-15T03:00:00Z')).from)).toBe('2026-12-15T03:00:00.000Z')
  })
  it('follows summer time', () => {
    const w = tipWeek(Date.parse('2027-03-27T12:00:00Z'))
    expect(iso(w.from)).toBe('2027-03-23T03:00:00.000Z')
    expect(iso(w.to)).toBe('2027-03-30T02:00:00.000Z')
    expect(iso(zonedToUtc('2027-07-01', '20:45', 'Europe/London'))).toBe('2027-07-01T19:45:00.000Z')
  })
})

describe('sources', () => {
  it('reads ESPN', () => {
    const json = {
      events: [
        {
          id: '401915511',
          date: '2026-12-10T17:45Z',
          competitions: [
            {
              competitors: [
                { homeAway: 'away', score: '4', team: { displayName: 'TSG Hoffenheim', abbreviation: 'TSG', color: '003399' } },
                { homeAway: 'home', score: '1', team: { displayName: 'Anderlecht', abbreviation: 'AND', color: '695196' } },
              ],
              status: { type: { name: 'STATUS_FULL_TIME', state: 'post', completed: true } },
            },
          ],
        },
        { id: '2', date: '2026-12-17T20:00Z', competitions: [{ competitors: [{ homeAway: 'home', score: '0', team: { displayName: 'A' } }, { homeAway: 'away', score: '0', team: { displayName: 'B' } }], status: { type: { state: 'pre' } } }] },
      ],
    }
    const [a, b] = parseEspn(json, 'EL')
    expect(a).toMatchObject({ id: 'espn:401915511', comp: 'EL', home: 'Anderlecht', away: 'TSG Hoffenheim', homeShort: 'AND', homeColor: '#695196', result: { home: 1, away: 4 }, status: 'finished' })
    expect(b).toMatchObject({ result: null, status: 'scheduled' })
  })
  it('reads football-data.org with the 90 minutes after extra time', () => {
    const json = { matches: [{ id: 7, utcDate: '2026-12-09T20:00:00Z', status: 'FINISHED', homeTeam: { name: 'FC Bayern München', shortName: 'Bayern', tla: 'FCB' }, awayTeam: { name: 'Arsenal FC', shortName: 'Arsenal', tla: 'ARS' }, score: { fullTime: { home: 3, away: 2 }, regularTime: { home: 2, away: 2 } } }] }
    expect(parseFootballData(json, 'CL')[0]).toMatchObject({ id: 'fd:7', home: 'Bayern', away: 'Arsenal', result: { home: 2, away: 2 } })
  })
  it('reads openfootball on the league clock, without time = day only', () => {
    const json = { matches: [{ date: '2026-12-12', time: '15:00', team1: 'Arsenal FC', team2: 'Chelsea FC', score: { ft: [2, 1] } }, { date: '2026-12-13', team1: 'X', team2: 'Y' }] }
    const [a, b] = parseOpenfootball(json, 'PL', 'Europe/London')
    expect(a.kickoff).toBe('2026-12-12T15:00:00.000Z')
    expect(localKickoff(a)).toEqual({ date: '2026-12-12', time: '16:00' })
    expect(a.result).toEqual({ home: 2, away: 1 })
    expect(localKickoff(b)).toEqual({ date: '2026-12-13', time: '' })
  })
  it('checks the feed file', () => {
    expect(feedFromData({ version: 2 })).toBeNull()
    const feed = feedFromData({ version: 1, fetchedAt: 'x', from: '2026-12-01T00:00:00Z', to: '2026-12-30T00:00:00Z', sources: { CL: 'ESPN', x: 1 }, fixtures: [{ id: 'a', comp: 'CL', kickoff: '2026-12-09T20:00:00Z', home: 'A', away: 'B', result: { home: 1, away: 'x' }, status: 'finished' }, { id: 'b' }] })
    expect(feed?.fixtures).toHaveLength(1)
    expect(feed?.fixtures[0].result).toBeNull()
    expect(feed?.sources).toEqual({ CL: 'ESPN' })
  })
})

const fx = (id: string, comp: string, kickoff: string, home: string, away: string, extra: Partial<Fixture> = {}): Fixture => ({ id, comp, kickoff, home, away, result: null, status: 'scheduled', ...extra })

describe('into the tip game', () => {
  let n = 0
  const newId = (p: string) => `${p}${++n}`
  const fixtures = [
    fx('espn:1', 'CL', '2026-12-15T20:00:00Z', 'Real Madrid', 'Bayern', { homeShort: 'RMA', homeColor: '#ffffff' }),
    fx('espn:2', 'BL1', '2026-12-19T14:30:00Z', 'Bayern', 'Dortmund'),
    fx('espn:3', 'EL', '2026-12-17T17:45:00Z', 'Rapid', 'Roma', { status: 'finished', result: { home: 1, away: 1 } }),
  ]

  it('lists the match days in Vienna time', () => {
    const late = fx('espn:4', 'PL', '2026-12-19T23:30:00Z', 'A', 'B')
    expect(fixtureDays([...fixtures, late])).toEqual([
      { date: '2026-12-15', label: 'Di 15.12.', count: 1 },
      { date: '2026-12-17', label: 'Do 17.12.', count: 1 },
      { date: '2026-12-19', label: 'Sa 19.12.', count: 1 },
      { date: '2026-12-20', label: 'So 20.12.', count: 1 },
    ])
  })

  it('groups by competition, international first', () => {
    expect(groupFixtures(fixtures).map((g) => g.key)).toEqual(['CL', 'EL', 'BL1'])
  })

  it('adds the chosen matches to a new day, with teams and competition', () => {
    const res = addFixtures(createTipGame('g', 0), { newDayName: 'Tipprunde 15.12.–21.12.' }, fixtures, 1, newId)
    expect(res.added).toBe(3)
    expect(res.newTeams).toEqual(['Real Madrid', 'Bayern', 'Dortmund', 'Rapid', 'Roma'])
    const day = res.game.days[0]
    expect(day.name).toBe('Tipprunde 15.12.–21.12.')
    expect(day.matches.map((m) => [m.date, m.time, m.competition, m.ext])).toEqual([
      ['2026-12-15', '21:00', 'Champions League', 'espn:1'],
      ['2026-12-17', '18:45', 'Europa League', 'espn:3'],
      ['2026-12-19', '15:30', 'Bundesliga', 'espn:2'],
    ])
    expect(day.matches[1].result).toEqual({ home: 1, away: 1 })
    const bayern = res.game.teams.find((t) => t.name === 'Bayern')!
    expect(bayern).not.toHaveProperty('league') // came in through the Champions League first
    expect(res.game.teams.find((t) => t.name === 'Dortmund')).toMatchObject({ league: 'Bundesliga', country: 'Deutschland' })
    expect(res.game.teams.find((t) => t.name === 'Real Madrid')).toMatchObject({ short: 'RMA' })
    // a second import skips them
    expect(addFixtures(res.game, { dayId: day.id }, fixtures, 2, newId).added).toBe(0)
  })

  it('fetches results only for matches without one', () => {
    const g = addFixtures(createTipGame('g', 0), { newDayName: 'R' }, fixtures, 1, newId).game
    expect(waitingForResult(g, Date.parse('2026-12-20T12:00:00')).map((m) => m.ext)).toEqual(['espn:1', 'espn:2'])
    const done = [
      { ...fixtures[0], status: 'finished' as const, result: { home: 2, away: 0 } },
      { ...fixtures[2], status: 'finished' as const, result: { home: 3, away: 0 } },
      // same teams and day from another source
      fx('of:BL1:x', 'BL1', '2026-12-19T14:30:00Z', 'bayern', 'Dortmund', { status: 'finished', result: { home: 4, away: 4 } }),
    ]
    const res = applyFixtureResults(g, done, 5)
    expect(res.count).toBe(2)
    expect(res.game.days[0].matches.map((m) => m.result)).toEqual([{ home: 2, away: 0 }, { home: 1, away: 1 }, { home: 4, away: 4 }])
  })
})

describe('results after the last feed', () => {
  const feed = (fetchedAt: string, result: { home: number; away: number } | null) => ({
    version: 1,
    fetchedAt,
    from: '2026-12-01T00:00:00Z',
    to: '2026-12-31T00:00:00Z',
    sources: { PL: 'ESPN' },
    fixtures: [{ id: 'espn:1', comp: 'PL', kickoff: '2026-12-13T19:45:00Z', home: 'Arsenal', away: 'Chelsea', result, status: result ? 'finished' : 'scheduled' }],
  })
  const from = Date.parse('2026-12-12T00:00:00Z')
  const to = Date.parse('2026-12-15T00:00:00Z')

  it('knows when the last waiting match should be over', () => {
    const m = (date: string, time: string) => ({ id: date + time, home: 'a', away: 'b', date, time, result: null }) as never
    const now = Date.parse('2026-12-13T23:00:00Z')
    // 20:45 in Vienna = 19:45 UTC, over at 22:00 UTC; the 23:30 match is not over yet
    expect(iso(resultsDueAt([m('2026-12-13', '20:45'), m('2026-12-13', '23:30')], now))).toBe('2026-12-13T22:00:00.000Z')
    expect(resultsDueAt([m('2026-12-13', '23:30')], now)).toBe(0)
  })

  it('asks the sources when the feed is older than the match end, else keeps the feed', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-14T06:00:00Z'), toFake: ['Date'] })
    const urls: string[] = []
    vi.stubGlobal('fetch', async (url: string) => {
      urls.push(url)
      if (url.endsWith('woche.json')) return new Response(JSON.stringify(feed('2026-12-13T20:25:00Z', null)))
      return new Response('nope', { status: 500 })
    })
    try {
      // fresh enough: the feed answers alone
      const a = await fetchFixtures(from, to, '/', 0)
      expect(a.fixtures).toHaveLength(1)
      expect(urls.some((u) => !u.endsWith('woche.json'))).toBe(false)
      // match over at 22:00, feed from 20:25: the sources are asked, and as they fail the feed still answers
      const b = await fetchFixtures(from, to, '/', Date.parse('2026-12-13T22:00:00Z'))
      expect(urls.some((u) => !u.endsWith('woche.json'))).toBe(true)
      expect(b.fixtures.map((f) => f.id)).toEqual(['espn:1'])
    } finally {
      vi.unstubAllGlobals()
      vi.useRealTimers()
    }
  })
})

describe('fetchStampText', () => {
  it('shows the fetch time on the clock in Vienna', () => {
    expect(fetchStampText('2026-12-20T20:03:00.000Z')).toBe('20.12.2026, 21:03 Uhr')
    expect(fetchStampText('2026-07-01T10:00:00.000Z')).toBe('01.07.2026, 12:00 Uhr')
  })
  it('is empty for a broken time', () => {
    expect(fetchStampText('')).toBe('')
  })
})
