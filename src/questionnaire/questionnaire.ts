// Team questionnaire ("Teamentwicklung"): every player answers the same questions about motivation,
// goals, values, roles and the squad structure. Works for any club (name, season and crest are
// part of the form). The answers can name other children (captain, room mates), so they stay on this
// device only: no Drive sync, no backup, no server.

export type RoleKey = 'leader' | 'wizard' | 'worker'

export const ROLES: { key: RoleKey; name: string; hint: string }[] = [
  { key: 'leader', name: 'Anführer', hint: 'Führt, spricht an, reißt mit' },
  { key: 'wizard', name: 'Zauberer (Künstler)', hint: 'Sorgt für den besonderen Moment' },
  { key: 'worker', name: 'Arbeiter', hint: 'Rackert, sichert ab, macht die Wege' },
]

/** The 15 attributes of the original sheet; the trainer can change them in the template. */
export const DEFAULT_VALUES: string[] = [
  'Teamgeist',
  'Hierarchie',
  'Kommunikation',
  'Unterstützung',
  'Spielfreude',
  '(Selbst-)Disziplin',
  'Motivation/Bereitschaft',
  'Kampfgeist',
  'Organisation',
  'Vereinsbindung',
  'Mut',
  'Respekt',
  'Vertrauen',
  'Mentalität',
  'Taktische Flexibilität',
]

export interface FormHeader {
  club: string
  team: string
  season: string
  title: string
  /** Crest as a small picture (data URL); empty = none */
  crest: string
}

export interface FormSettings {
  /** How many values a player ticks */
  pickCount: number
  /** Names offered for the room, commanders and captain questions (one per player) */
  squad: string[]
  values: string[]
  /** Which parts the sheet shows */
  sections: { goals: boolean; values: boolean; structure: boolean; personal: boolean }
}

export interface PersonalGoals {
  goals: string
  appearances: string
  assists: string
}

export interface Answer {
  id: string
  player: string
  /** Date as typed or picked (yyyy-mm-dd) */
  date: string
  reasons: [string, string, string]
  dream: string
  minimum: string
  /** Teams that surely stay behind us at the end (one per line) */
  behind: string
  values: string[]
  valueNotes: Record<string, string>
  role: RoleKey | ''
  roommates: [string, string, string]
  commanders: [string, string]
  captain: string
  personal: PersonalGoals
  help: string
  updatedAt: number
}

export interface FormData {
  header: FormHeader
  settings: FormSettings
  answers: Answer[]
}

export const emptyHeader = (): FormHeader => ({ club: '', team: '', season: defaultSeason(new Date()), title: 'Teamentwicklung', crest: '' })

export function emptyData(): FormData {
  return {
    header: emptyHeader(),
    settings: { pickCount: 5, squad: [], values: [...DEFAULT_VALUES], sections: { goals: true, values: true, structure: true, personal: true } },
    answers: [],
  }
}

/** "2026/27" for a date from July on, otherwise "2025/26". */
export function defaultSeason(now: Date): string {
  const y = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1
  return `${y}/${String((y + 1) % 100).padStart(2, '0')}`
}

const isoDay = (now: number) => new Date(now).toISOString().slice(0, 10)

export function emptyAnswer(id: string, now: number, player = ''): Answer {
  return {
    id,
    player,
    date: isoDay(now),
    reasons: ['', '', ''],
    dream: '',
    minimum: '',
    behind: '',
    values: [],
    valueNotes: {},
    role: '',
    roommates: ['', '', ''],
    commanders: ['', ''],
    captain: '',
    personal: { goals: '', appearances: '', assists: '' },
    help: '',
    updatedAt: now,
  }
}

const str = (v: unknown, max = 2000): string => (typeof v === 'string' ? v.slice(0, max) : '')
const strList = (v: unknown, n: number): string[] => Array.from({ length: n }, (_, i) => str(Array.isArray(v) ? v[i] : '', 120))

/** Ticks or unticks a value; a further value beyond the limit is refused (returns the same list). */
export function toggleValue(values: string[], value: string, limit: number): string[] {
  if (values.includes(value)) return values.filter((v) => v !== value)
  return values.length >= limit ? values : [...values, value]
}

/** Checks one stored answer; broken ones are dropped. */
function answerFromData(v: unknown): Answer | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const a = v as Partial<Answer>
  if (typeof a.id !== 'string' || !a.id) return null
  const pg = (a.personal ?? {}) as Partial<PersonalGoals>
  const notes: Record<string, string> = {}
  if (a.valueNotes && typeof a.valueNotes === 'object') for (const [k, t] of Object.entries(a.valueNotes)) if (typeof t === 'string') notes[k.slice(0, 80)] = t.slice(0, 600)
  return {
    id: a.id,
    player: str(a.player, 80),
    date: str(a.date, 10),
    reasons: strList(a.reasons, 3) as Answer['reasons'],
    dream: str(a.dream, 40),
    minimum: str(a.minimum, 40),
    behind: str(a.behind, 600),
    values: Array.isArray(a.values) ? a.values.filter((x): x is string => typeof x === 'string').slice(0, 15) : [],
    valueNotes: notes,
    role: a.role === 'leader' || a.role === 'wizard' || a.role === 'worker' ? a.role : '',
    roommates: strList(a.roommates, 3) as Answer['roommates'],
    commanders: strList(a.commanders, 2) as Answer['commanders'],
    captain: str(a.captain, 120),
    personal: { goals: str(pg.goals, 20), appearances: str(pg.appearances, 20), assists: str(pg.assists, 20) },
    help: str(a.help, 1000),
    updatedAt: typeof a.updatedAt === 'number' && Number.isFinite(a.updatedAt) ? a.updatedAt : 0,
  }
}

/** Checks stored data; whatever is broken falls back to the defaults. */
export function formFromData(value: unknown): FormData {
  const d = emptyData()
  if (!value || typeof value !== 'object' || Array.isArray(value)) return d
  const raw = value as Partial<FormData>
  const h = (raw.header ?? {}) as Partial<FormHeader>
  const s = (raw.settings ?? {}) as Partial<FormSettings>
  const sec = (s.sections ?? {}) as Partial<FormSettings['sections']>
  const values = Array.isArray(s.values) ? s.values.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map((x) => x.trim().slice(0, 60)) : []
  return {
    header: {
      club: str(h.club, 80),
      team: str(h.team, 80),
      season: str(h.season, 20) || d.header.season,
      title: str(h.title, 80) || d.header.title,
      crest: typeof h.crest === 'string' && h.crest.startsWith('data:image/') && h.crest.length < 400_000 ? h.crest : '',
    },
    settings: {
      pickCount: typeof s.pickCount === 'number' && s.pickCount >= 1 && s.pickCount <= 15 ? Math.floor(s.pickCount) : 5,
      squad: Array.isArray(s.squad) ? s.squad.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map((x) => x.trim().slice(0, 80)) : [],
      values: values.length ? values : d.settings.values,
      sections: {
        goals: sec.goals !== false,
        values: sec.values !== false,
        structure: sec.structure !== false,
        personal: sec.personal !== false,
      },
    },
    answers: Array.isArray(raw.answers) ? raw.answers.map(answerFromData).filter((a): a is Answer => a !== null) : [],
  }
}

export interface Count {
  name: string
  count: number
}

function countNames(names: string[]): Count[] {
  const m = new Map<string, Count>()
  for (const raw of names) {
    const name = raw.trim()
    if (!name) continue
    const key = name.toLowerCase()
    const c = m.get(key) ?? { name, count: 0 }
    c.count++
    m.set(key, c)
  }
  return [...m.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'de'))
}

/** How often each value was ticked (all offered values appear, also with 0). */
export function valueCounts(answers: Answer[], offered: string[]): Count[] {
  const c = countNames(answers.flatMap((a) => a.values))
  const have = new Set(c.map((x) => x.name.toLowerCase()))
  return [...c, ...offered.filter((v) => !have.has(v.toLowerCase())).map((name) => ({ name, count: 0 }))]
}

export function roleCounts(answers: Answer[]): { role: RoleKey; name: string; count: number }[] {
  return ROLES.map((r) => ({ role: r.key, name: r.name, count: answers.filter((a) => a.role === r.key).length }))
}

export const captainCounts = (answers: Answer[]): Count[] => countNames(answers.map((a) => a.captain))
export const commanderCounts = (answers: Answer[]): Count[] => countNames(answers.flatMap((a) => a.commanders))

/** Reasons for playing, all players together (anonymous: without names). */
export function reasonList(answers: Answer[]): string[] {
  return answers.flatMap((a) => a.reasons.map((r) => r.trim())).filter(Boolean)
}

/** Replaces the answer of the same id, or adds it (newest first). */
export function upsertAnswer(answers: Answer[], answer: Answer): Answer[] {
  return answers.some((a) => a.id === answer.id) ? answers.map((a) => (a.id === answer.id ? answer : a)) : [answer, ...answers]
}

/** Players of the squad who have not handed in an answer yet. */
export function missingPlayers(squad: string[], answers: Answer[]): string[] {
  const done = new Set(answers.map((a) => a.player.trim().toLowerCase()))
  return squad.filter((n) => !done.has(n.trim().toLowerCase()))
}
