// Short links for drills and sessions ("🔗 Kurzlink (online)"): the cleaned-up content goes to the Supabase
// functions of supabase/teilen.sql, the link only carries a secret token. Plain data handling and
// the calls are here; the window is OnlineShareSection.tsx, the page behind the link is
// SharedDrillGate.tsx.

import { createRpc, OnlineError } from '../online/rpc'
import { DrillFileError, parseDrill } from '../model/serialize'
import type { Drill } from '../model/types'
import type { LibraryEntry } from '../library/library'
import type { TrainingSession } from '../sessions/session'
import { sessionPayload, type SessionShareOptions } from './sessionShare'
import { compactJson, prepareForSharing, type ShareOptions } from './shareLink'

export { onlineConfig, OnlineError } from '../online/rpc'

const MESSAGES: Record<string, string> = {
  net: 'Keine Verbindung – bitte später noch einmal.',
  config: 'Kurzlinks sind in dieser App nicht eingerichtet.',
  data: 'Der Inhalt konnte nicht hochgeladen werden.',
  size: 'Der Inhalt ist für einen Kurzlink zu groß.',
  full: 'Der Online-Speicher für Kurzlinks ist voll. Bitte später noch einmal.',
  link: 'Diesen Link gibt es nicht (mehr): Er ist abgelaufen oder wurde zurückgezogen. Bitte um einen neuen Link.',
}

/** Calls one database function of supabase/teilen.sql. */
export const rpc = createRpc(MESSAGES)

export const SHARE_HASH_KEY = 'teilen'
const TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/

/** The token of a short link ("#teilen=TOKEN") in the address, null without. */
export function shareTokenFromHash(hash: string): string | null {
  const m = new RegExp(`^#?${SHARE_HASH_KEY}=([A-Za-z0-9_-]+)`).exec(hash)
  return m && TOKEN_RE.test(m[1]) ? m[1] : null
}

/**
 * Raise when the preview of the page public/s/ (title, text, picture) changes: WhatsApp keeps a
 * preview per address for a long time, and the "?v…" part makes it a new address.
 */
export const SHARE_PREVIEW_VERSION = 1

export type ShareKind = 'drill' | 'session'

/**
 * Short link: "<app>s/?v1#TOKEN", for a session "<app>s/einheit/?v1#TOKEN" (own previews in
 * WhatsApp; both open "#teilen=TOKEN" in the app).
 */
export function shortLink(token: string, base: string, kind: ShareKind = 'drill'): string {
  const app = base.replace(/[#?].*$/, '').replace(/[^/]*$/, '')
  return `${app}s/${kind === 'session' ? 'einheit/' : ''}?v${SHARE_PREVIEW_VERSION}#${token}`
}

/** The drill as the JSON object the server keeps (same cleaning as for the long link). */
export function drillPayload(drill: Drill, options: ShareOptions = {}): { payload: Record<string, unknown>; droppedPictures: boolean } {
  const prepared = prepareForSharing(drill, options)
  return { payload: JSON.parse(compactJson(prepared.drill)) as Record<string, unknown>, droppedPictures: prepared.droppedPictures }
}

/** The drill from what the server sends. Throws DrillFileError with a German message. */
export function drillFromPayload(data: unknown): Drill {
  try {
    return parseDrill(JSON.stringify(data))
  } catch (error) {
    if (error instanceof DrillFileError) throw new DrillFileError(error.message.replace(/^Die Datei/, 'Der Link'))
    throw error
  }
}

// ---------------------------------------------------------------- the trainer's own links

/** An own link as the app remembers it (on this device only). */
export interface OwnShare {
  id: string
  token: string
  /** manage key: updates and withdraws the link */
  key: string
  title: string
  /** missing = a drill */
  kind?: 'session'
  /** The session behind the link, to find it again for an update */
  sourceId?: string
  created: string
  expires: string
}

export const OWN_SHARES_KEY = 'trainingsplaner.onlineShares'
const MAX_OWN = 50

export function parseOwnShares(text: string | null): OwnShare[] {
  if (!text) return []
  try {
    const list = JSON.parse(text) as unknown
    if (!Array.isArray(list)) return []
    return list
      .filter((s): s is OwnShare => !!s && typeof s === 'object' && ['id', 'token', 'key', 'title', 'created', 'expires'].every((k) => typeof (s as Record<string, unknown>)[k] === 'string'))
      .slice(0, MAX_OWN)
  } catch {
    return []
  }
}

export function loadOwnShares(): OwnShare[] {
  try {
    return parseOwnShares(localStorage.getItem(OWN_SHARES_KEY))
  } catch {
    return []
  }
}

export function saveOwnShares(list: OwnShare[]): void {
  try {
    localStorage.setItem(OWN_SHARES_KEY, JSON.stringify(list.slice(0, MAX_OWN)))
  } catch {
    // storage full or blocked: the link still works, it just cannot be withdrawn from this list
  }
}

/** A new or changed link at the top of the list (same id replaces), expired ones dropped. */
export function withShare(list: OwnShare[], share: OwnShare, now: number): OwnShare[] {
  return [share, ...list.filter((s) => s.id !== share.id)].filter((s) => Date.parse(s.expires) > now)
}

export function withoutShare(list: OwnShare[], id: string): OwnShare[] {
  return list.filter((s) => s.id !== id)
}

export const EXPIRY_CHOICES: { days: number; label: string }[] = [
  { days: 30, label: '30 Tage' },
  { days: 90, label: '3 Monate' },
  { days: 180, label: '6 Monate' },
  { days: 365, label: '1 Jahr' },
]
export const DEFAULT_EXPIRY_DAYS = 90

export function expiryLabel(iso: string): string {
  return `bis ${new Date(iso).toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric', year: 'numeric' })}`
}

interface Published {
  id: string
  token: string
  key: string
  expires: string
}

export async function publishDrill(drill: Drill, days: number, options: ShareOptions = {}): Promise<OwnShare> {
  const { payload } = drillPayload(drill, options)
  const title = drill.title || 'Übung'
  const done = await rpc<Published>('share_publish', { p_kind: 'drill', p_title: title, p_data: payload, p_days: days })
  return { id: done.id, token: done.token, key: done.key, title, created: new Date().toISOString(), expires: done.expires }
}

/** Puts the current drill into an existing link (same address), expiry counted from today. */
export async function updateDrill(share: OwnShare, drill: Drill, days: number, options: ShareOptions = {}): Promise<OwnShare> {
  const { payload } = drillPayload(drill, options)
  const title = drill.title || 'Übung'
  const done = await rpc<{ expires: string }>('share_update', { p_id: share.id, p_key: share.key, p_title: title, p_data: payload, p_days: days })
  return { ...share, title, expires: done.expires }
}

/** Publishes a session, or puts it into an existing link (same address) when `share` is given. */
export async function publishSession(session: TrainingSession, entries: LibraryEntry[], days: number, options: SessionShareOptions = {}, share: OwnShare | null = null): Promise<OwnShare> {
  const { payload } = sessionPayload(session, entries, options)
  const title = session.title || 'Trainingseinheit'
  if (share) {
    const done = await rpc<{ expires: string }>('share_update', { p_id: share.id, p_key: share.key, p_title: title, p_data: payload, p_days: days })
    return { ...share, title, expires: done.expires }
  }
  try {
    const done = await rpc<Published>('share_publish', { p_kind: 'session', p_title: title, p_data: payload, p_days: days })
    return { id: done.id, token: done.token, key: done.key, title, kind: 'session', sourceId: session.id, created: new Date().toISOString(), expires: done.expires }
  } catch (err) {
    // An older supabase/teilen.sql on the server knows only drills.
    if (err instanceof OnlineError && err.code === 'data') {
      throw new OnlineError('data', 'Der Server nimmt noch keine Einheiten an: Bitte supabase/teilen.sql einmal neu in Supabase einspielen (Anleitung docs/teilen-online.md).')
    }
    throw err
  }
}

export async function revokeShare(share: OwnShare): Promise<void> {
  await rpc('share_revoke', { p_id: share.id, p_key: share.key })
}

export async function readShare(token: string): Promise<{ kind: string; title: string; data: unknown; expires: string }> {
  return rpc('share_read', { p_token: token })
}

export async function shareViews(share: OwnShare): Promise<number | null> {
  try {
    const info = await rpc<{ views: number }>('share_info', { p_id: share.id, p_key: share.key })
    return typeof info.views === 'number' ? info.views : null
  } catch {
    return null
  }
}
