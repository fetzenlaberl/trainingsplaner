// Transfer organisation for "Im Fokus": the practical conditions of a move (training, contract,
// money, eligibility, trial), a cost calculation and the transfer pipeline with its steps. Everything
// is optional; "offen" is the normal state and never counts against a player.

export type Tri = 'yes' | 'no'
export type Eligibility = 'check' | 'yes' | 'no'
export type TrialState = 'toArrange' | 'arranged' | 'done'

export const ELIGIBILITY: { key: Eligibility; name: string }[] = [
  { key: 'check', name: 'Zu prüfen' },
  { key: 'yes', name: 'Gegeben' },
  { key: 'no', name: 'Nicht gegeben' },
]

export const TRIAL_STATES: { key: TrialState; name: string }[] = [
  { key: 'toArrange', name: 'Zu vereinbaren' },
  { key: 'arranged', name: 'Vereinbart' },
  { key: 'done', name: 'Absolviert' },
]

/** Money values in whole euros (null = open). */
export interface ScoutDeal {
  /** Trainings per week (0 = open) */
  trainingsPerWeek?: number
  /** "Mindestens" ("Mind. 1×") */
  trainingsMin?: boolean
  individualTraining?: Tri
  winterPrep?: Tri
  willingToMove?: Tri
  availableNow?: Tri
  eligibility?: Eligibility
  trial?: TrialState
  /** Date of the trial JJJJ-MM-TT */
  trialDate?: string
  /** Transfer period, e.g. "FJ 2027" */
  period?: string
  contractLength?: string
  /** Transfer fee (once) */
  fee?: number
  /** Salary per month */
  salary?: number
  /** Bonus per point */
  pointsBonus?: number
  /** Travel cost per trip */
  travel?: number
  /** Assumptions of the calculation: months, weeks and planned games per half season */
  months?: number
  weeks?: number
  plannedGames?: number
  /** Expected points of the player's games (half season) for the bonus */
  plannedPoints?: number
  /** Games he really played for us (half season) */
  playedGames?: number
}

export const DEFAULT_MONTHS = 5
export const DEFAULT_WEEKS = 15
export const DEFAULT_GAMES = 13

const TRI = new Set(['yes', 'no'])
const MONEY: (keyof ScoutDeal)[] = ['fee', 'salary', 'pointsBonus', 'travel']
const COUNTS: { key: keyof ScoutDeal; max: number }[] = [
  { key: 'trainingsPerWeek', max: 14 },
  { key: 'months', max: 12 },
  { key: 'weeks', max: 52 },
  { key: 'plannedGames', max: 60 },
  { key: 'plannedPoints', max: 200 },
  { key: 'playedGames', max: 60 },
]

/** Checked deal data (for loading and files); nothing valid = null. */
export function dealFrom(value: unknown): ScoutDeal | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  const v = value as Record<string, unknown>
  const out: Record<string, unknown> = {}
  for (const k of ['individualTraining', 'winterPrep', 'willingToMove', 'availableNow'] as const) if (typeof v[k] === 'string' && TRI.has(v[k] as string)) out[k] = v[k]
  if (ELIGIBILITY.some((e) => e.key === v.eligibility)) out.eligibility = v.eligibility
  if (TRIAL_STATES.some((e) => e.key === v.trial)) out.trial = v.trial
  if (typeof v.trialDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.trialDate)) out.trialDate = v.trialDate
  if (typeof v.period === 'string' && v.period.trim()) out.period = v.period.trim().slice(0, 40)
  if (typeof v.contractLength === 'string' && v.contractLength.trim()) out.contractLength = v.contractLength.trim().slice(0, 60)
  if (v.trainingsMin === true) out.trainingsMin = true
  for (const k of MONEY) if (typeof v[k] === 'number' && Number.isInteger(v[k]) && (v[k] as number) >= 0 && (v[k] as number) <= 10_000_000) out[k] = v[k]
  for (const { key, max } of COUNTS) if (typeof v[key] === 'number' && Number.isInteger(v[key]) && (v[key] as number) >= 0 && (v[key] as number) <= max) out[key] = v[key]
  return Object.keys(out).length ? (out as ScoutDeal) : null
}

export interface DealCosts {
  /** Per half season: fee + salary + travel + bonus */
  halfSeason: number | null
  /** Per season (two half seasons, the fee only once) */
  season: number | null
  /** Per planned game of a half season */
  perPlannedGame: number | null
  /** Per game really played (half season) */
  perPlayedGame: number | null
  /** Trips per half season (trainings and games) */
  trips: number
}

/** Cost calculation; null where nothing is known to calculate with. */
export function dealCosts(d: ScoutDeal | undefined): DealCosts {
  const months = d?.months ?? DEFAULT_MONTHS
  const weeks = d?.weeks ?? DEFAULT_WEEKS
  const games = d?.plannedGames ?? DEFAULT_GAMES
  const trips = Math.round((d?.trainingsPerWeek ?? 1) * weeks + games)
  const known = d !== undefined && (d.fee !== undefined || d.salary !== undefined || d.travel !== undefined || (d.pointsBonus !== undefined && d.plannedPoints !== undefined))
  if (!known) return { halfSeason: null, season: null, perPlannedGame: null, perPlayedGame: null, trips }
  const running = (d.salary ?? 0) * months + (d.travel ?? 0) * trips + (d.pointsBonus ?? 0) * (d.plannedPoints ?? 0)
  const fee = d.fee ?? 0
  const half = fee + running
  return {
    halfSeason: half,
    season: fee + 2 * running,
    perPlannedGame: games ? Math.round(half / games) : null,
    perPlayedGame: d.playedGames ? Math.round(half / d.playedGames) : null,
    trips,
  }
}

export const euro = (n: number | null) => (n === null ? '–' : `${n.toLocaleString('de-AT')} €`)

// --- pipeline -----------------------------------------------------------------

export type PipelineStep = 'discovered' | 'research' | 'dossier' | 'references' | 'contact' | 'interest' | 'trial' | 'approval' | 'negotiation' | 'agreement' | 'signed'

export const PIPELINE: { key: PipelineStep; name: string }[] = [
  { key: 'discovered', name: 'Entdeckt' },
  { key: 'research', name: 'Erstrecherche' },
  { key: 'dossier', name: 'Spielerdossier erstellt' },
  { key: 'references', name: 'Referenzen eingeholt' },
  { key: 'contact', name: 'Kontaktaufnahme' },
  { key: 'interest', name: 'Wechselinteresse bestätigt' },
  { key: 'trial', name: 'Probetraining / Spielbeobachtung' },
  { key: 'approval', name: 'Sportliche Freigabe' },
  { key: 'negotiation', name: 'Verhandlung' },
  { key: 'agreement', name: 'Einigung' },
  { key: 'signed', name: 'Verpflichtet' },
]

export type PipelineOutcome = 'rejected' | 'onHold' | 'tooExpensive' | 'noInterest' | 'elsewhere' | 'watching'

export const OUTCOMES: { key: PipelineOutcome; name: string }[] = [
  { key: 'rejected', name: 'Abgelehnt' },
  { key: 'onHold', name: 'Zurückgestellt' },
  { key: 'tooExpensive', name: 'Zu teuer' },
  { key: 'noInterest', name: 'Kein Interesse' },
  { key: 'elsewhere', name: 'Anderweitig verpflichtet' },
  { key: 'watching', name: 'Weiter beobachten' },
]

/** Steps done with the date they were done ('' = date not known). */
export interface ScoutPipeline {
  steps?: Partial<Record<PipelineStep, string>>
  outcome?: PipelineOutcome
  /** Follow-up ("Wiedervorlage"): date and what to do */
  followUp?: { date: string; note: string }
}

const STEP_KEYS = new Set<string>(PIPELINE.map((s) => s.key))

export function pipelineFrom(value: unknown): ScoutPipeline | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  const v = value as Record<string, unknown>
  const out: ScoutPipeline = {}
  const steps: Partial<Record<PipelineStep, string>> = {}
  if (typeof v.steps === 'object' && v.steps !== null && !Array.isArray(v.steps))
    for (const [k, d] of Object.entries(v.steps)) if (STEP_KEYS.has(k) && typeof d === 'string' && (d === '' || /^\d{4}-\d{2}-\d{2}$/.test(d))) steps[k as PipelineStep] = d
  if (Object.keys(steps).length) out.steps = steps
  if (OUTCOMES.some((o) => o.key === v.outcome)) out.outcome = v.outcome as PipelineOutcome
  const f = v.followUp as { date?: unknown; note?: unknown } | undefined
  if (f && typeof f.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f.date)) out.followUp = { date: f.date, note: typeof f.note === 'string' ? f.note.slice(0, 300) : '' }
  return Object.keys(out).length ? out : null
}

/** How many steps are done and the next open one (null = all done). */
export function pipelineProgress(p: ScoutPipeline | undefined): { done: number; total: number; next: { key: PipelineStep; name: string } | null } {
  const steps = p?.steps ?? {}
  const done = PIPELINE.filter((s) => s.key in steps).length
  return { done, total: PIPELINE.length, next: PIPELINE.find((s) => !(s.key in steps)) ?? null }
}

/** Follow-up that is due today or earlier. */
export const followUpDue = (p: ScoutPipeline | undefined, today: string) => !!p?.followUp && p.followUp.date <= today
