import { describe, expect, it } from 'vitest'
import { hasFormatting, linesToText, parseInline, parseJournalText, plainText, spansToText, textToLines, toggleCheck } from './journalFormat'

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

  it('reads underline, highlight, hint boxes and dividers', () => {
    expect(parseInline('a ++unter++ ==gelb== =={g}**grün**==')).toEqual([
      { text: 'a ', bold: false, italic: false },
      { text: 'unter', bold: false, italic: false, underline: true },
      { text: ' ', bold: false, italic: false },
      { text: 'gelb', bold: false, italic: false, mark: 'y' },
      { text: ' ', bold: false, italic: false },
      { text: 'grün', bold: true, italic: false, mark: 'g' },
    ])
    expect(parseJournalText('> Hinweis\n---\nx').map((b) => b.kind)).toEqual(['quote', 'rule', 'paragraph'])
    expect(plainText('> Achtung ==hier==\n---')).toBe('› Achtung hier\n———')
    expect(hasFormatting('nur ++unter++')).toBe(true)
  })

  it('writes spans back with nested marks, spaces outside', () => {
    const roundTrip = (t: string) => spansToText(parseInline(t))
    for (const t of ['Das ist **wichtig** und *neu*.', '**fett *beides***', '==**x** y==', '=={r}++a++== b', '*a***b**', 'a ++b *c*++']) expect(roundTrip(t)).toBe(t)
    expect(spansToText([{ text: 'fett ', bold: true, italic: false }, { text: 'normal', bold: false, italic: false }])).toBe('**fett** normal')
    expect(spansToText([{ text: 'a', bold: true, italic: false }, { text: 'b', bold: true, italic: true }])).toBe('**a*b***')
    expect(parseInline(spansToText([{ text: 'a', bold: true, italic: false }, { text: 'b', bold: true, italic: true }]))).toEqual([
      { text: 'a', bold: true, italic: false },
      { text: 'b', bold: true, italic: true },
    ])
  })

  it('turns text into editor lines and back', () => {
    const t = '# Plan\n## Woche\n- Passen\n1. Aufwärmen\n2. Spiel\n- [x] **Bälle**\n\n> Hinweis\n---\nText'
    const lines = textToLines(t)
    expect(lines.map((l) => l.kind)).toEqual(['h1', 'h2', 'bullet', 'number', 'number', 'check', 'paragraph', 'quote', 'rule', 'paragraph'])
    expect(linesToText(lines)).toBe(t)
    // Numbers are counted again after editing.
    expect(linesToText([{ kind: 'number', spans: [] }, { kind: 'number', spans: [{ text: 'b', bold: false, italic: false }] }, { kind: 'paragraph', spans: [] }, { kind: 'number', spans: [] }])).toBe('1. \n2. b\n\n1. ')
  })
})
