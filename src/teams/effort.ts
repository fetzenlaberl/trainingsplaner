// How hard a session or match was for each player: rating of perceived exertion (RPE) 1–10.
// Stays on the device with attendance and match reports (never synced).

/** The 1–10 scale with the usual words (modified Borg scale). */
export const RPE_LABELS: Record<number, string> = {
  1: 'sehr leicht',
  2: 'leicht',
  3: 'mäßig',
  4: 'etwas schwer',
  5: 'schwer',
  6: 'ziemlich schwer',
  7: 'sehr schwer',
  8: 'extrem schwer',
  9: 'fast maximal',
  10: 'maximal',
}

export const RPE_VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const

/** Actual session length in minutes: 5–300. */
export const MIN_SESSION_MINUTES = 5
export const MAX_SESSION_MINUTES = 300

export function isRpe(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 10
}

/** Sets (1–10) or clears (null) one player's value; an empty map becomes undefined. */
export function withRpeValue(map: Record<string, number> | undefined, playerId: string, value: number | null): Record<string, number> | undefined {
  const next = { ...(map ?? {}) }
  if (value === null) delete next[playerId]
  else next[playerId] = value
  return Object.keys(next).length ? next : undefined
}

/** Sets the same value for all given players. */
export function withRpeForAll(map: Record<string, number> | undefined, playerIds: string[], value: number): Record<string, number> | undefined {
  const next = { ...(map ?? {}) }
  for (const id of playerIds) next[id] = value
  return Object.keys(next).length ? next : undefined
}

/** Reads a stored map of values; invalid entries are dropped, nothing left = undefined. */
export function rpeFromData(value: unknown): Record<string, number> | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined
  const result: Record<string, number> = {}
  for (const [id, v] of Object.entries(value as Record<string, unknown>)) if (isRpe(v)) result[id] = v
  return Object.keys(result).length ? result : undefined
}

export function minutesFromData(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value >= MIN_SESSION_MINUTES && value <= MAX_SESSION_MINUTES ? value : undefined
}
