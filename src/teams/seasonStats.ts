// Season evaluation of a squad: team record from the match reports and one row per player with
// training attendance, appearances, minutes, goals, assists and cards in a date range.

import { homeShare, homeShareText, type HomeEntry } from './homeProgram'
import { ratingTotal } from './performance'
import type { Attendance } from './attendance'
import { matchOutcome, matchScore, type Match } from './match'
import { matchLength, matchPlayerStats } from './matchStats'
import type { Team } from './team'
import { absenceDays } from './absence'

export interface DateRange {
  /** YYYY-MM-DD, inclusive; empty = open */
  from: string
  to: string
}

export type RangePreset = 'season' | 'first' | 'second' | 'all' | 'custom'

export const RANGE_PRESETS: { key: RangePreset; name: string }[] = [
  { key: 'season', name: 'Saison' },
  { key: 'first', name: 'Herbst' },
  { key: 'second', name: 'Frühjahr' },
  { key: 'all', name: 'Alles' },
  { key: 'custom', name: 'Frei' },
]

/** Football season (1 July – 30 June) containing the day; halves: July–December and January–June. */
export function presetRange(preset: Exclude<RangePreset, 'custom'>, today: string): DateRange {
  if (preset === 'all') return { from: '', to: '' }
  const year = Number(today.slice(0, 4))
  const start = Number(today.slice(5, 7)) >= 7 ? year : year - 1
  if (preset === 'first') return { from: `${start}-07-01`, to: `${start}-12-31` }
  if (preset === 'second') return { from: `${start + 1}-01-01`, to: `${start + 1}-06-30` }
  return { from: `${start}-07-01`, to: `${start + 1}-06-30` }
}

export function inRange(date: string, range: DateRange): boolean {
  if (!date) return range.from === '' && range.to === ''
  return (!range.from || date >= range.from) && (!range.to || date <= range.to)
}

export interface TeamRecord {
  games: number
  wins: number
  draws: number
  losses: number
  goalsFor: number
  goalsAgainst: number
}

export function teamRecord(matches: Match[]): TeamRecord {
  const r: TeamRecord = { games: matches.length, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0 }
  for (const m of matches) {
    const o = matchOutcome(m)
    if (o === 'S') r.wins++
    else if (o === 'U') r.draws++
    else r.losses++
    const s = matchScore(m)
    r.goalsFor += s.for
    r.goalsAgainst += s.against
  }
  return r
}

export interface PlayerSeasonRow {
  playerId: string
  name: string
  number: string
  /** Still in the squad (false = only found in old reports or attendance) */
  inSquad: boolean
  /** Sessions with an entry for the player, and how often present */
  trainings: number
  present: number
  excused: number
  absent: number
  injured: number
  /** present / trainings in percent, null without entries */
  attendancePct: number | null
  /** Individual home programme units from the planner (session kind `home`): recorded, present, percent */
  soloTrainings: number
  soloPresent: number
  soloPct: number | null
  /** Home programme: recorded weeks/periods, done, partly done, not done */
  homeRecorded: number
  homeDone: number
  homePartial: number
  homeMissed: number
  /** (done + half of partial) / recorded in percent, null without entries */
  homePct: number | null
  /** Days out (injured, sick, holiday …) in the range up to today, from the squad's absences */
  absenceDays: number
  appearances: number
  starts: number
  /** Sum of the known minutes */
  minutes: number
  /** Minutes of the matches the player was in the line-up for (starter or bench) */
  possibleMinutes: number
  /** minutes / possibleMinutes in percent, null without such matches */
  playPct: number | null
  /** Matches where the minutes were unknown (missing minute at a substitution) */
  unknownMinutes: number
  goals: number
  assists: number
  yellow: number
  yellowRed: number
  red: number
  /** Mean performance mark 0–5 of the rated matches / trainings (null = none rated; 0 = not played does not count) */
  matchMark: number | null
  matchMarks: number
  trainingMark: number | null
  trainingMarks: number
  /** Mean mark of the home programme, null without marks */
  homeMark: number | null
  /** Times "Man of the Match" in matches / trainings */
  motmMatches: number
  motmTrainings: number
}

function emptyRow(playerId: string, name: string, number: string, inSquad: boolean): PlayerSeasonRow {
  return {
    playerId,
    name,
    number,
    inSquad,
    trainings: 0,
    present: 0,
    excused: 0,
    absent: 0,
    injured: 0,
    attendancePct: null,
    soloTrainings: 0,
    soloPresent: 0,
    soloPct: null,
    homeRecorded: 0,
    homeDone: 0,
    homePartial: 0,
    homeMissed: 0,
    homePct: null,
    absenceDays: 0,
    appearances: 0,
    starts: 0,
    minutes: 0,
    possibleMinutes: 0,
    playPct: null,
    unknownMinutes: 0,
    goals: 0,
    assists: 0,
    yellow: 0,
    yellowRed: 0,
    red: 0,
    matchMark: null,
    matchMarks: 0,
    trainingMark: null,
    trainingMarks: 0,
    homeMark: null,
    motmMatches: 0,
    motmTrainings: 0,
  }
}

/**
 * Rows of the current squad plus former players who appear in the given reports (home programme
 * entries optional; with `absence` the days out in that range up to today are counted).
 */
export function playerSeasonRows(
  team: Team,
  matches: Match[],
  attendances: Attendance[],
  home: HomeEntry[] = [],
  absence?: { range: DateRange; today: string },
): PlayerSeasonRow[] {
  const rows = new Map<string, PlayerSeasonRow>()
  for (const p of team.players) {
    const row = emptyRow(p.id, p.name, p.number, true)
    if (absence) row.absenceDays = absenceDays(p.absences, absence.range, absence.today)
    rows.set(p.id, row)
  }
  for (const m of matches) {
    // Playing time share: every match the player was in the line-up for counts in full.
    for (const p of m.players) {
      const row = rows.get(p.playerId)
      if (row) row.possibleMinutes += matchLength(m)
    }
    for (const s of matchPlayerStats(m)) {
      let row = rows.get(s.playerId)
      if (!row) {
        if (!s.appeared) continue
        row = emptyRow(s.playerId, s.name, s.number, false)
        row.possibleMinutes = matchLength(m)
        rows.set(s.playerId, row)
      }
      if (!s.appeared) continue
      row.appearances++
      if (s.started) row.starts++
      if (s.minutes === null) row.unknownMinutes++
      else row.minutes += s.minutes
      row.goals += s.goals
      row.assists += s.assists
      row.yellow += s.yellow
      row.yellowRed += s.yellowRed
      row.red += s.red
    }
  }
  for (const a of attendances) {
    for (const [id, status] of Object.entries(a.statuses)) {
      const row = rows.get(id)
      // Players who left the squad and only appear in attendance are not listed (no name known).
      if (!row) continue
      if (a.solo) {
        row.soloTrainings++
        if (status === 'present') row.soloPresent++
        continue
      }
      row.trainings++
      row[status === 'present' ? 'present' : status]++
    }
  }
  // Performance marks: sums first, means below.
  const sums = new Map<string, { m: number; t: number }>()
  const addMark = (id: string, kind: 'm' | 't', total: number | null) => {
    const row = rows.get(id)
    if (!row || total === null) return
    const sum = sums.get(id) ?? { m: 0, t: 0 }
    sum[kind] += total
    sums.set(id, sum)
    if (kind === 'm') row.matchMarks++
    else row.trainingMarks++
  }
  for (const m of matches) for (const id of Object.keys(m.ratings?.players ?? {})) addMark(id, 'm', ratingTotal(m.ratings, id))
  for (const a of attendances) if (!a.solo) for (const id of Object.keys(a.ratings?.players ?? {})) addMark(id, 't', ratingTotal(a.ratings, id))
  for (const m of matches) if (m.ratings?.motm && rows.has(m.ratings.motm)) rows.get(m.ratings.motm)!.motmMatches++
  for (const a of attendances) if (!a.solo && a.ratings?.motm && rows.has(a.ratings.motm)) rows.get(a.ratings.motm)!.motmTrainings++
  for (const row of rows.values()) {
    const sum = sums.get(row.playerId)
    if (sum && row.matchMarks) row.matchMark = Math.round((sum.m / row.matchMarks) * 10) / 10
    if (sum && row.trainingMarks) row.trainingMark = Math.round((sum.t / row.trainingMarks) * 10) / 10
    row.attendancePct = row.trainings ? Math.round((row.present / row.trainings) * 100) : null
    row.soloPct = row.soloTrainings ? Math.round((row.soloPresent / row.soloTrainings) * 100) : null
    row.playPct = row.possibleMinutes ? Math.round((row.minutes / row.possibleMinutes) * 100) : null
    const share = homeShare(home, row.playerId)
    row.homeRecorded = share.recorded
    row.homeDone = share.done
    row.homePartial = share.partial
    row.homeMissed = share.missed
    row.homePct = share.pct
    row.homeMark = share.avgScore
  }
  return [...rows.values()]
}

export type SortKey = 'number' | 'name' | 'attendancePct' | 'soloPct' | 'homePct' | 'mark' | 'absenceDays' | 'appearances' | 'starts' | 'minutes' | 'playPct' | 'goals' | 'assists' | 'cards'

export const SORT_COLUMNS: { key: SortKey; name: string; title: string }[] = [
  { key: 'number', name: 'Nr.', title: 'Rückennummer' },
  { key: 'name', name: 'Spieler', title: 'Name' },
  { key: 'attendancePct', name: 'Training', title: 'Trainingsbeteiligung (da / eingetragen)' },
  { key: 'soloPct', name: 'HP', title: 'Heimprogramm-Einheiten aus dem Planer (Art „Heimprogramm“, Einzeltraining): da / eingetragen – zählt nicht bei „Training“' },
  { key: 'homePct', name: 'Heim', title: 'Heimprogramm (gemacht, teilweise zählt halb / eingetragen)' },
  { key: 'mark', name: 'Note', title: 'Leistungsnote 0–5: Schnitt der bewerteten Spiele / Trainings (0 = nicht eingesetzt zählt nicht); 🏆 = wie oft Man of the Match' },
  { key: 'absenceDays', name: 'Ausfall', title: 'Ausfalltage laut Kader (verletzt, krank, Urlaub …) im Zeitraum bis heute' },
  { key: 'appearances', name: 'Einsätze', title: 'Spiele mit Einsatz' },
  { key: 'starts', name: 'Startelf', title: 'davon in der Startelf' },
  { key: 'minutes', name: 'Minuten', title: 'Spielminuten' },
  { key: 'playPct', name: 'Spielzeit', title: 'Spielzeit: Minuten von den möglichen Minuten der Spiele, in deren Aufstellung (Startelf oder Bank) der Spieler stand' },
  { key: 'goals', name: 'Tore', title: 'Tore' },
  { key: 'assists', name: 'Vorl.', title: 'Vorlagen' },
  { key: 'cards', name: 'Karten', title: 'Gelb / Gelb-Rot / Rot' },
]

const cardWeight = (r: PlayerSeasonRow) => r.red * 100 + r.yellowRed * 10 + r.yellow
const numberValue = (r: PlayerSeasonRow) => {
  const n = Number.parseInt(r.number, 10)
  return Number.isNaN(n) ? Number.POSITIVE_INFINITY : n
}

/** Sorted rows: number and name ascending, numbers by default descending (most first). */
export function sortRows(rows: PlayerSeasonRow[], key: SortKey, descending: boolean): PlayerSeasonRow[] {
  const value = (r: PlayerSeasonRow): number | string => {
    switch (key) {
      case 'number':
        return numberValue(r)
      case 'name':
        return r.name.toLocaleLowerCase('de')
      case 'attendancePct':
        return r.attendancePct ?? -1
      case 'soloPct':
        return r.soloPct ?? -1
      case 'homePct':
        return r.homePct ?? -1
      case 'playPct':
        return r.playPct ?? -1
      case 'mark':
        return (r.matchMark ?? -1) * 100 + (r.trainingMark ?? -1)
      case 'cards':
        return cardWeight(r)
      default:
        return r[key]
    }
  }
  const sorted = [...rows].sort((a, b) => {
    const va = value(a)
    const vb = value(b)
    const c = typeof va === 'string' ? va.localeCompare(String(vb), 'de') : va - (vb as number) || 0
    return c || numberValue(a) - numberValue(b)
  })
  return descending ? sorted.reverse() : sorted
}

/** Default direction when a column is chosen. */
export function defaultDescending(key: SortKey): boolean {
  return key !== 'number' && key !== 'name'
}

export function attendanceText(r: PlayerSeasonRow): string {
  return r.attendancePct === null ? '–' : `${r.attendancePct} % (${r.present}/${r.trainings})`
}

export function soloText(r: PlayerSeasonRow): string {
  return r.soloPct === null ? '–' : `${r.soloPct} % (${r.soloPresent}/${r.soloTrainings})`
}

export function homeText(r: PlayerSeasonRow): string {
  return homeShareText({ pct: r.homePct, done: r.homeDone, partial: r.homePartial, recorded: r.homeRecorded })
}

export function cardsText(r: PlayerSeasonRow): string {
  return [r.yellow, r.yellowRed, r.red].some(Boolean) ? `${r.yellow}/${r.yellowRed}/${r.red}` : ''
}

function csvCell(value: string | number): string {
  const s = String(value)
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Table for Excel (semicolon-separated, as German Excel expects; UTF-8 with BOM). */
const decimal = (n: number | null) => (n === null ? '' : String(n).replace('.', ','))

/** "7,2 / 6,8" (matches / trainings), "–" without marks. */
export function markPairText(r: Pick<PlayerSeasonRow, 'matchMark' | 'trainingMark'>): string {
  if (r.matchMark === null && r.trainingMark === null) return '–'
  return `${decimal(r.matchMark) || '–'} / ${decimal(r.trainingMark) || '–'}`
}

export function seasonCsv(rows: PlayerSeasonRow[], extra: string[] = []): string {
  const header = [
    'Nr.',
    'Name',
    'Trainings eingetragen',
    'da',
    'entschuldigt',
    'fehlt',
    'verletzt',
    'Trainingsbeteiligung %',
    'HP-Einheiten eingetragen',
    'HP-Einheiten da',
    'HP-Einheiten %',
    'Heimprogramm eingetragen',
    'Heimprogramm gemacht',
    'Heimprogramm teilweise',
    'Heimprogramm nicht gemacht',
    'Heimprogramm %',
    'Ausfalltage',
    'Einsätze',
    'Startelf',
    'Minuten',
    'Spielzeit %',
    'Tore',
    'Vorlagen',
    'Gelb',
    'Gelb-Rot',
    'Rot',
    'Note Spiele Ø',
    'Spiele bewertet',
    'Note Training Ø',
    'Trainings bewertet',
    'Note Heimprogramm Ø',
    'Man of the Match Spiele',
    'Man of the Match Training',
  ]
  const lines = rows.map((r) =>
    [
      r.number,
      r.name,
      r.trainings,
      r.present,
      r.excused,
      r.absent,
      r.injured,
      r.attendancePct ?? '',
      r.soloTrainings,
      r.soloPresent,
      r.soloPct ?? '',
      r.homeRecorded,
      r.homeDone,
      r.homePartial,
      r.homeMissed,
      r.homePct ?? '',
      r.absenceDays,
      r.appearances,
      r.starts,
      r.minutes,
      r.playPct ?? '',
      r.goals,
      r.assists,
      r.yellow,
      r.yellowRed,
      r.red,
      decimal(r.matchMark),
      r.matchMarks,
      decimal(r.trainingMark),
      r.trainingMarks,
      decimal(r.homeMark),
      r.motmMatches,
      r.motmTrainings,
    ]
      .map(csvCell)
      .join(';'),
  )
  return '﻿' + [header.join(';'), ...lines, ...(extra.length ? ['', ...extra] : [])].join('\r\n') + '\r\n'
}
