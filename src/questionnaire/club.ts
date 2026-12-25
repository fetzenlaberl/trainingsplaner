// Club part of the TPEX questionnaire: what is special at one club (goal mountain, virtues, principles,
// planning, coach profile). Everything is typed in or loaded from a file (`.vereinsteil.json`), so the
// app itself contains no club material.

export interface Principle {
  code: string
  text: string
}
export interface Virtue {
  name: string
  meaning: string
}
export interface PlanRow {
  phase: string
  period: string
  focus: string
}
export interface CoachProfile {
  name: string
  role: string
  stations: string[]
  licences: string
  philosophy: string
  expect: string
}

/** The "mountain": where we start, the minimum goal, the maximum goal (places in the table). */
export interface Mountain {
  start: number | null
  startLabel: string
  min: number | null
  minLabel: string
  max: number | null
  maxLabel: string
  /** Note on the flag at the very top, e.g. "Platz 1 – nicht erreichbar" */
  summit: string
}

export interface ClubPart {
  motto: string
  tag: string
  prep: string
  mountain: Mountain
  virtues: Virtue[]
  principles: Principle[]
  plan: PlanRow[]
  coach: CoachProfile
}

export const emptyClub = (): ClubPart => ({
  motto: '',
  tag: '',
  prep: '',
  mountain: { start: null, startLabel: 'Ausgangsposition', min: null, minLabel: 'Minimalziel', max: null, maxLabel: 'Maximalziel', summit: '' },
  virtues: [],
  principles: [],
  plan: [],
  coach: { name: '', role: 'Trainer', stations: [], licences: '', philosophy: '', expect: '' },
})

export const hasClubPart = (c: ClubPart): boolean => c.principles.length > 0 || c.virtues.length > 0 || c.mountain.start !== null || c.mountain.min !== null || c.mountain.max !== null

const str = (v: unknown, max = 600): string => (typeof v === 'string' ? v.slice(0, max) : '')
const place = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 99 ? v : null)
const list = <T,>(v: unknown, make: (x: Record<string, unknown>) => T | null, max: number): T[] =>
  Array.isArray(v) ? v.slice(0, max).flatMap((x) => (x && typeof x === 'object' ? [make(x as Record<string, unknown>)] : [])).filter((x): x is T => x !== null) : []

/** Checks stored or loaded club data; whatever is broken falls back to empty. */
export function clubFromData(value: unknown): ClubPart {
  const d = emptyClub()
  if (!value || typeof value !== 'object' || Array.isArray(value)) return d
  const r = value as Record<string, unknown>
  const m = (r.mountain && typeof r.mountain === 'object' ? r.mountain : {}) as Record<string, unknown>
  const c = (r.coach && typeof r.coach === 'object' ? r.coach : {}) as Record<string, unknown>
  return {
    motto: str(r.motto, 120),
    tag: str(r.tag, 40),
    prep: str(r.prep, 60),
    mountain: {
      start: place(m.start),
      startLabel: str(m.startLabel, 40) || d.mountain.startLabel,
      min: place(m.min),
      minLabel: str(m.minLabel, 40) || d.mountain.minLabel,
      max: place(m.max),
      maxLabel: str(m.maxLabel, 40) || d.mountain.maxLabel,
      summit: str(m.summit, 60),
    },
    virtues: list(r.virtues, (x) => (str(x.name, 40).trim() ? { name: str(x.name, 40).trim(), meaning: str(x.meaning, 120) } : null), 20),
    principles: list(r.principles, (x) => (str(x.text, 160).trim() ? { code: str(x.code, 6).trim(), text: str(x.text, 160).trim() } : null), 20).map((p, i) => ({ ...p, code: p.code || `P${i + 1}` })),
    plan: list(r.plan, (x) => (str(x.phase, 80).trim() ? { phase: str(x.phase, 80).trim(), period: str(x.period, 60), focus: str(x.focus, 400) } : null), 20),
    coach: {
      name: str(c.name, 80),
      role: str(c.role, 60) || d.coach.role,
      stations: Array.isArray(c.stations) ? c.stations.filter((s): s is string => typeof s === 'string' && s.trim() !== '').map((s) => s.trim().slice(0, 100)).slice(0, 30) : [],
      licences: str(c.licences, 200),
      philosophy: str(c.philosophy, 1500),
      expect: str(c.expect, 1000),
    },
  }
}

/** Marker so that only our own files are opened. */
const KIND = 'tpex-vereinsteil'

export function clubToFile(c: ClubPart): string {
  return JSON.stringify({ kind: KIND, version: 1, club: c }, null, 2)
}

/** Reads a `.vereinsteil.json`; null when it is not one. */
export function clubFromFile(text: string): ClubPart | null {
  try {
    const j = JSON.parse(text) as { kind?: unknown; club?: unknown }
    return j && j.kind === KIND ? clubFromData(j.club) : null
  } catch {
    return null
  }
}

export interface Rating {
  code: string
  text: string
  /** Average 1–5, null when nobody rated it */
  average: number | null
  votes: number
}

interface HasClubAnswers {
  principleRatings: Record<string, number>
  principleFocus: string[]
}

/** Average self-rating per principle (1 = still unclear … 5 = sits), weakest first; unrated at the end. */
export function principleAverages(answers: HasClubAnswers[], principles: Principle[]): Rating[] {
  const rows = principles.map((p) => {
    const v = answers.map((a) => a.principleRatings[p.code]).filter((x): x is number => typeof x === 'number' && x >= 1 && x <= 5)
    return { code: p.code, text: p.text, average: v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null, votes: v.length }
  })
  return rows.sort((a, b) => (a.average ?? 99) - (b.average ?? 99))
}

/** How often each principle was chosen as "I want to work on this first". */
export function focusCounts(answers: HasClubAnswers[], principles: Principle[]): { code: string; text: string; count: number }[] {
  return principles
    .map((p) => ({ code: p.code, text: p.text, count: answers.filter((a) => a.principleFocus.includes(p.code)).length }))
    .sort((a, b) => b.count - a.count)
}
