import { describe, expect, it } from 'vitest'
import { calendarFile, foldLine, icsText, matchEvent, sessionEvent } from './calendar'
import { createSession, freeBlock } from '../sessions/session'
import { createMatch } from '../teams/match'

const NOW = new Date(Date.UTC(2026, 11, 10, 8, 30, 0))

describe('calendar file', () => {
  it('escapes text and folds long lines at 75 bytes', () => {
    expect(icsText('Ziel: Pressing, hoch; a\\b\nZeile 2')).toBe('Ziel: Pressing\\, hoch\\; a\\\\b\\nZeile 2')
    const folded = foldLine('DESCRIPTION:' + 'ä'.repeat(60))
    const parts = folded.split('\r\n')
    expect(parts.length).toBeGreaterThan(1)
    for (const p of parts) expect(new TextEncoder().encode(p).length).toBeLessThanOrEqual(75)
    expect(parts.slice(1).every((p) => p.startsWith(' '))).toBe(true)
    expect(parts.map((p, i) => (i ? p.slice(1) : p)).join('')).toBe('DESCRIPTION:' + 'ä'.repeat(60))
  })

  it('writes a timed session with its length', () => {
    const s = { ...createSession(1, '2026-12-14'), title: 'Pressing', startTime: '18:30', goal: 'Hoch pressen', blocks: [freeBlock('Lauf', 70), freeBlock('Pause', 20)] }
    const text = calendarFile([sessionEvent(s)], NOW)
    expect(text).toContain('BEGIN:VCALENDAR\r\nVERSION:2.0')
    expect(text).toContain('DTSTART:20261214T183000\r\n')
    expect(text).toContain('DTEND:20261214T200000\r\n')
    expect(text).toContain('SUMMARY:Pressing\r\n')
    expect(text).toContain('DESCRIPTION:Ziel: Hoch pressen\r\n')
    expect(text).toContain('DTSTAMP:20261210T083000Z')
    expect(text.endsWith('END:VEVENT\r\nEND:VCALENDAR\r\n')).toBe(true)
  })

  it('makes an all-day event without time and skips events without date', () => {
    const s = { ...createSession(1, '2026-12-31'), startTime: '' }
    const text = calendarFile([sessionEvent(s), sessionEvent(createSession(1, ''))], NOW)
    expect(text).toContain('DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101')
    expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(1)
    // Untitled sessions are named after their kind.
    expect(text).toContain('SUMMARY:Training')
  })

  it('writes a match with half-time break', () => {
    const m = { ...createMatch({ id: 'team', name: 'U13', color: '#fff', players: [], createdAt: 1, updatedAt: 1 }, 1), date: '2026-12-13', time: '14:00', opponent: 'FC Beispiel', venue: 'away' as const, competition: 'Meisterschaft', durationMin: 70 }
    const text = calendarFile([matchEvent(m, 'U13')], NOW)
    expect(text).toContain('SUMMARY:⚽ FC Beispiel – U13')
    expect(text).toContain('DTEND:20261213T152500')
    expect(text).toContain('DESCRIPTION:Meisterschaft · Auswärtsspiel')
  })
})
