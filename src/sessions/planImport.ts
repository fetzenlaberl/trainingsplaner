// Import of schedules (preparation plans, fixture lists, training plans) into the week planner.
// Sources are calendar sheets (one column per month, as in Excel or a PDF), lists with one
// date per row (CSV, pasted text) and calendar files (.ics). Everything is read locally.

import type { PdfTextItem } from '../teams/matchReport'
import { detectSeparator, parseCsvRows } from '../teams/teamCsv'
import { createSession, type TrainingSession } from './session'
import { kindInfo, SESSION_KINDS, toIsoDate, type SessionKind } from './week'
import type { SheetCell } from './xlsx'

/** One date found in the source, before the user checks it in the preview. */
export interface PlanEntry {
  /** YYYY-MM-DD */
  date: string
  /** HH:MM or empty */
  startTime: string
  kind: SessionKind
  title: string
  notes: string
  /** false = probably a free day or holiday: listed, but not ticked */
  suggested: boolean
  /** Hint shown in the preview, e.g. a weekday that does not fit the date */
  warning: string
}

const MONTH_NAMES: Record<string, number> = {
  jänner: 1, jaenner: 1, januar: 1, jan: 1, feber: 2, februar: 2, feb: 2, märz: 3, maerz: 3, mär: 3, mrz: 3,
  april: 4, apr: 4, mai: 5, juni: 6, jun: 6, juli: 7, jul: 7, august: 8, aug: 8, september: 9, sep: 9, sept: 9,
  oktober: 10, okt: 10, november: 11, nov: 11, dezember: 12, dez: 12,
}

/** Month names for the calendar template (Austrian "Jänner"). */
export const MONTH_TITLES = [
  'JÄNNER', 'FEBRUAR', 'MÄRZ', 'APRIL', 'MAI', 'JUNI', 'JULI', 'AUGUST', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DEZEMBER',
]

/** Two-letter weekdays, Monday first. */
export const WEEKDAY_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

const WEEKDAY_WORDS: Record<string, number> = {
  mo: 0, montag: 0, di: 1, dienstag: 1, mi: 2, mittwoch: 2, do: 3, donnerstag: 3, fr: 4, freitag: 4,
  sa: 5, samstag: 5, so: 6, sonntag: 6,
}
const WEEKDAY_PATTERN = Object.keys(WEEKDAY_WORDS)
  .sort((a, b) => b.length - a.length)
  .join('|')

const pad = (n: number) => String(n).padStart(2, '0')

const daysInMonth = (year: number, month: number) => new Date(year, month, 0).getDate()

/** Monday = 0 … Sunday = 6 */
const weekdayOf = (year: number, month: number, day: number) => (new Date(year, month - 1, day).getDay() + 6) % 7

function isoDate(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null
  return `${year}-${pad(month)}-${pad(day)}`
}

/** "MÄRZ 2027", "März", "Jänner 2027" → month and year (null if the header has no year). */
export function parseMonthHeader(text: string): { month: number; year: number | null } | null {
  const match = /^([a-zäöü]+)\.?\s*(\d{4})?$/.exec(text.trim().replace(/\s+/g, ' ').toLowerCase())
  const month = match ? MONTH_NAMES[match[1]] : undefined
  return month ? { month, year: match![2] ? Number(match![2]) : null } : null
}

/** A month without a year belongs to this year, unless it lies more than three months back. */
export function guessYear(month: number, today: string): number {
  const [year, current] = today.split('-').map(Number)
  return month < current - 3 ? year + 1 : year
}

const fullYear = (text: string) => (text.length === 2 ? 2000 + Number(text) : Number(text))

interface DayPrefix {
  weekday: number | null
  day: number
  month: number | null
  year: number | null
  rest: string
}

const PREFIX_WITH_WEEKDAY = new RegExp(
  `^(${WEEKDAY_PATTERN})\\.?,?\\s*(\\d{1,2})\\.(?:(\\d{1,2})\\.(\\d{4}|\\d{2})?(?!\\d))?\\s*`,
  'i',
)
const PREFIX_DATE = /^(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})?(?!\d)\s*/

/** Date at the start of a calendar line: "Sa 20.", "Samstag, 20.03.", "20.03.2027" (a bare "20." is not enough). */
export function parseDayPrefix(text: string): DayPrefix | null {
  const trimmed = text.trim()
  let match = PREFIX_WITH_WEEKDAY.exec(trimmed)
  if (match) {
    return {
      weekday: WEEKDAY_WORDS[match[1].toLowerCase()],
      day: Number(match[2]),
      month: match[3] ? Number(match[3]) : null,
      year: match[4] ? fullYear(match[4]) : null,
      rest: trimmed.slice(match[0].length),
    }
  }
  match = PREFIX_DATE.exec(trimmed)
  if (match) {
    return {
      weekday: null,
      day: Number(match[1]),
      month: Number(match[2]),
      year: match[3] ? fullYear(match[3]) : null,
      rest: trimmed.slice(match[0].length),
    }
  }
  return null
}

const TIME_PATTERN =
  /(?:\bab\s+)?\b([01]?\d|2[0-3]):([0-5]\d)(?:\s*\/\s*\d{1,2}:\d{2})*(?:\s*uhr\b)?|(?:\bab\s+)?\b([01]?\d|2[0-3])\.([0-5]\d)(?:\s*\/\s*\d{1,2}\.\d{2})*\s*uhr\b/i

/** First clock time in a text ("19:00", "14:00/16:00", "ab 14:00", "19.30 Uhr") and the text without it. */
export function extractTime(text: string): { time: string; raw: string; rest: string } {
  const match = TIME_PATTERN.exec(text)
  if (!match) return { time: '', raw: '', rest: text }
  const time = `${pad(Number(match[1] ?? match[3]))}:${match[2] ?? match[4]}`
  return { time, raw: match[0].trim(), rest: text.slice(0, match.index) + ' ' + text.slice(match.index + match[0].length) }
}

const REVIEW_WORDS = /nachbesprechung|videoanalyse|spielanalyse/i
const MATCH_WORDS =
  /testspiel|freundschaftsspiel|meisterschaft|\bcup\b|pokal|turnier|\brunde\b|spieltag|derby|\bspiel\b|heimspiel|auswärtsspiel|\bmatch\b/i
const TACTICS_WORDS = /taktik/i
const TRAINING_WORDS = /training|\beinheit\b/i
/** "Heim – Gast", "Heim : Gast", "Heim vs. Gast", "Heim gegen Gast" */
const VERSUS = /\S\s+[–—-]\s+\S|\S\s+:\s+\S|\bvs\.?\s|\bgegen\b/i
const FREE_DAY = /\b(?:trainings)?frei\b|\bruhetag\b|\bfeiertag\b/i
const ONLY_DASH = /^[\s·|–—-]*$/

/** Kind of a schedule entry from words in its title. */
export function classifyTitle(title: string): SessionKind {
  if (REVIEW_WORDS.test(title)) return 'review'
  if (MATCH_WORDS.test(title)) return 'match'
  if (TACTICS_WORDS.test(title)) return 'tactics'
  if (TRAINING_WORDS.test(title)) return 'training'
  if (VERSUS.test(title)) return 'match'
  return 'other'
}

const SEPARATORS = /^[\s·|,;:–—-]+|[\s·|,;:–—-]+$/g

function cleanTitle(text: string): string {
  return text
    .replace(/(\s*·\s*)+/g, ' · ')
    .replace(SEPARATORS, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

/** Turns the text of one day into an entry; null for empty days ("–"). */
function makeEntry(date: string, text: string, extraNotes: string[] = [], warning = ''): PlanEntry | null {
  const [firstLine = '', ...moreLines] = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  if (ONLY_DASH.test(firstLine)) return null
  const time = extractTime(firstLine)
  let title = cleanTitle(time.rest)
  const kind = classifyTitle(title)
  if (!title) title = kindInfo(kind).name
  // Keep the original wording if it says more than the start time (several kick-offs, "ab …").
  const timeNote = /\/|^ab\b/i.test(time.raw) ? `Uhrzeit laut Plan: ${time.raw}` : ''
  return {
    date,
    startTime: time.time,
    kind,
    title,
    notes: [timeNote, ...moreLines, ...extraNotes].filter(Boolean).join('\n'),
    suggested: !(kind === 'other' && FREE_DAY.test(title)),
    warning,
  }
}

const appendNote = (entry: PlanEntry, note: string) => {
  entry.notes = entry.notes ? `${entry.notes}\n${note}` : note
}

/** One line of a month column: its text and, in spreadsheets, the day its row stands for. */
export interface CalendarLine {
  text: string
  /** Day from the row position (spreadsheets), used when the text has no date */
  rowDay: number | null
  /** Directly below the previous line (PDF): continues the previous entry */
  tight: boolean
}

export interface CalendarColumn {
  month: number
  year: number
  lines: CalendarLine[]
}

/** Entries of calendar sheets with one column per month. */
export function entriesFromCalendar(columns: CalendarColumn[]): PlanEntry[] {
  const entries: PlanEntry[] = []
  for (const column of columns) {
    let last: PlanEntry | null = null
    for (const line of column.lines) {
      const prefix = parseDayPrefix(line.text)
      if (prefix) {
        let { year } = column
        const month = prefix.month ?? column.month
        if (prefix.year) year = prefix.year
        else if (month < column.month - 6) year += 1
        else if (month > column.month + 6) year -= 1
        const date = isoDate(year, month, prefix.day)
        last = null
        if (!date) continue
        const fits = prefix.weekday === null || prefix.weekday === weekdayOf(year, month, prefix.day)
        const warning = fits ? '' : `Wochentag „${line.text.trim().split(/[\s.,]/)[0]}“ passt nicht zum Datum`
        last = makeEntry(date, prefix.rest, [], warning)
        if (last) entries.push(last)
      } else if (line.tight && last) {
        appendNote(last, line.text.trim())
      } else if (line.rowDay !== null) {
        const date = isoDate(column.year, column.month, line.rowDay)
        last = date ? makeEntry(date, line.text) : null
        if (last) entries.push(last)
      } else {
        last = null
      }
    }
  }
  return entries
}

interface Header {
  month: number
  year: number | null
}

/** Gives headers without a year the year of their neighbours (headers in reading order). */
function resolveYears<T extends Header>(headers: T[], today: string): (T & { year: number })[] {
  const years = headers.map((h) => h.year)
  for (let i = 0; i < headers.length; i++) {
    if (years[i] !== null) continue
    const before = i > 0 ? years[i - 1] : null
    if (before !== null) {
      years[i] = before + (headers[i].month < headers[i - 1].month ? 1 : 0)
      continue
    }
    const nextIndex = years.findIndex((y, j) => j > i && y !== null)
    years[i] =
      nextIndex >= 0
        ? years[nextIndex]! - (headers[i].month > headers[nextIndex].month ? 1 : 0)
        : guessYear(headers[i].month, today)
  }
  return headers.map((h, i) => ({ ...h, year: years[i]! }))
}

const compareDates = (a: PlanEntry, b: PlanEntry) =>
  a.date.localeCompare(b.date) || (a.startTime || '99:99').localeCompare(b.startTime || '99:99')

/** Entries of a spreadsheet: a calendar sheet if it has month headers, otherwise a list. */
export function entriesFromCells(cells: SheetCell[], today: string): PlanEntry[] {
  const found = cells
    .map((cell) => ({ cell, header: parseMonthHeader(cell.text) }))
    .filter((h): h is { cell: SheetCell; header: NonNullable<ReturnType<typeof parseMonthHeader>> } => h.header !== null)
    .sort((a, b) => a.cell.row - b.cell.row || a.cell.col - b.cell.col)
  if (found.length === 0) return entriesFromRows(cellsToRows(cells), today)

  const headers = resolveYears(
    found.map((f) => ({ ...f.header, row: f.cell.row, col: f.cell.col })),
    today,
  )
  const headerCells = new Set(found.map((f) => f.cell))
  // Every cell belongs to the nearest header above it, in its column or to its left
  // (so a sheet with a day column and a text column per month works as well).
  const groups = new Map<(typeof headers)[number], Map<number, SheetCell[]>>()
  for (const cell of cells) {
    if (headerCells.has(cell)) continue
    let owner: (typeof headers)[number] | null = null
    for (const h of headers) {
      if (h.row >= cell.row || h.col > cell.col) continue
      if (!owner || h.col > owner.col || (h.col === owner.col && h.row > owner.row)) owner = h
    }
    if (!owner) continue
    const rows = groups.get(owner) ?? new Map<number, SheetCell[]>()
    rows.set(cell.row, [...(rows.get(cell.row) ?? []), cell])
    groups.set(owner, rows)
  }
  const columns: CalendarColumn[] = headers.map((h) => ({
    month: h.month,
    year: h.year,
    lines: [...(groups.get(h) ?? new Map<number, SheetCell[]>()).entries()]
      .sort(([a], [b]) => a - b)
      .map(([row, rowCells]) => ({
        text: rowCells
          .sort((a, b) => a.col - b.col)
          .map((c) => c.text)
          .join(' '),
        rowDay: row - h.row,
        tight: false,
      })),
  }))
  return entriesFromCalendar(columns).sort(compareDates)
}

function cellsToRows(cells: SheetCell[]): string[][] {
  const rows = new Map<number, string[]>()
  for (const cell of cells) {
    const row = rows.get(cell.row) ?? []
    row[cell.col] = cell.text
    rows.set(cell.row, row)
  }
  return [...rows.entries()].sort(([a], [b]) => a - b).map(([, row]) => Array.from(row, (c) => c ?? ''))
}

type ListColumn = 'date' | 'time' | 'title' | 'home' | 'away' | 'kind' | 'place' | 'notes' | 'round'

const LIST_HEADERS: Record<ListColumn, string[]> = {
  date: ['datum', 'date', 'tag', 'termin datum'],
  time: ['uhrzeit', 'zeit', 'beginn', 'anstoß', 'anstoss', 'ankick', 'time', 'start'],
  title: ['titel', 'termin', 'bezeichnung', 'einheit', 'paarung', 'spiel', 'begegnung', 'title', 'ereignis', 'was'],
  home: ['heim', 'heimmannschaft', 'heimverein', 'home'],
  away: ['gast', 'gastmannschaft', 'gastverein', 'auswärts', 'away'],
  kind: ['art', 'typ', 'kategorie', 'type'],
  place: ['ort', 'spielort', 'platz', 'sportplatz', 'location'],
  notes: ['notiz', 'notizen', 'bemerkung', 'bemerkungen', 'info', 'hinweis', 'beschreibung'],
  round: ['runde', 'rd', 'spieltag'],
}

function listColumnOf(header: string): ListColumn | null {
  const h = header.trim().toLowerCase().replace(/[.:]/g, '')
  for (const [column, names] of Object.entries(LIST_HEADERS) as [ListColumn, string[]][]) {
    if (names.includes(h)) return column
  }
  return null
}

const DATE_ANYWHERE = new RegExp(
  `(?:\\b(${WEEKDAY_PATTERN})\\.?,?\\s*)?(?<![\\d.])(\\d{1,2})\\.(\\d{1,2})\\.(\\d{4}|\\d{2})?(?![\\d])|(\\d{4})-(\\d{2})-(\\d{2})`,
  'i',
)

/** Finds a date in a text; dates without a year follow the previous date of the list. */
function findDate(
  text: string,
  previous: string | null,
  today: string,
): { date: string; rest: string; warning: string } | null {
  const match = DATE_ANYWHERE.exec(text)
  if (!match) return null
  let year: number
  let month: number
  let day: number
  if (match[5]) {
    year = Number(match[5])
    month = Number(match[6])
    day = Number(match[7])
  } else {
    day = Number(match[2])
    month = Number(match[3])
    if (match[4]) year = fullYear(match[4])
    else if (previous) {
      const [py, pm] = previous.split('-').map(Number)
      year = month < pm - 6 ? py + 1 : month > pm + 6 ? py - 1 : py
    } else year = guessYear(month, today)
  }
  const date = isoDate(year, month, day)
  if (!date) return null
  const weekday = match[1] ? WEEKDAY_WORDS[match[1].toLowerCase()] : null
  const warning =
    weekday !== null && weekday !== weekdayOf(year, month, day) ? `Wochentag „${match[1]}“ passt nicht zum Datum` : ''
  return { date, rest: text.slice(0, match.index) + ' ' + text.slice(match.index + match[0].length), warning }
}

function kindFromName(value: string): SessionKind | null {
  const v = value.trim().toLowerCase()
  if (!v) return null
  const named = SESSION_KINDS.find((k) => k.name.toLowerCase() === v || k.key === v)
  return named ? named.key : classifyTitle(v)
}

/** Entries of a list: one date per row, with or without a header row ("Datum", "Uhrzeit", "Heim", "Gast" …). */
export function entriesFromRows(rows: string[][], today: string): PlanEntry[] {
  const entries: PlanEntry[] = []
  const headerIndex = rows.findIndex((row) => {
    const columns = row.map(listColumnOf)
    return columns.includes('date') && columns.filter(Boolean).length >= 2
  })
  const columns = headerIndex >= 0 ? rows[headerIndex].map(listColumnOf) : null
  let previous: string | null = null

  for (const row of rows.slice(headerIndex + 1)) {
    if (columns) {
      const get = (column: ListColumn) =>
        row
          .filter((_, i) => columns[i] === column)
          .map((c) => c.trim())
          .filter(Boolean)
          .join(' ')
      const found = findDate(get('date'), previous, today)
      if (!found) continue
      previous = found.date
      const home = get('home')
      const away = get('away')
      const round = get('round')
      let title = get('title') || (home && away ? `${home} – ${away}` : home || away)
      if (round) title = `${/^\d+$/.test(round) ? `${round}. Runde` : round}: ${title}`
      const place = get('place')
      const entry = makeEntry(found.date, `${get('time')} ${title}`, [place && `Ort: ${place}`, get('notes')], found.warning)
      if (!entry) continue
      const kind = kindFromName(get('kind'))
      if (kind) entry.kind = kind
      else if (home && away) entry.kind = 'match'
      entries.push(entry)
    } else {
      const text = row
        .map((c) => c.trim())
        .filter(Boolean)
        .join(' · ')
      const found = findDate(text, previous, today)
      if (!found) continue
      previous = found.date
      const entry = makeEntry(found.date, found.rest, [], found.warning)
      if (entry) entries.push(entry)
    }
  }
  return entries.sort(compareDates)
}

/** Entries of pasted text or a CSV/text file: calendar sheet, list, or calendar file (.ics). */
export function entriesFromText(text: string, today: string, csv = false): PlanEntry[] {
  const normalized = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n')
  if (/^BEGIN:VCALENDAR/m.test(normalized)) return entriesFromIcs(normalized)
  // Text copied from Excel has tabs between the cells.
  const separator = normalized.includes('\t') ? '\t' : csv ? detectSeparator(normalized) : null
  const rows = separator ? parseCsvRows(normalized, separator) : normalized.split('\n').map((line) => [line])
  const cells: SheetCell[] = rows.flatMap((row, r) =>
    row.map((t, c) => ({ row: r, col: c, text: t.trim() })).filter((c) => c.text !== ''),
  )
  return entriesFromCells(cells, today)
}

function unescapeIcs(value: string): string {
  return value.replace(/\\([nN,;\\])/g, (_, ch: string) => (ch === 'n' || ch === 'N' ? '\n' : ch))
}

/** Entries of a calendar file (.ics): date, time, title, place and description of every event. */
export function entriesFromIcs(text: string): PlanEntry[] {
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n')
  const entries: PlanEntry[] = []
  let props: Map<string, string> | null = null
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') props = new Map()
    else if (line === 'END:VEVENT' && props) {
      const start = props.get('DTSTART') ?? ''
      const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})\d{0,2}(Z)?)?/.exec(start)
      if (match) {
        let date = `${match[1]}-${match[2]}-${match[3]}`
        let time = match[4] ? `${match[4]}:${match[5]}` : ''
        if (match[6]) {
          // UTC → local time of this device
          const d = new Date(Date.UTC(+match[1], +match[2] - 1, +match[3], +match[4], +match[5]))
          date = toIsoDate(d)
          time = `${pad(d.getHours())}:${pad(d.getMinutes())}`
        }
        const title = cleanTitle(unescapeIcs(props.get('SUMMARY') ?? '')) || 'Termin'
        const place = unescapeIcs(props.get('LOCATION') ?? '').trim()
        const kind = classifyTitle(title)
        entries.push({
          date,
          startTime: time,
          kind,
          title,
          notes: [place && `Ort: ${place}`, unescapeIcs(props.get('DESCRIPTION') ?? '').trim()].filter(Boolean).join('\n'),
          suggested: !(kind === 'other' && FREE_DAY.test(title)),
          warning: '',
        })
      }
      props = null
    } else if (props) {
      const colon = line.indexOf(':')
      if (colon > 0) {
        const name = line.slice(0, colon).split(';')[0].toUpperCase()
        if (!props.has(name)) props.set(name, line.slice(colon + 1))
      }
    }
  }
  return entries.sort(compareDates)
}

interface PdfSegment {
  text: string
  x: number
  y: number
  height: number
}

const heightOf = (item: PdfTextItem) => (item.height > 0 ? item.height : 8)

/** Joins text pieces of one line from left to right, with a space where there is a gap. */
function joinLine(items: PdfTextItem[]): string {
  const sorted = [...items].sort((a, b) => a.x - b.x)
  let text = ''
  let end = -Infinity
  for (const item of sorted) {
    text += item.x - end > heightOf(item) * 0.15 && text ? ` ${item.str}` : item.str
    end = item.x + item.width
  }
  return text.replace(/\s+/g, ' ').trim()
}

/** Groups pieces into lines (same height on the page), top to bottom. */
function groupLines(items: PdfTextItem[]): PdfTextItem[][] {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x)
  const lines: PdfTextItem[][] = []
  for (const item of sorted) {
    const line = lines[lines.length - 1]
    if (line && Math.abs(line[0].y - item.y) <= heightOf(item) * 0.4) line.push(item)
    else lines.push([item])
  }
  return lines
}

/** Splits a line into pieces with large gaps between them (to find month headers). */
function segmentsOf(line: PdfTextItem[]): PdfSegment[] {
  const sorted = [...line].sort((a, b) => a.x - b.x)
  const segments: PdfTextItem[][] = []
  for (const item of sorted) {
    const current = segments[segments.length - 1]
    const last = current?.[current.length - 1]
    if (last && item.x - (last.x + last.width) < heightOf(item) * 1.2) current.push(item)
    else segments.push([item])
  }
  return segments.map((s) => ({ text: joinLine(s), x: s[0].x, y: s[0].y, height: heightOf(s[0]) }))
}

/** Entries of a PDF: calendar sheets with month columns, otherwise one date per line. */
export function entriesFromPdf(pages: PdfTextItem[][], today: string): PlanEntry[] {
  type PdfHeader = PdfSegment & { month: number; year: number | null; page: number }
  const pageItems = pages.map((items) => items.filter((i) => i.str.trim() !== ''))
  const found: PdfHeader[] = []
  pageItems.forEach((items, page) => {
    for (const line of groupLines(items)) {
      for (const segment of segmentsOf(line)) {
        const header = parseMonthHeader(segment.text)
        if (header) found.push({ ...segment, ...header, page })
      }
    }
  })
  const headers = resolveYears(found, today)

  const columns: CalendarColumn[] = []
  const listRows: string[][] = []
  pageItems.forEach((items, page) => {
    const pageHeaders = headers.filter((h) => h.page === page)
    if (pageHeaders.length === 0) {
      for (const line of groupLines(items)) listRows.push([joinLine(line)])
      return
    }
    const owned = new Map<(typeof headers)[number], PdfTextItem[]>()
    for (const item of items) {
      let owner: (typeof headers)[number] | null = null
      for (const h of pageHeaders) {
        // Below the header and not left of it; the rightmost and then nearest header wins.
        if (h.y <= item.y + h.height * 0.5 || h.x > item.x + 2) continue
        if (!owner || h.x > owner.x + 5 || (Math.abs(h.x - owner.x) <= 5 && h.y < owner.y)) owner = h
      }
      if (owner) owned.set(owner, [...(owned.get(owner) ?? []), item])
    }
    for (const h of pageHeaders) {
      let previousY: number | null = null
      const lines: CalendarLine[] = []
      for (const line of groupLines(owned.get(h) ?? [])) {
        const y = line[0].y
        const tight = previousY !== null && previousY - y < heightOf(line[0]) * 1.6
        lines.push({ text: joinLine(line), rowDay: null, tight })
        previousY = y
      }
      columns.push({ month: h.month, year: h.year, lines })
    }
  })
  return [...entriesFromCalendar(columns), ...entriesFromRows(listRows, today)].sort(compareDates)
}

/** A row of the import preview. */
export interface ImportRow extends PlanEntry {
  take: boolean
  /** A session with this date and title already exists */
  duplicate: boolean
  /** Id of the existing session this row updates (same date and title, or same date and kind) */
  matchId?: string
}

const normalizeTitle = (title: string) => title.toLowerCase().replace(/[^a-z0-9äöüß]/g, '')

/**
 * Preview rows. Each row is paired with at most one existing session: first by date and title,
 * then – if the title changed – by date and kind when exactly one such session is left. Paired rows
 * update that session instead of adding a new one; they start ticked only if something changed.
 * Free days start unticked.
 */
export function prepareRows(entries: PlanEntry[], existing: TrainingSession[]): ImportRow[] {
  const regular = existing.filter((s) => !s.template)
  const used = new Set<string>()
  const matches = new Map<number, TrainingSession>()
  entries.forEach((entry, i) => {
    const key = normalizeTitle(entry.title)
    const hit = regular.find((s) => !used.has(s.id) && s.date === entry.date && normalizeTitle(s.title) === key)
    if (hit) {
      used.add(hit.id)
      matches.set(i, hit)
    }
  })
  entries.forEach((entry, i) => {
    if (matches.has(i) || !entry.suggested) return
    const candidates = regular.filter((s) => !used.has(s.id) && s.date === entry.date && s.kind === entry.kind)
    if (candidates.length === 1) {
      used.add(candidates[0].id)
      matches.set(i, candidates[0])
    }
  })
  return entries.map((entry, i) => {
    const match = matches.get(i)
    const duplicate = match !== undefined && normalizeTitle(match.title) === normalizeTitle(entry.title)
    const row: ImportRow = { ...entry, duplicate, take: false, ...(match ? { matchId: match.id } : {}) }
    row.take = match ? rowChanges(row, match).length > 0 : entry.suggested
    return row
  })
}

/** What taking the row would change on the paired session, as short German texts (empty = nothing). */
export function rowChanges(row: PlanEntry, session: TrainingSession): string[] {
  const changes: string[] = []
  const title = row.title.trim()
  if (title && title !== session.title) changes.push(`Titel „${session.title || 'Ohne Titel'}“ → „${title}“`)
  if (row.kind !== session.kind) changes.push(`Art ${kindInfo(session.kind).name} → ${kindInfo(row.kind).name}`)
  const time = normalizeClock(row.startTime)
  if (time && time !== session.startTime) changes.push(`Uhrzeit ${session.startTime || '–'} → ${time}`)
  if (row.notes.trim() && row.notes.trim() !== session.notes.trim()) changes.push('Notiz neu')
  return changes
}

/** Result of an import: new sessions, updated sessions (same id) and the ids of removed ones. */
export interface ImportResult {
  added: TrainingSession[]
  updated: TrainingSession[]
  removed: string[]
}

/**
 * Applies the ticked rows: paired rows update their session (blocks, goal, place and attendance stay),
 * the others become new sessions; `remove` lists sessions to delete (no longer in the plan).
 */
export function applyImport(
  rows: ImportRow[],
  existing: TrainingSession[],
  options: ImportOptions,
  now: number,
  remove: string[] = [],
): ImportResult {
  const byId = new Map(existing.map((s) => [s.id, s]))
  const taken = rows.filter((row) => row.take && row.date)
  const updated: TrainingSession[] = []
  const fresh: ImportRow[] = []
  for (const row of taken) {
    const session = row.matchId ? byId.get(row.matchId) : undefined
    if (!session) {
      fresh.push(row)
      continue
    }
    const time = normalizeClock(row.startTime)
    updated.push({
      ...session,
      date: row.date,
      title: row.title.trim() || session.title,
      kind: row.kind,
      startTime: time || session.startTime,
      notes: row.notes.trim() ? row.notes : session.notes,
      team: options.team.trim() || session.team,
      updatedAt: now,
    })
  }
  const keep = new Set(updated.map((s) => s.id))
  return {
    added: rowsToSessions(fresh, options, now),
    updated,
    removed: remove.filter((id) => byId.has(id) && !keep.has(id)),
  }
}

/**
 * Sessions that are in the period of the import but no longer in it: same kinds as the import,
 * the chosen team (if any), not paired with a row. Candidates for removal when updating a plan.
 */
export function staleSessions(rows: ImportRow[], existing: TrainingSession[], team: string): TrainingSession[] {
  const dates = rows.map((r) => r.date).filter(Boolean).sort()
  if (dates.length === 0) return []
  const first = dates[0]
  const last = dates[dates.length - 1]
  const kinds = new Set(rows.map((r) => r.kind))
  const paired = new Set(rows.flatMap((r) => (r.matchId ? [r.matchId] : [])))
  const wanted = team.trim().toLowerCase()
  return existing.filter(
    (s) =>
      !s.template &&
      s.date >= first &&
      s.date <= last &&
      kinds.has(s.kind) &&
      !paired.has(s.id) &&
      (!wanted || s.team.trim().toLowerCase() === wanted),
  )
}

export const isClockTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value)

/** "9:5" or "19.00" → "09:05"/"19:00"; empty if it is no time. */
export function normalizeClock(value: string): string {
  const match = /^\s*(\d{1,2})[:.](\d{1,2})\s*$/.exec(value)
  if (!match) return ''
  const time = `${pad(Number(match[1]))}:${pad(Number(match[2]))}`
  return isClockTime(time) ? time : ''
}

export interface ImportOptions {
  /** Start time for trainings without a time (HH:MM or empty) */
  trainingTime: string
  team: string
}

/** New sessions for the ticked rows. */
export function rowsToSessions(rows: ImportRow[], options: ImportOptions, now: number): TrainingSession[] {
  return rows
    .filter((row) => row.take)
    .map((row) => {
      const time = normalizeClock(row.startTime)
      return {
        ...createSession(now, row.date),
        title: row.title.trim() || kindInfo(row.kind).name,
        kind: row.kind,
        startTime: time || (row.kind === 'training' ? normalizeClock(options.trainingTime) : ''),
        team: options.team.trim(),
        notes: row.notes,
      }
    })
}
