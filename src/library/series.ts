// Drill series ("Übungsreihen"): several library drills in a fixed order, from easy to hard,
// trained step by step over several sessions. Synced like the library and part of the backup.

export interface SeriesStep {
  id: string
  /** Library entry of the drill (may no longer exist) */
  entryId: string
  /** Short note for the step, e.g. "erst wenn 80 % der Pässe ankommen" */
  note: string
}

export interface DrillSeries {
  id: string
  title: string
  /** Aim of the series (may be empty) */
  description: string
  steps: SeriesStep[]
  createdAt: number
  updatedAt: number
}

export const MAX_STEPS = 30
const MAX_TITLE = 80
const MAX_DESCRIPTION = 1000
const MAX_NOTE = 300

let counter = 0
export function newId(prefix: string): string {
  counter += 1
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}-${counter}`
}

export function createSeries(now: number, title = 'Neue Reihe'): DrillSeries {
  return { id: newId('series'), title, description: '', steps: [], createdAt: now, updatedAt: now }
}

/** Adds a drill as the last step (nothing happens when the series is full). */
export function addStep(series: DrillSeries, entryId: string, now: number): DrillSeries {
  if (series.steps.length >= MAX_STEPS) return series
  return { ...series, steps: [...series.steps, { id: newId('step'), entryId, note: '' }], updatedAt: now }
}

export function updateStep(series: DrillSeries, id: string, change: Partial<Omit<SeriesStep, 'id'>>, now: number): DrillSeries {
  return { ...series, steps: series.steps.map((s) => (s.id === id ? { ...s, ...change } : s)), updatedAt: now }
}

export function removeStep(series: DrillSeries, id: string, now: number): DrillSeries {
  return { ...series, steps: series.steps.filter((s) => s.id !== id), updatedAt: now }
}

/** Moves a step one place up (-1) or down (+1). */
export function moveStep(series: DrillSeries, index: number, delta: -1 | 1, now: number): DrillSeries {
  const target = index + delta
  if (target < 0 || target >= series.steps.length) return series
  const steps = [...series.steps]
  ;[steps[index], steps[target]] = [steps[target], steps[index]]
  return { ...series, steps, updatedAt: now }
}

/** Series containing the drill with the (first) step number: for the hint on the library card. */
export function seriesOfEntry(all: DrillSeries[], entryId: string): { series: DrillSeries; step: number }[] {
  return all.flatMap((series) => {
    const index = series.steps.findIndex((s) => s.entryId === entryId)
    return index < 0 ? [] : [{ series, step: index + 1 }]
  })
}

/** "Spielaufbau U13 · Schritt 2/4" */
export function stepLabel(series: DrillSeries, step: number): string {
  return `${series.title.trim() || 'Reihe'} · Schritt ${step}/${series.steps.length}`
}

export function sortSeries(all: DrillSeries[]): DrillSeries[] {
  return [...all].sort((a, b) => a.title.localeCompare(b.title, 'de') || b.updatedAt - a.updatedAt)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Valid series from stored data; null when broken (broken steps are left out). */
export function seriesFromData(value: unknown): DrillSeries | null {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.title !== 'string' || !Array.isArray(value.steps)) return null
  if (typeof value.createdAt !== 'number' || typeof value.updatedAt !== 'number') return null
  const steps: SeriesStep[] = []
  for (const s of value.steps) {
    if (!isRecord(s) || typeof s.id !== 'string' || typeof s.entryId !== 'string') continue
    steps.push({ id: s.id, entryId: s.entryId, note: typeof s.note === 'string' ? s.note.slice(0, MAX_NOTE) : '' })
    if (steps.length >= MAX_STEPS) break
  }
  return {
    id: value.id,
    title: value.title.slice(0, MAX_TITLE),
    description: typeof value.description === 'string' ? value.description.slice(0, MAX_DESCRIPTION) : '',
    steps,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  }
}

export interface StepProgress {
  /** Last session (on or before today) with the step's drill; '' = never */
  lastDate: string
  /** Next planned session after today with the drill; '' = none */
  plannedDate: string
}

export interface SeriesProgress {
  steps: StepProgress[]
  /** Index of the step to train next; null when the last step was trained last */
  next: number | null
}

/**
 * Where a series stands, from the sessions: when each step was last trained (or is planned), and
 * which step comes next – the one after the step trained most recently (the first step when none was).
 */
export function seriesProgress(
  series: DrillSeries,
  sessions: { date: string; template?: boolean; id?: string; blocks: { drillId: string | null }[] }[],
  today: string,
  /** Session being edited: does not count, so the suggestion does not jump while planning it */
  excludeId?: string,
): SeriesProgress {
  const steps = series.steps.map((step): StepProgress => {
    let lastDate = ''
    let plannedDate = ''
    for (const s of sessions) {
      if (s.template || !s.date || (excludeId !== undefined && s.id === excludeId) || !s.blocks.some((b) => b.drillId === step.entryId)) continue
      if (s.date <= today) {
        if (s.date > lastDate) lastDate = s.date
      } else if (!plannedDate || s.date < plannedDate) plannedDate = s.date
    }
    return { lastDate, plannedDate }
  })
  let latest = -1
  steps.forEach((p, i) => {
    if (p.lastDate && (latest < 0 || p.lastDate >= steps[latest].lastDate)) latest = i
  })
  const next = latest < 0 ? (series.steps.length ? 0 : null) : latest + 1 < series.steps.length ? latest + 1 : null
  return { steps, next }
}
