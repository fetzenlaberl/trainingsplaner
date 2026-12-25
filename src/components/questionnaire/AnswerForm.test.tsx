import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { clubFromData } from '../../questionnaire/club'
import { emptyAnswer, emptyData } from '../../questionnaire/questionnaire'
import { readTable } from '../../questionnaire/tableImport'
import { AnswerForm } from './AnswerForm'

describe('AnswerForm', () => {
  it('shows all parts of the sheet in the wording of the original', () => {
    const form = emptyData()
    form.header = { ...form.header, club: 'SK Beispiel', league: '2. Liga', lastMatch: 'gegen Melk am 7. Juni' }
    form.settings.table = readTable('1. SK Beispiel 13 9 2 2 31:19 12 29\n2. ASK Ybbs 13 9 1 3 36:16 20 28')
    const html = renderToString(<AnswerForm form={form} answer={emptyAnswer('a', 0, 'Max Muster')} onChange={() => {}} />)
    for (const part of ['1. Unsere Motivation:', 'Nenne 3 Gründe:', '2.1 Welchen Tabellenplatz', '2.2 Welche Teams', '3. Unsere Werte', 'ICH SEHE MICH ALS', '4.3. Welcher', '5. Deine Ziele', 'Welcher Platz? Wie viele Punkte?', 'eigener Ballbesitz', 'Gegnerballbesitz', '5a. Dein Selbstbild', 'gegen Melk am 7. Juni', 'ASK Ybbs']) {
      expect(html).toContain(part)
    }
    expect(html).toContain('MM')
    expect(html).not.toContain('Unser Verein')
  })

  it('adds the club part when one is loaded', () => {
    const form = emptyData()
    form.club = clubFromData({ mountain: { start: 14, min: 12, max: 9 }, principles: [{ code: 'P1', text: 'Kurze Abstände' }], virtues: [{ name: 'Virtus', meaning: 'Mut' }] })
    const html = renderToString(<AnswerForm form={form} answer={emptyAnswer('a', 0, 'Max')} onChange={() => {}} />)
    expect(html).toContain('Unser Verein')
    expect(html).toContain('Kurze Abstände')
    expect(html).toContain('Platz 12')
    expect(html).toContain('Virtus')
  })
})
