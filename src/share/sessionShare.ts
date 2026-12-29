// Training sessions for the short link ("🔗 Link" in a session): plan and drills packed into one
// text, so a whole session stays within the size the server allows per link. Attendance, marks and
// squads are never part of it; notes and player names only when the trainer asks for them.

import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate'
import { createEntry, type LibraryEntry } from '../library/library'
import { DrillFileError, parseDrill } from '../model/serialize'
import type { Drill } from '../model/types'
import { createSession, freeBlock, sessionFromData, type SessionBlock, type TrainingSession } from '../sessions/session'
import { compactJson, fromBase64Url, prepareForSharing, toBase64Url } from './shareLink'

export const SESSION_SHARE_FORMAT = 'trainingsplaner-einheit'
export const SESSION_SHARE_VERSION = 1

export interface SessionShareOptions {
  /** Notes of the session and its blocks (default: left out) */
  withNotes?: boolean
  /** Name tags of the players in the drills (default: left out) */
  withNames?: boolean
}

export type SharedSessionBlock = Pick<SessionBlock, 'title' | 'durationMin' | 'phase' | 'notes'> & {
  /** Index in `drills`; null = free block, board page or a deleted drill */
  drill: number | null
}

export interface SharedSession {
  /** Plan without blocks (they are in `blocks`) */
  plan: Pick<TrainingSession, 'title' | 'date' | 'startTime' | 'kind' | 'place' | 'goal' | 'notes'>
  blocks: SharedSessionBlock[]
  drills: Drill[]
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** What goes to the server: every drill once, without pictures. */
export function sessionPayload(session: TrainingSession, entries: LibraryEntry[], options: SessionShareOptions = {}): { payload: Record<string, unknown>; droppedPictures: boolean } {
  const byId = new Map(entries.map((e) => [e.id, e.drill]))
  const index = new Map<string, number>()
  const drills: unknown[] = []
  let droppedPictures = false
  const blocks = session.blocks.map((b) => {
    const drill = b.drillId ? byId.get(b.drillId) : undefined
    if (b.drillId && drill && !index.has(b.drillId)) {
      const prepared = prepareForSharing(drill, { withoutNames: !options.withNames })
      droppedPictures ||= prepared.droppedPictures
      index.set(b.drillId, drills.push(JSON.parse(compactJson(prepared.drill))) - 1)
    }
    return {
      title: drill?.title || b.title,
      durationMin: b.durationMin,
      ...(b.phase ? { phase: b.phase } : {}),
      ...(options.withNotes && b.notes.trim() ? { notes: b.notes } : {}),
      ...(drill ? { drill: index.get(b.drillId!) } : {}),
    }
  })
  const { title, date, startTime, kind, place, goal, notes } = session
  const plan = { title, date, startTime, kind, ...(place?.trim() ? { place } : {}), goal, ...(options.withNotes && notes.trim() ? { notes } : {}) }
  const packed = toBase64Url(deflateSync(strToU8(JSON.stringify({ plan, blocks, drills })), { level: 9 }))
  return { payload: { format: SESSION_SHARE_FORMAT, version: SESSION_SHARE_VERSION, packed }, droppedPictures }
}

/** The session from what the server sends. Throws DrillFileError with a German message. */
export function sessionFromPayload(data: unknown): SharedSession {
  const broken = () => new DrillFileError('Der Link enthält keine lesbare Trainingseinheit.')
  if (!isRecord(data) || data.format !== SESSION_SHARE_FORMAT || typeof data.packed !== 'string') throw broken()
  const newer = () => new DrillFileError('Der Link stammt aus einer neueren Version des Trainingsplaners. Bitte zuerst die App aktualisieren.')
  if (typeof data.version !== 'number' || data.version > SESSION_SHARE_VERSION) throw newer()
  let content: unknown
  try {
    content = JSON.parse(strFromU8(inflateSync(fromBase64Url(data.packed))))
  } catch {
    throw broken()
  }
  if (!isRecord(content) || !isRecord(content.plan) || !Array.isArray(content.blocks)) throw broken()

  // A drill that cannot be read is left out; its block stays with the title.
  const drills: Drill[] = []
  const indexOf = new Map<number, number>()
  ;(Array.isArray(content.drills) ? content.drills : []).forEach((d, i) => {
    try {
      indexOf.set(i, drills.push(parseDrill(JSON.stringify(d))) - 1)
    } catch (err) {
      if (err instanceof DrillFileError && err.message.includes('neueren Version')) throw newer()
    }
  })
  // Checked like a session from a backup.
  const session = sessionFromData({
    startTime: '',
    date: '',
    goal: '',
    notes: '',
    ...content.plan,
    id: 'shared',
    team: '',
    createdAt: 0,
    updatedAt: 0,
    blocks: content.blocks.map((b, i) => (isRecord(b) ? { notes: '', ...b, id: String(i), drillId: null } : b)),
  })
  if (!session) throw broken()
  const raw = content.blocks as Record<string, unknown>[]
  const blocks = session.blocks.map(({ title, durationMin, phase, notes }, i) => ({
    title,
    durationMin,
    ...(phase ? { phase } : {}),
    notes,
    drill: typeof raw[i].drill === 'number' ? (indexOf.get(raw[i].drill) ?? null) : null,
  }))
  const { title, date, startTime, kind, place, goal, notes } = session
  return { plan: { title, date, startTime, kind, ...(place ? { place } : {}), goal, notes }, blocks, drills }
}

/** A drill as it would look behind a link, for comparing with the own library. */
function linkContent(drill: Drill): string {
  const once = (d: Drill) => compactJson(prepareForSharing(d).drill)
  try {
    return once(parseDrill(once(drill)))
  } catch {
    return once(drill)
  }
}

/**
 * Library entry id for every drill of the shared session: an own drill with the same content is
 * used (pictures and player names do not count, links leave them out), otherwise a new entry is made.
 */
export function libraryForSession(shared: SharedSession, entries: LibraryEntry[], now: number): { ids: string[]; added: LibraryEntry[] } {
  const added: LibraryEntry[] = []
  const ids = shared.drills.map((drill) => {
    const content = linkContent(drill)
    // The title first: comparing whole drills is slow in a big library.
    const same = [...entries, ...added].find((e) => e.drill.title === drill.title && linkContent(e.drill) === content)
    if (same) return same.id
    const entry = createEntry(drill, null, now)
    added.push(entry)
    return entry.id
  })
  return { ids, added }
}

/** The own copy of a shared session, with the library ids from `libraryForSession`. */
export function sessionFromShared(shared: SharedSession, drillIds: string[], now: number): TrainingSession {
  return {
    ...createSession(now),
    ...shared.plan,
    blocks: shared.blocks.map((b) => {
      const block: SessionBlock = { ...freeBlock(b.title, b.durationMin), drillId: b.drill === null ? null : drillIds[b.drill], notes: b.notes }
      if (b.phase) block.phase = b.phase
      else delete block.phase
      return block
    }),
  }
}
