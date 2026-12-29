// Performance statistics for "Im Fokus" in three levels: whole career, single seasons and the last
// 5–10 games. Championship, cup and friendly games are kept apart; "Pflichtspiele" are championship
// plus cup (plus lines entered as "Pflichtspiele gesamt" when the split is not known). A value that
// is not entered is unknown, never 0: ratios are only calculated from what is known.

import type { InfoKind } from './scoutRefs'

export type StatScope = 'career' | 'season' | 'recent'
export type StatCompetition = 'league' | 'cup' | 'friendly' | 'mandatory'

export const STAT_SCOPES: { key: StatScope; name: string; hint: string }[] = [
  { key: 'career', name: 'Karriere', hint: 'gesamte Laufbahn' },
  { key: 'season', name: 'Saison', hint: 'z. B. 2025/26' },
  { key: 'recent', name: 'Letzte Spiele', hint: 'z. B. Letzte 5 Spiele' },
]

export const STAT_COMPETITIONS: { key: StatCompetition; name: string }[] = [
  { key: 'league', name: 'Meisterschaft' },
  { key: 'cup', name: 'Cup' },
  { key: 'friendly', name: 'Freundschaftsspiele' },
  { key: 'mandatory', name: 'Pflichtspiele gesamt' },
]

export type StatKey = 'games' | 'starts' | 'subsIn' | 'subsOut' | 'minutes' | 'goals' | 'assists' | 'penaltyGoals' | 'setPieceGoals' | 'yellow' | 'yellowRed' | 'red' | 'injuredGames' | 'teamGames'

export const STAT_FIELDS: { key: StatKey; name: string; short: string }[] = [
  { key: 'games', name: 'Spiele', short: 'Sp.' },
  { key: 'starts', name: 'Startelf', short: 'Start' },
  { key: 'subsIn', name: 'Einwechslungen', short: 'Ein' },
  { key: 'subsOut', name: 'Auswechslungen', short: 'Aus' },
  { key: 'minutes', name: 'Minuten', short: 'Min.' },
  { key: 'goals', name: 'Tore', short: 'Tore' },
  { key: 'assists', name: 'Assists', short: 'Ass.' },
  { key: 'penaltyGoals', name: 'Elfmetertore', short: 'Elfer' },
  { key: 'setPieceGoals', name: 'Standardtore', short: 'Std.' },
  { key: 'yellow', name: 'Gelbe Karten', short: 'Gelb' },
  { key: 'yellowRed', name: 'Gelb-Rote Karten', short: 'G-R' },
  { key: 'red', name: 'Rote Karten', short: 'Rot' },
  { key: 'injuredGames', name: 'Verletzungsbedingte Ausfälle (Spiele)', short: 'Verl.' },
  { key: 'teamGames', name: 'Spiele der Mannschaft (für die Einsatzquote)', short: 'Team' },
]

export interface ScoutStatLine {
  id: string
  scope: StatScope
  /** Season ("2025/26"), "Karriere" or "Letzte 5 Spiele" */
  label: string
  competition: StatCompetition
  /** Where the numbers come from (STAT = official statistics …) */
  kind?: InfoKind
  /** Only entered values; missing = unknown */
  values: Partial<Record<StatKey, number>>
}

export const MAX_STAT_LINES = 120
const MAX_VALUE = 100_000

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const KINDS = new Set(['STAT', 'LIVE', 'VID', 'REF', 'MED', 'ANA', 'OFFEN'])

export function createStatLine(id: string, scope: StatScope, label = ''): ScoutStatLine {
  return { id, scope, label: label || (scope === 'career' ? 'Karriere' : ''), competition: scope === 'career' ? 'mandatory' : 'league', values: {} }
}

/** Checked statistic lines (for loading and files). */
export function statsFrom(value: unknown): ScoutStatLine[] {
  const out: ScoutStatLine[] = []
  for (const s of Array.isArray(value) ? value : []) {
    if (!isRecord(s) || typeof s.id !== 'string' || !s.id || out.length >= MAX_STAT_LINES || out.some((x) => x.id === s.id)) continue
    if (!STAT_SCOPES.some((x) => x.key === s.scope) || !STAT_COMPETITIONS.some((x) => x.key === s.competition)) continue
    const values: Partial<Record<StatKey, number>> = {}
    if (isRecord(s.values)) for (const f of STAT_FIELDS) {
      const v = s.values[f.key]
      if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= MAX_VALUE) values[f.key] = v
    }
    out.push({
      id: s.id,
      scope: s.scope as StatScope,
      label: typeof s.label === 'string' ? s.label.slice(0, 40) : '',
      competition: s.competition as StatCompetition,
      ...(KINDS.has(s.kind as string) ? { kind: s.kind as InfoKind } : {}),
      values,
    })
  }
  return out
}

export const isMandatory = (c: StatCompetition) => c !== 'friendly'

/** Sum of a value over lines; null if no line knows it. */
export function sumOf(lines: ScoutStatLine[], key: StatKey): number | null {
  let known = false
  let sum = 0
  for (const l of lines) {
    const v = l.values[key]
    if (v !== undefined) {
      known = true
      sum += v
    }
  }
  return known ? sum : null
}

export interface StatDerived {
  goalsPerGame: number | null
  goalsPer90: number | null
  minutesPerGoal: number | null
  minutesPerGame: number | null
  /** Share of the team's games played in percent */
  appearanceRate: number | null
}

const r2 = (n: number) => Math.round(n * 100) / 100

export function derive(values: Partial<Record<StatKey, number>>): StatDerived {
  const { games, goals, minutes, teamGames } = values
  return {
    goalsPerGame: games && goals !== undefined ? r2(goals / games) : null,
    goalsPer90: minutes && goals !== undefined ? r2((goals / minutes) * 90) : null,
    minutesPerGoal: goals && minutes ? Math.round(minutes / goals) : null,
    minutesPerGame: games && minutes ? Math.round(minutes / games) : null,
    appearanceRate: games !== undefined && teamGames ? Math.round((games / teamGames) * 100) : null,
  }
}

export const sumValues = (lines: ScoutStatLine[]): Partial<Record<StatKey, number>> => {
  const out: Partial<Record<StatKey, number>> = {}
  for (const f of STAT_FIELDS) {
    const v = sumOf(lines, f.key)
    if (v !== null) out[f.key] = v
  }
  return out
}

/** Mandatory games (championship + cup + totals) of a level. */
export const mandatoryLines = (lines: ScoutStatLine[], scope: StatScope) => lines.filter((l) => l.scope === scope && isMandatory(l.competition))

/** Career: the lines of the level "Karriere"; if there are none, all seasons added up. */
export function careerLines(lines: ScoutStatLine[]): ScoutStatLine[] {
  const own = mandatoryLines(lines, 'career')
  return own.length ? own : mandatoryLines(lines, 'season')
}

/** The newest season label (labels like "2026/27" or "2026" sort as text). */
export const latestSeason = (lines: ScoutStatLine[]): string | null => lines.filter((l) => l.scope === 'season' && l.label).map((l) => l.label).sort().pop() ?? null

export interface FormPoint {
  key: 'career' | 'season' | 'recent'
  label: string
  goalsPer90: number | null
}

/** Goals per 90 minutes of the career, the newest season and the last games (mandatory games only). */
export function formCompare(lines: ScoutStatLine[]): FormPoint[] {
  const points: FormPoint[] = []
  const career = careerLines(lines)
  if (career.length) points.push({ key: 'career', label: 'Karriere – Pflichtspiele', goalsPer90: derive(sumValues(career)).goalsPer90 })
  const season = latestSeason(lines)
  if (season) points.push({ key: 'season', label: `${season} – Meisterschaft`, goalsPer90: derive(sumValues(lines.filter((l) => l.scope === 'season' && l.label === season && l.competition === 'league'))).goalsPer90 })
  const recent = mandatoryLines(lines, 'recent')
  if (recent.length) points.push({ key: 'recent', label: recent[0].label || 'Letzte Spiele', goalsPer90: derive(sumValues(recent)).goalsPer90 })
  return points.filter((p) => p.goalsPer90 !== null)
}

/** Goals per season (all competitions of the season, friendlies included) for the history chart. */
export function seasonGoals(lines: ScoutStatLine[]): { label: string; goals: number }[] {
  const by = new Map<string, number>()
  for (const l of lines) if (l.scope === 'season' && l.label && l.values.goals !== undefined) by.set(l.label, (by.get(l.label) ?? 0) + l.values.goals)
  return [...by.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([label, goals]) => ({ label, goals }))
}

/** Value of the career "Pflichtspiele gesamt" line (for the template columns). */
export const careerValue = (lines: ScoutStatLine[], key: StatKey): number | undefined => lines.find((l) => l.scope === 'career' && l.competition === 'mandatory')?.values[key]

/** Sets one value of the career "Pflichtspiele gesamt" line, creating the line if needed. */
export function withCareerValue(lines: ScoutStatLine[], key: StatKey, value: number, newId: () => string): ScoutStatLine[] {
  const at = lines.findIndex((l) => l.scope === 'career' && l.competition === 'mandatory')
  if (at < 0) return [...lines, { ...createStatLine(newId(), 'career'), values: { [key]: value } }]
  return lines.map((l, i) => (i === at ? { ...l, values: { ...l.values, [key]: value } } : l))
}

/** Lines of `incoming` that the player does not have yet (same scope, label and competition = known). */
export function newStatLines(have: ScoutStatLine[] | undefined, incoming: ScoutStatLine[] | undefined, newId: () => string = () => ''): ScoutStatLine[] {
  const known = (l: ScoutStatLine) => (have ?? []).some((h) => h.scope === l.scope && h.competition === l.competition && h.label.trim().toLowerCase() === l.label.trim().toLowerCase())
  return (incoming ?? []).filter((l) => !known(l)).map((l) => ({ ...l, id: newId() || l.id }))
}
