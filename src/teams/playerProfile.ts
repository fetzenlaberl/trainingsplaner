// Development profile of a squad player: strengths, areas to work on and goals.
// Stays on the device with the squad (never synced to Google Drive).

export interface PlayerGoal {
  id: string
  text: string
  /** Target date "YYYY-MM-DD"; empty = none */
  due: string
  /** Day the goal was reached "YYYY-MM-DD"; empty = still open */
  doneAt: string
}

export interface PlayerProfile {
  strengths: string
  weaknesses: string
  goals: PlayerGoal[]
}

export const MAX_GOALS = 30
const MAX_TEXT = 2000

let counter = 0
function goalId(): string {
  counter += 1
  return `goal-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}-${counter}`
}

export function emptyProfile(): PlayerProfile {
  return { strengths: '', weaknesses: '', goals: [] }
}

/** Whether anything is written in the profile (empty profiles are not stored). */
export function hasProfile(profile: PlayerProfile | undefined): profile is PlayerProfile {
  return !!profile && (profile.strengths.trim() !== '' || profile.weaknesses.trim() !== '' || profile.goals.length > 0)
}

export function addGoal(profile: PlayerProfile, text = ''): PlayerProfile {
  if (profile.goals.length >= MAX_GOALS) return profile
  return { ...profile, goals: [...profile.goals, { id: goalId(), text, due: '', doneAt: '' }] }
}

export function updateGoal(profile: PlayerProfile, id: string, change: Partial<Omit<PlayerGoal, 'id'>>): PlayerProfile {
  return { ...profile, goals: profile.goals.map((g) => (g.id === id ? { ...g, ...change } : g)) }
}

export function removeGoal(profile: PlayerProfile, id: string): PlayerProfile {
  return { ...profile, goals: profile.goals.filter((g) => g.id !== id) }
}

/** Ticks a goal off on `today` or opens it again. */
export function toggleGoal(profile: PlayerProfile, id: string, today: string): PlayerProfile {
  return {
    ...profile,
    goals: profile.goals.map((g) => (g.id === id ? { ...g, doneAt: g.doneAt ? '' : today } : g)),
  }
}

/** Open goals first (earliest target date first, without date last), then the reached ones (newest first). */
export function sortedGoals(goals: PlayerGoal[]): PlayerGoal[] {
  const open = goals.filter((g) => !g.doneAt)
  const done = goals.filter((g) => g.doneAt)
  open.sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'))
  done.sort((a, b) => b.doneAt.localeCompare(a.doneAt))
  return [...open, ...done]
}

export function openGoals(profile: PlayerProfile | undefined): PlayerGoal[] {
  return profile ? profile.goals.filter((g) => !g.doneAt) : []
}

/** Open goals whose target date is before `today`. */
export function overdueGoals(profile: PlayerProfile | undefined, today: string): PlayerGoal[] {
  return openGoals(profile).filter((g) => g.due !== '' && g.due < today)
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const DATE = /^\d{4}-\d{2}-\d{2}$/
const text = (v: unknown) => (typeof v === 'string' ? v.slice(0, MAX_TEXT) : '')
const date = (v: unknown) => (typeof v === 'string' && DATE.test(v) ? v : '')

/** Reads a stored profile; broken parts are dropped, nothing usable = undefined. */
export function profileFromData(value: unknown): PlayerProfile | undefined {
  if (!isRecord(value)) return undefined
  const goals: PlayerGoal[] = []
  if (Array.isArray(value.goals)) {
    for (const g of value.goals.slice(0, MAX_GOALS)) {
      if (!isRecord(g) || typeof g.id !== 'string' || typeof g.text !== 'string') continue
      goals.push({ id: g.id, text: text(g.text), due: date(g.due), doneAt: date(g.doneAt) })
    }
  }
  const profile: PlayerProfile = { strengths: text(value.strengths), weaknesses: text(value.weaknesses), goals }
  return hasProfile(profile) ? profile : undefined
}
