// Expert tip by link ("🎓 Expertentipp per Link"): the game master makes a link just for the expert
// (WhatsApp); the expert opens it without any sign-in, types a name and the tips and sends them once.
// The server keeps the tips until the game master's app fetches them (applyExpertPull) and makes them
// the round's expert tips. Plain data handling here; the network is onlineApi.ts, the page is
// components/tipgame/ExpertTipGate.tsx.

import { withExpertOn } from './tipExpert'
import { started, tipGameFromData, type Score, type TipGame } from './tipGame'

export const EXPERT_HASH_KEY = 'experte'
const TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/

/** The token of an expert link ("#experte=TOKEN") in the address, null without. */
export function expertTokenFromHash(hash: string): string | null {
  const m = new RegExp(`^#?${EXPERT_HASH_KEY}=([A-Za-z0-9_-]+)`).exec(hash)
  return m && TOKEN_RE.test(m[1]) ? m[1] : null
}

/**
 * Raise when the preview (title, text, picture in public/experte/) changes: WhatsApp keeps a
 * preview per address for a long time, and the "?v…" part makes it a new address.
 */
export const EXPERT_PREVIEW_VERSION = 3

/** Link for the expert: "<app>experte/?v1#TOKEN" (own preview in WhatsApp, opens "#experte=TOKEN"). */
export function expertLink(token: string, base: string): string {
  const app = base.replace(/[#?].*$/, '').replace(/[^/]*$/, '')
  return `${app}experte/?v${EXPERT_PREVIEW_VERSION}#${token}`
}

/** A link as the game master's list shows it. */
export interface ExpertLinkInfo {
  id: string
  /** match day id, null = all matches that have not started */
  day: string | null
  created: string
  expires: string
  used: string | null
  name: string | null
}

export type ExpertLinkState = 'open' | 'used' | 'expired'

export function linkState(link: ExpertLinkInfo, now: number): ExpertLinkState {
  if (link.used) return 'used'
  return Date.parse(link.expires) <= now ? 'expired' : 'open'
}

/** Expiry in a few words: "bis Mo. 21.12., 14:22" */
export function expiryText(iso: string): string {
  const d = new Date(iso)
  return `bis ${d.toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'numeric' })}, ${d.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' })}`
}

/** Message for the expert to send by WhatsApp. */
export function expertMessage(game: TipGame, link: string, expires: string, dayName?: string): string {
  return [
    `🎓 ${game.name}${game.season ? ` ${game.season}` : ''} – dein Expertentipp`,
    `Link öffnen, Namen und Tipps eintragen, abschicken${dayName ? ` (${dayName})` : ''}. Ohne Anmeldung.`,
    `⚽ ${link}`,
    `Der Link gilt nur einmal und ${expiryText(expires)}.`,
  ].join('\n')
}

/** Subject line of the e-mail to the expert. */
export function expertMailSubject(game: TipGame, dayName?: string): string {
  return `Expertentipp – ${game.name}${game.season ? ` ${game.season}` : ''}${dayName ? ` (${dayName})` : ''}`
}

/**
 * "mailto:" address that opens the mail program with subject and text (name, link, "bis …") ready.
 * `to` is optional; subject and body are URL-encoded (the link contains "?" and "#"), line breaks as CRLF.
 */
export function expertMailto(game: TipGame, link: string, expires: string, dayName?: string, to = ''): string {
  const body = expertMessage(game, link, expires, dayName).replace(/\n/g, '\r\n')
  const address = to.trim() ? encodeURIComponent(to.trim()).replace(/%40/g, '@') : ''
  return `mailto:${address}?subject=${encodeURIComponent(expertMailSubject(game, dayName))}&body=${encodeURIComponent(body)}`
}

// ---------------------------------------------------------------- game master: fetch tips

export interface ExpertPull {
  name: string | null
  /** `n` = name of the expert who sent the tip (newer servers; else the name above) */
  tips: { m: string; h: number; a: number; n?: string }[]
}

const isGoal = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 99

/**
 * Takes the tips the expert sent over a link as the round's expert tips (switches the expert on):
 * they replace an existing tip of the same match, also a calculated one. The sender's name becomes
 * the expert of each of those match days, so a different pundit every week is possible and the
 * season's experts' ranking lists each of them. Unknown matches and unchanged tips are skipped;
 * `changed` counts the tips that are new.
 */
export function applyExpertPull(game: TipGame, pull: ExpertPull | null | undefined, now: number, fetchedAt?: string): { game: TipGame; changed: number; name: string | null } {
  const dayOf = new Map<string, string>()
  for (const d of game.days) for (const m of d.matches) dayOf.set(m.id, d.id)
  const incoming = (pull?.tips ?? []).filter((t) => t && dayOf.has(t.m) && isGoal(t.h) && isGoal(t.a))
  if (!incoming.length) return { game, changed: 0, name: null }
  const clean = (n: unknown) => (typeof n === 'string' ? n.trim().slice(0, 40) : '')
  const base = game.expert ?? withExpertOn(game, true, now).expert!
  const tips: Record<string, Score> = { ...base.tips }
  const days: Record<string, string> = { ...(base.days ?? {}) }
  let changed = 0
  let nameChanged = false
  let last: string | null = null
  for (const t of incoming) {
    const before = tips[t.m]
    if (!before || before.home !== t.h || before.away !== t.a) {
      tips[t.m] = { home: t.h, away: t.a }
      changed++
    }
    const name = clean(t.n) || clean(pull?.name)
    if (name) {
      last = name
      const day = dayOf.get(t.m)!
      if (days[day] !== name) {
        days[day] = name
        nameChanged = true
      }
    }
  }
  if (!changed && !nameChanged) return { game, changed: 0, name: null }
  const fetched = fetchedAt ?? base.fetched
  return { game: { ...game, expert: { ...base, tips, ...(Object.keys(days).length ? { days } : {}), ...(fetched ? { fetched } : {}) }, updatedAt: now }, changed, name: last }
}

/** What the server holds of the tips sent over expert links, compared with this tip game (diagnosis). */
export interface ExpertPullReport {
  /** Tips on the server */
  total: number
  /** … that belong to a match of this tip game */
  known: number
  /** … whose match does not exist here any more (e.g. the matches were put in again) */
  unknown: number
  /** … that differ from the expert tip in this tip game (they would be taken over) */
  differing: number
  /** Who sent them */
  names: string[]
}

export function reportExpertPull(game: TipGame, pull: ExpertPull | null | undefined): ExpertPullReport {
  const matchIds = new Set(game.days.flatMap((d) => d.matches.map((m) => m.id)))
  const tips = (pull?.tips ?? []).filter((t) => t && typeof t.m === 'string')
  const known = tips.filter((t) => matchIds.has(t.m))
  const differing = known.filter((t) => {
    const own = game.expert?.tips[t.m]
    return !own || own.home !== t.h || own.away !== t.a
  })
  const names = [...new Set(tips.map((t) => (typeof t.n === 'string' ? t.n.trim() : '') || (typeof pull?.name === 'string' ? pull.name.trim() : '')).filter(Boolean))]
  return { total: tips.length, known: known.length, unknown: tips.length - known.length, differing: differing.length, names }
}

// ---------------------------------------------------------------- expert page

/** What the server answers when the link is opened. */
export interface ExpertOpen {
  now: string
  game: string
  day: string | null
  expires: string
  data: Record<string, unknown>
}

/**
 * The round as the expert sees it: no tips, no players, and only the current match day – the first
 * one with a match that has not started (or the one match day the link was made for). Past match
 * days stay hidden. `now` is "YYYY-MM-DDTHH:MM" (local time, as `started` wants it).
 */
export function expertRound(open: ExpertOpen, now: string): TipGame | null {
  const data = open.data ?? {}
  const all = tipGameFromData({ ...data, id: open.game, days: Array.isArray(data.days) ? data.days : [], players: [], tips: {}, jokers: {}, jokerOn: false })
  if (!all) return null
  const days = all.days.filter((d) => d.matches.length > 0)
  const shown = open.day !== null ? days.filter((d) => d.id === open.day) : days.filter((d) => d.matches.some((m) => !started(m, now))).slice(0, 1)
  return { ...all, days: shown }
}

/**
 * How many matches an expert link could still take tips for: those that have not started, in all
 * match days (day null) or in the one match day. `now` is "YYYY-MM-DDTHH:MM" (local time).
 */
export function openMatchCount(game: TipGame, day: string | null, now: string): number {
  return game.days
    .filter((d) => day === null || d.id === day)
    .reduce((n, d) => n + d.matches.filter((m) => !started(m, now)).length, 0)
}
