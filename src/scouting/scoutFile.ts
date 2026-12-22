// Players in focus as a file (".fokus.json") for a fellow coach: chosen players with or without
// reports, photo and the private parts (contact, contract). Opening it shows which players are new
// and which are already known (same id, or same name with the same birth year/club).

import { scoutFromData, type ScoutPlayer } from './scout'

export const FOCUS_FILE_FORMAT = 'trainingsplaner-fokus'
export const FOCUS_FILE_VERSION = 1
export const FOCUS_FILE_EXTENSION = '.fokus.json'

export class FocusFileError extends Error {}

export interface FocusFileOptions {
  reports: boolean
  photo: boolean
  /** Contact person, contract/availability and planned observations */
  private: boolean
}

export const DEFAULT_FILE_OPTIONS: FocusFileOptions = { reports: true, photo: true, private: false }

/** The file text: only what the options allow. */
export function scoutsToFile(list: ScoutPlayer[], options: FocusFileOptions, exportedAt = new Date().toISOString()): string {
  const players = list.map((p) => {
    const out: ScoutPlayer = { ...p }
    delete out.history
    if (!options.reports) delete out.reports
    if (!options.photo) delete out.photo
    if (!options.private) {
      out.contact = ''
      out.availability = ''
      delete out.visits
      delete out.references
      delete out.docs
      delete out.trials
      delete out.deal
      delete out.pipeline
    }
    return out
  })
  return JSON.stringify({ format: FOCUS_FILE_FORMAT, version: FOCUS_FILE_VERSION, exportedAt, players }, null, 1)
}

export function parseScoutFile(text: string): ScoutPlayer[] {
  let data: unknown
  try {
    data = JSON.parse(text.replace(/^﻿/, ''))
  } catch {
    throw new FocusFileError('Die Datei ist keine Spieler-im-Fokus-Datei.')
  }
  if (typeof data !== 'object' || data === null || (data as { format?: unknown }).format !== FOCUS_FILE_FORMAT) throw new FocusFileError('Die Datei ist keine Spieler-im-Fokus-Datei.')
  const d = data as { version?: unknown; players?: unknown }
  if (typeof d.version !== 'number' || d.version > FOCUS_FILE_VERSION) throw new FocusFileError('Die Datei stammt aus einer neueren Version des Trainingsplaners. Bitte die App aktualisieren.')
  const players = (Array.isArray(d.players) ? d.players : []).map(scoutFromData).filter((p): p is ScoutPlayer => p !== null && p.name.trim() !== '')
  if (!players.length) throw new FocusFileError('In der Datei steht kein Spieler.')
  return players
}

const fold = (s: string) =>
  s
    .toLocaleLowerCase('de')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

export type IncomingKind = 'new' | 'newer' | 'older'

export interface Incoming {
  player: ScoutPlayer
  /** Known player on this device */
  known: ScoutPlayer | null
  kind: IncomingKind
}

/** Same id, or same name and (where both are known) same birth year and club. */
export function findKnown(list: ScoutPlayer[], p: ScoutPlayer): ScoutPlayer | null {
  const byId = list.find((x) => x.id === p.id)
  if (byId) return byId
  return (
    list.find((x) => {
      if (fold(x.name) !== fold(p.name)) return false
      if (x.born && p.born && x.born.slice(0, 4) !== p.born.slice(0, 4)) return false
      if (x.club && p.club && fold(x.club) !== fold(p.club)) return false
      return true
    }) ?? null
  )
}

export function incomingPlayers(list: ScoutPlayer[], players: ScoutPlayer[]): Incoming[] {
  return players.map((player) => {
    const known = findKnown(list, player)
    return { player, known, kind: !known ? 'new' : player.updatedAt > known.updatedAt ? 'newer' : 'older' }
  })
}

const byId = <T extends { id: string }>(a: T[] | undefined, b: T[] | undefined): T[] => {
  const out = [...(a ?? [])]
  for (const x of b ?? []) if (!out.some((y) => y.id === x.id)) out.push(x)
  return out
}

/**
 * Takes a player from the file: a new one gets a fresh id if the id is used; a known one takes the
 * file's profile and keeps own fields the file left empty; reports and visits of both are kept.
 */
export function takeIncoming(list: ScoutPlayer[], inc: Incoming, now: number, newId: (prefix: string) => string): ScoutPlayer {
  const p = inc.player
  if (!inc.known) return { ...p, id: list.some((x) => x.id === p.id) ? newId('sc') : p.id, createdAt: now, updatedAt: now }
  const k = inc.known
  const merged: ScoutPlayer = {
    ...k,
    ...p,
    id: k.id,
    contact: p.contact || k.contact,
    availability: p.availability || k.availability,
    createdAt: k.createdAt,
    updatedAt: now,
  }
  const reports = byId(k.reports, p.reports)
  const visits = byId(k.visits, p.visits)
  const references = byId(k.references, p.references)
  const stats = byId(k.stats, p.stats)
  const docs = byId(k.docs, p.docs)
  const trials = byId(k.trials, p.trials)
  if (reports.length) merged.reports = reports
  else delete merged.reports
  if (stats.length) merged.stats = stats
  else delete merged.stats
  if (references.length) merged.references = references
  else delete merged.references
  if (trials.length) merged.trials = trials
  else delete merged.trials
  if (docs.length) merged.docs = docs
  else delete merged.docs
  if (visits.length) merged.visits = visits
  else delete merged.visits
  const photo = p.photo ?? k.photo
  if (photo) merged.photo = photo
  else delete merged.photo
  return merged
}
