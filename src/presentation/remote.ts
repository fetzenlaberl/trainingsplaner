// Phone as remote control ("📱 Fernbedienung"): the laptop opens a session on the server and shows a
// link with a secret token; the phone sends commands, the laptop asks for them. Only the slide
// number, the number of slides and "black" go online (supabase/fernbedienung.sql).

import { createRpc } from '../online/rpc'

export type RemoteAction = 'next' | 'previous' | 'replay' | 'black'

/** What the phone shows about the laptop. */
export interface RemoteState {
  index: number
  count: number
  black: boolean
  /** The slide is a drill, so there is something to play */
  drill: boolean
}

export interface RemoteSession {
  id: string
  /** Secret of the laptop */
  key: string
  /** Secret in the phone's link */
  token: string
}

export const REMOTE_HASH = 'fernbedienung'
/** Seconds without a sign of the other side until it counts as gone */
export const REMOTE_LOST = 12

/** Link in the QR code: "<app>#fernbedienung=TOKEN". */
export function remoteLink(token: string, base: string): string {
  return `${base.replace(/[#?].*$/, '')}#${REMOTE_HASH}=${token}`
}

export function remoteTokenFrom(hash: string): string | null {
  return new RegExp(`^#?${REMOTE_HASH}=([A-Za-z0-9_-]{20,64})$`).exec(hash)?.[1] ?? null
}

const ACTIONS: readonly string[] = ['next', 'previous', 'replay', 'black']

/** Commands of an answer that are new, in order, and the number of the last one. */
export function newCommands(value: unknown, since: number): { actions: RemoteAction[]; last: number } {
  const actions: RemoteAction[] = []
  let last = since
  for (const c of Array.isArray(value) ? (value as { n?: unknown; a?: unknown }[]) : []) {
    if (typeof c?.n !== 'number' || c.n <= last || !ACTIONS.includes(c.a as string)) continue
    last = c.n
    actions.push(c.a as RemoteAction)
  }
  return { actions, last }
}

export const remoteRpc = createRpc({
  net: 'Keine Verbindung zur Fernbedienung. Prüfe das Internet; beim ersten Mal muss supabase/fernbedienung.sql in Supabase ausgeführt sein.',
  config: 'Die Fernbedienung ist in dieser App nicht eingerichtet.',
  gone: 'Diese Präsentation ist beendet. Bitte den QR-Code am Laptop neu scannen.',
  full: 'Gerade laufen zu viele Fernbedienungen. Bitte später noch einmal.',
  data: 'Die Daten sind ungültig.',
})
