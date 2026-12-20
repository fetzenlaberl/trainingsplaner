import { describe, expect, it } from 'vitest'
import { createScout, scoutFromData, type ScoutPlayer } from './scout'
import { fitFrom, fitGrade, gradesFrom, SCENARIOS, suggestedGrade, transferGrade, transferRanking, weightsOf, type TransferWeights } from './scoutTransfer'

const p = (id: string, c: Partial<ScoutPlayer> = {}): ScoutPlayer => ({ ...createScout(id, 1), name: id, ...c })
const relegation = SCENARIOS[0].weights

describe('Transfernote', () => {
  it('rechnet das Beispiel der Vorlage: Note 2,27 bei 75 % Datenabdeckung', () => {
    const seiter = p('s', { transferGrades: { quality: 2, tactical: 2, form: 3, availability: 3, immediate: 2 } })
    expect(transferGrade(seiter, relegation)).toEqual({ grade: 2.27, coverage: 75, total: 100 })
  })

  it('Standardgewichte der Situationen ergeben je 100 %', () => {
    for (const s of SCENARIOS) expect(Object.values(s.weights).reduce((a, b) => a + b, 0)).toBe(100)
  })

  it('ohne Noten keine Note, nie schlecht durch fehlende Daten', () => {
    expect(transferGrade(p('a'), relegation)).toEqual({ grade: null, coverage: 0, total: 100 })
    const one = transferGrade(p('b', { transferGrades: { quality: 1 } }), relegation)
    expect(one).toMatchObject({ grade: 1, coverage: 20 })
  })

  it('Gewicht 0 nimmt ein Kriterium heraus, eigene Gewichte überschreiben den Standard', () => {
    const w: TransferWeights = { ...relegation, quality: 0 }
    expect(transferGrade(p('a', { transferGrades: { quality: 5, tactical: 1 } }), w).grade).toBe(1)
    expect(weightsOf('relegation', { relegation: { finance: 40 } }).finance).toBe(40)
    expect(weightsOf('relegation', {}).finance).toBe(5)
    expect(weightsOf('gibtsnicht', {}).quality).toBe(20)
  })

  it('Rangliste: bessere Note zuerst, bei gleicher Note die höhere Abdeckung', () => {
    const list = [p('c', { transferGrades: { quality: 3 } }), p('a', { transferGrades: { quality: 2 } }), p('b', { transferGrades: { quality: 2, tactical: 2 } }), p('n')]
    expect(transferRanking(list, relegation).map((r) => r.player.id)).toEqual(['b', 'a', 'c', 'n'])
  })

  it('schlägt Noten aus den vorhandenen Daten vor', () => {
    const x = p('a', { ratings: { passing: 5, firstTouch: 5, pressing: 1 }, fit: { vertical: 'excellent', pressing: 'critical' } })
    expect(suggestedGrade(x, 'quality')).toBe(Math.round(6 - 3))
    expect(suggestedGrade(x, 'defence')).toBe(5)
    expect(suggestedGrade(x, 'tactical')).toBe(3)
    expect(suggestedGrade(x, 'finance')).toBeNull()
    expect(suggestedGrade(p('b'), 'quality')).toBeNull()
  })
})

describe('Trainer-Fit', () => {
  it('Offen zählt nicht mit, Schnitt aus den gewählten Prinzipien', () => {
    expect(fitGrade(p('a'))).toBeNull()
    expect(fitGrade(p('a', { fit: { vertical: 'excellent', depth: 'good', pressing: 'critical' } }))).toBe(2.7)
  })

  it('prüft beim Laden: unbekannte Prinzipien/Stufen/Noten fallen weg, eigene Prinzipien bleiben', () => {
    expect(fitFrom({ vertical: 'good', 'c:Flanken': 'potential', quatsch: 'good', pressing: 'super', 'c:': 'good' })).toEqual({ vertical: 'good', 'c:Flanken': 'potential' })
    expect(gradesFrom({ quality: 2, form: 7, finance: 1.5, xx: 1 })).toEqual({ quality: 2 })
    const x = scoutFromData({ id: 'a', fit: { vertical: 'good' }, transferGrades: { quality: 3 } })!
    expect(x.fit).toEqual({ vertical: 'good' })
    expect(x.transferGrades).toEqual({ quality: 3 })
    expect(scoutFromData({ id: 'b' })!.fit).toBeUndefined()
  })
})
