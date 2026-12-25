// "👥 Teams": splits the players who are at the training into 2–4 teams – drawn by lot, or
// balanced by position and by the latest marks. Only player ids are kept, on this device.

import { POSITION_GROUPS, positionGroup, POSITIONS, type TeamPlayer } from '../teams/team'

export type SplitMode = 'balanced' | 'random'
export const TEAM_COUNTS = [2, 3, 4] as const

/** Bib colours of the teams, in order */
export const SPLIT_TEAMS = [
  { name: 'Gelb', dot: '🟡', color: '#facc15', text: '#0f172a' },
  { name: 'Blau', dot: '🔵', color: '#2563eb', text: '#ffffff' },
  { name: 'Rot', dot: '🔴', color: '#dc2626', text: '#ffffff' },
  { name: 'Grün', dot: '🟢', color: '#15803d', text: '#ffffff' },
] as const

export interface TeamSplit {
  mode: SplitMode
  /** Player ids per team (2–4 teams) */
  teams: string[][]
  /** Players who sit out */
  out: string[]
}

type SplitPlayer = Pick<TeamPlayer, 'id' | 'position'>
type Random = () => number

const ATTEMPTS = 200
/** Splits this close to the best one count as equally fair, so "Neu mischen" has a choice. */
const FAIR_ENOUGH = 0.1
/** Mark of everybody while nobody has one */
const NEUTRAL_MARK = 3

function shuffled<T>(list: T[], random: Random): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Deals the players one by one, so the teams differ by one player at most. */
function deal(players: SplitPlayer[], count: number): string[][] {
  const teams: string[][] = Array.from({ length: count }, () => [])
  players.forEach((p, i) => teams[i % count].push(p.id))
  return teams
}

/** Players shuffled within goalkeepers, defence, midfield, attack and "no position". */
function byPosition(players: SplitPlayer[], random: Random): SplitPlayer[] {
  const groupOf = (p: SplitPlayer) => {
    const info = POSITIONS.find((x) => x.code === p.position)
    return info ? positionGroup(info) : null
  }
  return [...POSITION_GROUPS, null].flatMap((g) => shuffled(players.filter((p) => groupOf(p) === g), random))
}

/** Difference between the strongest and the weakest team (mean mark; no mark = average). */
export function strengthGap(teams: string[][], marks: Map<string, number>): number {
  const known = teams.flat().flatMap((id) => marks.get(id) ?? [])
  const average = known.length ? known.reduce((a, b) => a + b, 0) / known.length : NEUTRAL_MARK
  const means = teams.filter((t) => t.length > 0).map((t) => t.reduce((sum, id) => sum + (marks.get(id) ?? average), 0) / t.length)
  return means.length ? Math.max(...means) - Math.min(...means) : 0
}

/** Same for splits that put the same players together, whatever the colours. */
const splitKey = (teams: string[][]) =>
  teams
    .map((t) => [...t].sort().join(','))
    .sort()
    .join('|')

/** New teams for the players; avoids the `previous` ones where another split is possible. */
export function splitTeams(
  players: SplitPlayer[],
  count: number,
  mode: SplitMode,
  marks: Map<string, number>,
  random: Random,
  previous: string[][] = [],
): string[][] {
  const found = new Map<string, { teams: string[][]; gap: number }>()
  for (let i = 0; i < ATTEMPTS; i++) {
    const teams = deal(mode === 'balanced' ? byPosition(players, random) : shuffled(players, random), count)
    // By lot, strength plays no part.
    found.set(splitKey(teams), { teams, gap: mode === 'balanced' ? strengthGap(teams, marks) : 0 })
  }
  if (found.size > 1) found.delete(splitKey(previous))
  const best = Math.min(...[...found.values()].map((f) => f.gap))
  const fair = [...found.values()].filter((f) => f.gap <= best + FAIR_ENOUGH)
  return fair[Math.floor(random() * fair.length)].teams
}

/** Moves a player into a team, or out of all of them (`null`). */
export function movePlayer(split: TeamSplit, playerId: string, team: number | null): TeamSplit {
  const teams = split.teams.map((t, i) => {
    const rest = t.filter((id) => id !== playerId)
    return i === team ? [...rest, playerId] : rest
  })
  const out = split.out.filter((id) => id !== playerId)
  return { ...split, teams, out: team === null ? [...out, playerId] : out }
}

/** Fits a split to who is there now: players who left go, late ones join the smallest team. */
export function fitSplit(split: TeamSplit, presentIds: string[]): TeamSplit {
  const here = new Set(presentIds)
  const teams = split.teams.map((t) => t.filter((id) => here.has(id)))
  const out = split.out.filter((id) => here.has(id))
  const placed = new Set([...teams.flat(), ...out])
  for (const id of presentIds) {
    if (placed.has(id)) continue
    teams.reduce((small, t) => (t.length < small.length ? t : small)).push(id)
  }
  return { ...split, teams, out }
}

/** Validates a stored split; null if broken. */
export function splitFromData(value: unknown): TeamSplit | null {
  if (typeof value !== 'object' || value === null) return null
  const v = value as Record<string, unknown>
  const ids = (x: unknown): x is string[] => Array.isArray(x) && x.every((id) => typeof id === 'string')
  if (v.mode !== 'balanced' && v.mode !== 'random') return null
  if (!Array.isArray(v.teams) || !TEAM_COUNTS.some((n) => n === (v.teams as unknown[]).length) || !v.teams.every(ids) || !ids(v.out)) return null
  const all = [...v.teams.flat(), ...v.out]
  if (new Set(all).size !== all.length) return null
  return { mode: v.mode, teams: v.teams, out: v.out }
}
