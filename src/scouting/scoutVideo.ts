// Spieler im Fokus phase 6: video links with a time stamp per observation, and the reminder for
// players nobody has watched for a long time.

import { daysBetween, sortedReports, type ScoutPlayer } from './scout'

/** A video of an observation: link, optional moment (seconds) and what happens there. */
export interface ScoutVideo {
  url: string
  /** seconds into the video, null = from the start */
  at: number | null
  label: string
}

export const MAX_VIDEOS = 10

/** "12:34", "1:02:03", "95" or "95s" → seconds; null when empty or not a time. */
export function parseTime(text: string): number | null {
  const t = text.trim().replace(/s$/i, '')
  if (!t) return null
  if (/^\d+$/.test(t)) return Number(t)
  const m = /^(?:(\d+):)?(\d{1,2}):(\d{2})$/.exec(t)
  if (!m) return null
  const [h, min, s] = [Number(m[1] ?? 0), Number(m[2]), Number(m[3])]
  return s < 60 && (m[1] === undefined || min < 60) ? h * 3600 + min * 60 + s : null
}

/** 754 → "12:34", 3723 → "1:02:03" */
export function timeText(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  const two = (n: number) => String(n).padStart(2, '0')
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`
}

/** Only web links. "youtu.be/x" without scheme gets https://. */
export function cleanUrl(text: string): string | null {
  let t = text.trim()
  if (!t) return null
  if (!/^[a-z]+:\/\//i.test(t)) t = `https://${t}`
  try {
    const u = new URL(t)
    return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.') && t.length <= 500 ? u.toString() : null
  } catch {
    return null
  }
}

/** The link that opens the video at the moment: YouTube "t=", Vimeo "#t=", else a media fragment "#t=". */
export function videoLink(v: Pick<ScoutVideo, 'url' | 'at'>): string {
  if (!v.at) return v.url
  try {
    const u = new URL(v.url)
    const host = u.hostname.replace(/^www\.|^m\./, '')
    if (host === 'youtube.com' || host === 'youtu.be' || host === 'music.youtube.com') {
      u.searchParams.set('t', `${v.at}s`)
      return u.toString()
    }
    u.hash = `t=${host === 'vimeo.com' || host === 'player.vimeo.com' ? `${v.at}s` : v.at}`
    return u.toString()
  } catch {
    return v.url
  }
}

/** Checked videos of a report (for loading and files). */
export function videosFrom(value: unknown): ScoutVideo[] {
  const out: ScoutVideo[] = []
  for (const v of Array.isArray(value) ? value : []) {
    if (!v || typeof v !== 'object' || out.length >= MAX_VIDEOS) continue
    const o = v as Record<string, unknown>
    const url = typeof o.url === 'string' ? cleanUrl(o.url) : null
    if (!url) continue
    const at = typeof o.at === 'number' && Number.isInteger(o.at) && o.at > 0 && o.at < 100_000 ? o.at : null
    out.push({ url, at, label: typeof o.label === 'string' ? o.label.trim().slice(0, 80) : '' })
  }
  return out
}

/** "youtube.com" for showing a link without its whole address. */
export const siteOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

// ---------------------------------------------------------------- long not watched

export interface StaleScout {
  player: ScoutPlayer
  /** last observation, null = never */
  last: string | null
  /** days since the last observation (or since the player was added) */
  days: number
}

export const STALE_WEEKS = [4, 6, 8, 12, 26] as const
export const DEFAULT_STALE_WEEKS = 6

/**
 * Players still of interest (not signed, not dropped) nobody watched for `weeks` weeks and with no
 * observation planned from today on; longest first.
 */
export function staleScouts(players: ScoutPlayer[], today: string, weeks: number): StaleScout[] {
  const added = (p: ScoutPlayer) => new Date(p.createdAt).toISOString().slice(0, 10)
  return players
    .filter((p) => p.status !== 'signed' && p.status !== 'dropped')
    .filter((p) => !(p.visits ?? []).some((v) => v.date >= today))
    .map((p) => {
      const last = sortedReports(p)[0]?.date ?? null
      return { player: p, last, days: daysBetween(last ?? added(p), today) }
    })
    .filter((s) => s.days >= weeks * 7)
    .sort((a, b) => b.days - a.days || a.player.name.localeCompare(b.player.name, 'de'))
}

/** "vor 9 Wochen" / "vor 12 Tagen" */
export const agoText = (days: number) => (days >= 14 ? `vor ${Math.floor(days / 7)} Wochen` : `vor ${days} Tag${days === 1 ? '' : 'en'}`)

/** Adds a dictated sentence to existing text (capital letter, full stop, one space between). */
export function appendSentence(text: string, sentence: string): string {
  const s = sentence.trim()
  if (!s) return text
  const nice = s[0].toLocaleUpperCase('de') + s.slice(1) + (/[.!?]$/.test(s) ? '' : '.')
  const base = text.trimEnd()
  return base ? `${base}${/[\n]$/.test(text) ? '' : ' '}${nice}` : nice
}
