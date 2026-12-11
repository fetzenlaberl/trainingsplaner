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
  share: HomeShare
}

export interface ParticipantTable {
  periods: string[]
  labels: string[]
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
    labels: periods.map(periodLabel),
    rows: players.map((p) => ({
      playerId: p.id,
      number: p.number,
      name: p.name.trim() || playerLabel(p) || 'Ohne Namen',
      statuses: periods.map((period) => program.results[period]?.[p.id] ?? null),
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
    line(['Nr.', 'Name', ...table.labels, 'gemacht', 'teilweise', 'nicht gemacht', 'eingetragen', 'Anteil %']),
    ...table.rows.map((r) => line([r.number, r.name, ...r.statuses.map(statusName), r.share.done, r.share.partial, r.share.missed, r.share.recorded, r.share.pct])),
    '',
    ...HOME_STATUSES.map((s) => line(['', s.name, ...table.totals.map((t) => t[s.key])])),
    line(['', 'offen', ...table.totals.map((t) => t.open)]),
  ]
  return '﻿' + lines.join('\r\n') + '\r\n'
}
