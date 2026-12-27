// Reading what the players did from outside the app: a CSV table (one row per player, one column
// per unit or week, optional "Note" columns – also the app's own participant CSV) or text such as
// messages copied from the group chat ("[28.12.26, 19:03] Max Muster: A + Kraft erledigt").
// Every hit is shown in a preview before it is written.

import { mondayOf } from '../sessions/season'
import { fromOldMark } from './performance'
import { HOME_SCORE_SCALE, isUnitKey, MAX_SCORE, MIN_SCORE, periodLabel, programPeriods, unitOf, WHOLE_PERIOD, type HomeProgram, type HomeStatus } from './homeProgram'
import { parseDay } from './homePlanImport'
import type { Team, TeamPlayer } from './team'

export interface ResultHit {
  playerId: string
  period: string
  /** null = leave the status as it is (only a mark was found) */
  status: HomeStatus | null
  score: number | null
  /** The line or cell it came from, for the preview */
  source: string
}

export interface ResultsRead {
  hits: ResultHit[]
  /** Lines or rows that could not be matched */
  unknown: string[]
}

const norm = (s: string) =>
  s
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\s.'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleLowerCase('de')

/**
 * The squad player meant by a name and/or number: same full name, else a unique first or last
 * name (or name start), else the number. Null when none or several fit.
 */
export function findPlayer(players: TeamPlayer[], name: string, number = ''): TeamPlayer | null {
  const n = norm(name)
  const num = number.trim().replace(/^#/, '')
  const one = (list: TeamPlayer[]) => (list.length === 1 ? list[0] : null)
  if (n) {
    const full = one(players.filter((p) => norm(p.name) === n))
    if (full) return full
    const words = n.split(' ')
    const byWord = one(players.filter((p) => norm(p.name).split(' ').some((w) => words.includes(w) && w.length > 1)))
    if (byWord) return byWord
    const byStart = one(players.filter((p) => norm(p.name) && (norm(p.name).startsWith(n) || n.startsWith(norm(p.name)))))
    if (byStart) return byStart
  }
  if (num) return one(players.filter((p) => p.number.trim() === num))
  return null
}

/** A status from a table cell: ✓/x/ja/gemacht, ½/teilweise, ✗/nein/nicht gemacht. */
export function statusFromCell(cell: string): HomeStatus | null {
  const c = cell.trim().toLocaleLowerCase('de')
  if (!c || /^[–—-]$/.test(c)) return null
  if (/^(k|krank|verletzt|verl|kv|k\/v)$/.test(c)) return 'sick'
  if (/^(r|reha|rehab|eigen|eigenes|eigenständig|eigenes programm)$/.test(c)) return 'own'
  if (/^(½|1\/2|teilweise|teils|halb|t|0[,.]5)$/.test(c)) return 'partial'
  if (/^(✗|✘|❌|nein|n|0|nicht gemacht|nicht|missed|no)$/.test(c)) return 'missed'
  if (/^(✓|✔|✅|x|ja|j|1|gemacht|erledigt|done|ok|yes|\+)$/.test(c)) return 'done'
  return null
}

/** A mark 0–5; 6–10 are read as old 1–10 marks and converted (8 → 4). */
export function scoreFrom(cell: string): number | null {
  const m = /^\s*(\d{1,2})\s*$/.exec(cell)
  if (!m) return null
  const n = +m[1]
  if (n >= MIN_SCORE && n <= MAX_SCORE) return n
  return n <= 10 ? fromOldMark(n) : null
}

/** The period a column heading means: its label, a unit's title or day, a Monday/"KW". */
function periodOfHeading(heading: string, program: HomeProgram, periods: string[]): string | null {
  const h = norm(heading)
  if (!h) return null
  const exact = periods.find((p) => norm(periodLabel(p, program)) === h)
  if (exact) return exact
  if (program.units?.length) {
    const byTitle = periods.filter((p) => {
      const title = norm(unitOf(program, p)?.title ?? '')
      return title && (h.includes(title) || title.includes(h))
    })
    if (byTitle.length === 1) return byTitle[0]
    const day = /(\d{1,2}\.\d{1,2}\.(?:\d{2,4})?)/.exec(heading)
    const date = day && parseDay(day[1], program.from)
    if (date) {
      const sameDay = periods.filter((p) => unitOf(program, p)?.date === date)
      if (sameDay.length === 1) return sameDay[0]
      const both = sameDay.find((p) => byTitle.includes(p))
      if (both) return both
    }
    return null
  }
  if (!program.weekly) return /zeitraum|gesamt|gemacht|status|heimprogramm/.test(h) ? WHOLE_PERIOD : null
  const kw = /kw\s*(\d{1,2})/.exec(h)
  if (kw) return periods.find((p) => norm(periodLabel(p)).startsWith(`kw ${+kw[1]} `)) ?? null
  const day = /(\d{1,2}\.\d{1,2}\.(?:\d{2,4})?)/.exec(heading)
  const date = day && parseDay(day[1], program.from)
  return date ? (periods.find((p) => p === mondayOf(date)) ?? null) : null
}

function csvCells(line: string, sep: string): string[] {
  const cells: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') {
        cell += '"'
        i++
      } else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === sep) {
      cells.push(cell)
      cell = ''
    } else cell += c
  }
  cells.push(cell)
  return cells.map((x) => x.trim())
}

/**
 * A table with one row per player: columns "Nr." and "Name" (or one with both), then a column per
 * unit/week (✓/½/✗, ja/nein …), each optionally followed by a "Note" column with 0–5 (6–10 = old marks, converted).
 */
export function resultsFromCsv(text: string, program: HomeProgram, team: Team): ResultsRead {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim())
  const read: ResultsRead = { hits: [], unknown: [] }
  if (lines.length < 2) return read
  const sep = ['\t', ';', ','].map((s) => [s, lines[0].split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0]
  const head = csvCells(lines[0], sep)
  const periods = programPeriods(program)
  const lower = head.map((h) => h.toLocaleLowerCase('de'))
  const numberCol = lower.findIndex((h) => /^(nr\.?|nummer|#|rückennummer)$/.test(h))
  let nameCol = lower.findIndex((h) => /^(name|spieler|spielerin|vorname)$/.test(h))
  if (nameCol < 0) nameCol = numberCol === 0 ? 1 : 0
  // Columns with their period; a "Note" column belongs to the period column before it.
  const columns: { index: number; period: string; kind: 'status' | 'score' }[] = []
  head.forEach((h, i) => {
    if (i === nameCol || i === numberCol) return
    if (/^(note|leistung|bewertung)$/i.test(h.trim())) {
      const before = [...columns].reverse().find((c) => c.kind === 'status' && c.index < i)
      if (before) columns.push({ index: i, period: before.period, kind: 'score' })
      return
    }
    const period = periodOfHeading(h, program, periods)
    if (period) columns.push({ index: i, period, kind: 'status' })
  })
  if (!columns.length && periods.length === 1) {
    const statusCol = head.findIndex((_, i) => i !== nameCol && i !== numberCol)
    if (statusCol >= 0) columns.push({ index: statusCol, period: periods[0], kind: 'status' })
  }
  for (const line of lines.slice(1)) {
    const cells = csvCells(line, sep)
    const name = cells[nameCol] ?? ''
    if (!name && !(numberCol >= 0 && cells[numberCol])) continue
    // Totals below the table ("gemacht", "offen") are no players.
    if (!(numberCol >= 0 && cells[numberCol]) && /^(gemacht|teilweise|nicht gemacht|krank \/ verletzt|reha \/ eigenes programm|offen|summe|gesamt)$/i.test(name)) continue
    const player = findPlayer(team.players, name, numberCol >= 0 ? cells[numberCol] : '')
    if (!player) {
      read.unknown.push(line)
      continue
    }
    const byPeriod = new Map<string, ResultHit>()
    for (const col of columns) {
      const cell = cells[col.index] ?? ''
      const hit = byPeriod.get(col.period) ?? { playerId: player.id, period: col.period, status: null, score: null, source: `${name}: ${head[col.index]}` }
      if (col.kind === 'status') {
        hit.status = statusFromCell(cell)
        // "✓ 8" or "8" in one cell: the number is the mark.
        const mark = /(\d{1,2})\s*$/.exec(cell)
        if (mark && hit.status === null) hit.score = scoreFrom(mark[1])
        else if (mark && /\s/.test(cell.trim())) hit.score = scoreFrom(mark[1])
      } else hit.score = scoreFrom(cell)
      byPeriod.set(col.period, hit)
    }
    for (const hit of byPeriod.values()) if (hit.status !== null || hit.score !== null) read.hits.push(hit)
  }
  return read
}

const CHAT_LINE = /^\[?(\d{1,2}\.\d{1,2}\.\d{2,4}),?\s+\d{1,2}:\d{2}(?::\d{2})?\]?\s*(?:[-–]\s*)?([^:]{1,60}):\s*(.*)$/
const PLAIN_LINE = /^\s*(?:(\d{1,2}\.\d{1,2}\.(?:\d{2,4})?)\s*[,:-]?\s*)?([^:]{2,60}):\s*(.+)$/

/** Status from a free message: done unless it says "nicht"/"teilweise". */
export function statusFromText(text: string): HomeStatus {
  const t = text.toLocaleLowerCase('de')
  if (/nicht (gemacht|geschafft|machen|trainiert)|ausgelassen|ausgefallen|kein[e]? zeit|✗|❌|✘/.test(t)) return 'missed'
  if (/teilweise|nur (die )?hälfte|halb|½|nur teil|abgebrochen/.test(t)) return 'partial'
  if (/\b(krank|verletzt|verletzung|grippe|fieber)\b/.test(t)) return 'sick'
  if (/\breha\b|eigenes programm|eigenständig|individuell/.test(t)) return 'own'
  return 'done'
}

/** Short words of a unit's title that identify it in a message ("a", "b", "dp1", "kraft"). */
function unitWords(title: string): string[] {
  return norm(title)
    .replace(/\bheimprogramm\b|\bw\d+\b|\bwoche \d+\b|\bempfohlen\b/g, ' ')
    .split(/[\s.·+]+/)
    .filter(Boolean)
}

function mentions(text: string, word: string): boolean {
  // Single letters ("A", "B") only as a capital standing alone, so "a" in a sentence does not count.
  if (word.length === 1) return new RegExp(`(^|[^\\p{L}])${word.toUpperCase()}([^\\p{L}]|$)`, 'u').test(text)
  return new RegExp(`(^|[^\\p{L}\\p{N}])${word}([^\\p{L}\\p{N}]|$)`, 'iu').test(text)
}

/** The unit a message (sent on `date`, if known) is about; null when unclear. */
function unitForMessage(program: HomeProgram, text: string, date: string | null): string | null {
  const units = program.units ?? []
  const scored = units
    .map((u) => ({ u, hits: unitWords(u.title).filter((w) => mentions(text, w)).length }))
    .filter((x) => x.hits > 0)
  const best = Math.max(0, ...scored.map((x) => x.hits))
  let candidates = scored.filter((x) => x.hits === best).map((x) => x.u)
  if (!candidates.length && date) candidates = units.filter((u) => u.date <= date && u.date >= addDaysIso(date, -2))
  if (!candidates.length) return null
  if (!date) return candidates.length === 1 ? `u:${candidates[0].id}` : null
  // The latest one on or before the message day (a day later counts too), else the nearest.
  const before = candidates.filter((u) => u.date <= addDaysIso(date, 1)).sort((a, b) => b.date.localeCompare(a.date))[0]
  const chosen = before ?? [...candidates].sort((a, b) => Math.abs(dayNumber(a.date) - dayNumber(date)) - Math.abs(dayNumber(b.date) - dayNumber(date)))[0]
  return `u:${chosen.id}`
}

const dayNumber = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000
const addDaysIso = (iso: string, n: number) => new Date((dayNumber(iso) + n) * 86400000).toISOString().slice(0, 10)

/**
 * Messages copied from the group chat (WhatsApp format with date and time, or "Name: text" lines):
 * who sent it, which unit it is about (words of the title like "A", "B", "DP1", "Kraft" and the day)
 * and whether it was done. Lines without a sender belong to the message before.
 * `fallback` is the period shown in the app (for messages without day or unit).
 */
export function resultsFromChat(text: string, program: HomeProgram, team: Team, fallback: string): ResultsRead {
  const messages: { date: string | null; sender: string; text: string; line: string }[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/[‎‏‪-‮]/g, '').trim()
    if (!line) continue
    const chat = CHAT_LINE.exec(line) ?? PLAIN_LINE.exec(line)
    if (chat) messages.push({ date: chat[1] ? parseDay(chat[1], program.from) : null, sender: chat[2].trim(), text: chat[3], line })
    else if (messages.length) {
      const last = messages[messages.length - 1]
      last.text += `\n${line}`
      last.line += ` ${line}`
    } else messages.push({ date: null, sender: '', text: line, line })
  }
  const read: ResultsRead = { hits: [], unknown: [] }
  const periods = programPeriods(program)
  const seen = new Map<string, ResultHit>()
  for (const m of messages) {
    // "Max Muster", "~ Max", "+43 660 …" (unknown number) – only names can be matched.
    const player = m.sender ? findPlayer(team.players, m.sender.replace(/^~\s*/, '')) : null
    if (!player) {
      read.unknown.push(m.line)
      continue
    }
    let period: string | null
    if (program.units?.length) period = unitForMessage(program, m.text, m.date)
    else if (!program.weekly) period = WHOLE_PERIOD
    else period = m.date ? (periods.find((p) => p === mondayOf(m.date!)) ?? null) : null
    if (!period && periods.includes(fallback) && (!isUnitKey(fallback) || !m.date)) period = fallback
    if (!period || !periods.includes(period)) {
      read.unknown.push(m.line)
      continue
    }
    const mark = /\bnote\s*[:=]?\s*(\d{1,2})\b/i.exec(m.text)
    const hit: ResultHit = { playerId: player.id, period, status: statusFromText(m.text), score: mark ? scoreFrom(mark[1]) : null, source: m.line.slice(0, 160) }
    // The latest message of a player about a period wins.
    seen.set(`${player.id}|${period}`, hit)
  }
  read.hits = [...seen.values()]
  return read
}

/** Writes the hits into the programme (status and/or mark; existing entries are replaced). */
export function applyResults(program: HomeProgram, hits: ResultHit[], now: number): HomeProgram {
  const results = { ...program.results }
  const scores = { ...(program.scores ?? {}) }
  for (const h of hits) {
    if (h.status) results[h.period] = { ...(results[h.period] ?? {}), [h.playerId]: h.status }
    if (h.score !== null) scores[h.period] = { ...(scores[h.period] ?? {}), [h.playerId]: h.score }
  }
  const next: HomeProgram = { ...program, results, updatedAt: now }
  if (Object.keys(scores).length) {
    next.scores = scores
    next.scoreScale = HOME_SCORE_SCALE
  }
  return next
}
