// Who did the home programme: one row per squad player, one column per week (or the whole
// period), with the share and the counts per column. For the coach only (has names).

import { playersByNumber } from './attendance'
import { HOME_STATUSES, homeCounts, homeEntries, homeShare, periodLabel, programPeriods, type HomeProgram, type HomeShare, type HomeStatus } from './homeProgram'
import { safeCell } from './tagExport'
import { playerLabel, type Team } from './team'

export interface ParticipantRow {
  playerId: string
  number: string
  name: string
  /** Status per period (null = not recorded) */
  statuses: (HomeStatus | null)[]
  /** Performance mark per period (null = none) */
  scores: (number | null)[]
  share: HomeShare
}

export interface ParticipantTable {
  periods: string[]
  labels: string[]
  /** Any performance mark given (then the CSV/PDF show them) */
  hasScores: boolean
  hasRpe: boolean
  rows: ParticipantRow[]
  /** Counts per period among the squad */
  totals: Record<HomeStatus | 'open', number>[]
}

export function participantTable(program: HomeProgram, team: Team): ParticipantTable {
  const periods = programPeriods(program)
  const entries = homeEntries([program])
  const players = playersByNumber(team.players)
  return {
    periods,
    labels: periods.map((period) => periodLabel(period, program)),
    hasScores: Object.keys(program.scores ?? {}).length > 0,
    hasRpe: Object.keys(program.rpe ?? {}).length > 0,
    rows: players.map((p) => ({
      playerId: p.id,
      number: p.number,
      name: p.name.trim() || playerLabel(p) || 'Ohne Namen',
      statuses: periods.map((period) => program.results[period]?.[p.id] ?? null),
      scores: periods.map((period) => program.scores?.[period]?.[p.id] ?? null),
      share: homeShare(entries, p.id),
    })),
    totals: periods.map((period) => homeCounts(program, period, players)),
  }
}

const statusName = (s: HomeStatus | null) => (s ? HOME_STATUSES.find((x) => x.key === s)!.name : '')

/** Table for Excel (semicolon-separated, UTF-8 with BOM). */
export function participantCsv(table: ParticipantTable): string {
  const line = (cells: (string | number | null)[]) => cells.map(safeCell).join(';')
  const lines = [
    line(['Nr.', 'Name', ...table.labels.flatMap((l) => (table.hasScores ? [l, 'Note'] : [l])), 'gemacht', 'nicht gemacht', 'K', 'R', 'eingetragen', 'Anteil %', ...(table.hasScores ? ['Notenschnitt'] : []), ...(table.hasRpe ? ['Anstrengung Ø'] : [])]),
    ...table.rows.map((r) =>
      line([
        r.number,
        r.name,
        ...r.statuses.flatMap((st, i) => (table.hasScores ? [statusName(st), r.scores[i]] : [statusName(st)])),
        r.share.done,
        r.share.missed,
        r.share.sick,
        r.share.own,
        r.share.recorded,
        r.share.pct,
        ...(table.hasScores ? [r.share.avgScore === null ? '' : String(r.share.avgScore).replace('.', ',')] : []),
        ...(table.hasRpe ? [r.share.avgRpe === null ? '' : String(r.share.avgRpe).replace('.', ',')] : []),
      ]),
    ),
    '',
    ...HOME_STATUSES.map((s) => line(['', s.name, ...table.totals.flatMap((t) => (table.hasScores ? [t[s.key], ''] : [t[s.key]]))])),
    line(['', 'offen', ...table.totals.flatMap((t) => (table.hasScores ? [t.open, ''] : [t.open]))]),
  ]
  return '﻿' + lines.join('\r\n') + '\r\n'
}
