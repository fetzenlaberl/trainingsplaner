// Talks with a player (and parents): what was discussed and agreed. Part of the development profile
// (`profile.talks`). Confidential: never part of messages, the development sheet or the search.
import type { PlayerGoal, PlayerObservation, PlayerProfile } from './playerProfile'

export const TALK_PEOPLE = [
  { key: 'player', name: 'Spieler' },
  { key: 'parents', name: 'Eltern' },
  { key: 'staff', name: 'Trainerteam' },
] as const

export type TalkPerson = (typeof TALK_PEOPLE)[number]['key']

export interface PlayerTalk {
  id: string
  /** "YYYY-MM-DD"; may be in the future (planned) */
  date: string
  /** Who took part, in the order of TALK_PEOPLE */
  people: TalkPerson[]
  discussed: string
  /** One agreement per line */
  agreed: string
}

export const MAX_TALKS = 100
export const MAX_TALK_TEXT = 4000

let counter = 0
function talkId(): string {
  counter += 1
  return `talk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}-${counter}`
}

export function addTalk(profile: PlayerProfile, date: string, id = talkId()): PlayerProfile {
  const talks = profile.talks ?? []
  if (talks.length >= MAX_TALKS) return profile
  return { ...profile, talks: [...talks, { id, date, people: ['player'], discussed: '', agreed: '' }] }
}

export function updateTalk(profile: PlayerProfile, id: string, change: Partial<Omit<PlayerTalk, 'id'>>): PlayerProfile {
  return { ...profile, talks: (profile.talks ?? []).map((t) => (t.id === id ? { ...t, ...change } : t)) }
}

export function removeTalk(profile: PlayerProfile, id: string): PlayerProfile {
  const { talks = [], ...rest } = profile
  const left = talks.filter((t) => t.id !== id)
  return left.length > 0 ? { ...rest, talks: left } : rest
}

export function togglePerson(people: TalkPerson[], person: TalkPerson): TalkPerson[] {
  return TALK_PEOPLE.map((p) => p.key).filter((key) => (key === person ? !people.includes(key) : people.includes(key)))
}

export function peopleText(people: TalkPerson[]): string {
  return TALK_PEOPLE.filter((p) => people.includes(p.key)).map((p) => p.name).join(', ')
}

/** Newest first; on the same day the one added last. */
export function sortedTalks(talks: PlayerTalk[] = []): PlayerTalk[] {
  return [...talks].reverse().sort((a, b) => b.date.localeCompare(a.date))
}

/** The latest talk up to `today` and the next planned one. */
export function talkState(talks: PlayerTalk[] | undefined, today: string): { last: PlayerTalk | undefined; next: PlayerTalk | undefined } {
  const list = sortedTalks(talks)
  return { last: list.find((t) => t.date <= today), next: list.filter((t) => t.date > today).at(-1) }
}

/** The talk before this one. */
export function previousTalk(talks: PlayerTalk[] | undefined, id: string): PlayerTalk | undefined {
  const list = sortedTalks(talks)
  const i = list.findIndex((t) => t.id === id)
  return i < 0 ? undefined : list[i + 1]
}

/** Notes from the day of the previous talk (all without one) up to the day of this talk, newest first. */
export function observationsForTalk(observations: PlayerObservation[] = [], talk: PlayerTalk, previous?: PlayerTalk): PlayerObservation[] {
  return [...observations]
    .reverse()
    .filter((o) => o.text.trim() && o.date <= talk.date && (!previous || o.date >= previous.date))
    .sort((a, b) => b.date.localeCompare(a.date))
}

/** The single agreements: one per line, without list marks, each only once. */
export function agreementLines(text: string): string[] {
  return [...new Set(text.split('\n').map((l) => l.replace(/^\s*[-–•*]\s+/, '').trim()).filter(Boolean))]
}

/** Agreements that are not yet a goal in the profile. */
export function agreementsWithoutGoal(agreed: string, goals: PlayerGoal[]): string[] {
  const known = new Set(goals.map((g) => g.text.trim()))
  return agreementLines(agreed).filter((l) => !known.has(l))
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const text = (v: unknown) => (typeof v === 'string' ? v.slice(0, MAX_TALK_TEXT) : '')

/** Reads stored talks; broken ones are dropped. */
export function talksFromData(value: unknown): PlayerTalk[] {
  if (!Array.isArray(value)) return []
  const talks: PlayerTalk[] = []
  for (const t of value.slice(0, MAX_TALKS)) {
    if (!isRecord(t) || typeof t.id !== 'string' || typeof t.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(t.date)) continue
    const people: unknown[] = Array.isArray(t.people) ? t.people : []
    talks.push({ id: t.id, date: t.date, people: TALK_PEOPLE.map((p) => p.key).filter((key) => people.includes(key)), discussed: text(t.discussed), agreed: text(t.agreed) })
  }
  return talks
}
