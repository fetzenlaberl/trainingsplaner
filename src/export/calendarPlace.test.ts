import { describe, expect, it } from 'vitest'
import { calendarFile, matchEvent, sessionEvent } from './calendar'
import { createSession, sessionFromData, sessionMetaLine } from '../sessions/session'
import { createMatch, matchFromData, meetingText } from '../teams/match'

const team = { id: 'team', name: 'U13', color: '#fff', players: [], createdAt: 1, updatedAt: 1 }

describe('place and meeting point', () => {
  it('keeps the place of a session and shows it', () => {
    const s = { ...createSession(1, '2026-12-14'), team: 'U13', place: 'Platz 2' }
    expect(sessionFromData(JSON.parse(JSON.stringify(s)))?.place).toBe('Platz 2')
    expect(sessionFromData({ ...s, place: '   ' })).not.toHaveProperty('place')
    expect(sessionMetaLine(s)).toBe('14.12.2026 · U13 · Platz 2')
    expect(calendarFile([sessionEvent(s)])).toContain('LOCATION:Platz 2\r\n')
  })

  it('keeps place and meeting point of a match', () => {
    const m = { ...createMatch(team, 1), date: '2026-12-13', time: '14:00', place: 'Sportplatz Nord, Feld 1', meetTime: '12:45', meetPlace: 'Vereinsheim' }
    const read = matchFromData(JSON.parse(JSON.stringify(m)))
    expect(read).toMatchObject({ place: 'Sportplatz Nord, Feld 1', meetTime: '12:45', meetPlace: 'Vereinsheim' })
    expect(matchFromData({ ...m, meetTime: 'mittags' })).not.toHaveProperty('meetTime')
    expect(meetingText(m)).toBe('Treffpunkt 12:45 Uhr, Vereinsheim')
    expect(meetingText({ meetPlace: 'Bahnhof' })).toBe('Treffpunkt Bahnhof')
    expect(meetingText({})).toBe('')
    const text = calendarFile([matchEvent(m, 'U13')])
    expect(text).toContain('LOCATION:Sportplatz Nord\\, Feld 1\r\n')
    expect(text).toContain('\\nTreffpunkt 12:45 Uhr\\, Vereinsheim')
  })
})
