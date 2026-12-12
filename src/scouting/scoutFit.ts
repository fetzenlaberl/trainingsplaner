// Suitability per position profile: weighted average of the criteria marks (the idea of a
// "Nutzwertanalyse": every criterion gets a share, together 100 %). Own default weights,
// changeable on this device (localStorage); criteria not yet judged are left out and the
// remaining weights are scaled up, the share that was judged is shown as "bewertet".

import { basePosition, type Position, type Team, type TeamPlayer } from '../teams/team'
import { AREAS, overallAverage, reportSummary, sortScouts, type ScoutPlayer } from './scout'

export type ProfileKey = 'TW' | 'IV' | 'AV' | 'ZDM' | 'ZM' | 'ZOM' | 'FL' | 'ST'
export type Weights = Record<string, number>

export const PROFILES: { key: ProfileKey; name: string; positions: Position[]; weights: Weights }[] = [
  { key: 'TW', name: 'Torwart', positions: ['TW'], weights: { positioning: 20, decisions: 15, jumping: 15, agility: 15, passing: 10, firstTouch: 5, leadership: 10, resilience: 10 } },
  { key: 'IV', name: 'Innenverteidiger', positions: ['IV'], weights: { heading: 15, strength: 15, positioning: 15, defending: 15, passing: 10, speed: 10, gameReading: 10, leadership: 10 } },
  { key: 'AV', name: 'Außenverteidiger', positions: ['LV', 'RV'], weights: { speed: 15, endurance: 15, defending: 15, passing: 10, dribbling: 10, transition: 10, positioning: 10, strength: 5, firstTouch: 10 } },
  { key: 'ZDM', name: 'Defensives Mittelfeld', positions: ['ZDM'], weights: { defending: 15, positioning: 15, passing: 15, gameReading: 15, strength: 10, endurance: 10, decisions: 10, discipline: 10 } },
  { key: 'ZM', name: 'Zentrales Mittelfeld', positions: ['ZM'], weights: { passing: 15, firstTouch: 15, gameReading: 15, endurance: 15, decisions: 10, transition: 10, defending: 10, teamwork: 10 } },
  { key: 'ZOM', name: 'Offensives Mittelfeld', positions: ['ZOM'], weights: { firstTouch: 15, passing: 15, dribbling: 15, gameReading: 15, decisions: 15, finishing: 15, agility: 10 } },
  { key: 'FL', name: 'Flügel', positions: ['LM', 'RM', 'LA', 'RA'], weights: { speed: 20, dribbling: 20, firstTouch: 10, passing: 10, finishing: 10, transition: 10, endurance: 10, weakFoot: 10 } },
  { key: 'ST', name: 'Stürmer', positions: ['ST'], weights: { finishing: 25, heading: 10, firstTouch: 10, speed: 15, positioning: 15, strength: 10, drive: 10, resilience: 5 } },
]

export const CRITERIA = AREAS.flatMap((a) => a.criteria.map((c) => ({ ...c, area: a.name })))
const KEYS = new Set(CRITERIA.map((c) => c.key))

export const profileOf = (position: Position | null): ProfileKey | null => {
  const base = basePosition(position)
  return PROFILES.find((p) => base && p.positions.includes(base))?.key ?? null
}

export const profileName = (key: ProfileKey) => PROFILES.find((p) => p.key === key)!.name

const STORE_KEY = 'trainingsplaner.scoutWeights'

/** Only whole numbers 0–100 for known criteria. */
export function cleanWeights(value: unknown): Weights | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  const out: Weights = {}
  for (const [k, v] of Object.entries(value)) if (KEYS.has(k) && typeof v === 'number' && Number.isInteger(v) && v > 0 && v <= 100) out[k] = v
  return Object.keys(out).length ? out : null
}

/** Own weights of this device (missing profiles = defaults). */
export function loadWeights(): Partial<Record<ProfileKey, Weights>> {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) ?? '{}') as Record<string, unknown>
    const out: Partial<Record<ProfileKey, Weights>> = {}
    for (const p of PROFILES) {
      const w = cleanWeights(raw[p.key])
      if (w) out[p.key] = w
    }
    return out
  } catch {
    return {}
  }
}

export function saveWeights(all: Partial<Record<ProfileKey, Weights>>): void {
  localStorage.setItem(STORE_KEY, JSON.stringify(all))
}

export const weightsFor = (key: ProfileKey, own: Partial<Record<ProfileKey, Weights>>): Weights => own[key] ?? PROFILES.find((p) => p.key === key)!.weights

export const weightSum = (w: Weights) => Object.values(w).reduce((s, v) => s + v, 0)

export interface Fit {
  /** Weighted mark 1–5 (null = nothing of the profile judged) */
  score: number | null
  /** Share of the weight that is judged, in percent */
  coverage: number
}

export function fitOf(player: ScoutPlayer, weights: Weights): Fit {
  let total = 0
  let judged = 0
  let sum = 0
  for (const [k, w] of Object.entries(weights)) {
    total += w
    const m = player.ratings[k]
    if (m) {
      judged += w
      sum += w * m
    }
  }
  return { score: judged ? Math.round((sum / judged) * 10) / 10 : null, coverage: total ? Math.round((judged / total) * 100) : 0 }
}

/** Fit for the main position (or the first position with a profile). */
export function mainFit(player: ScoutPlayer, own: Partial<Record<ProfileKey, Weights>>): { profile: ProfileKey; fit: Fit } | null {
  for (const pos of player.positions) {
    const key = profileOf(pos)
    if (key) return { profile: key, fit: fitOf(player, weightsFor(key, own)) }
  }
  return null
}

// --- squad planning --------------------------------------------------------

export interface PlanRow {
  profile: ProfileKey
  name: string
  own: TeamPlayer[]
  /** Candidates for this profile (not dropped, not signed), best fit first */
  candidates: { player: ScoutPlayer; fit: Fit }[]
}

/** Own players and candidates per position profile. */
export function squadPlan(team: Team | null, scouts: ScoutPlayer[], own: Partial<Record<ProfileKey, Weights>>): PlanRow[] {
  return PROFILES.map((p) => {
    const weights = weightsFor(p.key, own)
    const candidates = sortScouts(
      scouts.filter((s) => s.status !== 'dropped' && s.status !== 'signed' && s.positions.some((pos) => profileOf(pos) === p.key)),
      'priority',
    )
      .map((player) => ({ player, fit: fitOf(player, weights) }))
      .sort((a, b) => (b.fit.score ?? 0) - (a.fit.score ?? 0))
    return { profile: p.key, name: p.name, own: (team?.players ?? []).filter((pl) => profileOf(pl.position) === p.key), candidates }
  })
}

// --- comparison --------------------------------------------------------------

/** Per criterion the best mark among the compared players (to highlight it). */
export function bestMarks(players: ScoutPlayer[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const c of CRITERIA) {
    const marks = players.map((p) => p.ratings[c.key] ?? 0)
    const best = Math.max(...marks)
    if (best > 0 && marks.filter((m) => m === best).length < players.length) out[c.key] = best
  }
  return out
}

export const summaryLine = (p: ScoutPlayer) => {
  const s = reportSummary(p)
  return { overall: overallAverage(p), seen: s.count, reportAverage: s.average }
}

// --- into the squad ------------------------------------------------------------

/** A signed player as a new squad player (next free number, main position, strengths/weaknesses). */
export function toTeamPlayer(team: Team, scout: ScoutPlayer, id: string): TeamPlayer {
  const used = new Set(team.players.map((p) => Number.parseInt(p.number, 10)).filter((n) => !Number.isNaN(n)))
  let number = 1
  while (used.has(number)) number++
  const player: TeamPlayer = { id, name: scout.name.trim() || 'Neuer Spieler', number: String(number), position: scout.positions[0] ?? null, starter: false }
  if (scout.strengths.length || scout.weaknesses.length)
    player.profile = { strengths: scout.strengths.join('\n'), weaknesses: scout.weaknesses.join('\n'), goals: [], ratings: [] }
  return player
}
