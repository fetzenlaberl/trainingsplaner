// "🎨 Notenübersicht": all performance marks of a squad at a glance – players × matches and/or
// trainings, coloured cells, Man of the Match, average and current form. Reads only the stored
// ratings (match.ratings, attendance.ratings); nothing new is stored.

import type { Attendance } from './attendance'
import { playersByNumber } from './attendance'
import type { Match } from './match'
import { isMotm, notPlayed, NOT_PLAYED, ratingTotal, type Ratings } from './performance'
import { safeCell } from './tagExport'
import type { Team } from './team'

export type GridSource = 'matches' | 'trainings' | 'both'
export type GridSort = 'number' | 'average' | 'form'

export const GRID_SOURCES: { key: GridSource; name: string }[] = [
  { key: 'matches', name: 'Spiele' },
  { key: 'trainings', name: 'Trainings' },
  { key: 'both', name: 'Beides' },
]
export const GRID_SORTS: { key: GridSort; name: string }[] = [
  { key: 'number', name: 'Nummer' },
  { key: 'average', name: 'Schnitt' },
  { key: 'form', name: 'Form' },
]

/** How many of the latest marks make the "form" */
export const FORM_COUNT = 3
/** Form this much above/below the average gets an arrow */
const TREND_STEP = 0.3

export interface GridColumn {
  kind: 'match' | 'training'
  /** Match id or session id (= attendance id) */
  id: string
  date: string
  /** Opponent or session title */
  label: string
}

export interface GridCell {
  /** 0 = not played, 1–5 (with criteria one decimal), null = not rated */
  mark: number | null
  motm: boolean
}

export interface GridRow {
  playerId: string
  number: string
  name: string
  cells: GridCell[]
  /** Average of the marks 1–5 (one decimal), null without marks */
  average: number | null
  /** Number of marks 1–5 */
  marks: number
  motm: number
  /** Average of the latest FORM_COUNT marks, null without marks */
  form: number | null
  /** Form clearly above/below the average (only from FORM_COUNT + 1 marks) */
  trend: 'up' | 'down' | null
}

export interface MarkGrid {
  columns: GridColumn[]
  rows: GridRow[]
}

const round1 = (n: number) => Math.round(n * 10) / 10
const mean = (list: number[]) => (list.length ? round1(list.reduce((a, b) => a + b, 0) / list.length) : null)
const hasEntries = (r: Ratings | undefined): r is Ratings => !!r && (Object.keys(r.players).length > 0 || !!r.motm)

function cellOf(r: Ratings, playerId: string): GridCell {
  const motm = isMotm(r, playerId)
  if (notPlayed(r, playerId)) return { mark: NOT_PLAYED, motm }
  return { mark: ratingTotal(r, playerId), motm }
}

/**
 * The grid of a squad: one column per rated match/training (oldest first), one row per squad player.
 * `sessionTitles` names the trainings (attendance id = session id).
 */
export function markGrid(team: Team, matches: Match[], attendance: Attendance[], source: GridSource, sessionTitles: Record<string, string> = {}): MarkGrid {
  const events: (GridColumn & { ratings: Ratings })[] = []
  if (source !== 'trainings')
    for (const m of matches) if (m.teamId === team.id && hasEntries(m.ratings)) events.push({ kind: 'match', id: m.id, date: m.date, label: m.opponent.trim() || 'Spiel', ratings: m.ratings })
  if (source !== 'matches')
    for (const a of attendance)
      if (a.teamId === team.id && hasEntries(a.ratings)) events.push({ kind: 'training', id: a.id, date: a.date, label: sessionTitles[a.id]?.trim() || 'Training', ratings: a.ratings })
  events.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === b.kind ? 0 : a.kind === 'training' ? -1 : 1))
  const columns = events.map(({ ratings: _r, ...c }) => c)
  const rows = playersByNumber(team.players).map((p): GridRow => {
    const cells = events.map((e) => cellOf(e.ratings, p.id))
    const marks = cells.map((c) => c.mark).filter((n): n is number => n !== null && n !== NOT_PLAYED)
    const average = mean(marks)
    const form = mean(marks.slice(-FORM_COUNT))
    let trend: GridRow['trend'] = null
    if (average !== null && form !== null && marks.length > FORM_COUNT) {
      if (form - average >= TREND_STEP) trend = 'up'
      else if (average - form >= TREND_STEP) trend = 'down'
    }
    return {
      playerId: p.id,
      number: p.number,
      name: p.name.trim(),
      cells,
      average,
      marks: marks.length,
      motm: cells.filter((c) => c.motm).length,
      form,
      trend,
    }
  })
  return { columns, rows }
}

/** Rows sorted; players without marks always last for average/form. */
export function sortGridRows(rows: GridRow[], key: GridSort): GridRow[] {
  if (key === 'number') return rows
  const value = (r: GridRow) => (key === 'average' ? r.average : r.form)
  return [...rows].sort((a, b) => {
    const va = value(a)
    const vb = value(b)
    if (va === null || vb === null) return va === null ? (vb === null ? 0 : 1) : -1
    return vb - va || b.marks - a.marks
  })
}

const decimal = (n: number | null) => (n === null ? '' : String(n).replace('.', ','))

/** Short column heading: "12.12. Zettelberg" */
export function columnTitle(c: GridColumn): string {
  const [, m, d] = c.date.split('-')
  return `${d && m ? `${d}.${m}. ` : ''}${c.label}`
}

/** Cell text: "4", "3,5", "0", "4 🏆" in the app; the CSV writes "MotM" instead of the cup. */
export function cellText(c: GridCell, motmMark = ' 🏆'): string {
  if (c.mark === null) return c.motm ? motmMark.trim() : ''
  return decimal(c.mark) + (c.motm ? motmMark : '')
}

/** Table for Excel: one column per match/training, then average, marks, form and Man of the Match. */
export function markGridCsv(grid: MarkGrid): string {
  const kind = (c: GridColumn) => (c.kind === 'match' ? 'Spiel' : 'Training')
  const head = ['Nr.', 'Name', ...grid.columns.map((c) => `${kind(c)} ${columnTitle(c)}`), 'Schnitt', 'Noten', `Form (letzte ${FORM_COUNT})`, 'Man of the Match']
  const lines = grid.rows.map((r) => [r.number, r.name, ...r.cells.map((c) => cellText(c, ' MotM')), decimal(r.average), r.marks, decimal(r.form), r.motm])
  return '﻿' + [head, ...lines].map((l) => l.map(safeCell).join(';')).join('\r\n') + '\r\n'
}
