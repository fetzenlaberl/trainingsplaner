import { describe, expect, it } from 'vitest'
import { createScout, scoutFromData } from './scout'
import { applyRow, newFromRow, parseTemplateCsv, playersToTemplateCsv } from './scoutTemplate'
import { careerLines, createStatLine, derive, formCompare, seasonGoals, statsFrom, sumValues, type ScoutStatLine } from './scoutStats'

const line = (id: string, scope: ScoutStatLine['scope'], label: string, competition: ScoutStatLine['competition'], values: ScoutStatLine['values']): ScoutStatLine => ({ ...createStatLine(id, scope, label), competition, values })

describe('Leistungsstatistik', () => {
  it('rechnet die Kennzahlen wie in der Vorlage (Seiter, Urbancok)', () => {
    expect(derive({ games: 262, goals: 173, minutes: 22264 })).toMatchObject({ goalsPerGame: 0.66, goalsPer90: 0.7, minutesPerGoal: 129, minutesPerGame: 85 })
    expect(derive({ games: 129, goals: 75, minutes: 11208 })).toMatchObject({ goalsPerGame: 0.58, goalsPer90: 0.6, minutesPerGoal: 149 })
  })

  it('unbekannt bleibt unbekannt, nicht 0', () => {
    expect(derive({})).toEqual({ goalsPerGame: null, goalsPer90: null, minutesPerGoal: null, minutesPerGame: null, appearanceRate: null })
    expect(derive({ games: 10 }).goalsPerGame).toBeNull()
    expect(derive({ games: 10, goals: 0, minutes: 900 })).toMatchObject({ goalsPerGame: 0, goalsPer90: 0, minutesPerGoal: null })
    expect(derive({ games: 20, teamGames: 25 }).appearanceRate).toBe(80)
    expect(sumValues([line('a', 'season', '25/26', 'league', { goals: 3 }), line('b', 'season', '25/26', 'cup', {})])).toEqual({ goals: 3 })
  })

  it('Pflichtspiele: Meisterschaft + Cup, ohne Freundschaftsspiele; Karriere aus Saisons, wenn nicht eingetragen', () => {
    const seasons = [line('a', 'season', '24/25', 'league', { goals: 10, games: 20 }), line('b', 'season', '24/25', 'friendly', { goals: 5, games: 8 }), line('c', 'season', '24/25', 'cup', { goals: 1, games: 2 })]
    expect(sumValues(careerLines(seasons))).toEqual({ goals: 11, games: 22 })
    expect(careerLines([...seasons, line('d', 'career', 'Karriere', 'mandatory', { goals: 100 })]).map((l) => l.id)).toEqual(['d'])
  })

  it('Formvergleich Karriere gegen laufende Saison und Tore je Saison', () => {
    const lines = [
      line('c', 'career', 'Karriere', 'mandatory', { goals: 173, minutes: 22264 }),
      line('a', 'season', '2025/26', 'league', { goals: 18, minutes: 2000 }),
      line('b', 'season', '2026/27', 'league', { goals: 3, minutes: 1200 }),
      line('f', 'season', '2026/27', 'friendly', { goals: 1 }),
    ]
    expect(formCompare(lines).map((f) => [f.key, f.goalsPer90])).toEqual([['career', 0.7], ['season', 0.23]])
    expect(seasonGoals(lines)).toEqual([{ label: '2025/26', goals: 18 }, { label: '2026/27', goals: 4 }])
  })

  it('prüft beim Laden', () => {
    const list = statsFrom([{ id: 'a', scope: 'season', competition: 'cup', label: 'x', kind: 'STAT', values: { goals: 2, games: -1, yellow: 1.5, quatsch: 4 } }, { id: 'b', scope: 'xx', competition: 'cup' }, { id: 'a', scope: 'career', competition: 'league' }])
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ kind: 'STAT', values: { goals: 2 } })
    expect(scoutFromData({ id: 'p', stats: [] })!.stats).toBeUndefined()
  })
})

describe('Statistik in Vorlage und Import', () => {
  it('liest die Karriere-Spalten und schreibt sie zurück', () => {
    const r = parseTemplateCsv('Name;Pflichtspiele Karriere;Pflichtspieltore Karriere;Pflichtspielminuten Karriere;Rote Karten Karriere\nKevin Seiter;262;173;22.264;2\n', [])
    expect(r.rows[0].problems).toEqual([])
    const p = newFromRow(r.rows[0].patch, 'a', 1)
    expect(p.stats).toHaveLength(1)
    expect(p.stats![0]).toMatchObject({ scope: 'career', competition: 'mandatory', values: { games: 262, goals: 173, minutes: 22264, red: 2 } })
    const back = parseTemplateCsv(playersToTemplateCsv([p]), [])
    expect(back.rows[0].patch).toMatchObject({ careerGames: 262, careerGoals: 173, careerMinutes: 22264, careerRed: 2 })
  })

  it('ergänzt bekannte Spieler nur dort, wo noch nichts steht', () => {
    const known = { ...createScout('a', 1), name: 'Max', stats: [line('s', 'career', 'Karriere', 'mandatory', { games: 100 })] }
    const patch = { careerGames: 120, careerGoals: 50 }
    const fill = applyRow(known, patch, 'fill', 5)
    expect(fill.stats![0].values).toEqual({ games: 100, goals: 50 })
    expect(applyRow(known, patch, 'overwrite', 5).stats![0].values).toEqual({ games: 120, goals: 50 })
    expect(applyRow(known, patch, 'skip', 5)).toBe(known)
  })

  it('meldet unlesbare Zahlen', () => {
    const r = parseTemplateCsv('Name;Pflichtspiele Karriere\nA;viele\n', [])
    expect(r.rows[0].problems[0]).toContain('ganze Zahl')
  })
})
