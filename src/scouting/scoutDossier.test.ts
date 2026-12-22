import { describe, expect, it } from 'vitest'
import { createReport, createScout } from './scout'
import { buildDossierPdf, dossierDetails } from './scoutDossier'
import { createTrial } from './scoutTrial'

const player = () => ({
  ...createScout('p', 1),
  name: 'Max Muster',
  born: '2009-03-14',
  club: 'SV Nordtal',
  positions: ['ST' as const],
  level: 4,
  potential: 5,
  ratings: { passing: 4, firstTouch: 3, gameReading: 4, positioning: 5, speed: 5, strength: 3, drive: 4, teamwork: 5, pressing: 2 },
  strengths: ['Abschluss mit links', 'Tiefenläufe'],
  weaknesses: ['Kopfball'],
  contact: 'Herr X 0664 1234',
  reports: [{ ...createReport('r1', '2026-10-01', null), mark: 3, match: 'A – B' }, { ...createReport('r2', '2026-11-12', null), mark: 5, notes: 'Zwei Tore' }],
  trials: [{ ...createTrial('t', '2026-12-01'), decision: 'yes' as const, notes: 'Passt gut' }],
})

describe('scoutDossier', () => {
  it('keeps confidential data out unless asked', () => {
    const open = JSON.stringify(dossierDetails(player(), { confidential: false }))
    expect(open).not.toContain('0664')
    expect(JSON.stringify(dossierDetails(player(), { confidential: true }))).toContain('0664')
  })
  it('builds a pdf with and without data', async () => {
    const blob = await buildDossierPdf(player(), '2026-12-22', {}, { confidential: false })
    expect(blob.size).toBeGreaterThan(1500)
    expect((await buildDossierPdf(createScout('q', 1), '2026-12-22', {}, { confidential: true })).size).toBeGreaterThan(1000)
  })
})
