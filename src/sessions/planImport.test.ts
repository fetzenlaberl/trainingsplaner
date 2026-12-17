import { strToU8, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import type { PdfTextItem } from '../teams/matchReport'
import {
  classifyTitle,
  entriesFromCells,
  entriesFromIcs,
  entriesFromPdf,
  entriesFromText,
  extractTime,
  guessYear,
  normalizeClock,
  parseDayPrefix,
  parseMonthHeader,
  prepareRows,
  applyImport,
  staleSessions,
  rowsToSessions,
} from './planImport'
import { createSession } from './session'
import { templateRows, templateXlsx } from './planTemplate'
import { readXlsx, serialToText, type SheetCell } from './xlsx'

const TODAY = '2026-11-29'

describe('pieces', () => {
  it('reads month headers with and without year', () => {
    expect(parseMonthHeader('MÄRZ 2027')).toEqual({ month: 3, year: 2027 })
    expect(parseMonthHeader('Jänner')).toEqual({ month: 1, year: null })
    expect(parseMonthHeader('Mai Training')).toBeNull()
    expect(guessYear(3, TODAY)).toBe(2027)
    expect(guessYear(10, TODAY)).toBe(2026)
  })

  it('reads day prefixes but not a bare number', () => {
    expect(parseDayPrefix('Sa 20. 15:00 Heim – Gast')).toMatchObject({ weekday: 5, day: 20, month: null, rest: '15:00 Heim – Gast' })
    expect(parseDayPrefix('Samstag, 20.03.2027 Spiel')).toMatchObject({ day: 20, month: 3, year: 2027, rest: 'Spiel' })
    expect(parseDayPrefix('Sa 20. 1. Runde')).toMatchObject({ day: 20, month: null, rest: '1. Runde' })
    expect(parseDayPrefix('1. Runde')).toBeNull()
    expect(parseDayPrefix('Sommerfest 12.')).toBeNull()
  })

  it('finds times', () => {
    expect(extractTime('14:00/16:00 FCH – Ostheim')).toMatchObject({ time: '14:00', raw: '14:00/16:00' })
    expect(extractTime('ab 14:00 Faschingsumzug').time).toBe('14:00')
    expect(extractTime('Training 19.30 Uhr').time).toBe('19:30')
    expect(extractTime('1. Runde 20.03').time).toBe('')
    expect(normalizeClock('9:5')).toBe('09:05')
    expect(normalizeClock('25:00')).toBe('')
  })

  it('classifies titles', () => {
    expect(classifyTitle('Mannschaftstraining')).toBe('training')
    expect(classifyTitle('Abschlusstraining · locker')).toBe('training')
    expect(classifyTitle('Nordheim – FCH')).toBe('match')
    expect(classifyTitle('1. Runde (Termin offen)')).toBe('match')
    expect(classifyTitle('Testspiel offen (Energieferien)')).toBe('match')
    expect(classifyTitle('Videoanalyse Spielnachbesprechung')).toBe('review')
    expect(classifyTitle('Taktiktraining')).toBe('tactics')
    expect(classifyTitle('A + Kraft · W2')).toBe('other')
  })
})

describe('Excel calendar sheet', () => {
  const options = {
    start: '2027-03',
    months: 4,
    trainingDays: [1, 3],
    trainingTime: '19:00',
    extra: { '2027-03-20': '1. Runde (Termin offen: Sa oder So)' },
  }

  it('reads its own template back', () => {
    const sheets = readXlsx(templateXlsx(options))
    expect(sheets).toHaveLength(1)
    const entries = entriesFromCells(sheets[0].cells, TODAY)
    const trainings = entries.filter((e) => e.kind === 'training')
    // Tuesdays and Thursdays from March to June 2027
    expect(trainings).toHaveLength(35)
    expect(trainings.every((e) => e.startTime === '19:00' && e.title === 'Training')).toBe(true)
    expect(trainings[0].date).toBe('2027-03-02')
    expect(trainings[trainings.length - 1].date).toBe('2027-06-29')
    expect(entries.find((e) => e.date === '2027-03-20')).toMatchObject({
      kind: 'match',
      title: '1. Runde (Termin offen: Sa oder So)',
    })
    expect(entries).toHaveLength(36)
  })

  it('puts the month header row right above day 1', () => {
    const rows = templateRows(options)
    expect(rows[2].map((c) => c?.text)).toEqual(['MÄRZ 2027', 'APRIL 2027', 'MAI 2027', 'JUNI 2027'])
    expect(rows[3][0]?.text).toBe('Mo 01.')
    expect(rows[33][1]).toBeNull() // there is no 31 April
  })

  it('uses the row when a cell was overwritten without the date', () => {
    const cells: SheetCell[] = [
      { row: 2, col: 0, text: 'MÄRZ 2027' },
      { row: 2, col: 1, text: 'APRIL' },
      { row: 22, col: 0, text: '1. Runde Heimstadt – Gastdorf 15:00' },
      { row: 4, col: 1, text: 'Fr 02. 19:00 Testspiel' },
      { row: 5, col: 1, text: '–' },
    ]
    const entries = entriesFromCells(cells, TODAY)
    expect(entries).toEqual([
      expect.objectContaining({ date: '2027-03-20', startTime: '15:00', kind: 'match', title: '1. Runde Heimstadt – Gastdorf' }),
      expect.objectContaining({ date: '2027-04-02', startTime: '19:00', kind: 'match', title: 'Testspiel' }),
    ])
  })

  it('joins a day column and a text column of the same month', () => {
    const cells: SheetCell[] = [
      { row: 0, col: 0, text: 'Mai 2027' },
      { row: 1, col: 0, text: 'Di 04.' },
      { row: 1, col: 1, text: 'Training' },
      { row: 2, col: 0, text: 'Mi 05.' },
    ]
    expect(entriesFromCells(cells, TODAY)).toEqual([expect.objectContaining({ date: '2027-05-04', title: 'Training' })])
  })

  it('warns about a weekday that does not fit', () => {
    const cells: SheetCell[] = [
      { row: 0, col: 0, text: 'MÄRZ 2027' },
      { row: 1, col: 0, text: 'So 20. Spiel' },
    ]
    expect(entriesFromCells(cells, TODAY)[0].warning).toContain('passt nicht')
  })

  it('reads dates and times stored as numbers', () => {
    expect(serialToText(46466, 'date')).toBe('20.03.2027')
    expect(serialToText(0.8125, 'time')).toBe('19:30')
    const xml = (body: string) => `<?xml version="1.0"?>${body}`
    const file = zipSync({
      'xl/workbook.xml': strToU8(xml('<workbook><sheets><sheet name="Spielplan" sheetId="1" r:id="rId1"/></sheets></workbook>')),
      'xl/_rels/workbook.xml.rels': strToU8(
        xml('<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>'),
      ),
      'xl/styles.xml': strToU8(
        xml(
          '<styleSheet><numFmts><numFmt numFmtId="164" formatCode="hh:mm"/></numFmts><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="164"/></cellXfs></styleSheet>',
        ),
      ),
      'xl/sharedStrings.xml': strToU8(xml('<sst><si><t>Datum</t></si><si><t>Zeit</t></si><si><r><t>Heim</t></r></si><si><t>Gast</t></si><si><t>Heimstadt</t></si><si><t>Gastdorf &amp; Co</t></si></sst>')),
      'xl/worksheets/sheet1.xml': strToU8(
        xml(
          '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>3</v></c></row>' +
            '<row r="2"><c r="A2" s="1"><v>46466</v></c><c r="B2" s="2"><v>0.8125</v></c><c r="C2" t="s"><v>4</v></c><c r="D2" t="s"><v>5</v></c></row></sheetData></worksheet>',
        ),
      ),
    })
    const sheets = readXlsx(file)
    expect(sheets[0].name).toBe('Spielplan')
    expect(entriesFromCells(sheets[0].cells, TODAY)).toEqual([
      expect.objectContaining({ date: '2027-03-20', startTime: '19:30', kind: 'match', title: 'Heimstadt – Gastdorf & Co' }),
    ])
  })

  it('explains broken files', () => {
    expect(() => readXlsx(new Uint8Array([1, 2, 3]))).toThrow(/xlsx/)
  })
})

describe('lists and calendar files', () => {
  it('reads a fixture list with header row', () => {
    const csv = 'Runde;Datum;Anstoß;Heim;Gast;Spielort\n1;Sa 20.03.2027;15:00;Heimstadt;Gastdorf;Sportplatz Heimstadt\n2;27.03.;16:00;Ostheim;Heimstadt;\n'
    const entries = entriesFromText(csv, TODAY, true)
    expect(entries).toEqual([
      expect.objectContaining({
        date: '2027-03-20',
        startTime: '15:00',
        kind: 'match',
        title: '1. Runde: Heimstadt – Gastdorf',
        notes: 'Ort: Sportplatz Heimstadt',
      }),
      expect.objectContaining({ date: '2027-03-27', startTime: '16:00', title: '2. Runde: Ostheim – Heimstadt' }),
    ])
  })

  it('reads pasted lines with a date in each line', () => {
    const text = 'Spielplan Frühjahr\nSa 20.03.2027 15:00 Heimstadt : Gastdorf\nSo 28.03. 10:30 Ostheim – Heimstadt\nDi 23.03. Training'
    expect(entriesFromText(text, TODAY).map((e) => [e.date, e.startTime, e.kind, e.title])).toEqual([
      ['2027-03-20', '15:00', 'match', 'Heimstadt : Gastdorf'],
      ['2027-03-23', '', 'training', 'Training'],
      ['2027-03-28', '10:30', 'match', 'Ostheim – Heimstadt'],
    ])
  })

  it('reads a calendar pasted from Excel (tabs)', () => {
    const text = 'MÄRZ 2027\tAPRIL 2027\nMo 01.\tDo 01. Training\nDi 02. Training\tFr 02.'
    expect(entriesFromText(text, TODAY).map((e) => e.date)).toEqual(['2027-03-02', '2027-04-01'])
  })

  it('reads calendar files', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'DTSTART;TZID=Europe/Vienna:20270320T150000',
      'SUMMARY:1. Runde: Heimstadt – Gastdorf',
      'LOCATION:Sportplatz Heimstadt\\, Platz 1',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'DTSTART;VALUE=DATE:20270323',
      'SUMMARY:Training mit langem',
      '  Titel',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n')
    expect(entriesFromIcs(ics)).toEqual([
      expect.objectContaining({ date: '2027-03-20', startTime: '15:00', kind: 'match', notes: 'Ort: Sportplatz Heimstadt, Platz 1' }),
      expect.objectContaining({ date: '2027-03-23', startTime: '', kind: 'training', title: 'Training mit langem Titel' }),
    ])
    expect(entriesFromText(ics, TODAY)).toHaveLength(2)
  })
})

describe('PDF calendar sheet', () => {
  const item = (str: string, x: number, y: number): PdfTextItem => ({ str, x, y, width: str.length * 4, height: 8 })

  it('reads month columns, continued lines and free days', () => {
    const page = [
      item('Wintervorbereitung 2026/27', 30, 560),
      item('DEZEMBER 2026', 30, 520),
      item('JÄNNER 2027', 340, 520),
      item('FEBRUAR 2027', 650, 520),
      item('HEIMPROGRAMM | 4 Wochen', 30, 500),
      item('Fr 01.', 340, 500),
      item('Neujahr · frei', 365, 500),
      item('Mo 01.', 650, 500),
      item('Mannschaftstraining', 675, 500),
      item('Mo 28.', 30, 300),
      item('A + Kraft · W1', 55, 300),
      item('Fr 29.', 340, 300),
      item('20:00 Nordheim – FCH', 365, 300),
      item('Kunstrasen Süd', 340, 291),
      item('Sa 30.', 340, 277),
      item('–', 365, 277),
      item('Sa 06.', 650, 300),
      item('14:00/16:00 FCH – Westdorf', 675, 300),
      item('Grau: Heimprogramm | Violett: Mannschaftstraining', 30, 240),
    ]
    const entries = entriesFromPdf([page], TODAY)
    expect(entries.map((e) => [e.date, e.startTime, e.kind, e.title, e.suggested])).toEqual([
      ['2026-12-28', '', 'other', 'A + Kraft · W1', true],
      ['2027-01-01', '', 'other', 'Neujahr · frei', false],
      ['2027-01-29', '20:00', 'match', 'Nordheim – FCH', true],
      ['2027-02-01', '', 'training', 'Mannschaftstraining', true],
      ['2027-02-06', '14:00', 'match', 'FCH – Westdorf', true],
    ])
    expect(entries[2].notes).toBe('Kunstrasen Süd')
    expect(entries[4].notes).toBe('Uhrzeit laut Plan: 14:00/16:00')
  })
})

describe('taking the rows', () => {
  it('unticks existing sessions and sets the training time and team', () => {
    const existing = { ...createSession(1, '2027-03-02'), title: 'Training' }
    const entries = entriesFromText('MÄRZ 2027\nMo 01.\nDi 02. Training\nMi 03.\nDo 04. Training 18:30\nFr 05. Feiertag', TODAY)
    const rows = prepareRows(entries, [existing])
    expect(rows.map((r) => [r.date, r.take, r.duplicate])).toEqual([
      ['2027-03-02', false, true],
      ['2027-03-04', true, false],
      ['2027-03-05', false, false],
    ])
    rows[0].take = true
    const sessions = rowsToSessions(rows, { trainingTime: '19:00', team: ' Kampfmannschaft ' }, 5)
    expect(sessions.map((s) => [s.date, s.startTime, s.kind, s.team])).toEqual([
      ['2027-03-02', '19:00', 'training', 'Kampfmannschaft'],
      ['2027-03-04', '18:30', 'training', 'Kampfmannschaft'],
    ])
    expect(new Set(sessions.map((s) => s.id)).size).toBe(2)
  })
})

describe('updating with a new import', () => {
  const block = { id: 'b1', drillId: null, title: 'Rondo', durationMin: 20, notes: '' }
  const training = { ...createSession(1, '2027-03-02'), id: 'tr', title: 'Training', startTime: '19:00', blocks: [block], goal: 'Pressing' }
  const renamed = { ...createSession(1, '2027-03-04'), id: 'old', title: 'Training alt' }
  const gone = { ...createSession(1, '2027-03-03'), id: 'gone', title: 'Training' }
  const planned = { ...createSession(1, '2027-03-03'), id: 'planned', title: 'Kraft', blocks: [block] }
  const outside = { ...createSession(1, '2027-04-01'), id: 'outside', title: 'Training' }
  const existing = [training, renamed, gone, planned, outside]

  it('pairs rows with existing sessions and ticks only changed ones', () => {
    const entries = entriesFromText('MÄRZ 2027\nDi 02. Training 18:30\nDo 04. Training Kraft\nFr 05. Training', TODAY)
    const rows = prepareRows(entries, existing)
    expect(rows.map((r) => [r.date, r.matchId ?? null, r.take, r.duplicate])).toEqual([
      ['2027-03-02', 'tr', true, true],
      ['2027-03-04', 'old', true, false],
      ['2027-03-05', null, true, false],
    ])
    const same = prepareRows(entriesFromText('MÄRZ 2027\nDi 02. Training 19:00', TODAY), existing)
    expect(same[0].take).toBe(false)
  })

  it('updates in place, keeps blocks and lists sessions no longer in the plan', () => {
    const entries = entriesFromText('MÄRZ 2027\nDi 02. Training 18:30\nDo 04. Training Kraft\nFr 05. Training', TODAY)
    const rows = prepareRows(entries, existing)
    expect(staleSessions(rows, existing, '').map((s) => s.id)).toEqual(['gone', 'planned'])
    expect(staleSessions(rows, existing, 'U16')).toEqual([])
    const result = applyImport(rows, existing, { trainingTime: '19:00', team: '' }, 9, ['gone'])
    expect(result.updated.map((s) => [s.id, s.title, s.startTime, s.blocks.length, s.goal, s.updatedAt])).toEqual([
      ['tr', 'Training', '18:30', 1, 'Pressing', 9],
      ['old', 'Training Kraft', '', 0, '', 9],
    ])
    expect(result.added.map((s) => s.date)).toEqual(['2027-03-05'])
    expect(result.removed).toEqual(['gone'])
  })
})
