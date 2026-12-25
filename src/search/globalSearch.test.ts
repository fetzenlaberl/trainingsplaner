import { describe, expect, it } from 'vitest'
import { fold, groupHits, scoreText, searchAll, type SearchData } from './globalSearch'

const data = {
  entries: [
    { id: 'e1', updatedAt: 1, tags: ['Pressing'], drill: { title: 'Rondo 4 gegen 2', description: 'Kurzpass im Quadrat', category: 'Technik', sections: undefined, info: { fieldSize: '' }, scenes: [] } },
    { id: 'e2', updatedAt: 2, drill: { title: 'Torschuss', description: 'Abschluss nach Rondo-Ballgewinn', category: 'Abschluss', sections: undefined, info: { fieldSize: '' }, scenes: [] } },
  ],
  sessions: [{ id: 's1', title: 'Dienstag', date: '2026-12-15', notes: 'Fokus Pressing', blocks: [{ title: 'Rondo', notes: '' }], updatedAt: 1 }],
  journal: [
    { id: 'j1', title: '', text: '# Übungsidee\nmehr **Pressing**', tags: [], deletedAt: null, updatedAt: 1 },
    { id: 'j2', title: 'weg', text: 'Pressing', tags: [], deletedAt: 5, updatedAt: 1 },
  ],
  teams: [{ id: 't1', name: 'U13', players: [{ id: 'p1', name: 'Jürgen Groß', number: '7', position: 'ZM' }] }],
  matches: [{ id: 'm1', teamId: 't1', opponent: 'FC Pressing', date: '2026-12-05', notes: '', updatedAt: 1 }],
  series: [{ id: 'r1', title: 'Pressing lernen', description: '', steps: [{ note: '' }] }],
} as unknown as SearchData

describe('search over everything', () => {
  it('ignores case and accents', () => {
    expect(fold('Übung Groß')).toBe('ubung gross')
    expect(scoreText(['rondo'], 'Rondo 4 gegen 2', '')).toBeGreaterThan(scoreText(['rondo'], 'Torschuss', 'nach Rondo')!)
    expect(scoreText(['rondo', 'pressing'], 'Torschuss', 'nach Rondo')).toBeNull()
  })

  it('finds players by their observations and shows the one that fits', () => {
    const observations = [{ id: 'a', date: '2026-12-01', text: 'Stark im Kopfball' }, { id: 'b', date: '2026-12-05', text: 'Sehr leise' }]
    const teams = [{ ...data.teams[0], players: [{ ...data.teams[0].players[0], profile: { strengths: '', weaknesses: '', goals: [], ratings: [], observations } }] }]
    expect(searchAll({ ...data, teams }, 'kopfball')).toMatchObject([{ kind: 'player', id: 'p1', subtitle: 'U13 · ZM · 📝 Stark im Kopfball' }])
    expect(searchAll({ ...data, teams }, 'jurgen')[0].subtitle).toBe('U13 · ZM')
  })

  it('finds drills, sessions, journal, players, matches and series; deleted journal entries not', () => {
    const hits = searchAll(data, 'pressing')
    expect(hits.map((h) => `${h.kind}:${h.id}`).sort()).toEqual(['drill:e1', 'journal:j1', 'match:m1', 'series:r1', 'session:s1'])
    expect(searchAll(data, 'rondo').map((h) => h.id).slice(0, 1)).toEqual(['e1'])
    expect(searchAll(data, 'jurgen')[0]).toMatchObject({ kind: 'player', teamId: 't1', title: '7 Jürgen Groß' })
    expect(searchAll(data, '  ')).toEqual([])
    expect(groupHits(searchAll(data, 'pressing')).map((g) => g.kind)).toEqual(['drill', 'session', 'match', 'journal', 'series'])
  })
})
