import { normalizeClass, type ClassKind } from './libraryClasses'
import { DrillFileError, drillFromData } from '../model/serialize'
import { inPlayerRange, type AgeGroup, type PlayerRange } from '../model/drillInfo'
import type { Category, Drill, DrillArea } from '../model/types'
import { sessionFromData, type TrainingSession } from '../sessions/session'
import { dayIntensityFromData, type DayIntensity } from '../sessions/week'
import { weekFocusFromData, type WeekFocus } from '../sessions/season'
import { attendanceFromData, type Attendance } from '../teams/attendance'
import { homeProgramFromData, type HomeProgram } from '../teams/homeProgram'
import { teamFromData, type Team } from '../teams/team'
import { matchFromData, type Match } from '../teams/match'
import { journalEntryFromData, type JournalEntry } from '../journal/journal'
import { designFromData, type Design } from '../design/design'
import { savedTurfFromData, type SavedTurf } from '../field/savedTurf'
import { notebookFromData, pageTemplateFromData, type Notebook, type PageTemplate } from '../board/board'
import { drillSearchText, fieldSizeClass, matchesMaterial, type FieldSizeClass } from './libraryFind'
import { seriesFromData, type DrillSeries } from './series'
import { tipGameFromData, type TipGame } from '../tipgame/tipGame'
import { scoutFromData, type ScoutPlayer } from '../scouting/scout'
import { leagueFromData, type TipLeague } from '../tipgame/tipLeague'
import { schockDataFrom, type SchockData } from '../schocken/bank'
import { quizFromData, type QuizData } from '../quiz/quizStorage'
import { dartsFromData, type DartsData } from '../darts/dartsStorage'

export const BACKUP_FORMAT = 'trainingsplaner-library'
// Backup versions follow the drill file versions (2: waypoints, 3: zones, 4: text boxes etc.).
// Version 8: also contains teams (squads). Version 10: day intensities of the week planner.
// Version 14: match reports. Version 15: journal. Version 16: own design templates.
// Version 17: notebooks of the drawing board. Version 18: pages of the drawing board as session blocks.
// Version 19: texts, symbols and drill backgrounds on drawing-board pages.
// Version 20: pitch colors and grids on drawing-board pages.
// Version 21: several pitches per page, all field types, own line colors and pictures (PDF pages) on drawing-board
// pages; own page templates of the drawing board.
// Version 22: arrows on drawing-board pages, phases of session blocks and week foci of the season planning.
// Version 23: training attendance; match length.
// Version 24: favourites, tags, rating and notes ("Erfahrungen") of library entries.
// Version 25: match clock of the live mode (`match.live`).
// Version 26: development profile of squad players (`player.profile`: strengths, weaknesses, goals).
// Version 27: place of sessions (`session.place`), place and meeting point of matches (`match.place`, `meetTime`, `meetPlace`).
// Version 28: exertion 1–10 per player (`attendance.rpe`, `match.rpe`) and actual session length (`attendance.minutes`).
// Version 29: wanted share of the training content per category (`team.contentTargets`).
// Version 30: live tagging of matches (`match.tags`, `tagMode`, `opponentPlayers`, `tagDirection`).
// Version 31: own action set of a team for live tagging (`team.tagActions`).
// Version 32: home programmes with the participation per player (`homePrograms`).
// Version 33: absences of squad players (`player.absences`: injured, sick, holiday … from/until).
// Version 34: substitution plan of a match for fair playing time (`match.rotation`).
// Version 35: drill series (`series`: library drills in a fixed order with a note per step).
// Version 36: home programmes with units (`units`) and performance marks 1–10 (`scores`); performance
// ratings in matches and attendance (`ratings`), rating criteria at the team (`ratingCriteria`).
// Version 37: tip games (`tipGames`: own competitions with teams, match days, fellow players and tips).
// Version 38: tip games with a finished season (`closed`), prizes (`prizes`) and winners of earlier seasons (`honors`).
// Version 39: players in focus (`scouts`, scouting of players of other clubs).
// Version 40: observation reports of players in focus (`scouts[].reports`).
// Version 41: leagues of the tip game (`tipLeagues`), teams with league/country, matches with competition, league-specific tip games.
// Version 42: tip game joker and special tips (`jokerOn`, `jokers`, `bonus`), players in focus with planned observations and photo.
// Version 43: Schocken (`schocken`: evening, cash book, past evenings).
// Version 44: tip game matches imported from "Spiele der Woche" keep their source id (`ext`).
// Version 45: tip games put online (`online`: id, join code and game-master key of the online tip game).
// Version 51: quiz and darts (`quiz`, `darts`; before only in localStorage and not backed up).
// Version 52: goal zone and assist place of tagged goals (`tag.goalZone`, `assistX`/`assistY`, `variant`, `playId`/`playTitle`).
// Version 53: topics and game ideas of library entries (`themes`, `ideas`; catalogue keys from `libraryClasses.ts`).
// Version 54: dated observations in the player profile (`profile.observations`).
// Version 55: talks with players and parents in the player profile (`profile.talks`).
// Version 56: own turfs saved by name (`turfs`, with their picture).
// Version 57: new session kind `home` (Heimprogramm-Einheit / Einzeltraining; older sessions stay team trainings).
// Version 58: formation and places of the line-up in match reports (`match.lineup`).
// Version 59: Schocken cash archive (`schocken.cashArchive`: archived cash statuses, balances set back to 0).
// Version 60: home programme statuses K (`sick`) and R (`own`).
// Version 61: further positions per player (`player.altPositions`).
export const BACKUP_VERSION = 61

export const CATEGORY_LABELS: Record<Category, string> = {
  warmup: 'Aufwärmen',
  technique: 'Technik',
  passing: 'Passspiel',
  shooting: 'Torschuss',
  tactics: 'Taktik',
  game: 'Spielform',
  cooldown: 'Abschluss',
}

export interface LibraryEntry {
  id: string
  drill: Drill
  /** Small JPEG data URL of the first scene, or null if it could not be created */
  thumbnail: string | null
  createdAt: number
  updatedAt: number
  /** Marked with a star (missing = not) */
  favorite?: true
  /** Own tags, e.g. "U15" or "Vorbereitung" (missing = none) */
  tags?: string[]
  /** Topics of the drill (`THEMES` keys, e.g. 'passing'; missing = none) */
  themes?: string[]
  /** Game ideas of the drill (`IDEAS` keys, e.g. 'buildUp'; missing = none) */
  ideas?: string[]
  /** How well the drill worked, 1–5 stars (missing = not rated) */
  rating?: number
  /** Experiences after training, e.g. "Feld zu klein für 14" (missing = none) */
  notes?: string
}

export const MAX_NOTES_LENGTH = 2000

export const MAX_TAGS = 20
export const MAX_TAG_LENGTH = 30

/** Cleans tags: trimmed, inner spaces collapsed, at most 30 characters, no doubles (case ignored), at most 20. */
export function normalizeTags(list: unknown): string[] {
  if (!Array.isArray(list)) return []
  const out: string[] = []
  const seen = new Set<string>()
  for (const value of list) {
    if (typeof value !== 'string') continue
    const tag = value.replace(/\s+/g, ' ').trim().slice(0, MAX_TAG_LENGTH).trim()
    const key = tag.toLocaleLowerCase('de')
    if (!tag || seen.has(key)) continue
    seen.add(key)
    out.push(tag)
    if (out.length >= MAX_TAGS) break
  }
  return out
}

/** A rating of 1–5 stars, or undefined for anything else. */
export function normalizeRating(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5 ? value : undefined
}

/** Notes cut to their maximum length, undefined when empty. */
export function normalizeNotes(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const text = value.slice(0, MAX_NOTES_LENGTH)
  return text.trim() === '' ? undefined : text
}

type EntryMeta = Pick<LibraryEntry, 'favorite' | 'tags' | 'themes' | 'ideas' | 'rating' | 'notes'>

/** Favourite, tags, rating and notes in their stored form (left out when empty or invalid). */
export function entryMeta(value: {
  favorite?: unknown
  tags?: unknown
  themes?: unknown
  ideas?: unknown
  rating?: unknown
  notes?: unknown
}): EntryMeta {
  const tags = normalizeTags(value.tags)
  const themes = normalizeClass('themes', value.themes)
  const ideas = normalizeClass('ideas', value.ideas)
  const rating = normalizeRating(value.rating)
  const notes = normalizeNotes(value.notes)
  return {
    ...(value.favorite === true ? { favorite: true as const } : {}),
    ...(tags.length > 0 ? { tags } : {}),
    ...(themes.length > 0 ? { themes } : {}),
    ...(ideas.length > 0 ? { ideas } : {}),
    ...(rating !== undefined ? { rating } : {}),
    ...(notes !== undefined ? { notes } : {}),
  }
}

/** Rating 1–5, or null to clear it. */
export function withRating(entry: LibraryEntry, rating: number | null, now: number): LibraryEntry {
  const next = { ...entry, updatedAt: now }
  const clean = normalizeRating(rating)
  if (clean !== undefined) next.rating = clean
  else delete next.rating
  return next
}

/** New notes ("Erfahrungen"). */
export function withNotes(entry: LibraryEntry, notes: string, now: number): LibraryEntry {
  const next = { ...entry, updatedAt: now }
  const clean = normalizeNotes(notes)
  if (clean !== undefined) next.notes = clean
  else delete next.notes
  return next
}

/**
 * Feedback after a session: stars (null = keep) and a short note, put on top of the notes with
 * the date ("11.12.2026: Feld zu eng"), so the newest stays when the notes get too long.
 */
export function withFeedback(entry: LibraryEntry, rating: number | null, note: string, dateLabel: string, now: number): LibraryEntry {
  let next = rating === null ? entry : withRating(entry, rating, now)
  const text = note.replace(/\s+/g, ' ').trim()
  if (text) next = withNotes(next, [`${dateLabel ? `${dateLabel}: ` : ''}${text}`, entry.notes ?? ''].filter(Boolean).join('\n'), now)
  return next
}

/** Star on or off. */
export function withFavorite(entry: LibraryEntry, favorite: boolean, now: number): LibraryEntry {
  const next = { ...entry, updatedAt: now }
  if (favorite) next.favorite = true
  else delete next.favorite
  return next
}

/** New tags of an entry. */
export function withTags(entry: LibraryEntry, tags: string[], now: number): LibraryEntry {
  const clean = normalizeTags(tags)
  const next = { ...entry, updatedAt: now }
  if (clean.length > 0) next.tags = clean
  else delete next.tags
  return next
}

/** New topics or game ideas of an entry (unknown keys are dropped). */
export function withClass(entry: LibraryEntry, kind: ClassKind, keys: string[], now: number): LibraryEntry {
  const clean = normalizeClass(kind, keys)
  const next = { ...entry, updatedAt: now }
  if (clean.length > 0) next[kind] = clean
  else delete next[kind]
  return next
}

/** All tags of the library with how many drills have them, by name. */
export function allTags(entries: LibraryEntry[]): { tag: string; count: number }[] {
  const counts = new Map<string, { tag: string; count: number }>()
  for (const entry of entries) {
    for (const tag of entry.tags ?? []) {
      const key = tag.toLocaleLowerCase('de')
      const found = counts.get(key)
      if (found) found.count++
      else counts.set(key, { tag, count: 1 })
    }
  }
  return [...counts.values()].sort((a, b) => a.tag.localeCompare(b.tag, 'de'))
}

let idCounter = 0

export function createLibraryId(): string {
  idCounter += 1
  return `drill-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}-${idCounter}`
}

export function createEntry(drill: Drill, thumbnail: string | null, now: number): LibraryEntry {
  return { id: createLibraryId(), drill, thumbnail, createdAt: now, updatedAt: now }
}

export function updateEntry(
  entry: LibraryEntry,
  drill: Drill,
  thumbnail: string | null,
  now: number,
): LibraryEntry {
  return { ...entry, drill, thumbnail, updatedAt: now }
}

export function duplicateEntry(entry: LibraryEntry, now: number): LibraryEntry {
  const { favorite: _favorite, ...rest } = entry
  return {
    ...rest,
    id: createLibraryId(),
    drill: { ...entry.drill, title: `${entry.drill.title} (Kopie)` },
    createdAt: now,
    updatedAt: now,
  }
}

/** Newest first. */
export function sortEntries(entries: LibraryEntry[]): LibraryEntry[] {
  return [...entries].sort((a, b) => b.updatedAt - a.updatedAt)
}

export const AREA_LABELS: Record<DrillArea, string> = {
  drill: 'Trainingsform',
  tactic: 'Taktik/Aufstellung',
}

export interface LibraryFilter {
  area?: DrillArea | null
  ageGroup?: AgeGroup | null
  players?: PlayerRange | null
  /** Only drills with a star */
  favorites?: boolean
  /** Only drills with this topic (`THEMES` key) */
  theme?: string | null
  /** Only drills with this game idea (`IDEAS` key) */
  idea?: string | null
  /** Only drills with this tag (case ignored) */
  tag?: string | null
  /** Only drills with this material (`MATERIAL_FILTERS` key) */
  material?: string | null
  /** Only drills on a field of this size */
  size?: FieldSizeClass | null
  /** Only drills with at least this many stars, or 'unrated' for drills without a rating */
  rating?: number | 'unrated' | null
}

/**
 * Filters by search text (title, description, texts on the field, captions, tags and notes; case-insensitive),
 * category, age group, players, favourites, topic, game idea, tag, material, field size and rating.
 */
export function filterEntries(
  entries: LibraryEntry[],
  query: string,
  category: Category | null,
  filter: LibraryFilter = {},
): LibraryEntry[] {
  const needle = query.trim().toLocaleLowerCase('de')
  return entries.filter((entry) => {
    if (category && entry.drill.category !== category) return false
    if (filter.area && entry.drill.area !== filter.area) return false
    if (filter.ageGroup && entry.drill.info.ageGroup !== filter.ageGroup) return false
    if (filter.players && !inPlayerRange(entry.drill.info.players, filter.players)) return false
    if (filter.favorites && !entry.favorite) return false
    if (filter.theme && !(entry.themes ?? []).includes(filter.theme)) return false
    if (filter.idea && !(entry.ideas ?? []).includes(filter.idea)) return false
    if (filter.tag) {
      const wanted = filter.tag.toLocaleLowerCase('de')
      if (!(entry.tags ?? []).some((t) => t.toLocaleLowerCase('de') === wanted)) return false
    }
    if (filter.material && !matchesMaterial(entry.drill, filter.material)) return false
    if (filter.size && fieldSizeClass(entry.drill) !== filter.size) return false
    if (filter.rating === 'unrated' && entry.rating !== undefined) return false
    if (typeof filter.rating === 'number' && (entry.rating ?? 0) < filter.rating) return false
    if (!needle) return true
    const haystack = `${drillSearchText(entry.drill)} ${(entry.tags ?? []).join(' ')} ${entry.notes ?? ''}`.toLocaleLowerCase('de')
    return haystack.includes(needle)
  })
}

export interface Backup {
  entries: LibraryEntry[]
  sessions: TrainingSession[]
  teams: Team[]
  days: DayIntensity[]
  /** Match reports (missing in older backups) */
  matches?: Match[]
  /** Journal entries (missing in older backups) */
  journal?: JournalEntry[]
  /** Own design templates (missing in older backups) */
  designs?: Design[]
  /** Notebooks of the drawing board (missing in older backups) */
  notebooks?: Notebook[]
  /** Own page templates of the drawing board (missing in older backups) */
  pageTemplates?: PageTemplate[]
  /** Week foci of the season planning (missing in older backups) */
  weeks?: WeekFocus[]
  /** Training attendance (missing in older backups) */
  attendance?: Attendance[]
  /** Home programmes (missing in older backups) */
  homePrograms?: HomeProgram[]
  /** Drill series (missing in older backups) */
  series?: DrillSeries[]
  /** Tip games (missing in older backups) */
  tipGames?: TipGame[]
  /** Players in focus (missing in older backups) */
  scouts?: ScoutPlayer[]
  /** Leagues of the tip game (missing in older backups) */
  tipLeagues?: TipLeague[]
  /** Schocken: the one record of the device (missing in older backups) */
  schocken?: SchockData[]
  /** Quiz: own questions, best results, running pub quiz (missing in older backups) */
  quiz?: QuizData
  /** Darts: running and finished matches (missing in older backups) */
  darts?: DartsData
  /** Own turfs saved by name (missing in older backups) */
  turfs?: SavedTurf[]
}

/** Backup of drills and training sessions as one file. */
export function serializeBackup({ entries, sessions, teams, days, matches = [], journal = [], designs = [], notebooks = [], pageTemplates = [], weeks = [], attendance = [], homePrograms = [], series = [], tipGames = [], scouts = [], tipLeagues = [], schocken = [], quiz, darts, turfs = [] }: Backup): string {
  return JSON.stringify(
    { format: BACKUP_FORMAT, version: BACKUP_VERSION, entries, sessions, teams, days, matches, journal, designs, notebooks, pageTemplates, weeks, attendance, homePrograms, series, tipGames, scouts, tipLeagues, schocken, quiz, darts, turfs },
    null,
    2,
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Parses a backup. Throws DrillFileError with a German message. */
export function parseBackup(text: string): Backup {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new DrillFileError('Die Datei ist keine gültige JSON-Datei.')
  }
  if (!isRecord(data) || data.format !== BACKUP_FORMAT) {
    throw new DrillFileError('Die Datei ist keine Sicherung der Übungsbibliothek.')
  }
  if (typeof data.version !== 'number' || data.version > BACKUP_VERSION) {
    throw new DrillFileError('Die Sicherung stammt aus einer neueren Version des Trainingsplaners.')
  }
  // Sessions were added later; older backups only contain drills.
  if (
    !Array.isArray(data.entries) ||
    !(data.sessions === undefined || Array.isArray(data.sessions)) ||
    // Teams were added in backup version 8.
    !(data.teams === undefined || Array.isArray(data.teams)) ||
    !(data.days === undefined || Array.isArray(data.days)) ||
    !(data.matches === undefined || Array.isArray(data.matches)) ||
    !(data.journal === undefined || Array.isArray(data.journal)) ||
    !(data.designs === undefined || Array.isArray(data.designs)) ||
    !(data.notebooks === undefined || Array.isArray(data.notebooks)) ||
    !(data.pageTemplates === undefined || Array.isArray(data.pageTemplates)) ||
    !(data.weeks === undefined || Array.isArray(data.weeks)) ||
    !(data.attendance === undefined || Array.isArray(data.attendance)) ||
    !(data.homePrograms === undefined || Array.isArray(data.homePrograms)) ||
    !(data.series === undefined || Array.isArray(data.series)) ||
    !(data.tipGames === undefined || Array.isArray(data.tipGames)) ||
    !(data.scouts === undefined || Array.isArray(data.scouts)) ||
    !(data.tipLeagues === undefined || Array.isArray(data.tipLeagues)) ||
    !(data.schocken === undefined || Array.isArray(data.schocken)) ||
    !(data.turfs === undefined || Array.isArray(data.turfs))
  ) {
    throw new DrillFileError('Die Sicherung ist beschädigt oder unvollständig.')
  }
  const sessions = ((data.sessions as unknown[] | undefined) ?? []).map((value) => {
    const session = sessionFromData(value)
    if (!session) throw new DrillFileError('Die Sicherung ist beschädigt oder unvollständig.')
    return session
  })
  const teams = ((data.teams as unknown[] | undefined) ?? []).map((value) => {
    const team = teamFromData(value)
    if (!team) throw new DrillFileError('Die Sicherung ist beschädigt oder unvollständig.')
    return team
  })
  const days = ((data.days as unknown[] | undefined) ?? []).map((value) => {
    const day = dayIntensityFromData(value)
    if (!day) throw new DrillFileError('Die Sicherung ist beschädigt oder unvollständig.')
    return day
  })
  const matches = ((data.matches as unknown[] | undefined) ?? []).map((value) => {
    const match = matchFromData(value)
    if (!match) throw new DrillFileError('Die Sicherung ist beschädigt oder unvollständig.')
    return match
  })
  const journal = ((data.journal as unknown[] | undefined) ?? []).map((value) => {
    const entry = journalEntryFromData(value)
    if (!entry) throw new DrillFileError('Die Sicherung ist beschädigt oder unvollständig.')
    return entry
  })
  const designs = ((data.designs as unknown[] | undefined) ?? []).map((value) => {
    const design = designFromData(value)
    if (!design) throw new DrillFileError('Die Sicherung ist beschädigt oder unvollständig.')
    return design
  })
  const notebooks = ((data.notebooks as unknown[] | undefined) ?? []).map((value) => {
    const notebook = notebookFromData(value)
    if (!notebook) throw new DrillFileError('Die Sicherung ist beschädigt oder unvollständig.')
    return notebook
  })
  const pageTemplates = ((data.pageTemplates as unknown[] | undefined) ?? []).map((value) => {
    const template = pageTemplateFromData(value)
    if (!template) throw new DrillFileError('Die Sicherung ist beschädigt oder unvollständig.')
    return template
  })
  const weeks = ((data.weeks as unknown[] | undefined) ?? []).map((value) => {
    const week = weekFocusFromData(value)
    if (!week) throw new DrillFileError('Die Sicherung ist beschädigt oder unvollständig.')
    return week
  })
  const attendance = ((data.attendance as unknown[] | undefined) ?? []).map((value) => {
    const a = attendanceFromData(value)
    if (!a) throw new DrillFileError('Die Sicherung ist beschädigt oder unvollständig.')
    return a
  })
  const homePrograms = ((data.homePrograms as unknown[] | undefined) ?? []).map((value) => {
    const program = homeProgramFromData(value)
    if (!program) throw new DrillFileError('Die Sicherung ist beschädigt oder unvollständig.')
    return program
  })
  const series = ((data.series as unknown[] | undefined) ?? []).map((value) => {
    const s = seriesFromData(value)
    if (!s) throw new DrillFileError('Die Sicherung ist beschädigt oder unvollständig.')
    return s
  })
  const tipGames = ((data.tipGames as unknown[] | undefined) ?? []).map((value) => {
    const g = tipGameFromData(value)
    if (!g) throw new DrillFileError('Die Sicherung ist beschädigt oder unvollständig.')
    return g
  })
  const scouts = ((data.scouts as unknown[] | undefined) ?? []).map((value) => {
    const p = scoutFromData(value)
    if (!p) throw new DrillFileError('Die Sicherung ist beschädigt oder unvollständig.')
    return p
  })
  const tipLeagues = ((data.tipLeagues as unknown[] | undefined) ?? []).map((value) => {
    const l = leagueFromData(value)
    if (!l) throw new DrillFileError('Die Sicherung ist beschädigt oder unvollständig.')
    return l
  })
  const turfs = ((data.turfs as unknown[] | undefined) ?? []).map((value) => {
    const turf = savedTurfFromData(value)
    if (!turf) throw new DrillFileError('Die Sicherung ist beschädigt oder unvollständig.')
    return turf
  })
  const schocken = ((data.schocken as unknown[] | undefined) ?? []).slice(0, 1).map(schockDataFrom)
  const quiz = data.quiz === undefined ? undefined : quizFromData(data.quiz)
  const darts = data.darts === undefined ? undefined : dartsFromData(data.darts)
  const entries = data.entries.map((value): LibraryEntry => {
    if (
      !isRecord(value) ||
      typeof value.id !== 'string' ||
      typeof value.createdAt !== 'number' ||
      typeof value.updatedAt !== 'number' ||
      !(value.thumbnail === null || (typeof value.thumbnail === 'string' && value.thumbnail.startsWith('data:image/')))
    ) {
      throw new DrillFileError('Die Sicherung ist beschädigt oder unvollständig.')
    }
    return {
      id: value.id,
      drill: drillFromData(value.drill),
      thumbnail: value.thumbnail,
      createdAt: value.createdAt,
      updatedAt: value.updatedAt,
      ...entryMeta(value),
    }
  })
  return { entries, sessions, teams, days, matches, journal, designs, notebooks, pageTemplates, weeks, attendance, homePrograms, series, tipGames, scouts, tipLeagues, schocken, turfs, ...(quiz ? { quiz } : {}), ...(darts ? { darts } : {}) }
}

/**
 * Decides which imported records to write: new ones, and existing ones only if the
 * imported version is newer. Returns the records to store and how many were skipped.
 */
export function planImport<T extends { id: string; updatedAt: number }>(
  existing: T[],
  imported: T[],
): { toStore: T[]; skipped: number } {
  const byId = new Map(existing.map((e) => [e.id, e]))
  const toStore = imported.filter((entry) => {
    const current = byId.get(entry.id)
    return !current || entry.updatedAt > current.updatedAt
  })
  return { toStore, skipped: imported.length - toStore.length }
}
