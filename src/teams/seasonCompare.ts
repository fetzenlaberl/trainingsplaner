// Compares two date ranges of a squad ("⚖ Vergleichen"): team record and one row per player.
// Everything is per game or in percent, so ranges with a different number of games stay comparable.
import type { Attendance } from './attendance'
import { isPlayed, type Match } from './match'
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
    return { rows, record, lineups, trainings: a.filter((x) => !x.solo && Object.keys(x.statuses).length > 0).length, perGame, attendancePct: entries ? Math.round((present / entries) * 100) : null }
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

export interface Highlight {
  playerId: string
  player: string
  /** "540 Min. (82 %)", "90 % (18 von 20)", "Training: 60 % auf 85 %" */
  text: string
  /** Only for changes: "+25" */
  change?: string
}

/** A change worth a line in the highlights: 10 percentage points or half a mark. */
export const HIGHLIGHT_STEP: Record<PlayerMetric, number> = { attendance: 10, play: 10, matchMark: 0.5, trainingMark: 0.5 }

/** Short lists for the PDF: most minutes and best attendance over both ranges, biggest changes between them. */
export function compareHighlights(c: SeasonComparison, limit = 5): { minutes: Highlight[]; attendance: Highlight[]; up: Highlight[]; down: Highlight[] } {
  const who = (r: PlayerCompareRow) => ({ playerId: r.playerId, player: [r.number, r.name || 'Ohne Namen'].filter(Boolean).join(' ') })
  const totals = c.players.map((r) => ({
    r,
    minutes: r.before.minutes + r.after.minutes,
    possible: r.before.possibleMinutes + r.after.possibleMinutes,
    present: r.before.present + r.after.present,
    trainings: r.before.trainings + r.after.trainings,
  }))
  const changes = c.players.flatMap((r) =>
    PLAYER_METRICS.flatMap((m) => {
      const v = r.values[m.key]
      // Steps make percent and marks comparable: 10 points weigh as much as half a mark.
      const steps = v.change === null ? 0 : v.change / HIGHLIGHT_STEP[m.key]
      return Math.abs(steps) < 1 ? [] : [{ steps, item: { ...who(r), text: `${m.name}: ${valueText(v.before, m.unit)} auf ${valueText(v.after, m.unit)}`, change: signedText(v) } }]
    }),
  )
  return {
    minutes: totals
      .filter((t) => t.minutes > 0)
      .sort((a, b) => b.minutes - a.minutes)
      .slice(0, limit)
      .map((t) => ({ ...who(t.r), text: `${t.minutes} Min.${t.possible ? ` (${Math.round((t.minutes / t.possible) * 100)} %)` : ''}` })),
    attendance: totals
      .filter((t) => t.trainings >= MIN_DATA && t.present > 0)
      .sort((a, b) => b.present / b.trainings - a.present / a.trainings || b.present - a.present)
      .slice(0, limit)
      .map((t) => ({ ...who(t.r), text: `${Math.round((t.present / t.trainings) * 100)} % (${t.present} von ${t.trainings})` })),
    up: changes.filter((x) => x.steps > 0).sort((a, b) => b.steps - a.steps).slice(0, limit).map((x) => x.item),
    down: changes.filter((x) => x.steps < 0).sort((a, b) => a.steps - b.steps).slice(0, limit).map((x) => x.item),
  }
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

/** For the PDF, whose font has no arrows: "+12", "-0,4", "gleich", "zu wenig Daten" or "" */
export function signedText(value: CompareValue): string {
  if (value.change === null || value.change === 0) return changeText(value).replace('= ', '')
  return `${value.change > 0 ? '+' : '-'}${number(Math.abs(value.change))}`
}
