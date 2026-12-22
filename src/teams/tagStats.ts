// Evaluation of the tagged actions of a match: comparison own team / opponent, player tables
// and a heat grid. Only what was tagged counts ("nur erfasste Aktionen"); rates are left empty
// when nothing was tagged for them. Everything is built from the action catalogue.

import { matchPlayerLabel, type Match } from './match'
import type { MatchTag, TagSide } from './matchTagData'
import { PITCH_LENGTH, PITCH_WIDTH } from './matchTagData'
import { matchLength, matchPlayerStats } from './matchStats'
import { hasPlace, inBox, pitchZone, type PitchChannel } from './tagPitch'
import { TAG_ACTIONS, type TagActionDef, type TagActionId } from './tagActions'

export const SEGMENT_MINUTES = 15

export interface TagPeriod {
  key: string
  label: string
}

/** Whole match, the halves and 15-minute sections up to the match length (the last one may be shorter). */
export function tagPeriods(match: Pick<Match, 'durationMin'>): TagPeriod[] {
  const length = matchLength(match)
  const count = Math.ceil(length / SEGMENT_MINUTES)
  const segments = Array.from({ length: count }, (_, i) => ({
    key: `s${i}`,
    label: `${i * SEGMENT_MINUTES + 1}.–${Math.min(length, (i + 1) * SEGMENT_MINUTES)}. Min.`,
  }))
  return [{ key: 'all', label: 'Ganzes Spiel' }, { key: 'h1', label: '1. Halbzeit' }, { key: 'h2', label: '2. Halbzeit' }, ...segments]
}

/** Section of a tag by its minute ("45+2" belongs to the section with minute 45); null if unknown. */
export function tagSegment(tag: Pick<MatchTag, 'minute'>, length: number): number | null {
  const base = Number.parseInt(tag.minute, 10)
  if (!Number.isFinite(base) || base < 1) return null
  const last = Math.ceil(length / SEGMENT_MINUTES) - 1
  return Math.min(last, Math.floor((base - 1) / SEGMENT_MINUTES))
}

export function filterTags(tags: MatchTag[], period: string, match: Pick<Match, 'durationMin'>): MatchTag[] {
  if (period === 'all') return tags
  if (period === 'h1') return tags.filter((t) => t.half === 1 || t.half === 3)
  if (period === 'h2') return tags.filter((t) => t.half === 2 || t.half === 4)
  const segment = Number(period.slice(1))
  const length = matchLength(match)
  return tags.filter((t) => tagSegment(t, length) === segment)
}

export interface ActionSummary {
  total: number
  byResult: Record<string, number>
  good: number
  bad: number
  /** good / (good + bad) in percent, rounded; null without good or bad results */
  rate: number | null
}

/** Actions of dead-ball situations */
export const SET_PIECES: TagActionId[] = ['corner', 'freekick', 'penalty', 'throwin']

/** Actions whose results are judged (some good, some bad) get a rate. */
export function hasRate(action: TagActionDef): boolean {
  return action.results.some((r) => r.quality === 'good') && action.results.some((r) => r.quality === 'bad')
}

export function summarize(tags: MatchTag[], action: TagActionDef): ActionSummary {
  const byResult: Record<string, number> = Object.fromEntries(action.results.map((r) => [r.id, 0]))
  let good = 0
  let bad = 0
  let total = 0
  for (const t of tags) {
    if (t.action !== action.id || !(t.result in byResult)) continue
    total++
    byResult[t.result]++
    const quality = action.results.find((r) => r.id === t.result)!.quality
    if (quality === 'good') good++
    else if (quality === 'bad') bad++
  }
  const rate = hasRate(action) && good + bad > 0 ? Math.round((good / (good + bad)) * 100) : null
  return { total, byResult, good, bad, rate }
}

export interface ComparisonRow {
  key: string
  label: string
  kind: 'count' | 'rate'
  /** Sub-row (results, places) */
  indent: boolean
  own: number | null
  opponent: number | null
}

/** Rows "Wir / Gegner": per action the number, its results, the rate; shots by place, attacks by side. */
export function comparisonRows(tags: MatchTag[]): ComparisonRow[] {
  const own = tags.filter((t) => t.side === 'own')
  const opp = tags.filter((t) => t.side === 'opponent')
  const rows: ComparisonRow[] = [{ key: 'all', label: 'Aktionen erfasst', kind: 'count', indent: false, own: own.length, opponent: opp.length }]
  for (const action of TAG_ACTIONS) {
    const a = summarize(own, action)
    const b = summarize(opp, action)
    rows.push({ key: action.id, label: action.label, kind: 'count', indent: false, own: a.total, opponent: b.total })
    if (action.results.length > 1) {
      for (const r of action.results) {
        rows.push({ key: `${action.id}-${r.id}`, label: r.label, kind: 'count', indent: true, own: a.byResult[r.id], opponent: b.byResult[r.id] })
      }
    }
    if (hasRate(action)) rows.push({ key: `${action.id}-rate`, label: `${action.label}: Quote`, kind: 'rate', indent: true, own: a.rate, opponent: b.rate })
    if (action.variants) {
      const ofAction = (list: MatchTag[], variant: string | null) => list.filter((t) => t.action === action.id && (t.variant ?? null) === variant).length
      for (const v of action.variants) {
        rows.push({ key: `${action.id}-v-${v.id}`, label: v.label, kind: 'count', indent: true, own: ofAction(own, v.id), opponent: ofAction(opp, v.id) })
      }
      rows.push({ key: `${action.id}-v-none`, label: 'ohne Angabe der Art', kind: 'count', indent: true, own: ofAction(own, null), opponent: ofAction(opp, null) })
    }
    if (SET_PIECES.includes(action.id) && !hasRate(action)) {
      const share = (s: ActionSummary) => (s.total > 0 ? Math.round((s.good / s.total) * 100) : null)
      rows.push({ key: `${action.id}-success`, label: `${action.label}: mit Abschluss oder Tor`, kind: 'rate', indent: true, own: share(a), opponent: share(b) })
    }
    if (action.id === 'shot') {
      const places = (list: MatchTag[]) => shotPlaces(list.filter((t) => t.action === 'shot'))
      const [p, q] = [places(own), places(opp)]
      rows.push({ key: 'shot-box', label: 'aus dem Strafraum', kind: 'count', indent: true, own: p.box, opponent: q.box })
      rows.push({ key: 'shot-outside', label: 'von außerhalb', kind: 'count', indent: true, own: p.outside, opponent: q.outside })
      rows.push({ key: 'shot-unknown', label: 'Schüsse ohne Ort', kind: 'count', indent: true, own: p.unknown, opponent: q.unknown })
    }
    if (action.id === 'attack') {
      const [p, q] = [channels(own.filter((t) => t.action === 'attack')), channels(opp.filter((t) => t.action === 'attack'))]
      for (const [key, label] of [
        ['left', 'über links'],
        ['centre', 'durch die Mitte'],
        ['right', 'über rechts'],
        ['unknown', 'Angriffe ohne Ort'],
      ] as const) {
        rows.push({ key: `attack-${key}`, label, kind: 'count', indent: true, own: p[key], opponent: q[key] })
      }
    }
  }
  return rows
}

/** Shots from inside / outside the penalty area (and without a place). */
export function shotPlaces(shots: MatchTag[]): { box: number; outside: number; unknown: number } {
  const result = { box: 0, outside: 0, unknown: 0 }
  for (const t of shots) {
    if (!hasPlace(t)) result.unknown++
    else if (inBox({ x: t.x, y: t.y }, t.side)) result.box++
    else result.outside++
  }
  return result
}

/** Actions per channel from the acting team's view (and without a place). */
export function channels(list: MatchTag[]): Record<PitchChannel | 'unknown', number> {
  const result = { left: 0, centre: 0, right: 0, unknown: 0 }
  for (const t of list) {
    if (!hasPlace(t)) result.unknown++
    else result[pitchZone({ x: t.x, y: t.y }, t.side).channel]++
  }
  return result
}

/** Actions that belong to single players (the columns of the player tables). */
export const PLAYER_ACTIONS = TAG_ACTIONS.filter((a) => !a.teamOnly)

export interface PlayerTagRow {
  id: string
  label: string
  number: string
  /** Minutes played (own players; null = unknown or opponent) */
  minutes: number | null
  total: number
  /** Actions per 90 minutes (whole match only, with known minutes) */
  per90: number | null
  actions: Record<string, ActionSummary>
}

const byNumber = (a: { number: string }, b: { number: string }) => {
  const n = (v: string) => {
    const x = Number.parseInt(v, 10)
    return Number.isNaN(x) ? Number.POSITIVE_INFINITY : x
  }
  return n(a.number) - n(b.number) || a.number.localeCompare(b.number, 'de')
}

function row(id: string, label: string, number: string, tags: MatchTag[], minutes: number | null, wholeMatch: boolean): PlayerTagRow {
  const actions = Object.fromEntries(PLAYER_ACTIONS.map((a) => [a.id, summarize(tags, a)]))
  const per90 = wholeMatch && minutes && minutes > 0 ? Math.round((tags.length / minutes) * 900) / 10 : null
  return { id, label, number, minutes, total: tags.length, per90, actions }
}

/**
 * Own players with tags or minutes on the pitch, by shirt number; minutes from the match report.
 * `wholeMatch` = the tags are not filtered by time (only then "per 90" makes sense).
 */
export function ownPlayerRows(match: Pick<Match, 'players' | 'events' | 'durationMin'>, tags: MatchTag[], wholeMatch: boolean): PlayerTagRow[] {
  const stats = new Map(matchPlayerStats(match).map((s) => [s.playerId, s]))
  return match.players
    .map((p) => {
      const own = tags.filter((t) => t.side === 'own' && t.playerId === p.playerId)
      return row(p.playerId, matchPlayerLabel(p), p.number, own, stats.get(p.playerId)?.minutes ?? null, wholeMatch)
    })
    .filter((r) => r.total > 0 || (r.minutes ?? 0) > 0)
    .sort(byNumber)
}

/** Opponent players with tags (scouting), by shirt number. */
export function opponentPlayerRows(match: Pick<Match, 'opponentPlayers'>, tags: MatchTag[]): PlayerTagRow[] {
  return (match.opponentPlayers ?? [])
    .map((p) => row(p.id, [p.number, p.name].filter(Boolean).join(' '), p.number, tags.filter((t) => t.side === 'opponent' && t.playerId === p.id), null, false))
    .filter((r) => r.total > 0)
    .sort(byNumber)
}

/** "12 · 75 %" for a cell (number of actions, rate if there is one); "–" for none. */
export function cellText(s: ActionSummary): string {
  if (s.total === 0) return '–'
  return s.rate === null ? String(s.total) : `${s.total} · ${s.rate} %`
}

export interface HeatFilter {
  side: TagSide
  /** Player id or null = everybody of the side */
  playerId: string | null
  /** Action or null = all */
  action: TagActionId | null
}

export const HEAT_COLS = 12
export const HEAT_ROWS = 8

/** Places of the matching tags counted in a grid (stored metres, own team attacking to the right). */
export function heatGrid(tags: MatchTag[], filter: HeatFilter): { cells: number[][]; placed: number; unplaced: number; max: number } {
  const cells = Array.from({ length: HEAT_ROWS }, () => Array<number>(HEAT_COLS).fill(0))
  let placed = 0
  let unplaced = 0
  for (const t of tags) {
    if (t.side !== filter.side) continue
    if (filter.playerId !== null && t.playerId !== filter.playerId) continue
    if (filter.action !== null && t.action !== filter.action) continue
    if (!hasPlace(t)) {
      unplaced++
      continue
    }
    const c = Math.min(HEAT_COLS - 1, Math.floor((t.x / PITCH_LENGTH) * HEAT_COLS))
    const r = Math.min(HEAT_ROWS - 1, Math.floor((t.y / PITCH_WIDTH) * HEAT_ROWS))
    cells[r][c]++
    placed++
  }
  return { cells, placed, unplaced, max: Math.max(0, ...cells.flat()) }
}

export interface PlayRow {
  playId: string
  title: string
  action: TagActionId
  total: number
  /** With a shot or a goal afterwards (results of quality "good") */
  good: number
  goals: number
}

/** Own set pieces per play of the library: how often, how often with a shot or goal, goals. Most played first. */
export function playRows(tags: MatchTag[]): PlayRow[] {
  const rows = new Map<string, PlayRow>()
  for (const t of tags) {
    if (t.side !== 'own' || !t.playId) continue
    const action = TAG_ACTIONS.find((a) => a.id === t.action)
    if (!action) continue
    const row = rows.get(t.playId) ?? { playId: t.playId, title: t.playTitle ?? 'Spielzug', action: t.action, total: 0, good: 0, goals: 0 }
    if (t.playTitle) row.title = t.playTitle
    row.total++
    if (action.results.find((r) => r.id === t.result)?.quality === 'good') row.good++
    if (t.result === 'goal' || t.result === 'goalAfter') row.goals++
    rows.set(t.playId, row)
  }
  return [...rows.values()].sort((a, b) => b.total - a.total || a.title.localeCompare(b.title, 'de'))
}
