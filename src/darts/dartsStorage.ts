import { DEFAULT_SETTINGS, type DartsMatch, type DartsSettings } from './darts'
import { mirrorSave, readMirror, recordTime, seedMirror } from '../storage/localMirror'

// Darts data: the running match and the last finished ones. The working copy is in localStorage;
// every save is mirrored for the Google Drive sync (`src/storage/localMirror.ts`).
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
    mirrorSave('darts', d)
    return true
  } catch {
    return false
  }
}

/** Sync, first run: data from before the sync existed gets its mirror record. */
export async function seedDartsMirror(): Promise<void> {
  const d = loadDarts()
  if (hasDartsData(d)) await seedMirror('darts', d)
}

/** Sync, after Drive brought a newer state: it becomes the working copy. */
export async function adoptDartsMirror(): Promise<void> {
  const data = await readMirror('darts')
  if (data !== undefined) localStorage.setItem(KEY, JSON.stringify(dartsFromData(data)))
}

/**
 * Two devices changed the darts data since they last agreed: finished matches are joined (newest
 * first, at most 30), the newer state wins for the running match, players and settings.
 */
export function mergeDartsRecords(mine: unknown, theirs: unknown, now: number): unknown | null {
  const a = dartsFromData((mine as { data?: unknown } | null)?.data)
  const b = dartsFromData((theirs as { data?: unknown } | null)?.data)
  const [n, o] = recordTime(mine) >= recordTime(theirs) ? [a, b] : [b, a]
  const ids = new Set(n.past.map((m) => m.id))
  const past = [...n.past, ...o.past.filter((m) => !ids.has(m.id) && m.id !== n.match?.id)].sort((x, y) => y.createdAt - x.createdAt).slice(0, 30)
  const merged: DartsData = { match: n.match, past, lastPlayers: n.lastPlayers.length ? n.lastPlayers : o.lastPlayers, settings: n.settings }
  return { id: 'main', data: merged, updatedAt: now }
}
