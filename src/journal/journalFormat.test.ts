import { describe, expect, it } from 'vitest'
import { applyFormat, hasFormatting, parseInline, parseJournalText, plainText, toggleCheck } from './journalFormat'

describe('journal formatting', () => {
  it('reads bold and italic inside a line', () => {
    expect(parseInline('Das ist **wichtig** und *neu*.')).toEqual([
      { text: 'Das ist ', bold: false, italic: false },
      { text: 'wichtig', bold: true, italic: false },
      { text: ' und ', bold: false, italic: false },
      { text: 'neu', bold: false, italic: true },
      { text: '.', bold: false, italic: false },
    ])
    expect(parseInline('**fett *beides***')).toEqual([
      { text: 'fett ', bold: true, italic: false },
      { text: 'beides', bold: true, italic: true },
    ])
    expect(parseInline('3 * 4 = 12, a_b_c, **offen')).toEqual([{ text: '3 * 4 = 12, a_b_c, **offen', bold: false, italic: false }])
    expect(parseInline('_kursiv_')).toEqual([{ text: 'kursiv', bold: false, italic: true }])
  })

  it('reads headings, lists and checklists line by line', () => {
    const blocks = parseJournalText('# Plan\n## Woche\n- Passen\n1. Aufwärmen\n- [ ] Hütchen\n- [x] Bälle\n\nText')
    expect(blocks.map((b) => b.kind)).toEqual(['heading', 'heading', 'bullet', 'number', 'check', 'check', 'blank', 'paragraph'])
    expect(blocks[1]).toMatchObject({ level: 2 })
    expect(blocks[3]).toMatchObject({ number: 1 })
    expect(blocks[4]).toMatchObject({ checked: false, line: 4 })
    expect(blocks[5]).toMatchObject({ checked: true })
    expect(hasFormatting('nur Text\nund noch mehr')).toBe(false)
    expect(hasFormatting('mit **fett**')).toBe(true)
    expect(plainText('# Plan\n- [x] **Bälle**\n- Tor')).toBe('Plan\n☑ Bälle\n• Tor')
  })

  it('ticks checklist items', () => {
    expect(toggleCheck('- [ ] A\n- [x] B', 0)).toBe('- [x] A\n- [x] B')
    expect(toggleCheck('- [ ] A\n- [x] B', 1)).toBe('- [ ] A\n- [ ] B')
    expect(toggleCheck('Text', 0)).toBe('Text')
  })

  it('wraps the selection in bold or italic and takes it off again', () => {
    const t = 'Gutes Training heute'
    const bold = applyFormat(t, 6, 14, 'bold')
    expect(bold).toEqual({ text: 'Gutes **Training** heute', start: 8, end: 16 })
    expect(applyFormat(bold.text, bold.start, bold.end, 'bold')).toEqual({ text: t, start: 6, end: 14 })
    expect(applyFormat('', 0, 0, 'italic')).toEqual({ text: '*kursiv*', start: 1, end: 7 })
  })

  it('turns the selected lines into a list and back', () => {
    const t = 'Einleitung\nPassen\nSchießen'
    const list = applyFormat(t, 12, 20, 'bullet')
    expect(list.text).toBe('Einleitung\n- Passen\n- Schießen')
    expect(applyFormat(list.text, list.start, list.end, 'bullet').text).toBe(t)
    expect(applyFormat(t, 12, 20, 'number').text).toBe('Einleitung\n1. Passen\n2. Schießen')
    expect(applyFormat(t, 12, 20, 'check').text).toBe('Einleitung\n- [ ] Passen\n- [ ] Schießen')
    expect(applyFormat('- Passen', 0, 0, 'check').text).toBe('- [ ] Passen')
    expect(applyFormat(t, 0, 0, 'heading').text).toBe('# Einleitung\nPassen\nSchießen')
  })
})
