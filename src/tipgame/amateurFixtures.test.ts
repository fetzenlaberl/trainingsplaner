import { describe, expect, it } from 'vitest'
import { amateurFixtures, amateurFromData, fixturesFromSchedule, withLeague } from './amateurFixtures'
import { addFixtures, applyFixtureResults, localKickoff } from './fixtures'
import { parseSchedule } from './scheduleImport'
import { createTipGame } from './tipGame'

const TEXT = ['14. Runde', 'Sa 14.03.2027 15:00 SC Mautern - USC Grafenwörth', 'So 15.03.2027 16:00 SV Gföhl - FC Krems 2:1', 'SV Ohne Datum - FC Irgendwo'].join('\n')

describe('pasted amateur fixture lists', () => {
  const parsed = parseSchedule(TEXT, { teams: [], days: [] }, '2026-12-13', '1. Klasse Nordwest')
  const fixtures = fixturesFromSchedule(parsed, '1. Klasse Nordwest')

  it('turns the read matches with a date into fixtures of the league', () => {
    expect(fixtures).toHaveLength(2)
    expect(fixtures[0]).toMatchObject({ id: 'man:1. klasse nordwest:2027-03-14:sc mautern:usc grafenwörth', comp: '1. Klasse Nordwest', kickoff: '2027-03-14T14:00:00.000Z', result: null, status: 'scheduled' })
    expect(localKickoff(fixtures[0])).toEqual({ date: '2027-03-14', time: '15:00' })
    expect(fixtures[1]).toMatchObject({ result: { home: 2, away: 1 }, status: 'finished' })
  })

  it('replaces a league pasted again and keeps the others', () => {
    let leagues = withLeague([], '1. Klasse Nordwest', fixtures, 1)
    leagues = withLeague(leagues, 'Gebietsliga Nordwest', [], 2)
    leagues = withLeague(leagues, '1. klasse nordwest ', fixtures.slice(0, 1), 3)
    expect(leagues.map((l) => [l.name, l.fixtures.length])).toEqual([
      ['1. klasse nordwest', 1],
      ['Gebietsliga Nordwest', 0],
    ])
    expect(amateurFromData(JSON.parse(JSON.stringify(leagues)))).toHaveLength(2)
    expect(amateurFromData([{ name: 'X', fixtures: [{ id: 'espn:1', home: 'a', away: 'b', kickoff: '2027-01-01T00:00:00Z' }] }])[0].fixtures).toHaveLength(0)
  })

  it('picks the week and brings results from a list pasted again', () => {
    const leagues = withLeague([], '1. Klasse Nordwest', fixtures, 1)
    const week = amateurFixtures(leagues, Date.parse('2027-03-09T03:00:00Z'), Date.parse('2027-03-16T03:00:00Z'))
    expect(week).toHaveLength(2)
    const g = addFixtures(createTipGame('g', 0), { newDayName: 'R' }, week, 1, (p) => `${p}${Math.random()}`).game
    expect(g.days[0].matches.map((m) => m.competition)).toEqual(['1. Klasse Nordwest', '1. Klasse Nordwest'])
    const again = fixturesFromSchedule(parseSchedule(TEXT.replace('Grafenwörth', 'Grafenwörth 3:3'), { teams: [], days: [] }, '2026-12-13', ''), '1. Klasse Nordwest')
    const res = applyFixtureResults(g, again, 2)
    expect(res.count).toBe(1)
    expect(res.game.days[0].matches[0].result).toEqual({ home: 3, away: 3 })
  })
})
