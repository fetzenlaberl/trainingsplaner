// A home programme as a file, to hand it to a co-coach, another device or another team:
// programme, its drills in full (so they work without the library) and, if wanted, the
// participant list with number and name (player ids differ between devices).

import { createEntry, type LibraryEntry } from '../library/library'
import { drillFromData, FILE_VERSION, serializeDrill } from '../model/serialize'
import type { Drill } from '../model/types'
import { fromOldMark } from './performance'
import { HOME_SCORE_SCALE, homeProgramFromData, HOME_STATUSES, MAX_SCORE, MIN_SCORE, type HomeProgram, type HomeStatus } from './homeProgram'
import { playerLabel, type Team } from './team'

export const HOME_FILE_FORMAT = 'trainingsplaner-heimprogramm'
export const HOME_FILE_VERSION = 1
export const HOME_FILE_EXTENSION = '.heimprogramm.json'

export class HomeFileError extends Error {}

export interface FilePlayer {
  number: string
  name: string
  /** Status per period key (Monday of the week, the whole period or a unit) */
  statuses: Record<string, HomeStatus>
  /** Performance mark 0–5 per period key (files without `scoreScale: 5`: old 1–10) */
  scores?: Record<string, number>
}

export interface ParsedHomeFile {
  program: Pick<HomeProgram, 'title' | 'description' | 'from' | 'to' | 'weekly' | 'units'>
  drills: { id: string; drill: Drill }[]
  players: FilePlayer[]
}

const STATUS_KEYS = HOME_STATUSES.map((s) => s.key) as string[]
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** The file text; with `withResults` the participant list is included (has names). */
export function homeProgramToFile(program: HomeProgram, entries: LibraryEntry[], team: Team, withResults: boolean): string {
  const drills = program.drillIds.flatMap((id) => entries.filter((e) => e.id === id)).map((e) => ({ id: e.id, drill: e.drill }))
  const players: FilePlayer[] = withResults
    ? team.players.flatMap((p) => {
        const statuses: Record<string, HomeStatus> = {}
        for (const [period, byPlayer] of Object.entries(program.results)) if (byPlayer[p.id]) statuses[period] = byPlayer[p.id]
        const scores: Record<string, number> = {}
        for (const [period, byPlayer] of Object.entries(program.scores ?? {})) if (byPlayer[p.id] !== undefined) scores[period] = byPlayer[p.id]
        if (!Object.keys(statuses).length && !Object.keys(scores).length) return []
        return [{ number: p.number, name: p.name.trim() || playerLabel(p), statuses, ...(Object.keys(scores).length ? { scores } : {}) }]
      })
    : []
  return JSON.stringify(
    {
      format: HOME_FILE_FORMAT,
      version: HOME_FILE_VERSION,
      drillVersion: FILE_VERSION,
      program: { title: program.title, description: program.description, from: program.from, to: program.to, weekly: program.weekly, ...(program.units?.length ? { units: program.units } : {}) },
      drills,
      ...(withResults ? { players, scoreScale: HOME_SCORE_SCALE } : {}),
    },
    null,
    2,
  )
}

/** Reads a file; throws HomeFileError with a German message. Broken drills or players are skipped. */
export function parseHomeProgramFile(text: string): ParsedHomeFile {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new HomeFileError('Die Datei ist keine gültige JSON-Datei.')
  }
  if (!isRecord(data) || data.format !== HOME_FILE_FORMAT) throw new HomeFileError('Die Datei ist kein Heimprogramm aus dem Trainingsplaner.')
  if (typeof data.version !== 'number' || data.version > HOME_FILE_VERSION || (typeof data.drillVersion === 'number' && data.drillVersion > FILE_VERSION)) {
    throw new HomeFileError('Die Datei stammt aus einer neueren Version des Trainingsplaners. Bitte zuerst die App aktualisieren.')
  }
  const program = homeProgramFromData({ ...(isRecord(data.program) ? data.program : {}), id: 'file', teamId: 'file' })
  if (!program) throw new HomeFileError('Die Datei ist beschädigt (Zeitraum fehlt).')
  const drills = (Array.isArray(data.drills) ? data.drills : []).flatMap((d) => {
    if (!isRecord(d) || typeof d.id !== 'string') return []
    try {
      return [{ id: d.id, drill: drillFromData(d.drill) }]
    } catch {
      return []
    }
  })
  const oldScale = data.scoreScale !== HOME_SCORE_SCALE
  const players = (Array.isArray(data.players) ? data.players : []).flatMap((p) => {
    if (!isRecord(p) || !isRecord(p.statuses)) return []
    const statuses: Record<string, HomeStatus> = {}
    for (const [period, s] of Object.entries(p.statuses)) if (s === 'partial') statuses[period] = 'done'
      else if (typeof s === 'string' && STATUS_KEYS.includes(s)) statuses[period] = s as HomeStatus
    const scores: Record<string, number> = {}
    if (isRecord(p.scores))
      for (const [period, n] of Object.entries(p.scores)) {
        if (typeof n !== 'number' || !Number.isInteger(n)) continue
        if (oldScale ? n >= 1 && n <= 10 : n >= MIN_SCORE && n <= MAX_SCORE) scores[period] = oldScale ? fromOldMark(n) : n
      }
    return [{ number: typeof p.number === 'string' ? p.number : '', name: typeof p.name === 'string' ? p.name : '', statuses, ...(Object.keys(scores).length ? { scores } : {}) }]
  })
  const { title, description, from, to, weekly, units } = program
  return { program: { title, description, from, to, weekly, ...(units ? { units } : {}) }, drills, players }
}

const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLocaleLowerCase('de')

/**
 * Finds the own player for each player of the file: same number and name, else the same name,
 * else the same number when the file has no name. Each own player is used once.
 */
export function matchPlayers(players: FilePlayer[], team: Team): { matched: Map<number, string>; unmatched: FilePlayer[] } {
  const matched = new Map<number, string>()
  const used = new Set<string>()
  const own = team.players.map((p) => ({ id: p.id, number: p.number.trim(), name: norm(p.name) }))
  const rules: ((f: FilePlayer, o: (typeof own)[number]) => boolean)[] = [
    (f, o) => !!o.name && o.name === norm(f.name) && o.number === f.number.trim(),
    (f, o) => !!o.name && o.name === norm(f.name),
    (f, o) => !norm(f.name) && !!o.number && o.number === f.number.trim(),
  ]
  for (const rule of rules) {
    players.forEach((f, i) => {
      if (matched.has(i)) return
      const hits = own.filter((o) => !used.has(o.id) && rule(f, o))
      if (hits.length !== 1) return
      matched.set(i, hits[0].id)
      used.add(hits[0].id)
    })
  }
  return { matched, unmatched: players.filter((_, i) => !matched.has(i)) }
}

/** A drill as it reads back from a file (stored drills may lack fields added on reading). */
function comparable(drill: Drill): string {
  try {
    return serializeDrill(drillFromData(JSON.parse(JSON.stringify(drill))))
  } catch {
    return serializeDrill(drill)
  }
}

/**
 * Library entries for the drills of the file: an own entry with the same content is used (first
 * with the same id), otherwise a new entry is made. Returns the ids in order and the new entries.
 */
export function libraryForDrills(drills: ParsedHomeFile['drills'], entries: LibraryEntry[], now: number, newEntry = createEntry): { ids: string[]; added: LibraryEntry[] } {
  const ids: string[] = []
  const added: LibraryEntry[] = []
  const own = new Map<string, string>()
  const contentOf = (e: LibraryEntry) => {
    if (!own.has(e.id)) own.set(e.id, comparable(e.drill))
    return own.get(e.id)!
  }
  for (const { id, drill } of drills) {
    const json = comparable(drill)
    const pool = [...entries, ...added]
    const same = pool.find((e) => e.id === id && contentOf(e) === json) ?? pool.find((e) => contentOf(e) === json)
    if (same) {
      if (!ids.includes(same.id)) ids.push(same.id)
      continue
    }
    const entry = newEntry(drill, null, now)
    added.push(entry)
    ids.push(entry.id)
  }
  return { ids, added }
}

/** The new programme for the chosen team, with the results of the matched players. */
export function programFromFile(file: ParsedHomeFile, teamId: string, drillIds: string[], matched: Map<number, string>, id: string, now: number): HomeProgram {
  const results: HomeProgram['results'] = {}
  const scores: Record<string, Record<string, number>> = {}
  file.players.forEach((p, i) => {
    const playerId = matched.get(i)
    if (!playerId) return
    for (const [period, status] of Object.entries(p.statuses)) (results[period] ??= {})[playerId] = status
    for (const [period, n] of Object.entries(p.scores ?? {})) (scores[period] ??= {})[playerId] = n
  })
  return homeProgramFromData({ ...file.program, id, teamId, drillIds, results, scores, scoreScale: HOME_SCORE_SCALE, createdAt: now, updatedAt: now })!
}
