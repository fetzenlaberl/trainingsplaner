// A drill series as a file, to hand it to a co-coach or another device: the series with its
// notes and every drill in full, so it works without the library of the other side.

import { drillFromData, FILE_VERSION } from '../model/serialize'
import type { Drill } from '../model/types'
import { libraryForDrills } from '../teams/homeProgramFile'
import { createEntry, type LibraryEntry } from './library'
import { MAX_STEPS, newId, seriesFromData, type DrillSeries } from './series'

export const SERIES_FILE_FORMAT = 'trainingsplaner-reihe'
export const SERIES_FILE_VERSION = 1
export const SERIES_FILE_EXTENSION = '.reihe.json'

export class SeriesFileError extends Error {}

export interface ParsedSeriesFile {
  title: string
  description: string
  /** Each step: the index of its drill in `drills` and the note */
  steps: { drill: number; note: string }[]
  drills: { id: string; drill: Drill }[]
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** The file text. Steps whose drill is no longer in the library are left out. */
export function seriesToFile(series: DrillSeries, entries: LibraryEntry[]): string {
  const byId = new Map(entries.map((e) => [e.id, e]))
  const drills: { id: string; drill: Drill }[] = []
  const steps: { drill: number; note: string }[] = []
  for (const step of series.steps) {
    const entry = byId.get(step.entryId)
    if (!entry) continue
    let index = drills.findIndex((d) => d.id === entry.id)
    if (index < 0) index = drills.push({ id: entry.id, drill: entry.drill }) - 1
    steps.push({ drill: index, note: step.note })
  }
  return JSON.stringify(
    { format: SERIES_FILE_FORMAT, version: SERIES_FILE_VERSION, drillVersion: FILE_VERSION, series: { title: series.title, description: series.description, steps }, drills },
    null,
    2,
  )
}

/** Reads a file; throws SeriesFileError with a German message. Broken drills are skipped with their steps. */
export function parseSeriesFile(text: string): ParsedSeriesFile {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new SeriesFileError('Die Datei ist keine gültige JSON-Datei.')
  }
  if (!isRecord(data) || data.format !== SERIES_FILE_FORMAT) throw new SeriesFileError('Die Datei ist keine Übungsreihe aus dem Trainingsplaner.')
  if (typeof data.version !== 'number' || data.version > SERIES_FILE_VERSION || (typeof data.drillVersion === 'number' && data.drillVersion > FILE_VERSION)) {
    throw new SeriesFileError('Die Datei stammt aus einer neueren Version des Trainingsplaners. Bitte zuerst die App aktualisieren.')
  }
  const head = isRecord(data.series) ? data.series : {}
  // Old index → new index of the drills that could be read.
  const drills: ParsedSeriesFile['drills'] = []
  const indexOf = new Map<number, number>()
  ;(Array.isArray(data.drills) ? data.drills : []).forEach((d, i) => {
    if (!isRecord(d) || typeof d.id !== 'string') return
    try {
      indexOf.set(i, drills.push({ id: d.id, drill: drillFromData(d.drill) }) - 1)
    } catch {
      // A broken drill is left out together with its steps.
    }
  })
  const steps = (Array.isArray(head.steps) ? head.steps : []).flatMap((s) => {
    if (!isRecord(s) || typeof s.drill !== 'number' || !indexOf.has(s.drill)) return []
    return [{ drill: indexOf.get(s.drill)!, note: typeof s.note === 'string' ? s.note : '' }]
  })
  // Same limits as a series made in the app.
  const check = seriesFromData({
    id: 'file',
    title: typeof head.title === 'string' ? head.title : '',
    description: typeof head.description === 'string' ? head.description : '',
    steps: steps.slice(0, MAX_STEPS).map((s, i) => ({ id: `s${i}`, entryId: String(s.drill), note: s.note })),
    createdAt: 0,
    updatedAt: 0,
  })
  if (!check) throw new SeriesFileError('Die Datei ist beschädigt.')
  return { title: check.title, description: check.description, steps: check.steps.map((s) => ({ drill: Number(s.entryId), note: s.note })), drills }
}

/**
 * Library entries for the drills of the file (an own entry with the same content is used, else a
 * new one), one id per drill of the file, and the entries to add.
 */
export function libraryForSeries(file: ParsedSeriesFile, entries: LibraryEntry[], now: number, newEntry = createEntry): { ids: string[]; added: LibraryEntry[] } {
  const ids: string[] = []
  const added: LibraryEntry[] = []
  for (const d of file.drills) {
    const one = libraryForDrills([d], [...entries, ...added], now, newEntry)
    ids.push(one.ids[0])
    added.push(...one.added)
  }
  return { ids, added }
}

/** The new series from the file, with the library ids from `libraryForSeries`. */
export function seriesFromFile(file: ParsedSeriesFile, drillIds: string[], now: number): DrillSeries {
  const steps = file.steps.map((s) => ({ id: newId('step'), entryId: drillIds[s.drill], note: s.note }))
  return seriesFromData({ id: newId('series'), title: file.title, description: file.description, steps, createdAt: now, updatedAt: now })!
}
