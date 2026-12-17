// Settings of the plan import (remembered on this device) and the ids of the last import,
// so that it can be taken back.

import type { TrainingSession } from './session'

const SETTINGS_KEY = 'trainingsplaner.planImport'
const LAST_KEY = 'trainingsplaner.planImport.last'

export interface PlanImportSettings {
  /** HH:MM for trainings without a time */
  trainingTime: string
  /** Training weekdays for the template, Monday = 0 */
  trainingDays: number[]
  team: string
}

const DEFAULTS: PlanImportSettings = { trainingTime: '19:00', trainingDays: [1, 3], team: '' }

export function loadPlanImportSettings(): PlanImportSettings {
  try {
    const data = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null')
    if (data && typeof data === 'object') {
      return {
        trainingTime: typeof data.trainingTime === 'string' ? data.trainingTime : DEFAULTS.trainingTime,
        trainingDays: Array.isArray(data.trainingDays)
          ? data.trainingDays.filter((d: unknown) => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6)
          : DEFAULTS.trainingDays,
        team: typeof data.team === 'string' ? data.team : DEFAULTS.team,
      }
    }
  } catch {
    // Not available or broken: use the defaults.
  }
  return { ...DEFAULTS, trainingDays: [...DEFAULTS.trainingDays] }
}

export function savePlanImportSettings(settings: PlanImportSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  } catch {
    // Storage full or blocked: the settings are simply not remembered.
  }
}

/** What the last import changed, so that it can be taken back. */
export interface LastImport {
  /** Ids of the sessions it created */
  added: string[]
  /** Sessions it updated or removed, as they were before */
  previous: TrainingSession[]
}

const EMPTY: LastImport = { added: [], previous: [] }

/** The last import (empty if there is none). Older versions stored only the ids of new sessions. */
export function loadLastImport(): LastImport {
  try {
    const data = JSON.parse(localStorage.getItem(LAST_KEY) ?? 'null')
    if (Array.isArray(data) && data.every((id) => typeof id === 'string')) return { added: data, previous: [] }
    if (
      data &&
      typeof data === 'object' &&
      Array.isArray(data.added) &&
      data.added.every((id: unknown) => typeof id === 'string') &&
      Array.isArray(data.previous) &&
      data.previous.every((s: unknown) => !!s && typeof s === 'object' && typeof (s as TrainingSession).id === 'string')
    ) {
      return { added: data.added, previous: data.previous }
    }
  } catch {
    // ignore
  }
  return EMPTY
}

export function saveLastImport(last: LastImport): void {
  try {
    if (last.added.length === 0 && last.previous.length === 0) localStorage.removeItem(LAST_KEY)
    else localStorage.setItem(LAST_KEY, JSON.stringify(last))
  } catch {
    // Storage full: the import simply cannot be taken back.
  }
}
