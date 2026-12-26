// Development profile of a squad player: strengths, areas to work on and goals.
// Stays on the device with the squad (never synced to Google Drive).
import { talksFromData, type PlayerTalk } from './playerTalks'

export interface PlayerGoal {
  id: string
  text: string
  /** Target date "YYYY-MM-DD"; empty = none */
  due: string
  /** Day the goal was reached "YYYY-MM-DD"; empty = still open */
  doneAt: string
}

/** The four areas of an assessment. */
export const RATING_AREAS = [
  { key: 'technique', name: 'Technik', short: 'Tech' },
  { key: 'tactics', name: 'Taktik', short: 'Takt' },
  { key: 'athletics', name: 'Athletik', short: 'Athl' },
  { key: 'attitude', name: 'Einstellung', short: 'Einst' },
] as const

export type RatingArea = (typeof RATING_AREAS)[number]['key']

/** An assessment on one day: 1–5 per area (missing = not rated) and a short comment. */
export interface PlayerRating {
  id: string
  /** "YYYY-MM-DD" */
  date: string
  scores: Partial<Record<RatingArea, number>>
  comment: string
}

/** A dated note about the player, e.g. written during a training. */
export interface PlayerObservation {
  id: string
  /** "YYYY-MM-DD" */
  date: string
  text: string
}

export interface PlayerProfile {
  strengths: string
  weaknesses: string
  goals: PlayerGoal[]
  /** Assessments over the season, in any order (shown newest first) */
  ratings: PlayerRating[]
  /** Dated notes, in any order (missing = none; since backup version 54) */
  observations?: PlayerObservation[]
  /** Talks with player or parents, in any order (missing = none; since backup version 55) */
  talks?: PlayerTalk[]
}

export const MAX_OBSERVATIONS = 300
export const MAX_OBSERVATION_TEXT = 1000
export const MAX_GOALS = 30
export const MAX_RATINGS = 100
const MAX_COMMENT = 500
const MAX_TEXT = 2000

let counter = 0
function newId(prefix: string): string {
  counter += 1
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}-${counter}`
}
const goalId = () => newId('goal')

export function emptyProfile(): PlayerProfile {
  return { strengths: '', weaknesses: '', goals: [], ratings: [] }
}

/** Whether anything is written in the profile (empty profiles are not stored). */
export function hasProfile(profile: PlayerProfile | undefined): profile is PlayerProfile {
  return (
    !!profile &&
    (profile.strengths.trim() !== '' || profile.weaknesses.trim() !== '' || profile.goals.length > 0 || profile.ratings.length > 0 || !!profile.observations?.length || !!profile.talks?.length)
  )
}

/** A new assessment on `date`; the scores start like the latest one, so only changes need a tap. */
export function addRating(profile: PlayerProfile, date: string): PlayerProfile {
  if (profile.ratings.length >= MAX_RATINGS) return profile
  const last = sortedRatings(profile.ratings)[0]
  return { ...profile, ratings: [...profile.ratings, { id: newId('rating'), date, scores: last ? { ...last.scores } : {}, comment: '' }] }
}

export function updateRating(profile: PlayerProfile, id: string, change: Partial<Omit<PlayerRating, 'id'>>): PlayerProfile {
  return { ...profile, ratings: profile.ratings.map((r) => (r.id === id ? { ...r, ...change } : r)) }
}

/** Sets (1–5) or clears (null) the score of one area. */
export function setScore(profile: PlayerProfile, id: string, area: RatingArea, score: number | null): PlayerProfile {
  return {
    ...profile,
    ratings: profile.ratings.map((r) => {
      if (r.id !== id) return r
      const scores = { ...r.scores }
      if (score === null) delete scores[area]
      else scores[area] = score
      return { ...r, scores }
    }),
  }
}

export function removeRating(profile: PlayerProfile, id: string): PlayerProfile {
  return { ...profile, ratings: profile.ratings.filter((r) => r.id !== id) }
}

/** Newest first. */
export function sortedRatings(ratings: PlayerRating[]): PlayerRating[] {
  return [...ratings].sort((a, b) => b.date.localeCompare(a.date))
}

export function latestRating(profile: PlayerProfile | undefined): PlayerRating | undefined {
  return profile ? sortedRatings(profile.ratings)[0] : undefined
}

/** Scores of one area over time, oldest first (the last `limit` assessments that rate it). */
export function ratingTrend(ratings: PlayerRating[], area: RatingArea, limit = 8): { date: string; score: number }[] {
  return sortedRatings(ratings)
    .filter((r) => r.scores[area] !== undefined)
    .slice(0, limit)
    .reverse()
    .map((r) => ({ date: r.date, score: r.scores[area]! }))
}

/** Average of the rated areas, rounded to one decimal; null without any score. */
export function ratingAverage(rating: PlayerRating | undefined): number | null {
  if (!rating) return null
  const values = Object.values(rating.scores).filter((v): v is number => typeof v === 'number')
  return values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10 : null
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

/** Adds a note about the player; the same id is only added once. Null when the list is full. */
export function addObservation(profile: PlayerProfile, date: string, text = '', id = newId('observation')): PlayerProfile | null {
  const list = profile.observations ?? []
  if (list.some((o) => o.id === id)) return profile
  if (list.length >= MAX_OBSERVATIONS) return null
  return { ...profile, observations: [...list, { id, date, text: text.slice(0, MAX_OBSERVATION_TEXT) }] }
}

export function updateObservation(profile: PlayerProfile, id: string, change: Partial<Omit<PlayerObservation, 'id'>>): PlayerProfile {
  return { ...profile, observations: (profile.observations ?? []).map((o) => (o.id === id ? { ...o, ...change } : o)) }
}

export function removeObservation(profile: PlayerProfile, id: string): PlayerProfile {
  const { observations = [], ...rest } = profile
  const left = observations.filter((o) => o.id !== id)
  return left.length > 0 ? { ...rest, observations: left } : rest
}

/** Newest first; on the same day the one added last. */
export function sortedObservations(observations: PlayerObservation[] = []): PlayerObservation[] {
  return [...observations].reverse().sort((a, b) => b.date.localeCompare(a.date))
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
  const ratings: PlayerRating[] = []
  if (Array.isArray(value.ratings)) {
    for (const r of value.ratings.slice(0, MAX_RATINGS)) {
      if (!isRecord(r) || typeof r.id !== 'string' || !date(r.date)) continue
      const scores: Partial<Record<RatingArea, number>> = {}
      if (isRecord(r.scores)) {
        for (const { key } of RATING_AREAS) {
          const v = r.scores[key]
          if (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 5) scores[key] = v
        }
      }
      ratings.push({ id: r.id, date: date(r.date), scores, comment: typeof r.comment === 'string' ? r.comment.slice(0, MAX_COMMENT) : '' })
    }
  }
  const observations: PlayerObservation[] = []
  if (Array.isArray(value.observations)) {
    for (const o of value.observations.slice(0, MAX_OBSERVATIONS)) {
      if (!isRecord(o) || typeof o.id !== 'string' || typeof o.text !== 'string' || !date(o.date)) continue
      observations.push({ id: o.id, date: date(o.date), text: o.text.slice(0, MAX_OBSERVATION_TEXT) })
    }
  }
  const talks = talksFromData(value.talks)
  const profile: PlayerProfile = {
    strengths: text(value.strengths),
    weaknesses: text(value.weaknesses),
    goals,
    ratings,
    ...(observations.length > 0 ? { observations } : {}),
    ...(talks.length > 0 ? { talks } : {}),
  }
  return hasProfile(profile) ? profile : undefined
}
