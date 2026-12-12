import { describe, expect, it } from 'vitest'
import { parseDay, planFromCsv, planFromLines, planFromPdf, type PdfText } from './homePlanImport'

describe('reading a plan of home units', () => {
  it('reads days in several forms', () => {
    expect(parseDay('28.12.2026', '2026-12-01')).toBe('2026-12-28')
    expect(parseDay('3.1.27', '2026-12-01')).toBe('2027-01-03')
    expect(parseDay('Mo 04.01.', '2026-12-01')).toBe('2027-01-04')
    expect(parseDay('2026-12-30', '2026-12-01')).toBe('2026-12-30')
    expect(parseDay('31.02.2027', '2026-12-01')).toBeNull()
    expect(parseDay('Kraft', '2026-12-01')).toBeNull()
  })

  it('reads a CSV table with or without headings', () => {
    const csv = '﻿Datum;Einheit;Inhalt\n28.12.2026;A + Kraft · W1;"25 Min. locker; danach Kraft"\n30.12.2026;Mannschaftstraining;\nkaputt;x;y\n'
    expect(planFromCsv(csv, '2026-12-01')).toEqual([
      { date: '2026-12-28', title: 'A + Kraft · W1', content: '25 Min. locker; danach Kraft', suggested: true },
      { date: '2026-12-30', title: 'Mannschaftstraining', content: '', suggested: false },
    ])
    expect(planFromCsv('03.01.2027,DP1 empfohlen,Dehnen', '2026-12-01')).toEqual([{ date: '2027-01-03', title: 'DP1 empfohlen', content: 'Dehnen', suggested: true }])
  })

  it('reads plain lines with a date', () => {
    expect(planFromLines(['Wintervorbereitung', 'Mo 28.12. A + Kraft · W1', '30.12.2026 – B + Kraft', '31.12. –'], '2026-12-01').map((r) => [r.date, r.title])).toEqual([
      ['2026-12-28', 'A + Kraft · W1'],
      ['2026-12-30', 'B + Kraft'],
    ])
  })

  it('reads a PDF calendar with one column per month', () => {
    const t = (x: number, y: number, str: string): PdfText => ({ x, y, str })
    const page = [
      t(30, 790, 'Wintervorbereitung'),
      t(36, 746, 'DEZEMBER 2026'),
      t(320, 746, 'JÄNNER 2027'),
      t(36, 724, 'Mo 28.'),
      t(70, 724, 'A + Kraft · W1'),
      t(320, 724, 'So 03.'),
      t(355, 724, 'DP1 empfohlen'),
      t(36, 703, 'Di 29.'),
      t(70, 703, '–'),
      t(320, 708, 'Fr 05.'),
      t(355, 708, 'Testspiel offen'),
      t(355, 698, 'sonst frei'),
      t(320, 682, 'Mo 04.'),
      t(355, 682, 'B + Kraft · W2'),
    ]
    expect(planFromPdf([page], '2026-12-01').map((r) => [r.date, r.title, r.suggested])).toEqual([
      ['2026-12-28', 'A + Kraft · W1', true],
      ['2027-01-03', 'DP1 empfohlen', true],
      ['2027-01-04', 'B + Kraft · W2', true],
      ['2027-01-05', 'Testspiel offen sonst frei', false],
    ])
  })

  it('falls back to lines when a PDF has no month columns', () => {
    const page = [{ x: 30, y: 700, str: '28.12.2026' }, { x: 90, y: 700, str: 'A + Kraft' }]
    expect(planFromPdf([page], '2026-12-01').map((r) => r.title)).toEqual(['A + Kraft'])
  })
})
