// Settings of the plan import (remembered on this device) and the ids of the last import,
// so that it can be taken back.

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

/** Ids of the sessions created by the last import (empty if there is none). */
export function loadLastImport(): string[] {
  try {
    const data = JSON.parse(localStorage.getItem(LAST_KEY) ?? 'null')
    if (Array.isArray(data) && data.every((id) => typeof id === 'string')) return data
  } catch {
    // ignore
  }
  return []
}

export function saveLastImport(ids: string[]): void {
  try {
    if (ids.length === 0) localStorage.removeItem(LAST_KEY)
    else localStorage.setItem(LAST_KEY, JSON.stringify(ids))
  } catch {
    // ignore
  }
}
