import { describe, expect, it } from 'vitest'
import { createScout, scoutFromData } from './scout'
import { dealCosts, dealFrom, followUpDue, pipelineFrom, pipelineProgress } from './scoutDeal'
import { applyRow, newFromRow, parseTemplateCsv, playersToTemplateCsv } from './scoutTemplate'
import { DEFAULT_FILE_OPTIONS, parseScoutFile, scoutsToFile } from './scoutFile'

describe('Transferdaten und Kosten', () => {
  it('ohne Beträge keine Kosten, offene Beträge zählen als 0', () => {
    expect(dealCosts(undefined).halfSeason).toBeNull()
    expect(dealCosts({ trainingsPerWeek: 1 }).halfSeason).toBeNull()
    expect(dealCosts({ salary: 300 }).halfSeason).toBe(1500)
  })

  it('rechnet Halbserie, Saison, geplanten und tatsächlichen Einsatz', () => {
    // 1 Training/Woche × 15 Wochen + 13 Spiele = 28 Fahrten; Gehalt 300 × 5 + Fahrt 10 × 28 + Prämie 20 × 15 Punkte
    const c = dealCosts({ fee: 1000, salary: 300, travel: 10, trainingsPerWeek: 1, pointsBonus: 20, plannedPoints: 15, playedGames: 10 })
    expect(c.trips).toBe(28)
    expect(c.halfSeason).toBe(1000 + 1500 + 280 + 300)
    expect(c.season).toBe(1000 + 2 * (1500 + 280 + 300))
    expect(c.perPlannedGame).toBe(Math.round(3080 / 13))
    expect(c.perPlayedGame).toBe(308)
  })

  it('prüft beim Laden', () => {
    expect(dealFrom({ fee: -1, salary: 300.5, trainingsPerWeek: 99, eligibility: 'quatsch', winterPrep: 'yes', period: ' FJ 2027 ' })).toEqual({ winterPrep: 'yes', period: 'FJ 2027' })
    expect(dealFrom('x')).toBeNull()
    expect(scoutFromData({ id: 'a', deal: { fee: 500 } })!.deal).toEqual({ fee: 500 })
    expect(scoutFromData({ id: 'a' })!.deal).toBeUndefined()
  })
})

describe('Transferstatus (Pipeline)', () => {
  it('zählt erledigte Schritte und nennt den nächsten', () => {
    const p = pipelineFrom({ steps: { discovered: '2026-12-01', research: '', dossier: '2026-12-03', quatsch: '2026-01-01' }, outcome: 'onHold', followUp: { date: '2026-12-30', note: 'anrufen' } })!
    expect(p.steps).toEqual({ discovered: '2026-12-01', research: '', dossier: '2026-12-03' })
    expect(pipelineProgress(p)).toMatchObject({ done: 3, total: 11, next: { key: 'references' } })
    expect(followUpDue(p, '2026-12-30')).toBe(true)
    expect(followUpDue(p, '2026-12-29')).toBe(false)
    expect(pipelineProgress(undefined).next?.key).toBe('discovered')
    expect(pipelineFrom({ outcome: 'xx' })).toBeNull()
  })

  it('bleibt in „teilen“ nur mit vertraulich', () => {
    const p = { ...createScout('a', 1), name: 'Max', deal: { fee: 100 }, pipeline: { steps: { discovered: '2026-12-01' } } }
    const plain = parseScoutFile(scoutsToFile([p], DEFAULT_FILE_OPTIONS))[0]
    expect(plain.deal).toBeUndefined()
    expect(plain.pipeline).toBeUndefined()
    expect(parseScoutFile(scoutsToFile([p], { ...DEFAULT_FILE_OPTIONS, private: true }))[0].deal).toEqual({ fee: 100 })
  })
})

describe('Transferdaten in Vorlage und Import', () => {
  it('liest und schreibt die Transfer-Spalten', () => {
    const r = parseTemplateCsv('Name;Transferperiode;Vertragsdauer;Trainings pro Woche;Ablöse (€);Gehalt pro Monat (€);Fahrtkosten je Fahrt (€)\nKevin;FJ 2027;1 Jahr;Mind. 1×;1.500 €;300;12,50\n', [])
    expect(r.rows[0].problems).toEqual([])
    const p = newFromRow(r.rows[0].patch, 'a', 1)
    expect(p.deal).toEqual({ period: 'FJ 2027', contractLength: '1 Jahr', trainingsPerWeek: 1, fee: 1500, salary: 300, travel: 13 })
    expect(parseTemplateCsv(playersToTemplateCsv([p]), []).rows[0].patch).toMatchObject({ dealPeriod: 'FJ 2027', dealFee: 1500, dealSalary: 300 })
  })

  it('ergänzt nur leere Felder, meldet falsche Beträge', () => {
    const known = { ...createScout('a', 1), name: 'Max', deal: { salary: 200 } }
    expect(applyRow(known, { dealSalary: 400, dealFee: 50 }, 'fill', 5).deal).toEqual({ salary: 200, fee: 50 })
    expect(parseTemplateCsv('Name;Ablöse (€)\nA;viel\n', []).rows[0].problems[0]).toContain('Betrag')
  })
})
