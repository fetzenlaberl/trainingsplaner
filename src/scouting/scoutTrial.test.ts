import { describe, expect, it } from 'vitest'
import { createScout, scoutFromData } from './scout'
import { buildTrialPdf } from './scoutSheets'
import { createTrial, trialAverage, trialsFrom } from './scoutTrial'

describe('scoutTrial', () => {
  it('validates stored trials', () => {
    const t = trialsFrom([{ id: 'a', date: '2026-12-01', marks: { technique: 4, game: 9, nope: 3 }, decision: 'yes', minutes: 90 }, { id: 'b', date: 'kaputt' }, { id: 'a', date: '2026-12-02' }])
    expect(t).toHaveLength(1)
    expect(t[0].marks).toEqual({ technique: 4 })
    expect(t[0].decision).toBe('yes')
  })
  it('averages the marks', () => {
    expect(trialAverage({ ...createTrial('a', '2026-12-01'), marks: { technique: 4, team: 5 } })).toBe(4.5)
    expect(trialAverage(createTrial('a', '2026-12-01'))).toBeNull()
  })
  it('keeps trials when loading a player', () => {
    expect(scoutFromData({ ...createScout('p', 1), trials: [createTrial('a', '2026-12-01')] })?.trials).toHaveLength(1)
  })
  it('builds the protocol pdf', async () => {
    const blob = await buildTrialPdf({ ...createScout('p', 1), name: 'Max Muster' }, { ...createTrial('a', '2026-12-01'), marks: { technique: 4 }, notes: 'Sehr beweglich' }, '2026-12-22')
    expect(blob.size).toBeGreaterThan(1000)
    expect((await buildTrialPdf(null, null, '2026-12-22')).size).toBeGreaterThan(1000)
  })
})

describe('observation sheet', () => {
  it('builds a pdf', async () => {
    const { buildObservationPdf } = await import('./scoutSheets')
    expect((await buildObservationPdf({ ...createScout('p', 1), name: 'Max' }, null, '2026-12-22')).size).toBeGreaterThan(1000)
    expect((await buildObservationPdf(null, null, '2026-12-22')).size).toBeGreaterThan(1000)
  })
})
