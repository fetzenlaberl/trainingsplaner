import { describe, expect, it } from 'vitest'
import { createMatch, matchFromData, type Match } from './match'
import { applyTouchline, parseTouchlineCsv, touchlinePreview, type TouchlineRow } from './touchlineImport'

const team = { id: 't', name: 'U13', color: '#fff', players: [], createdAt: 1, updatedAt: 1 }
const match: Match = {
  ...createMatch(team, 1),
  id: 'm',
  durationMin: 80,
  players: [
    { playerId: 'p10', name: 'Max', number: '10', role: 'starter' },
    { playerId: 'p7', name: 'Ali', number: '7', role: 'starter' },
  ],
}

// As the prototype writes it: every cell quoted, semicolons, BOM.
const q = (cells: string[]) => cells.map((c) => `"${c}"`).join(';')
const HEAD = ['id', 'minute', 'period', 'team', 'number', 'player', 'scope', 'type', 'result', 'shot_area', 'zone', 'field_x', 'field_y', 'note', 'timestamp']
const csv =
  '﻿' +
  [
    q(HEAD),
    q(['1', '5', '1', 'home', '10', 'Max', 'player', 'Pass', 'Positiv', '', 'Zentrum', '', '', '', 'x']),
    q(['2', '12', '1', 'home', '7', 'Ali', 'player', 'Torschuss', 'Neben Tor', 'Box', 'Zentrum', '', '', 'knapp', 'x']),
    q(['3', '20', '1', 'away', '9', 'Huber', 'player', 'Zweikampf', 'Negativ', '', 'Zentrum', '90', '25', '', 'x']),
    q(['4', '30', '1', 'home', '10', 'Max', 'player', 'Ballverlust', 'Negativ', '', 'Zentrum', '50,5', '10', '', 'x']),
    q(['5', '44', '2', 'home', '', '', 'team', 'Angriff', 'Abschlag', '', 'Links', '', '', '', 'x']),
    q(['6', '50', '2', 'away', '', '', 'team', 'Pressing', 'Überspielt', '', 'Zentrum', '', '', '', 'x']),
    q(['7', '55', '2', 'home', '23', 'Neu', 'player', 'Pass', 'Negativ', '', 'Zentrum', '', '', '', 'x']),
    q(['8', '60', '2', 'home', '10', 'Max', 'player', 'Fallrückzieher', 'Positiv', '', 'Zentrum', '', '', '', 'x']),
    q(['9', '70', 'ET', 'away', '', '', 'team', 'Spielverlagerung', 'Links → Rechts', '', 'Zentrum', '', '', '', 'x']),
    q(['10', '72', '2', 'home', '10', 'Max', 'player', 'Pass', 'Vielleicht', '', 'Zentrum', '', '', '', 'x']),
  ].join('\r\n')

function rows(): TouchlineRow[] {
  const r = parseTouchlineCsv(csv)
  if ('error' in r) throw new Error(r.error)
  return r.rows
}

describe('Touchline CSV', () => {
  it('reads the prototype file and refuses other files', () => {
    expect(rows()).toHaveLength(10)
    expect(rows()[1]).toMatchObject({ minute: '12', team: 'home', number: '7', type: 'Torschuss', result: 'Neben Tor', shotArea: 'Box' })
    expect(parseTouchlineCsv('Nr;Name\n1;Tom')).toEqual({ error: 'Keine Touchline-Ereignisdatei: Spalten fehlen (minute, team, type, result).' })
    expect(parseTouchlineCsv('minute;team;type;result')).toEqual({ error: 'Die Datei enthält keine Ereignisse.' })
  })

  it('maps actions, players by number, sides and halves', () => {
    const p = touchlinePreview(rows(), match, 'home', 1000)
    const t = p.tags
    expect(t).toHaveLength(8)
    expect(t[0]).toMatchObject({ side: 'own', playerId: 'p10', action: 'pass', result: 'plus', half: 1, minute: '5' })
    expect(t[1]).toMatchObject({ playerId: 'p7', action: 'shot', result: 'wide', note: 'knapp · Strafraum' })
    expect(t[2]).toMatchObject({ side: 'opponent', playerId: null, action: 'duel', result: 'minus' })
    expect(t[4]).toMatchObject({ side: 'own', playerId: null, action: 'attack', result: 'longBall', half: 2, note: 'über links' })
    expect(t[5]).toMatchObject({ side: 'opponent', action: 'press', result: 'beaten' })
    expect(t[6]).toMatchObject({ side: 'own', playerId: null, action: 'pass', result: 'minus' })
    expect(t[7]).toMatchObject({ side: 'opponent', action: 'switch', result: 'done', half: 3 })
    expect(p.unknownNumbers).toEqual(['23'])
    expect(p.skipped).toEqual([
      { reason: 'unbekannte Aktion „Fallrückzieher“', count: 1 },
      { reason: 'unbekanntes Ergebnis „Vielleicht“ bei Pass', count: 1 },
    ])
    expect(p).toMatchObject({ own: 5, opponent: 3, placed: 2 })
  })

  it('turns field percent into metres and the opponent around', () => {
    const t = touchlinePreview(rows(), match, 'home', 1000).tags
    expect(t[3]).toMatchObject({ x: 53, y: 6.8 })
    // The opponent at 90 % of the length is in front of our goal: turned by 180° (x 94.5 → 10.5, y 17 → 51).
    expect(t[2]).toMatchObject({ x: 10.5, y: 51 })
    // Seen as the away team, the same row is our own action.
    expect(touchlinePreview(rows(), match, 'away', 1000).tags[2]).toMatchObject({ side: 'own', x: 94.5, y: 17 })
  })

  it('adds the tags to the match and the match still loads', () => {
    const tags = touchlinePreview(rows(), match, 'home', 1000).tags
    const change = applyTouchline(match, tags)
    expect(change.tagMode).toBe('team')
    const loaded = matchFromData({ ...match, ...change })
    expect(loaded?.tags).toHaveLength(8)
    expect(applyTouchline({ tags: tags.slice(0, 1), tagMode: 'scouting' }, tags.slice(1, 2))).toEqual({ tags: tags.slice(0, 2) })
  })
})
