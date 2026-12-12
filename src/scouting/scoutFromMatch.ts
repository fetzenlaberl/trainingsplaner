// From the opponent observation of a tagged match into "Spieler im Fokus": the opponent player
// becomes (or is added to) a player in focus with an observation report holding his tag numbers.
// The report id is fixed per match and opponent player, so taking him over again updates it.

import { matchTitle, scoreText, type Match } from '../teams/match'
import type { OpponentPlayer } from '../teams/matchTagData'
import { cellText, opponentPlayerRows, PLAYER_ACTIONS } from '../teams/tagStats'
import { createReport, createScout, type ScoutPlayer, type ScoutReport } from './scout'

export const reportIdFor = (matchId: string, opponentId: string) => `tag-${matchId}-${opponentId}`

/** "Pässe 12 · 75 %, Torschüsse 3 · 33 %" – the actions the player had. */
export function tagLine(match: Match, opp: OpponentPlayer): string {
  const r = opponentPlayerRows(match, match.tags ?? []).find((x) => x.id === opp.id)
  if (!r) return ''
  return PLAYER_ACTIONS.filter((a) => r.actions[a.id].total > 0)
    .map((a) => `${a.label} ${cellText(r.actions[a.id])}`)
    .join(', ')
}

/** Report of this match for the opponent player (date, match with score, tag numbers in the notes). */
export function opponentReport(match: Match, teamName: string, opp: OpponentPlayer, old?: ScoutReport): ScoutReport {
  const line = tagLine(match, opp)
  const notes = [`Rückennummer ${opp.number}.`, line && `Spielanalyse: ${line}.`].filter(Boolean).join(' ')
  const base = old ?? createReport(reportIdFor(match.id, opp.id), match.date, null)
  // keep what was written by hand after the generated first line
  const own = old?.notes.split('\n').slice(1).join('\n').trim()
  return { ...base, date: match.date, match: `${matchTitle(match, teamName)} ${scoreText(match)}`, notes: own ? `${notes}\n${own}` : notes }
}

const fold = (s: string) =>
  s
    .toLocaleLowerCase('de')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

/** Player in focus already linked to this opponent player (by the report), else one with the same name and club. */
export function scoutForOpponent(list: ScoutPlayer[], match: Match, opp: OpponentPlayer): { player: ScoutPlayer; linked: boolean } | null {
  const id = reportIdFor(match.id, opp.id)
  const linked = list.find((p) => p.reports?.some((r) => r.id === id))
  if (linked) return { player: linked, linked: true }
  if (!opp.name?.trim()) return null
  const same = list.find((p) => fold(p.name) === fold(opp.name!) && (!p.club || !match.opponent.trim() || fold(p.club) === fold(match.opponent)))
  return same ? { player: same, linked: false } : null
}

/** The player in focus after taking the opponent player over (new one when `into` is null). */
export function takeOpponent(into: ScoutPlayer | null, match: Match, teamName: string, opp: OpponentPlayer, newId: string, now: number): ScoutPlayer {
  const base: ScoutPlayer = into ?? { ...createScout(newId, now), name: opp.name?.trim() || `Nr. ${opp.number}`, club: match.opponent.trim() }
  const id = reportIdFor(match.id, opp.id)
  const old = base.reports?.find((r) => r.id === id)
  const report = opponentReport(match, teamName, opp, old)
  const reports = old ? base.reports!.map((r) => (r.id === id ? report : r)) : [...(base.reports ?? []), report]
  return { ...base, reports, updatedAt: now }
}
