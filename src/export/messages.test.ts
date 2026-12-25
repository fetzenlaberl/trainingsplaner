import { describe, expect, it } from 'vitest'
import { matchMessage, recentAttendance, sessionMessage, shortDate, teamsMessage, whatsappUrl, homeProgramMessage } from './messages'
import { createSession } from '../sessions/session'
import { createMatch } from '../teams/match'

const team = { id: 'team', name: 'U13', color: '#fff', players: [], createdAt: 1, updatedAt: 1 }

describe('group messages', () => {
  it('writes weekday and day', () => {
    expect(shortDate('2026-12-12')).toBe('Sa 12.12.')
    expect(shortDate('')).toBe('')
  })

  it('writes the teams of a training with their bib colours', () => {
    const player = (id: string, name: string, number = '') => ({ id, name, number, position: null, starter: false })
    const players = [player('a', 'Lena', '7'), player('b', 'Tom'), player('c', '', '5'), player('d', 'Mia')]
    const split = { mode: 'random' as const, teams: [['b', 'a'], ['c']], out: ['d'] }
    const text = teamsMessage(split, players, '2026-12-12')
    expect(text).toContain('👥 Teams · Sa 12.12.\n\n🟡 Gelb (2): Tom, Lena\n\n🔵 Blau (1): ')
    expect(text).toContain('5')
    expect(text.endsWith('\n\nSetzt aus: Mia')).toBe(true)
    expect(teamsMessage({ ...split, out: [] }, players, '')).not.toContain('Setzt aus')
  })

  it('writes a match message with the squad, starters first', () => {
    const m = {
      ...createMatch(team, 1),
      date: '2026-12-12',
      time: '14:00',
      opponent: 'FC Beispiel',
      venue: 'away' as const,
      competition: 'Meisterschaft',
      place: 'Sportplatz Nord',
      meetTime: '12:45',
      meetPlace: 'Vereinsheim',
      players: [
        { playerId: 'b', name: 'Tom', number: '12', role: 'bench' as const },
        { playerId: 'a', name: 'Lena', number: '7', role: 'starter' as const },
        { playerId: 'c', name: '', number: '5', role: 'starter' as const },
      ],
    }
    expect(matchMessage(m, 'U13')).toBe(
      [
        '⚽ U13: Sa 12.12. · Auswärts gegen FC Beispiel',
        'Meisterschaft',
        'Treffpunkt 12:45 Uhr, Vereinsheim',
        'Anstoß 14:00 Uhr',
        '📍 Sportplatz Nord',
        '',
        'Dabei (3): Lena, 5, Tom',
      ].join('\n'),
    )
    // The Man of the Match only when asked for, never the marks.
    const rated = { ...m, ratings: { scale: 5 as const, motm: 'a', players: { a: { score: 5 } } } }
    expect(matchMessage(rated, 'U13')).toBe(matchMessage(m, 'U13'))
    expect(matchMessage(rated, 'U13', true).split('\n').slice(-2)).toEqual(['', '🏆 Man of the Match: Lena'])
    expect(matchMessage(m, 'U13', true)).toBe(matchMessage(m, 'U13'))
  })

  it('leaves out what is not given', () => {
    const m = { ...createMatch(team, 1), date: '', time: '', opponent: '', venue: 'home' as const, competition: '' }
    expect(matchMessage(m, '')).toBe('⚽ Heimspiel gegen Gegner offen')
  })

  it('writes a session message', () => {
    const s = { ...createSession(1, '2026-12-15'), title: 'Pressing', startTime: '18:00', team: 'U13', place: 'Platz 2', goal: 'Hoch anlaufen' }
    expect(sessionMessage(s)).toBe('🏃 U13 Training · Di 15.12., 18:00 Uhr\nThema: Pressing\n📍 Platz 2\nZiel: Hoch anlaufen')
    expect(sessionMessage({ ...createSession(1, '2026-12-15') })).toBe('🏃 Training · Di 15.12.')
  })

  it('counts training attendance of the last four weeks', () => {
    const a = (date: string, status: 'present' | 'absent' | 'excused') => ({ id: date, teamId: 't', date, statuses: { p: status }, updatedAt: 0 })
    const list = [a('2026-11-10', 'present'), a('2026-11-20', 'present'), a('2026-12-01', 'absent'), a('2026-12-08', 'present'), a('2026-12-20', 'present')]
    expect(recentAttendance(list, 'p', '2026-12-12')).toEqual({ present: 2, total: 3 })
    expect(recentAttendance(list, 'x', '2026-12-12')).toEqual({ present: 0, total: 0 })
  })
})

describe('WhatsApp link', () => {
  it('puts the whole text, encoded, into a wa.me link', () => {
    const url = whatsappUrl('Training Di 18:00\nTreffpunkt: Platz 2 & Kabine ⚽')
    expect(url.startsWith('https://wa.me/?text=')).toBe(true)
    expect(decodeURIComponent(url.slice('https://wa.me/?text='.length))).toBe('Training Di 18:00\nTreffpunkt: Platz 2 & Kabine ⚽')
    expect(url).not.toContain(' ')
    expect(url).not.toContain('&K')
  })
})

describe('home programme message', () => {
  it('lists title, period, text, drills and how to report back', () => {
    const text = homeProgramMessage({ title: 'Ballgefühl', description: '3× pro Woche', from: '2026-12-11', to: '2026-12-24', weekly: true }, ['Jonglieren', ''], 'U13')
    expect(text).toBe(
      '🏠 U13 – Ballgefühl\nZeitraum: Fr 11.12. – Do 24.12.\n\n3× pro Woche\n\nÜbungen:\n1. Jonglieren\n2. Übung ohne Titel\n\nBitte am Ende jeder Woche kurz Bescheid geben: ✓ gemacht, ½ teilweise oder ✗ nicht geschafft.',
    )
    const plain = homeProgramMessage({ title: ' ', description: '', from: '2026-12-11', to: '2026-12-24', weekly: false }, [], '')
    expect(plain).toBe('🏠 Heimprogramm\nZeitraum: Fr 11.12. – Do 24.12.\n\nBitte am Ende kurz Bescheid geben: ✓ gemacht, ½ teilweise oder ✗ nicht geschafft.')
  })
})
