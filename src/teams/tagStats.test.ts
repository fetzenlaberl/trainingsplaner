import { describe, expect, it } from 'vitest'
import { createMatch, type Match } from './match'
import type { MatchTag } from './matchTagData'
import { safeCell, tagCsv } from './tagExport'
import {
  cellText,
  comparisonRows,
  filterTags,
  heatGrid,
  opponentPlayerRows,
  ownPlayerRows,
  summarize,
  tagPeriods,
  tagSegment,
} from './tagStats'
import { tagAction } from './tagActions'

const team = { id: 't', name: 'U13', color: '#fff', players: [], createdAt: 1, updatedAt: 1 }
let n = 0
const tag = (p: Partial<MatchTag>): MatchTag => ({
  id: `t${n++}`,
  side: 'own',
  playerId: 'p10',
  action: 'pass',
  result: 'plus',
  half: 1,
  minute: '10',
  createdAt: n,
  ...p,
})

function match(tags: MatchTag[]): Match {
  return {
    ...createMatch(team, 1),
    id: 'm',
    opponent: 'SV Nord',
    durationMin: 60,
    players: [
      { playerId: 'p10', name: 'Max', number: '10', role: 'starter' },
      { playerId: 'p7', name: 'Ali', number: '7', role: 'starter' },
      { playerId: 'p12', name: 'Kim', number: '12', role: 'bench' },
    ],
    tags,
  }
}

describe('periods', () => {
  it('splits the match into halves and 15-minute sections', () => {
    expect(tagPeriods({ durationMin: 70 }).map((p) => p.label)).toEqual([
      'Ganzes Spiel',
      '1. Halbzeit',
      '2. Halbzeit',
      '1.–15. Min.',
      '16.–30. Min.',
      '31.–45. Min.',
      '46.–60. Min.',
      '61.–70. Min.',
    ])
  })

  it('puts stoppage time into the section of its minute and late minutes into the last one', () => {
    expect(tagSegment({ minute: '15' }, 90)).toBe(0)
    expect(tagSegment({ minute: '16' }, 90)).toBe(1)
    expect(tagSegment({ minute: '45+3' }, 90)).toBe(2)
    expect(tagSegment({ minute: '90+4' }, 90)).toBe(5)
    expect(tagSegment({ minute: '' }, 90)).toBe(null)
  })

  it('filters by half (extra time with its half) and by section', () => {
    const tags = [tag({ half: 1, minute: '5' }), tag({ half: 2, minute: '40' }), tag({ half: 3, minute: '62' }), tag({ half: 4, minute: '70' })]
    expect(filterTags(tags, 'h1', { durationMin: 60 })).toHaveLength(2)
    expect(filterTags(tags, 'h2', { durationMin: 60 })).toHaveLength(2)
    expect(filterTags(tags, 's0', { durationMin: 60 })).toHaveLength(1)
    expect(filterTags(tags, 's3', { durationMin: 60 })).toHaveLength(2)
  })
})

describe('comparison', () => {
  it('counts results and rates only from tagged good and bad results', () => {
    const shot = tagAction('shot')!
    const s = summarize([tag({ action: 'shot', result: 'goal' }), tag({ action: 'shot', result: 'wide' }), tag({ action: 'shot', result: 'onTarget' })], shot)
    expect(s).toMatchObject({ total: 3, good: 2, bad: 1, rate: 67 })
    expect(summarize([], shot).rate).toBe(null)
    expect(summarize([tag({ action: 'attack', result: 'counter' })], tagAction('attack')!).rate).toBe(null)
  })

  it('compares own team and opponent with shot places and attack sides', () => {
    const rows = comparisonRows([
      tag({ action: 'shot', result: 'wide', x: 95, y: 34 }),
      tag({ action: 'shot', result: 'onTarget', x: 75, y: 34 }),
      tag({ action: 'shot', result: 'wide' }),
      tag({ side: 'opponent', playerId: null, action: 'shot', result: 'goal', x: 8, y: 34 }),
      tag({ side: 'opponent', playerId: null, action: 'attack', result: 'counter', x: 50, y: 60 }),
    ])
    const get = (key: string) => rows.find((r) => r.key === key)!
    expect(get('all')).toMatchObject({ own: 4 - 1, opponent: 2 })
    expect(get('shot')).toMatchObject({ own: 3, opponent: 1 })
    expect(get('shot-rate')).toMatchObject({ own: 33, opponent: 100 })
    expect(get('shot-box')).toMatchObject({ own: 1, opponent: 1 })
    expect(get('shot-outside')).toMatchObject({ own: 1, opponent: 0 })
    expect(get('shot-unknown')).toMatchObject({ own: 1, opponent: 0 })
    // The opponent attacks to the left: low y is their right.
    expect(get('attack-left')).toMatchObject({ opponent: 1 })
    expect(get('pass-rate')).toMatchObject({ own: null, opponent: null })
  })
})

describe('player tables', () => {
  it('lists players with tags or minutes, with per-90 values for the whole match', () => {
    const tags = [tag({}), tag({}), tag({ result: 'minus' }), tag({ playerId: 'p7', action: 'duel' }), tag({ side: 'opponent', playerId: null, action: 'duel' })]
    const rows = ownPlayerRows(match(tags), tags, true)
    expect(rows.map((r) => r.label)).toEqual(['7 Ali', '10 Max'])
    const max = rows[1]
    expect(max).toMatchObject({ minutes: 60, total: 3, per90: 4.5 })
    expect(cellText(max.actions.pass)).toBe('3 · 67 %')
    expect(cellText(max.actions.duel)).toBe('–')
    expect(ownPlayerRows(match(tags), tags, false)[1].per90).toBe(null)
  })

  it('lists opponent players with tags (scouting)', () => {
    const m = { ...match([]), opponentPlayers: [{ id: 'o9', number: '9', name: 'Huber' }, { id: 'o4', number: '4', name: '' }] }
    const tags = [tag({ side: 'opponent', playerId: 'o9', action: 'shot', result: 'onTarget' })]
    expect(opponentPlayerRows(m, tags).map((r) => [r.label, r.total])).toEqual([['9 Huber', 1]])
  })
})

describe('heat grid', () => {
  it('counts placed tags of the chosen side, player and action', () => {
    const tags = [tag({ x: 0, y: 0 }), tag({ x: 105, y: 68 }), tag({ x: 104, y: 67, action: 'duel' }), tag({}), tag({ side: 'opponent', playerId: null, x: 50, y: 30 })]
    const all = heatGrid(tags, { side: 'own', playerId: null, action: null })
    expect(all).toMatchObject({ placed: 3, unplaced: 1, max: 2 })
    expect(all.cells[0][0]).toBe(1)
    expect(all.cells[7][11]).toBe(2)
    expect(heatGrid(tags, { side: 'own', playerId: 'p10', action: 'duel' }).placed).toBe(1)
    expect(heatGrid(tags, { side: 'opponent', playerId: null, action: null }).placed).toBe(1)
  })
})

describe('csv', () => {
  it('protects cells against formulas and quotes separators', () => {
    expect(safeCell('=SUMME(A1)')).toBe("'=SUMME(A1)")
    expect(safeCell('-3')).toBe("'-3")
    expect(safeCell('@x')).toBe("'@x")
    expect(safeCell('a;b')).toBe('"a;b"')
    expect(safeCell('er sagte "gut"')).toBe('"er sagte ""gut"""')
    expect(safeCell(null)).toBe('')
  })

  it('writes tags, comparison and players', () => {
    const csv = tagCsv(match([tag({ action: 'shot', result: 'wide', x: 95.5, y: 30, note: '=HACK' })]), 'U13')
    expect(csv.startsWith('﻿')).toBe(true)
    expect(csv).toContain('1;10;Wir;10 Max;Schuss;;;daneben;95,5;30;Angriff zentral · Strafraum;;;;\'=HACK')
    expect(csv).toContain('Kennzahl;Wir;Gegner')
    expect(csv).toContain('10 Max;60;1;1,5;')
  })
})
