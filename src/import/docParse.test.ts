import { strToU8, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { excelDate, linkFromShortcut, normalizeLink, parseCsv, parseDocx, parseText, parseXlsx } from './docParse'

const zip = (files: Record<string, string>) => zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])))

describe('parseDocx', () => {
  const xml = `<w:document><w:body>
    <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Training &amp; Plan</w:t></w:r></w:p>
    <w:p><w:r><w:t xml:space="preserve">Normal </w:t></w:r><w:r><w:rPr><w:b/></w:rPr><w:t>fett</w:t></w:r></w:p>
    <w:p><w:pPr><w:numPr><w:ilvl w:val="0"/></w:numPr></w:pPr><w:r><w:t>Punkt</w:t></w:r></w:p>
    <w:tbl><w:tr><w:tc><w:p><w:r><w:t>A</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>B</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
  </w:body></w:document>`
  it('reads headings, bold runs, lists and tables', () => {
    const { blocks } = parseDocx(zip({ 'word/document.xml': xml }))
    expect(blocks[0]).toMatchObject({ t: 'p', style: 'h1', runs: [{ text: 'Training & Plan' }] })
    expect(blocks[1]).toMatchObject({ t: 'p', style: 'p', runs: [{ text: 'Normal ' }, { text: 'fett', bold: true }] })
    expect(blocks[2]).toMatchObject({ style: 'li' })
    expect(blocks[3]).toEqual({ t: 'table', rows: [['A', 'B']], header: true })
  })
  it('rejects files that are not Word documents', () => {
    expect(() => parseDocx(strToU8('nichts'))).toThrow()
    expect(() => parseDocx(zip({ 'x.xml': '<a/>' }))).toThrow()
  })
})

describe('parseXlsx', () => {
  const files = {
    'xl/workbook.xml': '<workbook><sheets><sheet name="Kader" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/sharedStrings.xml': '<sst><si><t>Name</t></si><si><t>Datum</t></si><si><r><t>Max</t></r></si></sst>',
    'xl/styles.xml': '<styleSheet><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>',
    'xl/worksheets/sheet1.xml': `<worksheet><sheetData>
      <row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row>
      <row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2"><v>1.5</v></c><c r="C2" s="1"><v>46023</v></c></row>
    </sheetData></worksheet>`,
  }
  it('reads strings, numbers (German comma) and dates, keeps empty cells', () => {
    const [sheet] = parseXlsx(zip(files))
    expect(sheet.name).toBe('Kader')
    expect(sheet.rows).toEqual([['Name', '', 'Datum'], ['Max', '1,5', '01.01.2026']])
  })
})

describe('helpers', () => {
  it('converts Excel dates', () => {
    expect(excelDate(46023)).toBe('01.01.2026')
    expect(excelDate(46023.5)).toBe('01.01.2026 12:00')
  })
  it('guesses the CSV separator and respects quotes', () => {
    expect(parseCsv('a;b\n"x;y";2\n')).toEqual([['a', 'b'], ['x;y', '2']])
    expect(parseCsv('a,b\n1,"he said ""hi"""')).toEqual([['a', 'b'], ['1', 'he said "hi"']])
  })
  it('reads Markdown', () => {
    const { blocks } = parseText('# Titel\n- eins\nText **fett**')
    expect(blocks.map((b) => (b.t === 'p' ? b.style : 't'))).toEqual(['h1', 'li', 'p'])
  })
  it('normalizes links', () => {
    expect(normalizeLink('example.com/x')).toBe('https://example.com/x')
    expect(normalizeLink('kein link')).toBeNull()
    expect(normalizeLink('javascript:alert(1)')).toBeNull()
    expect(linkFromShortcut('[InternetShortcut]\r\nURL=https://a.at/b')).toBe('https://a.at/b')
  })
})
