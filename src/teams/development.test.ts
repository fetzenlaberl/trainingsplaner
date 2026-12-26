import { describe, expect, it } from 'vitest'
import { daysBetween, developmentRows, sinceText, sortDevelopment, teamObservations } from './development'
import type { Team, TeamPlayer } from './team'

const player = (id: string, name: string, profile?: TeamPlayer['profile']): TeamPlayer => ({ id, name, number: id, position: null, starter: true, ...(profile ? { profile } : {}) })

const team: Team = {
  id: 't',
  name: 'U13',
  color: '#fff',
  createdAt: 1,
  updatedAt: 1,
  players: [
    player('1', 'Lena', {
      strengths: '',
      weaknesses: '',
      goals: [
        { id: 'a', text: 'a', due: '2026-11-01', doneAt: '' },
        { id: 'b', text: 'b', due: '', doneAt: '' },
        { id: 'c', text: 'c', due: '', doneAt: '2026-10-01' },
      ],
      ratings: [
        { id: 'r1', date: '2026-09-01', scores: { technique: 2 }, comment: '' },
        { id: 'r2', date: '2026-12-01', scores: { technique: 4, tactics: 3 }, comment: '' },
      ],
    }),
    player('2', 'Ali'),
    player('3', 'Tom', { strengths: '', weaknesses: '', goals: [], ratings: [{ id: 'r', date: '2026-09-15', scores: { attitude: 5 }, comment: '' }] }),
  ],
}

describe('development overview', () => {
  it('counts days, goals and finds who is due', () => {
    expect(daysBetween('2026-12-01', '2026-12-09')).toBe(8)
    const [lena, ali, tom] = developmentRows(team, '2026-12-09')
    expect(lena).toMatchObject({ daysSince: 8, stale: false, average: 3.5, openGoals: 2, overdueGoals: 1, reachedGoals: 1 })
    expect(ali).toMatchObject({ daysSince: null, stale: true, average: null, openGoals: 0 })
    expect(tom).toMatchObject({ daysSince: 85, stale: true, average: 5 })
  })

  it('shows the latest observation and lists those of the squad', () => {
    const noted = (list: [string, string][]) => ({ strengths: '', weaknesses: '', goals: [], ratings: [], observations: list.map(([date, text], i) => ({ id: `${i}`, date, text })) })
    const squad: Team = {
      ...team,
      players: [player('1', 'Lena', noted([['2026-12-01', 'Kopfball'], ['2026-08-01', 'Tempo']])), player('2', 'Ali'), player('3', 'Tom', noted([['2026-12-05', 'Laut'], ['2026-12-08', ' '], ['2026-05-01', 'Alt']]))],
    }
    const rows = developmentRows(squad, '2026-12-09')
    expect(rows.map((r) => [r.lastNote?.text, r.noteDays])).toEqual([['Kopfball', 8], [undefined, null], ['Laut', 4]])
    expect(sortDevelopment(rows, 'notes').map((r) => r.player.name)).toEqual(['Ali', 'Lena', 'Tom'])
    const texts = (playerId: string | null, range: 'month' | 'season' | 'all') => teamObservations(squad, { playerId, range }, '2026-12-09').map((x) => x.observation.text)
    expect(texts(null, 'month')).toEqual(['Laut', 'Kopfball'])
    expect(texts(null, 'season')).toEqual(['Laut', 'Kopfball', 'Tempo'])
    expect(texts(null, 'all')).toEqual(['Laut', 'Kopfball', 'Tempo', 'Alt'])
    expect(texts('1', 'all')).toEqual(['Kopfball', 'Tempo'])
  })

  it('shows the latest and the next talk', () => {
    const talked = (...dates: string[]) => ({ strengths: '', weaknesses: '', goals: [], ratings: [], talks: dates.map((date) => ({ id: date, date, people: [], discussed: '', agreed: '' })) })
    const rows = developmentRows({ ...team, players: [player('1', 'Lena', talked('2026-12-01', '2027-01-10')), player('2', 'Ali'), player('3', 'Tom', talked('2026-09-10'))] }, '2026-12-09')
    expect(rows.map((r) => [r.talkDays, r.nextTalk])).toEqual([[8, '2027-01-10'], [null, null], [90, null]])
    expect(sortDevelopment(rows, 'talks').map((r) => r.player.name)).toEqual(['Ali', 'Tom', 'Lena'])
  })

  it('sorts', () => {
    const rows = developmentRows(team, '2026-12-09')
    const names = (key: Parameters<typeof sortDevelopment>[1]) => sortDevelopment(rows, key).map((r) => r.player.name)
    expect(names('squad')).toEqual(['Lena', 'Ali', 'Tom'])
    expect(names('name')).toEqual(['Ali', 'Lena', 'Tom'])
    expect(names('due')).toEqual(['Ali', 'Tom', 'Lena'])
    expect(names('average')).toEqual(['Tom', 'Lena', 'Ali'])
    expect(names('goals')).toEqual(['Lena', 'Ali', 'Tom'])
  })

  it('writes the time since the last assessment', () => {
    expect(sinceText(null)).toBe('noch nie')
    expect(sinceText(0)).toBe('heute')
    expect(sinceText(1)).toBe('vor 1 Tag')
    expect(sinceText(30)).toBe('vor 30 Tagen')
  })
})
