import { describe, expect, it } from 'vitest'
import { blocksToText, descriptionBlocks, foldableParts, printLines } from './descriptionBlocks'
import { sectionsSummary } from './drillSections'

const sections = { organisation: '20 × 15 m', coaching: '- Kopf hoch\nOffene Stellung', harder: 'Zwei Kontakte' }

describe('description blocks', () => {
  it('orders info, introduction and filled sections; leaves out empty parts', () => {
    expect(descriptionBlocks('  Ziel: Spielaufbau  ', sections, '12 Spieler')).toEqual([
      { text: '12 Spieler' },
      { text: 'Ziel: Spielaufbau' },
      { heading: 'Organisation', text: '20 × 15 m' },
      { heading: 'Coaching-Punkte', bullets: ['Kopf hoch', 'Offene Stellung'] },
      { heading: 'Variationen', text: 'Schwerer: Zwei Kontakte' },
    ])
    expect(descriptionBlocks('', undefined)).toEqual([])
    expect(blocksToText(descriptionBlocks('', { coaching: 'A' }))).toBe('Coaching-Punkte:\n• A')
  })

  it('breaks blocks into printed lines with gaps, bold headings and indented bullet lines', () => {
    // Splits after 10 characters, like a narrow box.
    const split = (text: string, width: number) => text.match(new RegExp(`.{1,${width}}`, 'g')) ?? []
    const lines = printLines([{ text: 'Intro' }, { heading: 'Coaching-Punkte', bullets: ['Kopf hoch halten'] }], 2, split, 10, 4)
    expect(lines).toEqual([
      { text: 'Intro', bold: false, indent: 0, gap: 0 },
      { text: 'Coaching-Punkte', bold: true, indent: 0, gap: 2 },
      { text: '• Kopf h', bold: false, indent: 0, gap: 0 },
      { text: 'och ha', bold: false, indent: 4, gap: 0 },
      { text: 'lten', bold: false, indent: 4, gap: 0 },
    ])
  })

  it('summarises the sections for a library card', () => {
    expect(sectionsSummary(sections)).toBe('Organisation · 2 Coaching-Punkte · Variationen')
    expect(sectionsSummary({ coaching: 'A' })).toBe('1 Coaching-Punkt')
    expect(sectionsSummary(undefined)).toBe('')
  })
})

it('gives the filled parts to fold out during the training, without the coaching points', () => {
  const parts = foldableParts('  ', { organisation: 'Feld 20 × 20', coaching: 'Kopf hoch', harder: ' Zwei Kontakte\nZeitdruck ' })
  expect(parts).toEqual([
    { heading: 'Organisation', text: 'Feld 20 × 20' },
    { heading: 'Schwerer', text: 'Zwei Kontakte\nZeitdruck' },
  ])
  expect(foldableParts('Freier Text', undefined)).toEqual([{ heading: 'Beschreibung', text: 'Freier Text' }])
})
