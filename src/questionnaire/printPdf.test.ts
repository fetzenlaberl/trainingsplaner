import { describe, expect, it, vi } from 'vitest'

const saved: { blob: Blob; name: string }[] = []
vi.mock('../export/download', () => ({ downloadBlob: (blob: Blob, name: string) => void saved.push({ blob, name }) }))

import { agreementLines, exportAgreementPdf } from './agreementPdf'
import { exportBlankSheetPdf } from './blankSheetPdf'
import { clubFromData } from './club'
import { emptyAnswer, emptyData } from './questionnaire'
import { readTable } from './tableImport'

function form() {
  const f = emptyData()
  f.header = { ...f.header, club: 'SK Beispiel', team: 'Kampf', league: '2. Liga', lastMatch: 'gegen Melk' }
  f.settings.table = readTable('1. SK Beispiel 13 9 2 2 31:19 12 29\n2. ASK Ybbs 13 9 1 3 36:16 20 28')
  f.club = clubFromData({ mountain: { start: 14, min: 12, max: 9 }, principles: [{ code: 'P1', text: 'Hilf dem Ball' }], virtues: [{ name: 'Virtus', meaning: 'Mut' }] })
  f.answers = [
    {
      ...emptyAnswer('a', 0, 'Anna Muster'),
      values: ['Mut'],
      valueNotes: { Mut: 'Risiko gehen' },
      role: 'leader',
      aims: '10 Tore',
      captain: 'Ben',
      roommates: ['Ben', '', ''],
      commanders: ['Ben', 'Tom'],
      principleFocus: ['P1'],
      pitchOwn: { x: 0.5, y: 0.3, formation: '', slot: -1, fixed: true },
      pitchOpp: { x: 0, y: 0, formation: '4-3-3', slot: 2, fixed: true },
      initials: 'AM',
    },
  ]
  return f
}

describe('print pdfs', () => {
  it('prints the empty sheet', async () => {
    saved.length = 0
    await exportBlankSheetPdf(form())
    expect(new TextDecoder().decode((await saved[0].blob.arrayBuffer()).slice(0, 5))).toBe('%PDF-')
    expect(saved[0].name).toBe('Fragebogen-leer-SK-Beispiel.pdf')
  })

  it('prints the agreement of one or all players', async () => {
    saved.length = 0
    await exportAgreementPdf(form(), form().answers)
    expect(saved[0].name).toBe('Zielvereinbarung-Anna-Muster.pdf')
    await exportAgreementPdf(form(), [])
    expect(saved).toHaveLength(1)
  })

  it('keeps other children out of the agreement', () => {
    const f = form()
    const all = JSON.stringify(agreementLines(f, f.answers[0]))
    expect(all).toContain('Risiko gehen')
    expect(all).toContain('10 Tore')
    expect(all).toContain('P1 Hilf dem Ball')
    expect(all).toContain('Platz 14')
    expect(all).not.toMatch(/Ben|Tom|Kapitän|Zimmer|Kommando/)
  })
})
