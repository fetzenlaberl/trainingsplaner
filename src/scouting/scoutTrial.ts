// Probetraining-Protokoll for "Im Fokus": every trial training of a player with date, place, who
// watched, marks for a few criteria, the feedback and the decision afterwards.

export type TrialDecision = 'open' | 'yes' | 'second' | 'no'

export const TRIAL_DECISIONS: { key: TrialDecision; name: string }[] = [
  { key: 'open', name: 'Offen' },
  { key: 'yes', name: 'Ja, verpflichten' },
  { key: 'second', name: 'Zweites Probetraining' },
  { key: 'no', name: 'Nein' },
]

/** What is judged in a trial training (marks 1–5, 5 = very good). */
export const TRIAL_CRITERIA: { key: string; name: string }[] = [
  { key: 'technique', name: 'Technik im Training' },
  { key: 'game', name: 'Spielverständnis in der Spielform' },
  { key: 'athletics', name: 'Athletik / Fitness' },
  { key: 'attitude', name: 'Einstellung und Einsatz' },
  { key: 'team', name: 'Einfügen in die Mannschaft' },
  { key: 'manner', name: 'Auftreten und Pünktlichkeit' },
]

const CRITERION_KEYS = new Set(TRIAL_CRITERIA.map((c) => c.key))

export interface ScoutTrial {
  id: string
  /** JJJJ-MM-TT */
  date: string
  place: string
  /** Who led or watched the trial */
  watcher: string
  /** Minutes of the trial (null = unknown) */
  minutes: number | null
  /** Mark 1–5 per criterion key (missing = not judged) */
  marks: Record<string, number>
  /** Impression and what stood out */
  notes: string
  /** Feedback of the players/trainers */
  feedback: string
  decision: TrialDecision
}

export const MAX_TRIALS = 20

export const createTrial = (id: string, today: string): ScoutTrial => ({ id, date: today, place: '', watcher: '', minutes: null, marks: {}, notes: '', feedback: '', decision: 'open' })

export const decisionName = (key: TrialDecision) => TRIAL_DECISIONS.find((d) => d.key === key)?.name ?? key

/** Average of the marks of one trial (null = nothing judged). */
export function trialAverage(t: ScoutTrial): number | null {
  const m = Object.values(t.marks)
  return m.length ? Math.round((m.reduce((s, v) => s + v, 0) / m.length) * 10) / 10 : null
}

/** Newest first. */
export const sortedTrials = (list: ScoutTrial[]): ScoutTrial[] => [...list].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')

/** Checked trials (for loading and files). */
export function trialsFrom(value: unknown): ScoutTrial[] {
  const out: ScoutTrial[] = []
  for (const t of Array.isArray(value) ? value : []) {
    if (!isRecord(t) || typeof t.id !== 'string' || !t.id || typeof t.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(t.date) || out.length >= MAX_TRIALS || out.some((x) => x.id === t.id)) continue
    const marks: Record<string, number> = {}
    if (isRecord(t.marks)) for (const [k, v] of Object.entries(t.marks)) if (CRITERION_KEYS.has(k) && typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 5) marks[k] = v
    out.push({
      id: t.id,
      date: t.date,
      place: text(t.place, 120),
      watcher: text(t.watcher, 80),
      minutes: typeof t.minutes === 'number' && Number.isInteger(t.minutes) && t.minutes >= 0 && t.minutes <= 300 ? t.minutes : null,
      marks,
      notes: text(t.notes, 4000),
      feedback: text(t.feedback, 2000),
      decision: TRIAL_DECISIONS.some((d) => d.key === t.decision) ? (t.decision as TrialDecision) : 'open',
    })
  }
  return out
}
