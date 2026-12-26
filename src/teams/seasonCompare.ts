// Compares two date ranges of a squad ("⚖ Vergleichen"): team record and one row per player.
// Everything is per game or in percent, so ranges with a different number of games stay comparable.
import type { Attendance } from './attendance'
import type { Match } from './match'
import { inRange, playerSeasonRows, presetRange, teamRecord, type DateRange, type PlayerSeasonRow } from './seasonStats'
import type { Team } from './team'

export type ComparePreset = 'halves' | 'autumn' | 'custom'

export const COMPARE_PRESETS: { key: ComparePreset; name: string }[] = [
  { key: 'halves', name: 'Herbst ↔ Frühjahr' },
  { key: 'autumn', name: 'Juli–Sept. ↔ Okt.–Dez.' },
  { key: 'custom', name: 'Frei' },
]

export interface RangePair {
  before: DateRange
  after: DateRange
}

export function compareRanges(preset: Exclude<ComparePreset, 'custom'>, today: string): RangePair {
  const first = presetRange('first', today)
  if (preset === 'halves') return { before: first, after: presetRange('second', today) }
  const year = first.from.slice(0, 4)
  return { before: { from: first.from, to: `${year}-09-30` }, after: { from: `${year}-10-01`, to: first.to } }
}

/** What is wrong with the chosen ranges, or null. */
export function rangeProblem({ before, after }: RangePair): string | null {
  const backwards = (r: DateRange) => r.from !== '' && r.to !== '' && r.from > r.to
  if (backwards(before) || backwards(after)) return 'Bei einem Zeitraum liegt „Von“ nach „Bis“.'
  const startsBeforeEnd = (a: DateRange, b: DateRange) => a.from === '' || b.to === '' || a.from <= b.to
  if (startsBeforeEnd(before, after) && startsBeforeEnd(after, before)) return 'Die Zeiträume überschneiden sich. Spiele und Trainings aus beiden zählen doppelt.'
  return null
}

/** Below this many games / trainings / marks in one of the ranges no change is shown. */
export const MIN_DATA = 3

export interface CompareValue {
  before: number | null
  after: number | null
  /** after − before; null when a side has no value or too little data */
  change: number | null
  /** Both sides have a value, but at least one from fewer than MIN_DATA entries */
  thin: boolean
}

function compareValue(before: number | null, after: number | null, countBefore: number, countAfter: number, digits: number): CompareValue {
  const both = before !== null && after !== null
  const thin = both && Math.min(countBefore, countAfter) < MIN_DATA
  const f = 10 ** digits
  return { before, after, thin, change: both && !thin ? Math.round((after - before) * f) / f : null }
}

/** Played: planned matches must not count as 0:0. */
export function isPlayed(match: Match, today: string): boolean {
  if (match.date === today) return match.goalsFor !== null || match.goalsAgainst !== null || match.events.length > 0
  return match.date !== '' && match.date < today
}

export interface TeamCompareRow {
  key: 'points' | 'for' | 'against' | 'attendance'
  name: string
  unit: '' | '%'
  /** Fewer is better (goals against) */
  lowerIsBetter: boolean
  value: CompareValue
}

export type PlayerMetric = 'attendance' | 'play' | 'matchMark' | 'trainingMark'

export const PLAYER_METRICS: { key: PlayerMetric; name: string; unit: '' | '%'; title: string }[] = [
  { key: 'attendance', name: 'Training', unit: '%', title: 'Trainingsbeteiligung' },
  { key: 'play', name: 'Spielzeit', unit: '%', title: 'Anteil an den möglichen Minuten der Spiele, in deren Aufstellung der Spieler stand' },
  { key: 'matchMark', name: 'Note Spiele', unit: '', title: 'Schnitt der Leistungsnoten 0–5 aus Spielen' },
  { key: 'trainingMark', name: 'Note Training', unit: '', title: 'Schnitt der Leistungsnoten 0–5 aus Trainings' },
]

export interface PlayerCompareRow {
  playerId: string
  name: string
  number: string
  values: Record<PlayerMetric, CompareValue>
  before: PlayerSeasonRow
  after: PlayerSeasonRow
}

export interface SeasonComparison {
  /** Matches and trainings with attendance in each range */
  games: { before: number; after: number }
  trainings: { before: number; after: number }
  records: { before: ReturnType<typeof teamRecord>; after: ReturnType<typeof teamRecord> }
  team: TeamCompareRow[]
  /** The current squad in its order */
  players: PlayerCompareRow[]
}

export function compareSeason(team: Team, matches: Match[], attendance: Attendance[], ranges: RangePair, today: string): SeasonComparison {
  const side = (range: DateRange) => {
    const m = matches.filter((x) => isPlayed(x, today) && inRange(x.date, range))
    const a = attendance.filter((x) => inRange(x.date, range))
    const rows = playerSeasonRows(team, m, a)
    const entries = rows.reduce((sum, r) => sum + r.trainings, 0)
    const present = rows.reduce((sum, r) => sum + r.present, 0)
    const lineups = new Map<string, number>()
    for (const x of m) for (const p of x.players) lineups.set(p.playerId, (lineups.get(p.playerId) ?? 0) + 1)
    const record = teamRecord(m)
    const perGame = (n: number) => (record.games ? n / record.games : null)
    return { rows, record, lineups, trainings: a.filter((x) => Object.keys(x.statuses).length > 0).length, perGame, attendancePct: entries ? Math.round((present / entries) * 100) : null }
  }
  const b = side(ranges.before)
  const a = side(ranges.after)
  const game = (key: TeamCompareRow['key'], name: string, pick: (r: ReturnType<typeof teamRecord>) => number, lowerIsBetter = false): TeamCompareRow => ({
    key,
    name,
    unit: '',
    lowerIsBetter,
    value: compareValue(b.perGame(pick(b.record)), a.perGame(pick(a.record)), b.record.games, a.record.games, 2),
  })
  const after = new Map(a.rows.map((r) => [r.playerId, r]))
  return {
    games: { before: b.record.games, after: a.record.games },
    trainings: { before: b.trainings, after: a.trainings },
    records: { before: b.record, after: a.record },
    team: [
      game('points', 'Punkte pro Spiel', (r) => r.wins * 3 + r.draws),
      game('for', 'Tore pro Spiel', (r) => r.goalsFor),
      game('against', 'Gegentore pro Spiel', (r) => r.goalsAgainst, true),
      { key: 'attendance', name: 'Trainingsbeteiligung', unit: '%', lowerIsBetter: false, value: compareValue(b.attendancePct, a.attendancePct, b.trainings, a.trainings, 0) },
    ],
    players: b.rows
      .filter((r) => r.inSquad)
      .map((r) => {
        const n = after.get(r.playerId)!
        return {
          playerId: r.playerId,
          name: r.name,
          number: r.number,
          before: r,
          after: n,
          values: {
            attendance: compareValue(r.attendancePct, n.attendancePct, r.trainings, n.trainings, 0),
            play: compareValue(r.playPct, n.playPct, b.lineups.get(r.playerId) ?? 0, a.lineups.get(r.playerId) ?? 0, 0),
            matchMark: compareValue(r.matchMark, n.matchMark, r.matchMarks, n.matchMarks, 1),
            trainingMark: compareValue(r.trainingMark, n.trainingMark, r.trainingMarks, n.trainingMarks, 1),
          },
        }
      }),
  }
}

export type CompareSort = 'number' | 'name' | PlayerMetric

/** By a metric: biggest gain first (or biggest loss); players without a change always last. */
export function sortComparison(rows: PlayerCompareRow[], key: CompareSort, descending: boolean): PlayerCompareRow[] {
  const nr = (r: PlayerCompareRow) => Number.parseInt(r.number, 10) || 1000
  const dir = descending ? -1 : 1
  return [...rows].sort((x, y) => {
    if (key === 'name') return dir * x.name.localeCompare(y.name, 'de') || nr(x) - nr(y)
    if (key === 'number') return dir * (nr(x) - nr(y))
    const a = x.values[key].change
    const b = y.values[key].change
    if (a === null || b === null) return a === b ? nr(x) - nr(y) : a === null ? 1 : -1
    return dir * (a - b) || nr(x) - nr(y)
  })
}

const number = (n: number) => n.toLocaleString('de', { maximumFractionDigits: 2 })
export const valueText = (n: number | null, unit: '' | '%') => (n === null ? '–' : `${number(n)}${unit ? ' %' : ''}`)

/** "▲ 12", "▼ 0,4", "= gleich", "zu wenig Daten" or "" */
export function changeText(value: CompareValue): string {
  if (value.thin) return 'zu wenig Daten'
  if (value.change === null) return ''
  if (value.change === 0) return '= gleich'
  return `${value.change > 0 ? '▲' : '▼'} ${number(Math.abs(value.change))}`
}
