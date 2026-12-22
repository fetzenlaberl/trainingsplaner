// Live tagging as CSV for Excel: every tag, the comparison own team / opponent and the player
// table. Semicolons, BOM, and cells that start with = + - @ are protected against formulas.

import { dateText, type Match } from './match'
import { tagWho } from './matchTags'
import { GOAL_ZONE_LABELS } from './tagGoal'
import { placeText } from './tagPitch'
import { tagAction, tagLabel } from './tagActions'
import { comparisonRows, ownPlayerRows, opponentPlayerRows, PLAYER_ACTIONS, cellText, type PlayerTagRow } from './tagStats'

/** One CSV cell: formula characters at the start get a leading apostrophe; quoted when needed. */
export function safeCell(value: string | number | null): string {
  let s = value === null ? '' : String(value)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

const line = (cells: (string | number | null)[]) => cells.map(safeCell).join(';')

function playerLines(rows: PlayerTagRow[], withMinutes: boolean): string[] {
  const head = ['Spieler', ...(withMinutes ? ['Minuten', 'Aktionen', 'pro 90'] : ['Aktionen']), ...PLAYER_ACTIONS.map((a) => a.label)]
  return [
    line(head),
    ...rows.map((r) =>
      line([
        r.label,
        ...(withMinutes ? [r.minutes, r.total, r.per90 === null ? '' : String(r.per90).replace('.', ',')] : [r.total]),
        ...PLAYER_ACTIONS.map((a) => cellText(r.actions[a.id])),
      ]),
    ),
  ]
}

export function tagCsv(match: Match, teamName: string): string {
  const tags = [...(match.tags ?? [])].sort((a, b) => a.half - b.half || (a.ms ?? 0) - (b.ms ?? 0) || a.createdAt - b.createdAt)
  const lines: string[] = [
    line([`Analyse ${teamName} – ${match.opponent || 'Gegner'}`, dateText(match.date)]),
    line(['Nur erfasste Aktionen']),
    '',
    line(['Halbzeit', 'Minute', 'Mannschaft', 'Spieler', 'Aktion', 'Art', 'Spielzug', 'Ergebnis', 'x (m)', 'y (m)', 'Ort', 'Torecke', 'Vorlage x (m)', 'Vorlage y (m)', 'Notiz']),
    ...tags.map((t) => {
      const action = tagAction(t.action)
      const result = action?.results.find((r) => r.id === t.result)
      return line([
        t.half,
        t.minute,
        t.side === 'own' ? 'Wir' : 'Gegner',
        t.playerId ? tagWho(match, t) : '',
        action?.label ?? t.action,
        action?.variants?.find((v) => v.id === t.variant)?.label ?? '',
        t.playTitle ?? '',
        result?.label || tagLabel(t.action, t.result),
        t.x === undefined ? '' : String(t.x).replace('.', ','),
        t.y === undefined ? '' : String(t.y).replace('.', ','),
        placeText(t),
        t.goalZone ? GOAL_ZONE_LABELS[t.goalZone] : '',
        t.assistX === undefined ? '' : String(t.assistX).replace('.', ','),
        t.assistY === undefined ? '' : String(t.assistY).replace('.', ','),
        t.note ?? '',
      ])
    }),
    '',
    line(['Kennzahl', 'Wir', 'Gegner']),
    ...comparisonRows(tags).map((r) => {
      const v = (n: number | null) => (n === null ? '' : r.kind === 'rate' ? `${n} %` : n)
      return line([`${r.indent ? '  ' : ''}${r.label}`, v(r.own), v(r.opponent)])
    }),
    '',
    ...playerLines(ownPlayerRows(match, tags, true), true),
  ]
  if (match.tagMode === 'scouting') {
    const rows = opponentPlayerRows(match, tags)
    if (rows.length > 0) lines.push('', line(['Gegnerspieler']), ...playerLines(rows, false))
  }
  return '﻿' + lines.join('\r\n') + '\r\n'
}
