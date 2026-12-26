// Making and reading the backup file of everything (all IndexedDB stores), used by the
// "Datensicherung" window and the library. Device-only data (squads, match reports, journal,
// attendance, home programmes) is in it as well – it is the only copy outside this browser.

import { listNotebooks, listPageTemplates, putNotebooks, putPageTemplates } from '../board/boardDb'
import { listOwnDesigns, putDesigns } from '../design/designDb'
import { listSavedTurfs, putSavedTurfs } from '../field/savedTurfDb'
import { listJournal, putJournalEntries } from '../journal/journalDb'
import { listDayIntensities, putDayIntensities } from '../sessions/dayDb'
import { listSessions, putSessions } from '../sessions/sessionDb'
import { listWeekFoci, putWeekFoci } from '../sessions/weekDb'
import { listAttendance, putAttendances } from '../teams/attendanceDb'
import { listHomePrograms, putHomePrograms } from '../teams/homeProgramDb'
import { listMatches, putMatches } from '../teams/matchDb'
import { listTeams, putTeams } from '../teams/teamDb'
import { parseBackup, planImport, serializeBackup, type Backup } from './library'
import { listEntries, putEntries } from './libraryDb'
import { listSeries, putSeries } from './seriesDb'
import { listTipGames, putTipGames } from '../tipgame/tipGameDb'
import { listScouts, putScouts } from '../scouting/scoutDb'
import { listTipLeagues, putTipLeagues } from '../tipgame/tipLeagueDb'
import { loadSchocken, saveSchocken } from '../schocken/schockenDb'
import { hasQuizData, loadQuiz, mergeQuiz, saveQuiz } from '../quiz/quizStorage'
import { hasDartsData, loadDarts, mergeDarts, saveDarts } from '../darts/dartsStorage'

/** Everything stored in this browser, as one backup. */
export async function collectBackup(): Promise<Backup> {
  const [entries, sessions, teams, days, matches, journal, designs, notebooks, pageTemplates, weeks, attendance, homePrograms, series, tipGames, scouts, tipLeagues, schockenData, turfs] = await Promise.all([
    listEntries(),
    listSessions(),
    listTeams(),
    listDayIntensities(),
    listMatches(),
    listJournal(),
    listOwnDesigns(),
    listNotebooks(),
    listPageTemplates(),
    listWeekFoci(),
    listAttendance(),
    listHomePrograms(),
    listSeries(),
    listTipGames(),
    listScouts(),
    listTipLeagues(),
    loadSchocken(),
    listSavedTurfs(),
  ])
  return { entries, sessions, teams, days, matches, journal, designs, notebooks, pageTemplates, weeks, attendance, homePrograms, series, tipGames, scouts, tipLeagues, schocken: schockenData.updatedAt ? [schockenData] : [], turfs, ...quizAndDarts() }
}

/** Quiz and darts live in localStorage; only data worth keeping goes into the backup. */
function quizAndDarts() {
  const quiz = loadQuiz()
  const darts = loadDarts()
  return { ...(hasQuizData(quiz) ? { quiz } : {}), ...(hasDartsData(darts) ? { darts } : {}) }
}

export async function backupText(): Promise<string> {
  return serializeBackup(await collectBackup())
}

/** Counts of what only lives on this device (not synced with Google Drive). */
export interface DeviceOnlyCounts {
  teams: number
  players: number
  matches: number
  journal: number
  attendance: number
  homePrograms: number
  tipGames: number
  scouts: number
  /** Own quiz questions and finished/running darts matches */
  /** Schocken: played evenings (past and running) */
  schockenEvenings?: number
  quizQuestions?: number
  dartsMatches?: number
}

export function deviceOnlyCounts(b: Pick<Backup, 'teams' | 'matches' | 'journal' | 'attendance' | 'homePrograms' | 'tipGames' | 'scouts' | 'quiz' | 'darts' | 'schocken'>): DeviceOnlyCounts {
  return {
    teams: b.teams.length,
    players: b.teams.reduce((n, t) => n + t.players.length, 0),
    matches: b.matches?.length ?? 0,
    journal: b.journal?.length ?? 0,
    attendance: b.attendance?.length ?? 0,
    homePrograms: b.homePrograms?.length ?? 0,
    tipGames: b.tipGames?.length ?? 0,
    scouts: b.scouts?.length ?? 0,
    schockenEvenings: (b.schocken?.[0]?.past.length ?? 0) + (b.schocken?.[0]?.evening ? 1 : 0),
    quizQuestions: b.quiz?.own.length ?? 0,
    dartsMatches: (b.darts?.past.length ?? 0) + (b.darts?.match ? 1 : 0),
  }
}

export function deviceOnlyText(c: DeviceOnlyCounts): string {
  const parts = [
    c.teams ? `${c.teams} Mannschaft${c.teams === 1 ? '' : 'en'} (${c.players} Spieler)` : '',
    c.matches ? `${c.matches} Spielbericht${c.matches === 1 ? '' : 'e'}` : '',
    c.attendance ? `${c.attendance} Anwesenheitsliste${c.attendance === 1 ? '' : 'n'}` : '',
    c.homePrograms ? `${c.homePrograms} Heimprogramm${c.homePrograms === 1 ? '' : 'e'}` : '',
    c.journal ? `${c.journal} Journal-Eintr${c.journal === 1 ? 'ag' : 'äge'}` : '',
    // Tip games are synced with Google Drive now, so they are no longer listed here
    c.scouts ? `${c.scouts} Spieler im Fokus` : '',
    // Schocken is synced with Google Drive too (one record, the newer one wins), so it is not listed here
    c.quizQuestions ? `${c.quizQuestions} eigene Quizfrage${c.quizQuestions === 1 ? '' : 'n'}` : '',
    c.dartsMatches ? `${c.dartsMatches} Darts-Spiel${c.dartsMatches === 1 ? '' : 'e'}` : '',
  ].filter(Boolean)
  return parts.length ? parts.join(', ') : 'nichts'
}

/** Newest change of the backup's entries (ms), to tell whether something changed after the last backup. */
export function newestChange(b: Backup): number {
  let newest = 0
  const lists: { updatedAt?: number }[][] = [b.entries, b.sessions, b.teams, b.matches ?? [], b.journal ?? [], b.notebooks ?? [], b.attendance ?? [], b.homePrograms ?? [], b.series ?? [], b.tipGames ?? [], b.scouts ?? [], b.turfs ?? []]
  for (const list of lists) for (const e of list) if (typeof e.updatedAt === 'number' && e.updatedAt > newest) newest = e.updatedAt
  return newest
}

export interface RestoreResult {
  stored: number
  skipped: number
  summary: string
}

/** Reads a backup into this browser; newer entries already here are kept. */
export async function restoreBackup(text: string): Promise<RestoreResult> {
  const backup = parseBackup(text)
  const drills = planImport(await listEntries(), backup.entries)
  const sessions = planImport(await listSessions(), backup.sessions)
  const teams = planImport(await listTeams(), backup.teams)
  const matches = planImport(await listMatches(), backup.matches ?? [])
  const journal = planImport(await listJournal(), backup.journal ?? [])
  const designs = planImport(await listOwnDesigns(), backup.designs ?? [])
  const notebooks = planImport(await listNotebooks(), backup.notebooks ?? [])
  const templates = planImport(await listPageTemplates(), backup.pageTemplates ?? [])
  const weeks = planImport(await listWeekFoci(), backup.weeks ?? [])
  const attendance = planImport(await listAttendance(), backup.attendance ?? [])
  const homePrograms = planImport(await listHomePrograms(), backup.homePrograms ?? [])
  const series = planImport(await listSeries(), backup.series ?? [])
  const tipGames = planImport(await listTipGames(), backup.tipGames ?? [])
  const scouts = planImport(await listScouts(), backup.scouts ?? [])
  const tipLeagues = planImport(await listTipLeagues(), backup.tipLeagues ?? [])
  const ownSchocken = await loadSchocken()
  const schocken = planImport(ownSchocken.updatedAt ? [ownSchocken] : [], backup.schocken ?? [])
  const turfs = planImport(await listSavedTurfs(), backup.turfs ?? [])
  await putEntries(drills.toStore)
  await putSessions(sessions.toStore)
  await putTeams(teams.toStore)
  await putMatches(matches.toStore)
  await putJournalEntries(journal.toStore)
  await putDesigns(designs.toStore)
  await putSavedTurfs(turfs.toStore)
  await putNotebooks(notebooks.toStore)
  await putPageTemplates(templates.toStore)
  await putWeekFoci(weeks.toStore)
  await putAttendances(attendance.toStore)
  await putHomePrograms(homePrograms.toStore)
  await putSeries(series.toStore)
  await putTipGames(tipGames.toStore)
  await putScouts(scouts.toStore)
  await putTipLeagues(tipLeagues.toStore)
  for (const s of schocken.toStore) await saveSchocken(s)
  // Quiz and darts: merged into what is here (nothing here gets lost)
  const extras: string[] = []
  if (backup.quiz && hasQuizData(backup.quiz)) {
    const here = loadQuiz()
    const merged = mergeQuiz(here, backup.quiz)
    if (JSON.stringify(merged) !== JSON.stringify(here) && saveQuiz(merged)) extras.push('Quiz')
  }
  if (backup.darts && hasDartsData(backup.darts)) {
    const here = loadDarts()
    const merged = mergeDarts(here, backup.darts)
    if (JSON.stringify(merged) !== JSON.stringify(here) && saveDarts(merged)) extras.push('Darts')
  }
  // Day intensities simply take the value from the backup.
  await putDayIntensities(backup.days)
  const all = [drills, sessions, teams, matches, journal, designs, notebooks, templates, weeks, attendance, homePrograms, series, tipGames, scouts, tipLeagues, schocken, turfs]
  const stored = all.reduce((n, p) => n + p.toStore.length, 0) + extras.length
  const skipped = all.reduce((n, p) => n + p.skipped, 0)
  const summary =
    `${drills.toStore.length} Übung(en), ${sessions.toStore.length} Einheit(en), ${teams.toStore.length} Mannschaft(en), ${matches.toStore.length} Spielbericht(e), ` +
    `${attendance.toStore.length} Anwesenheitsliste(n), ${homePrograms.toStore.length} Heimprogramm(e), ${tipGames.toStore.length} Tippspiel(e), ${scouts.toStore.length} Spieler im Fokus, ${schocken.toStore.length ? 'Schocken, ' : ''}${turfs.toStore.length ? `${turfs.toStore.length} eigene(r) Rasen, ` : ''}${extras.map((x) => `${x}, `).join('')}${journal.toStore.length} Journal-Eintrag/-Einträge und ${notebooks.toStore.length} Heft(e) eingelesen.` +
    (skipped > 0 ? ` ${skipped} übersprungen, weil hier schon dieselbe oder eine neuere Fassung ist.` : '')
  return { stored, skipped, summary }
}

/** Asks the browser not to clear the app's data by itself when space runs low (true = protected). */
export async function protectStorage(): Promise<boolean | null> {
  if (!navigator.storage?.persist) return null
  try {
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return null
  }
}

export async function isStorageProtected(): Promise<boolean | null> {
  if (!navigator.storage?.persisted) return null
  try {
    return await navigator.storage.persisted()
  } catch {
    return null
  }
}
