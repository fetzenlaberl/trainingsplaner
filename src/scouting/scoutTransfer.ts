// "Trainer-Fit" and weighted transfer grade for "Im Fokus" (idea of the PDF template):
// - Trainer-Fit: how a player matches the own game idea, per principle of play (vertical play, pressing …).
// - Transfer grade: a weighted average of a few criteria; the weights depend on the sporting situation
//   (relegation battle, balanced, title race). Criteria without a grade are left out, so missing
//   information never makes a player look bad; the "Datenabdeckung" says how much of the weight is graded.
//
// The transfer grade uses school grades like the template does (1 = sehr gut … 5 = schwach), while the
// abilities of a player use marks 1–5 where 5 is best. The labels say so everywhere.

import { areaAverage, overallAverage, type ScoutPlayer } from './scout'

export type FitRating = 'excellent' | 'good' | 'potential' | 'critical'

/** Rating of a principle of play; a missing principle is "Offen". `grade` is the school grade it counts as. */
export const FIT_RATINGS: { key: FitRating; name: string; grade: number }[] = [
  { key: 'excellent', name: 'Sehr gut', grade: 1 },
  { key: 'good', name: 'Gut', grade: 2 },
  { key: 'potential', name: 'Potenziell gut', grade: 3 },
  { key: 'critical', name: 'Kritisch', grade: 5 },
]

export const PRINCIPLES: { key: string; name: string }[] = [
  { key: 'vertical', name: 'Vertikales Spiel' },
  { key: 'oneTwo', name: 'Steil-Klatsch-Spiel' },
  { key: 'transition', name: 'Umschaltspiel offensiv' },
  { key: 'depth', name: 'Spiel in die Tiefe' },
  { key: 'pressing', name: 'Pressing' },
  { key: 'counterPressing', name: 'Gegenpressing' },
  { key: 'intensity', name: 'Intensität' },
  { key: 'setPieces', name: 'Standards' },
  { key: 'passion', name: 'Leidenschaft' },
  { key: 'teamwork', name: 'Teamfähigkeit' },
]

export const CUSTOM_PREFIX = 'c:'
export const MAX_CUSTOM_PRINCIPLES = 10
const PRINCIPLE_KEYS = new Set(PRINCIPLES.map((p) => p.key))
const RATING_KEYS = new Set<string>(FIT_RATINGS.map((r) => r.key))

export const isPrincipleKey = (k: string) => PRINCIPLE_KEYS.has(k) || (k.startsWith(CUSTOM_PREFIX) && k.length > CUSTOM_PREFIX.length && k.length <= 60)

export const principleName = (key: string) => PRINCIPLES.find((p) => p.key === key)?.name ?? key.slice(CUSTOM_PREFIX.length)

/** Own principles of play of this device (localStorage), appended to the standard ones. */
const PRINCIPLES_STORE = 'trainingsplaner.scoutPrinciples'
export function loadCustomPrinciples(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(PRINCIPLES_STORE) ?? '[]') as unknown
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string' && x.trim() !== '' && x.length <= 50).slice(0, MAX_CUSTOM_PRINCIPLES) : []
  } catch {
    return []
  }
}
export const saveCustomPrinciples = (list: string[]) => localStorage.setItem(PRINCIPLES_STORE, JSON.stringify(list.slice(0, MAX_CUSTOM_PRINCIPLES)))

/** Checked Trainer-Fit ratings (for loading and files). */
export function fitFrom(value: unknown): Record<string, FitRating> {
  const out: Record<string, FitRating> = {}
  if (typeof value === 'object' && value !== null && !Array.isArray(value))
    for (const [k, v] of Object.entries(value)) if (isPrincipleKey(k) && typeof v === 'string' && RATING_KEYS.has(v)) out[k] = v as FitRating
  return out
}

/** School grade (1–5, one decimal) that the Trainer-Fit ratings add up to; null = all "offen". */
export function fitGrade(player: ScoutPlayer): number | null {
  const grades = Object.values(player.fit ?? {}).map((r) => FIT_RATINGS.find((x) => x.key === r)!.grade)
  return grades.length ? Math.round((grades.reduce((s, g) => s + g, 0) / grades.length) * 10) / 10 : null
}

// --- transfer grade ----------------------------------------------------------

export type TransferKey = 'quality' | 'tactical' | 'form' | 'mentality' | 'defence' | 'availability' | 'immediate' | 'finance'
export type TransferWeights = Record<TransferKey, number>

export const TRANSFER_CRITERIA: { key: TransferKey; name: string; hint: string }[] = [
  { key: 'quality', name: 'Sportliche Qualität', hint: 'Fähigkeiten und Niveau' },
  { key: 'tactical', name: 'Taktische Eignung', hint: 'Trainer-Fit zur eigenen Spielidee' },
  { key: 'form', name: 'Aktuelle Form', hint: 'zuletzt gezeigte Leistungen' },
  { key: 'mentality', name: 'Mentalität und Einsatz', hint: 'Persönlichkeit' },
  { key: 'defence', name: 'Defensivarbeit', hint: 'Verhalten gegen den Ball' },
  { key: 'availability', name: 'Trainingsverfügbarkeit', hint: 'wie oft er trainieren kann' },
  { key: 'immediate', name: 'Sofortiger Mehrwert', hint: 'hilft er der Mannschaft gleich?' },
  { key: 'finance', name: 'Finanzielle Machbarkeit', hint: 'Ablöse, Gehalt, Fahrtkosten' },
]

export const SCENARIOS: { key: string; name: string; weights: TransferWeights }[] = [
  { key: 'relegation', name: 'Abstiegskampf', weights: { quality: 20, tactical: 20, form: 10, mentality: 10, defence: 10, availability: 10, immediate: 15, finance: 5 } },
  { key: 'balanced', name: 'Ausgeglichen', weights: { quality: 25, tactical: 20, form: 10, mentality: 10, defence: 10, availability: 10, immediate: 5, finance: 10 } },
  { key: 'title', name: 'Aufstieg / Meisterschaft', weights: { quality: 30, tactical: 20, form: 10, mentality: 10, defence: 5, availability: 10, immediate: 10, finance: 5 } },
]

const KEYS = new Set<string>(TRANSFER_CRITERIA.map((c) => c.key))
const WEIGHTS_STORE = 'trainingsplaner.scoutTransferWeights'
const SCENARIO_STORE = 'trainingsplaner.scoutTransferScenario'

export type OwnTransferWeights = Record<string, Partial<TransferWeights>>

/** Own weights per situation of this device (only whole numbers 0–100 of known criteria). */
export function loadTransferWeights(): OwnTransferWeights {
  try {
    const raw = JSON.parse(localStorage.getItem(WEIGHTS_STORE) ?? '{}') as Record<string, unknown>
    const out: OwnTransferWeights = {}
    for (const s of SCENARIOS) {
      const w = raw[s.key]
      if (typeof w !== 'object' || w === null || Array.isArray(w)) continue
      const clean: Partial<TransferWeights> = {}
      for (const [k, v] of Object.entries(w)) if (KEYS.has(k) && typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 100) clean[k as TransferKey] = v
      if (Object.keys(clean).length) out[s.key] = clean
    }
    return out
  } catch {
    return {}
  }
}
export const saveTransferWeights = (own: OwnTransferWeights) => localStorage.setItem(WEIGHTS_STORE, JSON.stringify(own))
export const loadScenario = (): string => {
  const k = localStorage.getItem(SCENARIO_STORE)
  return SCENARIOS.some((s) => s.key === k) ? k! : 'relegation'
}
export const saveScenario = (key: string) => localStorage.setItem(SCENARIO_STORE, key)

/** Weights of a situation: the default with the own changes on top. */
export function weightsOf(scenario: string, own: OwnTransferWeights): TransferWeights {
  const base = (SCENARIOS.find((s) => s.key === scenario) ?? SCENARIOS[0]).weights
  return { ...base, ...(own[scenario] ?? {}) }
}

/** Checked school grades 1–5 per transfer criterion (for loading and files). */
export function gradesFrom(value: unknown): Partial<Record<TransferKey, number>> {
  const out: Partial<Record<TransferKey, number>> = {}
  if (typeof value === 'object' && value !== null && !Array.isArray(value))
    for (const [k, v] of Object.entries(value)) if (KEYS.has(k) && typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 5) out[k as TransferKey] = v
  return out
}

/** A proposal for a grade from the data already there (null = nothing to go on). */
export function suggestedGrade(player: ScoutPlayer, key: TransferKey): number | null {
  const fromMark = (m: number | null) => (m === null ? null : Math.min(5, Math.max(1, Math.round(6 - m))))
  switch (key) {
    case 'quality':
      return fromMark(overallAverage(player))
    case 'tactical': {
      const g = fitGrade(player)
      return g === null ? null : Math.round(g)
    }
    case 'mentality':
      return fromMark(areaAverage(player, 'personality'))
    case 'defence':
      return fromMark(areaAverage(player, 'defence'))
    default:
      return null
  }
}

export interface TransferResult {
  /** Weighted school grade, 2 decimals (null = nothing graded) */
  grade: number | null
  /** Share of the weight that is graded, in percent */
  coverage: number
  /** Sum of all weights in percent (should be 100) */
  total: number
}

export function transferGrade(player: ScoutPlayer, weights: TransferWeights): TransferResult {
  let total = 0
  let rated = 0
  let sum = 0
  for (const c of TRANSFER_CRITERIA) {
    const w = weights[c.key]
    total += w
    const g = player.transferGrades?.[c.key]
    if (g && w > 0) {
      rated += w
      sum += w * g
    }
  }
  return { grade: rated ? Math.round((sum / rated) * 100) / 100 : null, coverage: total ? Math.round((rated / total) * 100) : 0, total }
}

/** "2,27" */
export const gradeText = (g: number | null) => (g === null ? '–' : String(g).replace('.', ','))

/** Players best first: lower grade first; a player with more data coverage goes before one with the same grade. */
export function transferRanking(players: ScoutPlayer[], weights: TransferWeights): { player: ScoutPlayer; result: TransferResult }[] {
  return players
    .map((player) => ({ player, result: transferGrade(player, weights) }))
    .sort((a, b) => (a.result.grade ?? 99) - (b.result.grade ?? 99) || b.result.coverage - a.result.coverage || a.player.name.localeCompare(b.player.name, 'de'))
}

