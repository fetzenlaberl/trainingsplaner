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

export function loadDarts(): DartsData {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<DartsData> | null
    if (!raw || typeof raw !== 'object') return emptyDarts()
    return {
      match: validMatch(raw.match) ? raw.match : null,
      past: Array.isArray(raw.past) ? raw.past.filter(validMatch).slice(0, 30) : [],
      lastPlayers: Array.isArray(raw.lastPlayers) ? raw.lastPlayers.filter((x) => typeof x === 'string') : [],
      settings: { ...DEFAULT_SETTINGS, ...(raw.settings ?? {}) },
    }
  } catch {
    return emptyDarts()
  }
}

export function saveDarts(d: DartsData): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(d))
    return true
  } catch {
    return false
  }
}
