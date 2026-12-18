import { DEFAULT_SETTINGS, type DartsMatch, type DartsSettings } from './darts'

// Darts data stays on this device (localStorage): the running match and the last finished ones.
const KEY = 'trainingsplaner-darts'

export interface DartsData {
  match: DartsMatch | null
  /** Finished matches, newest first (at most 30). */
  past: DartsMatch[]
  lastPlayers: string[]
  settings: DartsSettings
}

export function emptyDarts(): DartsData {
  return { match: null, past: [], lastPlayers: [], settings: DEFAULT_SETTINGS }
}

function validMatch(m: unknown): m is DartsMatch {
  const x = m as DartsMatch
  return !!x && Array.isArray(x.players) && Array.isArray(x.legs) && x.legs.length > 0 && !!x.settings && typeof x.settings.start === 'number'
}

/** Checks stored or backed-up darts data; whatever is broken falls back to empty. */
export function dartsFromData(value: unknown): DartsData {
  try {
    const raw = value as Partial<DartsData> | null
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return emptyDarts()
    return {
      match: validMatch(raw.match) ? raw.match : null,
      past: Array.isArray(raw.past) ? raw.past.filter(validMatch).slice(0, 30) : [],
      lastPlayers: Array.isArray(raw.lastPlayers) ? raw.lastPlayers.filter((x) => typeof x === 'string') : [],
      settings: { ...DEFAULT_SETTINGS, ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}) },
    }
  } catch {
    return emptyDarts()
  }
}

export function loadDarts(): DartsData {
  try {
    return dartsFromData(JSON.parse(localStorage.getItem(KEY) ?? 'null'))
  } catch {
    return emptyDarts()
  }
}

export const hasDartsData = (d: DartsData) => d.match !== null || d.past.length > 0

/** Backup into this device: finished matches are added (newest first, at most 30), a running match here stays. */
export function mergeDarts(here: DartsData, backup: DartsData): DartsData {
  const ids = new Set(here.past.map((m) => m.id))
  const past = [...here.past, ...backup.past.filter((m) => !ids.has(m.id) && m.id !== here.match?.id)].sort((a, b) => b.createdAt - a.createdAt).slice(0, 30)
  return { match: here.match ?? backup.match, past, lastPlayers: here.lastPlayers.length ? here.lastPlayers : backup.lastPlayers, settings: here.settings }
}

export function saveDarts(d: DartsData): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(d))
    return true
  } catch {
    return false
  }
}
