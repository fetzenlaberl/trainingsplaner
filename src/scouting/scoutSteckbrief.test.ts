import { describe, expect, it } from 'vitest'
import { readSteckbriefe, steckbriefFromLines, isSteckbrief, positionsFromText } from './scoutSteckbrief'
import { newFromRow } from './scoutTemplate'
import kyselica from './fixtures/steckbrief-kyselica.txt?raw'
import hrivnak from './fixtures/steckbrief-hrivnak.txt?raw'

const fixture = (n: string) => (n.endsWith('kyselica') ? kyselica : hrivnak).split('\n')

describe('Steckbrief Beran', () => {
  const p = steckbriefFromLines(fixture('steckbrief-kyselica'))
  it('Stammdaten', () => {
    expect(p.cells).toMatchObject({ name: 'Tomas Beran', born: '2001', nationality: 'Slowakei', club: 'SV Musterbach', clubSince: '07.2026', league: '2. Klasse Musterland', positions: 'ST, RA' })
  })
  it('Statistik je Saison', () => {
    const s = p.stats
    expect(s.map((x) => x.label)).toContain('2023/24 Dolany (Liga nicht belegt)')
    const y = s.find((x) => x.label.startsWith('2023/24'))!
    expect(y.values).toEqual({ games: 30, goals: 3, minutes: 2562, yellow: 5, red: 1 })
    expect(s.find((x) => x.label.startsWith('2013 bis 2017'))!.values).toMatchObject({ games: 97, goals: 64, minutes: 5654 })
    expect(s.filter((x) => x.scope === 'season')).toHaveLength(10 + 1)
    expect(s.find((x) => x.label.startsWith('2026/27'))!.values).toEqual({ games: 15, goals: 5, minutes: 1319, yellow: 4 })
  })
  it('Stärken, Schwächen, Unsicheres', () => {
    expect(p.cells.strengths).toContain('Belastbar: 13 von 15 Einsätzen über 90 Minuten.')
    expect(p.cells.weaknesses).toContain('Ballverluste (2020 und 2022): Fehlpässe')
    expect(p.uncertain.join('\n')).toMatch(/Zuordnung/)
    expect(p.uncertain.join('\n')).toMatch(/Tiefenläufe/)
    expect(p.cells.notes).toMatch(/^Note 2/)
  })
})

describe('Steckbrief Hradil', () => {
  const p = steckbriefFromLines(fixture('steckbrief-hrivnak'))
  it('Stammdaten', () => {
    expect(p.cells).toMatchObject({ name: 'Lukas Hradil', born: '01.06.2004', nationality: 'Slowakei', club: 'MFK Horní Brod', league: 'III. liga Stred', positions: 'ST, ZM' })
    expect(p.cells.height).toBeUndefined()
  })
  it('Statistik mit anderer Spaltenfolge', () => {
    const s = p.stats.find((x) => x.label.startsWith('2024/25'))!
    expect(s.values).toEqual({ games: 23, minutes: 2070, goals: 4, yellow: 3 })
    expect(p.stats.find((x) => x.scope === 'career')!.values).toEqual({ games: 216, minutes: 13494, goals: 46, yellow: 7 })
    expect(p.uncertain.join('\n')).toMatch(/2022\/23/)
  })
  it('Notizen mit Kriterien', () => {
    expect(p.cells.notes).toMatch(/Kriterien: Sportliches Niveau: 2; Verfügbarkeit: 1; Torgefahr: 4; Erreichbarkeit: offen, eher günstig; Gesamt, vorläufig: 2/)
  })
})

describe('Vorschau-Zeilen', () => {
  it('beide Steckbriefe → zwei neue Spieler ohne Probleme', () => {
    const read = readSteckbriefe([fixture('steckbrief-kyselica'), fixture('steckbrief-hrivnak')], [])
    expect(read.error).toBeUndefined()
    expect(read.rows.map((r) => r.problems)).toEqual([[], []])
    const h = newFromRow(read.rows[0].patch, 'x', 1)
    expect(h).toMatchObject({ born: '2001', clubSince: '2026-07', status: 'interesting', positions: ['ST', 'RA'] })
  })
  it('erkennt Nicht-Steckbriefe und Positionen', () => {
    expect(isSteckbrief(['Spielplan', 'Runde 1'])).toBe(false)
    expect(positionsFromText('defensives Mittelfeld oder Innenverteidiger')).toEqual(['ZDM', 'IV'])
  })
})
