// Tagged actions over a season and per player over time. Honest figures: minutes and "per 90"
// count only matches in which the own team was tagged; matches without tagging do not lower them.

import type { Match } from './match'
import type { MatchTag } from './matchTagData'
import { matchPlayerStats } from './matchStats'
import { safeCell } from './tagExport'
import { cellText, comparisonRows, PLAYER_ACTIONS, summarize, type ActionSummary, type ComparisonRow } from './tagStats'
import { tagAction } from './tagActions'
import type { Team } from './team'

/** Own players were tagged in this match (not a scouting match, at least one tag). */
export function isTaggedMatch(match: Pick<Match, 'tags' | 'tagMode'>): boolean {
  return match.tagMode !== 'scouting' && (match.tags?.length ?? 0) > 0
}

export interface TagSeasonRow {
  playerId: string
  name: string
  number: string
  inSquad: boolean
  /** Tagged matches the player played in */
  matches: number
  /** Known minutes in those matches */
  minutes: number
  /** Tagged matches with unknown minutes (not in the minutes, not in "per 90") */
  unknownMinutes: number
  total: number
  per90: number | null
  actions: Record<string, ActionSummary>
}

const per90 = (total: number, minutes: number) => (minutes > 0 ? Math.round((total / minutes) * 900) / 10 : null)

/** One row per player with a match or tags in the tagged matches, squad order first. */
export function tagSeasonRows(team: Team, matches: Match[]): TagSeasonRow[] {
  const tagged = matches.filter(isTaggedMatch)
  const rows = new Map<string, { row: Omit<TagSeasonRow, 'actions' | 'total' | 'per90'>; tags: MatchTag[] }>()
  const get = (id: string, name: string, number: string) => {
    let r = rows.get(id)
    if (!r) {
      const squad = team.players.find((p) => p.id === id)
      r = { row: { playerId: id, name: squad?.name ?? name, number: squad?.number ?? number, inSquad: !!squad, matches: 0, minutes: 0, unknownMinutes: 0 }, tags: [] }
      rows.set(id, r)
    }
    return r
  }
  for (const m of tagged) {
    const stats = new Map(matchPlayerStats(m).map((s) => [s.playerId, s]))
    for (const p of m.players) {
      const s = stats.get(p.playerId)
      const tags = (m.tags ?? []).filter((t) => t.side === 'own' && t.playerId === p.playerId)
      if (!s?.appeared && tags.length === 0) continue
      const r = get(p.playerId, p.name, p.number)
      r.row.matches++
      if (s?.minutes == null) r.row.unknownMinutes++
      else r.row.minutes += s.minutes
      r.tags.push(...tags)
    }
  }
  const order = new Map(team.players.map((p, i) => [p.id, i]))
  return [...rows.values()]
    .map(({ row, tags }) => ({
      ...row,
      total: tags.length,
      per90: per90(tags.length, row.minutes),
      actions: Object.fromEntries(PLAYER_ACTIONS.map((a) => [a.id, summarize(tags, a)])),
    }))
    .sort((a, b) => (order.get(a.playerId) ?? 999) - (order.get(b.playerId) ?? 999) || a.name.localeCompare(b.name, 'de'))
}

/** Own team and opponents over all matches with tags (scouting matches included). */
export function tagSeasonComparison(matches: Match[]): { matches: number; rows: ComparisonRow[] } {
  const withTags = matches.filter((m) => (m.tags?.length ?? 0) > 0)
  return { matches: withTags.length, rows: comparisonRows(withTags.flatMap((m) => m.tags ?? [])) }
}

export interface PlayerTagMatch {
  matchId: string
  date: string
  opponent: string
  minutes: number | null
  total: number
  /** Rate of passes and duels, null without judged results */
  pass: number | null
  duel: number | null
  actions: Record<string, ActionSummary>
}

/** One player's tagged matches, oldest first (for the development over time). */
export function playerTagHistory(playerId: string, matches: Match[]): PlayerTagMatch[] {
  return matches
    .filter(isTaggedMatch)
    .flatMap((m) => {
      const s = matchPlayerStats(m).find((x) => x.playerId === playerId)
      const tags = (m.tags ?? []).filter((t) => t.side === 'own' && t.playerId === playerId)
      if (!s?.appeared && tags.length === 0) return []
      const actions = Object.fromEntries(PLAYER_ACTIONS.map((a) => [a.id, summarize(tags, a)]))
      return [{ matchId: m.id, date: m.date, opponent: m.opponent, minutes: s?.minutes ?? null, total: tags.length, pass: actions.pass.rate, duel: actions.duel.rate, actions }]
    })
    .sort((a, b) => a.date.localeCompare(b.date))
}

/** "3 Spiele · 41 Aktionen · 9,8 pro 90 · Pass 72 % · Zweikampf 55 %" for a profile line. */
export function tagHistoryText(history: PlayerTagMatch[]): string {
  if (history.length === 0) return ''
  const tags = history.reduce((n, h) => n + h.total, 0)
  const minutes = history.reduce((n, h) => n + (h.minutes ?? 0), 0)
  const merged = (id: string) => {
    const action = tagAction(id)!
    const good = history.reduce((n, h) => n + h.actions[id].good, 0)
    const bad = history.reduce((n, h) => n + h.actions[id].bad, 0)
    return good + bad > 0 ? `${action.label} ${Math.round((good / (good + bad)) * 100)} %` : ''
  }
  const p90 = per90(tags, minutes)
  return [
    `${history.length} ${history.length === 1 ? 'getaggtes Spiel' : 'getaggte Spiele'}`,
    `${tags} Aktionen`,
    p90 === null ? '' : `${p90.toLocaleString('de-AT')} pro 90`,
    merged('pass'),
    merged('duel'),
  ]
    .filter(Boolean)
    .join(' · ')
}

/** CSV block for the season table (appended below the other figures). */
export function tagSeasonCsvLines(rows: TagSeasonRow[]): string[] {
  const line = (cells: (string | number | null)[]) => cells.map(safeCell).join(';')
  return [
    line(['Getaggte Aktionen (nur erfasste Aktionen; Minuten nur aus getaggten Spielen)']),
    line(['Nr.', 'Name', 'Spiele getaggt', 'Minuten', 'Aktionen', 'pro 90', ...PLAYER_ACTIONS.map((a) => a.label)]),
    ...rows.map((r) =>
      line([r.number, r.name, r.matches, r.minutes, r.total, r.per90 === null ? '' : String(r.per90).replace('.', ','), ...PLAYER_ACTIONS.map((a) => cellText(r.actions[a.id]))]),
    ),
  ]
}
