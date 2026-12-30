import { describe, expect, it } from 'vitest'
import {
  allDone,
  checklistRows,
  createHomeProgram,
  currentPeriod,
  homeCounts,
  homeEntries,
  homeProgramFromData,
  homeShare,
  homeShareText,
  periodLabel,
  programPeriods,
  sortPrograms,
  WHOLE_PERIOD,
  withHomeStatus,
  withHomeRpe,
  withWeekly,
} from './homeProgram'
import { playerSeasonRows, seasonCsv } from './seasonStats'
import { participantCsv, participantTable } from './homeParticipants'
import { parseBackup, serializeBackup } from '../library/library'
import type { Team, TeamPlayer } from './team'

const pl = (id: string): TeamPlayer => ({ id, name: id, number: '', position: null, starter: true })
const teamOf = (...ids: string[]): Team => ({ id: 't1', name: 'U13', color: '#000', players: ids.map(pl), createdAt: 0, updatedAt: 0 })

const base = () => createHomeProgram('h1', 't1', '2026-12-09', 1)

describe('home programme', () => {
  it('starts with two weeks, recorded week by week, and lists the Mondays', () => {
    const p = base()
    expect(p).toMatchObject({ from: '2026-12-09', to: '2026-12-22', weekly: true, results: {} })
    expect(programPeriods(p)).toEqual(['2026-12-07', '2026-12-14', '2026-12-21'])
    expect(programPeriods({ ...p, weekly: false })).toEqual([WHOLE_PERIOD])
    expect(periodLabel('2026-12-07')).toBe('KW 50 · 7.12.')
    expect(currentPeriod(p, '2026-12-16')).toBe('2026-12-14')
    expect(currentPeriod(p, '2026-11-01')).toBe('2026-12-07')
  })

  it('sets, clears and fills statuses and counts them', () => {
    const team = teamOf('a', 'b', 'c')
    const [a, b, c] = team.players
    let p = withHomeStatus(base(), '2026-12-07', a.id, 'sick', 5)
    p = withHomeStatus(p, '2026-12-07', b.id, 'missed', 6)
    expect(homeCounts(p, '2026-12-07', team.players)).toEqual({ done: 0, missed: 1, sick: 1, own: 0, open: 1 })
    p = allDone(p, '2026-12-07', team, 7)
    expect(p.results['2026-12-07'][c.id]).toBe('done')
    expect(p.results['2026-12-07'][b.id]).toBe('missed')
    p = withHomeStatus(withHomeStatus(withHomeStatus(p, '2026-12-07', a.id, null, 8), '2026-12-07', b.id, null, 8), '2026-12-07', c.id, null, 8)
    expect(p.results).toEqual({})
  })

  it('works out the share: K and R are left out', () => {
    let p = withHomeStatus(base(), '2026-12-07', 'x', 'done', 1)
    p = withHomeStatus(p, '2026-12-14', 'x', 'own', 1)
    p = withHomeStatus(p, '2026-12-21', 'x', 'missed', 1)
    const entries = homeEntries([p])
    expect(entries).toHaveLength(3)
    const share = homeShare(entries, 'x')
    expect(share).toEqual({ recorded: 2, done: 1, missed: 1, sick: 0, own: 1, pct: 50, avgScore: null, avgRpe: null })
    expect(homeShareText(share)).toBe('50 % (1/2) · 1× R')
    expect(homeShareText({ pct: 100, done: 2, recorded: 2 })).toBe('100 % (2/2)')
    expect(homeShare(entries, 'nobody').pct).toBeNull()
    // Switching to the whole period drops the weekly results; whole-period entries count on the first day.
    const whole = withHomeStatus(withWeekly(p, false, 2), WHOLE_PERIOD, 'x', 'done', 3)
    expect(homeEntries([whole])).toEqual([{ playerId: 'x', date: '2026-12-09', status: 'done' }])
  })

  it('reads stored data defensively and sorts running programmes first', () => {
    expect(homeProgramFromData({ id: 'a' })).toBeNull()
    const read = homeProgramFromData({ ...base(), to: '2020-01-01', results: { '2026-12-07': { x: 'done', y: 'kaputt' }, foo: { x: 'done' } }, drillIds: ['d', 3] })
    expect(read).toMatchObject({ to: '2026-12-09', results: { '2026-12-07': { x: 'done' } }, drillIds: ['d'] })
    const old = { ...base(), id: 'old', from: '2026-10-01', to: '2026-10-14' }
    const later = { ...base(), id: 'later', from: '2027-01-05', to: '2027-01-18' }
    expect(sortPrograms([old, later, base()], '2026-12-11').map((p) => p.id)).toEqual(['h1', 'later', 'old'])
  })

  it('adds the share to the season rows, the CSV and the backup', () => {
    const team = teamOf('a')
    const id = team.players[0].id
    const p = withHomeStatus(withHomeStatus(base(), '2026-12-07', id, 'done', 1), '2026-12-14', id, 'missed', 1)
    const [row] = playerSeasonRows(team, [], [], homeEntries([p]))
    expect(row).toMatchObject({ homeRecorded: 2, homeDone: 1, homeMissed: 1, homePct: 50 })
    const csv = seasonCsv([row])
    expect(csv.split('\r\n')[0]).toContain('Heimprogramm %')
    expect(csv.split('\r\n')[1]).toContain(';2;1;1;50;')
    const back = parseBackup(serializeBackup({ entries: [], sessions: [], teams: [], days: [], homePrograms: [p] }))
    expect(back.homePrograms).toEqual([p])
    expect(parseBackup(serializeBackup({ entries: [], sessions: [], teams: [], days: [] })).homePrograms).toEqual([])
  })
})

describe('tick sheet', () => {
  it('has one row per week, Monday to Sunday, with the days outside the period greyed out', () => {
    const rows = checklistRows({ from: '2026-12-16', to: '2026-12-22' })
    expect(rows.map((r) => r.label)).toEqual(['KW 51', 'KW 52'])
    expect(rows[0].days.map((d) => d.date)).toEqual(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'])
    expect(rows[0].days.map((d) => d.inside)).toEqual([false, false, true, true, true, true, true])
    expect(rows[1].days.map((d) => d.inside)).toEqual([true, true, false, false, false, false, false])
    expect(checklistRows({ from: '2026-01-01', to: '2027-12-31' })).toHaveLength(26)
  })
})

describe('participant list', () => {
  it('has a row per player and a column per week, with share, totals and a CSV', () => {
    const team = { ...teamOf('a', 'b'), players: [{ ...pl('b'), number: '7', name: 'Ben' }, { ...pl('a'), number: '1', name: '=Anna' }] }
    let p = withHomeStatus(base(), '2026-12-07', 'a', 'done', 1)
    p = withHomeStatus(p, '2026-12-14', 'a', 'missed', 1)
    p = withHomeStatus(p, '2026-12-07', 'b', 'missed', 1)
    const table = participantTable(p, team)
    expect(table.labels).toEqual(['KW 50 · 7.12.', 'KW 51 · 14.12.', 'KW 52 · 21.12.'])
    expect(table.rows.map((r) => [r.number, r.statuses, r.share.pct])).toEqual([
      ['1', ['done', 'missed', null], 50],
      ['7', ['missed', null, null], 0],
    ])
    expect(table.totals[0]).toEqual({ done: 1, missed: 1, sick: 0, own: 0, open: 0 })
    const csv = participantCsv(table).split('\r\n')
    expect(csv[0]).toBe('﻿Nr.;Name;KW 50 · 7.12.;KW 51 · 14.12.;KW 52 · 21.12.;gemacht;nicht gemacht;K;R;eingetragen;Anteil %')
    expect(csv[1]).toBe("1;'=Anna;gemacht;nicht gemacht;;1;1;0;0;2;50")
    expect(csv[2]).toBe('7;Ben;nicht gemacht;;;0;1;0;0;1;0')
    expect(csv[4]).toBe(';gemacht;1;0;0')
  })
})

describe('Status K und R', () => {
  it('zählt K und R nicht gegen den Spieler', () => {
    const base = createHomeProgram('p', 't', '2026-12-28', 0)
    let p = { ...base, weekly: false }
    p = withHomeStatus(p, 'all', 'x', 'done', 1)
    p = withHomeStatus(p, 'all', 'y', 'sick', 1)
    p = withHomeStatus(p, 'all', 'z', 'own', 1)
    const entries = homeEntries([p])
    expect(homeShare(entries, 'x').pct).toBe(100)
    const y = homeShare(entries, 'y')
    expect([y.pct, y.recorded, y.sick]).toEqual([null, 0, 1])
    expect(homeShareText(y)).toBe('1× K')
    expect(homeShare(entries, 'z').own).toBe(1)
    const players = ['x', 'y', 'z'].map((id) => ({ id, name: id, number: '', position: null, starter: false }))
    expect(homeCounts(p, 'all', players)).toMatchObject({ done: 1, sick: 1, own: 1, open: 0 })
  })
  it('liest K und R aus Daten', () => {
    const p = homeProgramFromData({ id: 'p', teamId: 't', from: '2026-12-28', to: '2026-12-30', results: { all: { a: 'sick', b: 'own', c: 'nope' } } })
    expect(p?.results.all).toEqual({ a: 'sick', b: 'own' })
  })
})

describe('harmonised statuses and exertion', () => {
  it('reads old "partial" entries as done and keeps valid exertion values only', () => {
    const raw = { ...JSON.parse(JSON.stringify(base())), results: { '2026-12-07': { a: 'partial', b: 'own' } }, rpe: { '2026-12-07': { a: 7, b: 11, c: 0 } } }
    const p = homeProgramFromData(raw)!
    expect(p.results['2026-12-07']).toEqual({ a: 'done', b: 'own' })
    expect(p.rpe).toEqual({ '2026-12-07': { a: 7 } })
  })
  it('sets exertion and averages it in the share', () => {
    let p = withHomeStatus(base(), '2026-12-07', 'x', 'done', 1)
    p = withHomeRpe(p, '2026-12-07', 'x', 6, 2)
    p = withHomeStatus(p, '2026-12-14', 'x', 'done', 3)
    p = withHomeRpe(p, '2026-12-14', 'x', 8, 3)
    expect(homeShare(homeEntries([p]), 'x').avgRpe).toBe(7)
    expect(withHomeRpe(withHomeRpe(p, '2026-12-14', 'x', null, 4), '2026-12-07', 'x', null, 4).rpe).toBeUndefined()
  })
})
