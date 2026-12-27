// Reading goals and notes of one unit ("A + Kraft · W1") from the text of a home programme plan
// (a PDF like "Winter-Heimprogramm" or pasted text). The plan is split into its numbered blocks
// ("01 Trainingskalender", "02 Lauftraining" …); from them we take the weekly goal, the calendar
// entry of the day, the run description, the strength table, the stretching text and the hints
// that name the day. The coach checks and edits the result in a preview.

import { linesOf, type PdfText } from './homePlanImport'

export interface PlanTableRow {
  name: string
  cells: { head: string; value: string }[]
}

export interface CalendarEntry {
  /** "28.12" (day.month) */
  day: string
  text: string
  week?: number
  kind?: UnitKind
  kraft?: boolean
}

export type UnitKind = 'A' | 'B' | 'DP1'

export interface HomeDoc {
  weekGoals: Record<number, string>
  calendar: CalendarEntry[]
  /** Run description by label: warmup, A, B, cooldown (label text kept) */
  run: Partial<Record<'warmup' | 'A' | 'B' | 'cooldown', { label: string; text: string }>>
  strength: { intro: string; rows: PlanTableRow[] } | null
  groups: PlanTableRow[]
  stretching: string
  /** Hints for all units (text after the weekly goals) */
  general: string[]
  /** Sentences of the plan without the calendar, to find hints that name a day */
  sentences: string[]
  /** Weeks with their days "04.01"–"10.01" (from a table like "2 · 04.–10.01.") */
  weekRanges: { week: number; from: string; to: string }[]
}

export interface UnitInfo {
  kind?: UnitKind
  kraft: boolean
  week?: number
}

const WEEKDAY = '(?:Mo|Di|Mi|Do|Fr|Sa|So)'
const DAY_TOKEN = new RegExp(`^(?:${WEEKDAY}\\.?\\s+)?(\\d{1,2})\\.(\\d{2})(?:\\.(?=\\s|$)|(?=\\s|$))\\s*(.*)$`, 'i')
const pad = (n: number | string) => String(n).padStart(2, '0')
const clean = (s: string) => s.replace(/\s+/g, ' ').trim()

/** "A + Kraft · W1", "B – Kraft W3", "DP1" → what the title says. */
export function unitInfoFromTitle(title: string): UnitInfo {
  const kind: UnitKind | undefined = /\bDP\s?1\b/i.test(title) ? 'DP1' : (/(?:^|[\s(])([AB])(?=\s*(?:[+·–-]|$|\s))/.exec(title)?.[1] as UnitKind | undefined)
  const week = /\bW\s?(\d{1,2})\b/i.exec(title)?.[1]
  return { kind, kraft: /kraft/i.test(title), week: week ? +week : undefined }
}

/** Day.month "28.12" of an ISO date. */
export const dayKey = (iso: string) => `${pad(+iso.slice(8, 10))}.${pad(+iso.slice(5, 7))}`

interface Block {
  head: string
  items: PdfText[]
}

/** Splits the pages into blocks by numbered headings ("01 Trainingskalender") per column. */
function blocksOf(pages: PdfText[][]): Block[] {
  const blocks: Block[] = []
  for (const page of pages) {
    const items = page.filter((i) => i.str.trim() && i.y > 40)
    const heads = items.filter((i) => /^(?:0\d|1\d)\s+[A-ZÄÖÜ]/.test(i.str.trim()))
    if (!heads.length) {
      if (items.length) blocks.push({ head: '', items })
      continue
    }
    const used = new Set<PdfText>()
    for (const h of heads) {
      const right = Math.min(Infinity, ...heads.filter((o) => o.x > h.x + 30).map((o) => o.x))
      const below = Math.max(-Infinity, ...heads.filter((o) => Math.abs(o.x - h.x) <= 30 && o.y < h.y).map((o) => o.y))
      const mine = items.filter((i) => i.x >= h.x - 3 && i.x < right - 3 && i.y < h.y && i.y > below)
      mine.forEach((i) => used.add(i))
      blocks.push({ head: h.str.trim(), items: mine })
    }
    const stray = items.filter((i) => !used.has(i) && !heads.includes(i) && i.y < Math.max(...heads.map((h) => h.y)))
    if (stray.length) blocks.push({ head: '', items: stray })
  }
  return blocks
}

const textOf = (items: PdfText[]) => clean(linesOf(items).join(' '))

/** Text of the items as paragraphs: a new one where the gap between two lines is larger than a line. */
function paragraphsOf(items: PdfText[]): string[] {
  const ys = [...new Set(items.map((i) => Math.round(i.y)))].sort((a, b) => b - a)
  const out: PdfText[][] = []
  let prev: number | null = null
  let line: PdfText[] = []
  for (const y of ys) {
    if (prev !== null && prev - y > 14.5) {
      out.push(line)
      line = []
    }
    line.push(...items.filter((i) => Math.round(i.y) === y))
    prev = y
  }
  if (line.length) out.push(line)
  return out.map(textOf)
}

/** A table whose header line starts with `first` ("Übung", "Gruppe"): rows by the first column. */
function tableOf(items: PdfText[], first: RegExp): { rows: PlanTableRow[]; used: Set<PdfText> } | null {
  const headItem = items.find((i) => first.test(i.str.trim()))
  if (!headItem) return null
  const headers = items.filter((i) => Math.abs(i.y - headItem.y) < 2.5 && i.x >= headItem.x).sort((a, b) => a.x - b.x)
  if (headers.length < 2) return null
  const used = new Set<PdfText>(headers)
  const columnOf = (x: number) => {
    let c = 0
    headers.forEach((h, i) => {
      if (h.x <= x + 3) c = i
    })
    return c
  }
  const body = items.filter((i) => i.y < headItem.y - 2.5 && i.x >= headItem.x - 3).sort((a, b) => b.y - a.y || a.x - b.x)
  const lines: PdfText[][] = []
  for (const t of body) {
    const line = lines.find((l) => Math.abs(l[0].y - t.y) < 2.5)
    if (line) line.push(t)
    else lines.push([t])
  }
  const rows: PlanTableRow[] = []
  let lastY = headItem.y
  for (const line of lines) {
    if (lastY - line[0].y > 30) break
    lastY = line[0].y
    line.forEach((t) => used.add(t))
    const cols = new Map<number, string[]>()
    for (const t of line.sort((a, b) => a.x - b.x)) cols.set(columnOf(t.x), [...(cols.get(columnOf(t.x)) ?? []), t.str.trim()])
    const nameParts = cols.get(0)
    const hasValues = [...cols.keys()].some((c) => c > 0)
    const prev = rows[rows.length - 1]
    if (nameParts && hasValues) {
      rows.push({ name: clean(nameParts.join(' ')), cells: headers.slice(1).map((h, i) => ({ head: h.str.trim(), value: clean((cols.get(i + 1) ?? []).join(' ')) })) })
    } else if (prev && nameParts) prev.name = clean(`${prev.name} ${nameParts.join(' ')}`)
    else if (prev) {
      cols.forEach((parts, c) => {
        const cell = prev.cells[c - 1]
        if (cell) cell.value = clean(`${cell.value} ${parts.join(' ')}`)
      })
    }
  }
  return rows.length ? { rows, used } : null
}

/** Calendar entries: a day token ("Mo 28.12.") with the lines below it in the same column. */
function calendarOf(items: PdfText[]): { entries: CalendarEntry[]; used: Set<PdfText> } {
  const used = new Set<PdfText>()
  const headItems = items.filter((i) => /^(?:Einheit\s+[AB]\b|Sonntag)/i.test(i.str.trim()))
  // Only the topmost header line counts (a table further down may have "Einheit A" too).
  const topY = Math.max(-Infinity, ...headItems.map((i) => i.y))
  const heads = headItems
    .filter((i) => Math.abs(i.y - topY) < 3)
    .map((i) => {
      const s = i.str.trim()
      const kind: UnitKind = /^Sonntag/i.test(s) ? 'DP1' : (/^Einheit\s+([AB])/i.exec(s)![1].toUpperCase() as UnitKind)
      return { x: i.x, kind, kraft: /kraft/i.test(s) }
    })
    .sort((a, b) => a.x - b.x)
  const weeks = items.filter((i) => /^\d{1,2}$/.test(i.str.trim()) && i.x < 60)
  const hasWeekday = (str: string) => new RegExp(`^${WEEKDAY}\\b`, 'i').test(str.trim())
  const tokens = items.filter((i) => DAY_TOKEN.test(i.str.trim()) && (heads.length ? heads.some((h) => Math.abs(h.x - i.x) < 3) : hasWeekday(i.str)))
  const entries: CalendarEntry[] = []
  for (const t of tokens) {
    const m = DAY_TOKEN.exec(t.str.trim())!
    const parts = [m[3]]
    used.add(t)
    const same = items.filter((i) => i !== t && Math.abs(i.x - t.x) < 3 && i.y < t.y).sort((a, b) => b.y - a.y)
    let y = t.y
    for (const next of same) {
      if (y - next.y > 16 || DAY_TOKEN.test(next.str.trim())) break
      parts.push(next.str.trim())
      used.add(next)
      y = next.y
    }
    const col = [...heads].reverse().find((h) => h.x <= t.x + 3)
    const week = weeks.filter((w) => w.y >= t.y - 1.5).sort((a, b) => a.y - b.y)[0]
    entries.push({ day: `${pad(m[1])}.${pad(m[2])}`, text: clean(parts.join(' ')), week: week && week.y - t.y < 6 ? +week.str : undefined, kind: col?.kind, kraft: col?.kraft })
  }
  if (entries.length) {
    headItems.filter((i) => Math.abs(i.y - topY) < 3).forEach((i) => used.add(i))
    weeks.forEach((w) => used.add(w))
  }
  return { entries, used }
}

const RUN_LABEL = /(Aufwärmen\s*(?:\([^)]*\))?\s*:|(?:^|\s)[AB]\s*[–-]\s*[^:]{2,40}:|Auslaufen\s*:)/g

function runOf(text: string): HomeDoc['run'] {
  const run: HomeDoc['run'] = {}
  const found = [...text.matchAll(RUN_LABEL)]
  found.forEach((m, i) => {
    const label = clean(m[1]).replace(/:$/, '')
    const body = clean(text.slice(m.index! + m[0].length, found[i + 1]?.index ?? text.length))
    const key = /^Aufwärmen/i.test(label) ? 'warmup' : /^Auslaufen/i.test(label) ? 'cooldown' : label.startsWith('B') ? 'B' : 'A'
    if (!run[key]) run[key] = { label, text: body }
  })
  return run
}

const SENTENCE_SPLIT = /(?<=[a-zäöüß)!?])\.\s+(?=[A-ZÄÖÜ])/

function goalsOf(text: string): { goals: Record<number, string>; general: string[] } {
  const goals: Record<number, string> = {}
  const general: string[] = []
  const at = /Wochenziele?\s*:?/i.exec(text)
  const tail = at ? text.slice(at.index + at[0].length) : ''
  if (tail) {
    tail.split(/•|\s(?=W\s?\d{1,2}\s*[:–]\s)/).forEach((part, i, all) => {
      const m = /^\s*W\s?(\d{1,2})\s*[:–-]?\s*(.+)$/s.exec(part)
      if (!m) return
      const cut = m[2].search(/\.\s+\S/)
      const goal = clean(cut >= 0 ? m[2].slice(0, cut) : m[2]).replace(/\.$/, '')
      if (goal) goals[+m[1]] = goal
      if (cut >= 0 && i === all.length - 1) general.push(...clean(m[2].slice(cut + 1)).split(SENTENCE_SPLIT).map((s) => s.replace(/\.$/, '')).filter(Boolean))
    })
  }
  for (const line of text.split(/\n/)) {
    const m = /^\s*W\s?(\d{1,2})\s*[:–-]\s*(.+)$/.exec(line)
    if (m && !goals[+m[1]]) goals[+m[1]] = clean(m[2])
  }
  return { goals, general }
}

/** Reads a plan from the text pieces of its PDF pages. */
export function parseHomeDoc(pages: PdfText[][]): HomeDoc {
  const blocks = blocksOf(pages)
  const doc: HomeDoc = { weekGoals: {}, calendar: [], run: {}, strength: null, groups: [], stretching: '', general: [], sentences: [], weekRanges: [] }
  const rest: string[] = []
  for (const b of blocks) {
    const cal = calendarOf(b.items)
    doc.calendar.push(...cal.entries)
    let items = b.items.filter((i) => !cal.used.has(i))
    const groups = tableOf(items, /^Gruppe$/i)
    if (groups) {
      doc.groups = groups.rows
      items = items.filter((i) => !groups.used.has(i))
    }
    const strength = /kraft/i.test(b.head) ? tableOf(items, /^Übung$/i) : null
    if (strength) {
      const intro = textOf(items.filter((i) => !strength.used.has(i) && i.y > Math.max(...[...strength.used].map((u) => u.y))))
      doc.strength = { intro, rows: strength.rows }
      items = items.filter((i) => !strength.used.has(i) && !(i.y > Math.max(...[...strength.used].map((u) => u.y))))
    }
    const text = textOf(items)
    if (/\bDP\s?1\b/i.test(b.head) && !doc.stretching) doc.stretching = text
    if (/Aufwärmen/.test(text) && /Auslaufen/.test(text)) {
      for (const para of b.head ? paragraphsOf(items) : [text]) Object.assign(doc.run, Object.fromEntries(Object.entries(runOf(para)).filter(([k]) => !doc.run[k as keyof HomeDoc['run']])))
    }
    const g = goalsOf(textOf(items.length ? items : []))
    if (Object.keys(g.goals).length && !Object.keys(doc.weekGoals).length) {
      doc.weekGoals = g.goals
      doc.general = g.general
    }
    for (const m of text.matchAll(/(?:^|\s)(\d{1,2})\s*·\s*(\d{1,2})\.(\d{2})?\.?\s*[–-]\s*(\d{1,2})\.(\d{2})\./g)) {
      const mm = m[3] ?? m[5]
      doc.weekRanges.push({ week: +m[1], from: `${pad(m[2])}.${pad(mm)}`, to: `${pad(m[4])}.${pad(m[5])}` })
    }
    rest.push(text)
  }
  doc.sentences = rest
    .join(' ')
    .split(SENTENCE_SPLIT)
    .map((s) => s.replace(/\.$/, '').trim())
    .filter((s) => s.length > 8 && !s.includes('|') && !/\d{1,2}\.(?:\d{2}\.)?\s*[–-]\s*\d{1,2}\.\d{2}\.(?!\d)/.test(s))
  return doc
}

/** Pasted or plain text as one block (lines far apart so that no calendar line runs on). */
export function textToPages(text: string): PdfText[][] {
  return [text.split(/\r?\n/).map((str, i) => ({ x: 0, y: 100000 - i * 20, str })).filter((t) => t.str.trim())]
}

/** The text pieces of an uploaded text file or PDF. */
export async function homeDocFromFile(file: File, pdfTexts: (f: File) => Promise<PdfText[][]>): Promise<HomeDoc> {
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
  return parseHomeDoc(isPdf ? await pdfTexts(file) : textToPages(await file.text()))
}

const dayOf = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? dayKey(iso) : '')
const inRange = (d: string, from: string, to: string) => {
  const k = (s: string) => s.slice(3) + s.slice(0, 2)
  return k(d) >= k(from) && k(d) <= k(to) || (k(from) > k(to) && (k(d) >= k(from) || k(d) <= k(to)))
}

/** What a unit on a day with this title is: from the title, else from the calendar of the plan. */
export function detectUnit(doc: HomeDoc, title: string, isoDate: string): UnitInfo & { calendar?: CalendarEntry } {
  const info = unitInfoFromTitle(title)
  const day = dayOf(isoDate)
  const entry = day ? doc.calendar.find((c) => c.day === day && (!info.kind || !c.kind || c.kind === info.kind)) ?? doc.calendar.find((c) => c.day === day) : undefined
  const week = info.week ?? entry?.week ?? (day ? doc.weekRanges.find((w) => inRange(day, w.from, w.to))?.week : undefined)
  return { kind: info.kind ?? entry?.kind, kraft: info.kraft || (!!entry?.kraft && !info.kind), week, calendar: entry }
}

export interface UnitSection {
  key: 'run' | 'strength' | 'groups' | 'stretching' | 'hints'
  title: string
  text: string
}

export interface UnitText {
  goal: string
  sections: UnitSection[]
}

/** Week segments of a text like "W1: … W2/4: … W3: …" that apply to a week. */
function weekPart(text: string, week?: number): string {
  const marks = [...text.matchAll(/\bW(\d(?:\s*[/,]\s*\d)*)\s*:/g)]
  if (!marks.length) return text
  const head = text.slice(0, marks[0].index).trim()
  const parts = marks.map((m, i) => ({ weeks: m[1].split(/[/,]/).map((n) => +n), body: clean(text.slice(m.index! + m[0].length, marks[i + 1]?.index ?? text.length)) }))
  if (week === undefined) return text
  const hit = parts.findIndex((p) => p.weeks.includes(week))
  if (hit < 0) return head || text
  const chosen = parts[hit]
  const before = hit > 0 && /statt|zusätzlich|wie |zusätzl/i.test(chosen.body) ? [parts[hit - 1]] : []
  return clean([head, ...[...before, chosen].map((p) => p.body)].join(' '))
}

/** Goal and note sections of one unit: day and title decide what is taken from the plan. */
export function unitTextFrom(doc: HomeDoc, opts: { kind?: UnitKind; kraft: boolean; week?: number; date: string; calendar?: CalendarEntry }): UnitText {
  const { kind, week } = opts
  const sections: UnitSection[] = []
  const goal = week !== undefined ? (doc.weekGoals[week] ?? '') : ''
  const lines: string[] = []
  if (opts.calendar?.text) lines.push(`Kalender: ${opts.calendar.text}`)
  if (kind === 'A' || kind === 'B') {
    const w = doc.run.warmup
    if (w) lines.push(`${w.label}: ${w.text}`)
    const part = doc.run[kind]
    if (part) lines.push(`${part.label}: ${weekPart(part.text, week)}`)
    const c = doc.run.cooldown
    if (c) lines.push(`${c.label}: ${c.text}`)
  }
  if (lines.length) sections.push({ key: 'run', title: 'Ablauf', text: lines.join('\n') })
  if (doc.strength && (opts.kraft || kind === 'A' || kind === 'B')) {
    const rows = doc.strength.rows.map((r) => `• ${r.name}: ${r.cells.filter((c) => c.value).map((c) => `${c.head} ${c.value}`).join(' · ')}`)
    sections.push({ key: 'strength', title: 'Kraft', text: [doc.strength.intro, ...rows].filter(Boolean).join('\n') })
  }
  if (doc.groups.length && (kind === 'A' || kind === 'B')) {
    const col = kind
    const rows = doc.groups
      .map((g) => {
        const cell = g.cells.find((c) => new RegExp(`\\b${col}\\b`).test(c.head))
        return cell?.value ? `• ${g.name}: ${cell.value}` : ''
      })
      .filter(Boolean)
    if (rows.length) sections.push({ key: 'groups', title: 'Gruppen', text: rows.join('\n') })
  }
  if (kind === 'DP1' && doc.stretching) sections.push({ key: 'stretching', title: 'Dehnen', text: doc.stretching })
  const day = dayOf(opts.date)
  const hints = day
    ? doc.sentences.filter((s) => new RegExp(`(?<!\\d)${day.replace('.', '\\.')}\\.(?!\\d)`).test(s) || new RegExp(`(?<!\\d)${+day.slice(0, 2)}\\.${+day.slice(3)}\\.(?!\\d)`).test(s))
    : []
  const all = [...hints, ...doc.general]
  if (all.length) sections.push({ key: 'hints', title: 'Hinweise', text: all.map((h) => `• ${h}`).join('\n') })
  return { goal, sections }
}

/** The sections joined to one note text with headings. */
export function sectionsText(sections: UnitSection[]): string {
  return sections.map((s) => `${s.title}\n${s.text}`).join('\n\n')
}
