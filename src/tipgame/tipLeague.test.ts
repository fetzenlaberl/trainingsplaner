import { describe, expect, it } from 'vitest'
import { applySchedule, parseSchedule, SCHEDULE_TEMPLATE } from './scheduleImport'
import { competitions, createTipGame, leagueTable, tipGameFromData, type TipGame } from './tipGame'
import { leagueFromData, leagueFromGame, leaguesInGame, parseTeamList, teamFromLine, withLeagueTeams } from './tipLeague'

let n = 0
const id = (p: string) => `${p}${++n}`

describe('team lists', () => {
  it('reads names out of table lines', () => {
    expect(teamFromLine('1. SV Alpha 10 7 2 1 20:8 +12 23')).toBe('SV Alpha')
    expect(teamFromLine('12 1. FC Köln 10 2 2 6 9 : 20 -11 8')).toBe('1. FC Köln')
    expect(teamFromLine('TSG 1899 Hoffenheim')).toBe('TSG 1899 Hoffenheim')
  })

  it('reads CSV with header, plain lines and a pasted table', () => {
    const csv = parseTeamList('Mannschaft;Kürzel;Farbe;Land\nSV Alpha;SVA;#ff0000;Österreich\nFC Beta;;#00f;\nSV Alpha;;;')
    expect(csv.teams).toEqual([
      { name: 'SV Alpha', short: 'SVA', color: '#ff0000', country: 'Österreich' },
      { name: 'FC Beta', short: 'FB', color: '#0000ff' },
    ])
    expect(csv.unread).toEqual(['SV Alpha;;;'])
    const table = parseTeamList('Tabelle\nPl. Mannschaft Sp S U N Tore Pkt\n1 Union Gamma 3 3 0 0 9:1 9\n2 Neustadt 3 2 0 1 5:4 6')
    expect(table.teams.map((t) => t.name)).toEqual(['Union Gamma', 'Neustadt'])
  })

  it('cleans a league when loading', () => {
    const l = leagueFromData({ id: 'l', name: ' Bundesliga ', country: 'Deutschland', international: 'yes', teams: [{ name: 'A', color: 'red' }, { name: 'a' }, { name: '' }] })!
    expect([l.name, l.international, l.teams.map((t) => t.name), l.teams[0].short]).toEqual(['Bundesliga', false, ['A'], 'A'])
    expect(leagueFromData({ id: 'x', name: '' })).toBeNull()
  })
})

describe('leagues and competitions in a tip game', () => {
  const base = (): TipGame => ({ ...createTipGame('g', 1), teams: [{ id: 'a', name: 'SV Alpha', short: 'SVA', color: '#111111' }] })

  it('adds the teams of a league, known teams get the league', () => {
    const { game, added } = withLeagueTeams(base(), { name: 'Bundesliga', international: false, teams: [{ name: 'SV Alpha', short: 'SVA', color: '#111111' }, { name: 'FC Beta', short: 'FCB', color: '#222222', country: 'Deutschland' }] }, 5, id)
    expect(added).toBe(1)
    expect(game.teams.map((t) => [t.name, t.league, t.country ?? null])).toEqual([
      ['SV Alpha', 'Bundesliga', null],
      ['FC Beta', 'Bundesliga', 'Deutschland'],
    ])
    const intl = withLeagueTeams(base(), { name: 'Champions League', international: true, teams: [{ name: 'Real Ejemplo', short: 'REA', color: '#333333' }] }, 5, id).game
    expect(intl.teams[1].league).toBeUndefined()
    expect(leaguesInGame(game)).toEqual(['Bundesliga'])
    expect(leagueFromGame(game, 'Bundesliga', 'l1', 9).teams.map((t) => t.name)).toEqual(['SV Alpha', 'FC Beta'])
  })

  it('imports the prepared match day CSV with competitions; tables per competition', () => {
    const g0 = base()
    const parsed = parseSchedule(SCHEDULE_TEMPLATE.replace('﻿', '').replace('1;15.08.2027;15:30;SV Alpha;FC Beta;Bundesliga;', '1;15.08.2027;15:30;SV Alpha;FC Beta;Bundesliga;2:1'), g0, '2027-07-01')
    expect(parsed.unread).toEqual([])
    expect(parsed.days.map((d) => d.name)).toEqual(['1. Spieltag'])
    expect(parsed.days[0].matches.map((m) => [m.home, m.away, m.date, m.time, m.competition, m.result])).toEqual([
      ['SV Alpha', 'FC Beta', '2027-08-15', '15:30', 'Bundesliga', { home: 2, away: 1 }],
      ['Union Gamma', 'SC Delta', '2027-08-15', '18:00', 'Bundesliga', null],
      ['FC Beta', 'Real Ejemplo', '2027-08-17', '21:00', 'Champions League', null],
      ['Österreich', 'Italien', '2027-08-18', '20:45', 'Länderspiel', null],
    ])
    const g = applySchedule({ ...g0, league: 'Bundesliga' }, parsed, 2, id)
    // matches of the game's own league do not store it
    expect(g.days[0].matches.map((m) => m.competition ?? '')).toEqual(['', '', 'Champions League', 'Länderspiel'])
    expect(competitions(g)).toEqual(['Bundesliga', 'Champions League', 'Länderspiel'])
    const withResult = { ...g, days: [{ ...g.days[0], matches: g.days[0].matches.map((m, i) => (i === 2 ? { ...m, result: { home: 0, away: 3 } } : m)) }] }
    expect(leagueTable(withResult, 'all', 'Bundesliga').map((r) => r.teamId).length).toBe(4)
    expect(leagueTable(withResult, 'all', 'Champions League').map((r) => [withResult.teams.find((t) => t.id === r.teamId)!.name, r.points])).toEqual([
      ['Real Ejemplo', 3],
      ['FC Beta', 0],
    ])
    expect(leagueTable(withResult).find((r) => withResult.teams.find((t) => t.id === r.teamId)!.name === 'FC Beta')!.played).toBe(2)
    const back = tipGameFromData(JSON.parse(JSON.stringify(g)))!
    expect([back.league, back.days[0].matches[2].competition]).toEqual(['Bundesliga', 'Champions League'])
  })

  it('puts matches without a day into the shown day and gives a default competition', () => {
    const p = parseSchedule('SV Alpha - FC Beta\nUnion Gamma - SC Delta', base(), '2027-07-01', 'Pokal', '3. Spieltag')
    expect(p.days.map((d) => [d.name, d.matches.map((m) => m.competition)])).toEqual([['3. Spieltag', ['Pokal', 'Pokal']]])
  })
})
