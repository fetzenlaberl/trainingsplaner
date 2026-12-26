import { plainText } from './journalFormat'
// Journal: free notes with thoughts and ideas (title, text, tags), stored locally.

import type { PdfTextItem } from '../teams/matchReport'

export interface JournalEntry {
  id: string
  title: string
  text: string
  /** Chosen tags (see JOURNAL_TAGS) */
  tags: string[]
  /** Web address: set only for entries of the link list ("Links" tab); notes have none. */
  url?: string
  createdAt: number
  updatedAt: number
  /** Time it was moved to the trash, or null */
  deletedAt: number | null
}

export const JOURNAL_TAGS = ['Idee', 'Training', 'Taktik', 'Spieler', 'Spiel', 'Sonstiges'] as const

export const MAX_JOURNAL_TITLE = 200
export const MAX_JOURNAL_TEXT = 100_000
const MAX_TAGS = 10
const MAX_TAG_LENGTH = 30
/** Entries kept in the trash; older ones are removed for good. */
export const MAX_JOURNAL_TRASH = 50

let idCounter = 0
function createJournalId(): string {
  idCounter += 1
  return `journal-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}-${idCounter}`
}

export function createJournalEntry(now: number, values: Partial<Pick<JournalEntry, 'title' | 'text' | 'tags' | 'url'>> = {}): JournalEntry {
  return {
    ...(values.url ? { url: values.url } : {}),
    id: createJournalId(),
    title: (values.title ?? '').slice(0, MAX_JOURNAL_TITLE),
    text: (values.text ?? '').slice(0, MAX_JOURNAL_TEXT),
    tags: values.tags ?? [],
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  }
}

/** Changes title, text or tags and marks the entry as changed. */
export function editJournalEntry(
  entry: JournalEntry,
  change: Partial<Pick<JournalEntry, 'title' | 'text' | 'tags' | 'url'>>,
  now: number,
): JournalEntry {
  return {
    ...entry,
    ...(change.url !== undefined ? { url: change.url } : {}),
    ...(change.title !== undefined ? { title: change.title.slice(0, MAX_JOURNAL_TITLE) } : {}),
    ...(change.text !== undefined ? { text: change.text.slice(0, MAX_JOURNAL_TEXT) } : {}),
    ...(change.tags !== undefined ? { tags: change.tags } : {}),
    updatedAt: now,
  }
}

export function toggleTag(tags: string[], tag: string): string[] {
  return tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag]
}

/** Title to show: the own title, else the first line of the text. */
export function entryTitle(entry: Pick<JournalEntry, 'title' | 'text'>): string {
  const title = entry.title.trim()
  if (title) return title
  const firstLine = plainText(entry.text.trim()).split('\n')[0]?.trim() ?? ''
  if (!firstLine) return 'Ohne Titel'
  return firstLine.length > 60 ? `${firstLine.slice(0, 60)} …` : firstLine
}

/** Short preview of the text for the list. */
export function entryPreview(entry: Pick<JournalEntry, 'title' | 'text'>): string {
  const plain = plainText(entry.text.trim())
  const text = plain.replace(/\s+/g, ' ').trim()
  const skip = entry.title.trim() ? 0 : (plain.split('\n')[0]?.trim().length ?? 0)
  const rest = text.slice(skip).trim()
  return rest.length > 90 ? `${rest.slice(0, 90)} …` : rest
}

/** Newest change first. */
export function sortJournal(entries: JournalEntry[]): JournalEntry[] {
  return [...entries].sort((a, b) => b.updatedAt - a.updatedAt)
}

/** Entries (not in the trash) matching the search text and the tag. */
export function filterJournal(entries: JournalEntry[], query: string, tag: string | null): JournalEntry[] {
  const needle = query.trim().toLowerCase()
  return entries.filter(
    (e) =>
      e.deletedAt === null &&
      (tag === null || e.tags.includes(tag)) &&
      (needle === '' || `${e.title}\n${e.text}\n${e.tags.join(' ')}`.toLowerCase().includes(needle)),
  )
}

/** Trash entries, newest deleted first; `purge` = those over the limit (to remove for good). */
export function journalTrash(entries: JournalEntry[]): { trash: JournalEntry[]; purge: JournalEntry[] } {
  const all = entries.filter((e) => e.deletedAt !== null).sort((a, b) => b.deletedAt! - a.deletedAt!)
  return { trash: all.slice(0, MAX_JOURNAL_TRASH), purge: all.slice(MAX_JOURNAL_TRASH) }
}

export const MAX_JOURNAL_URL = 2000

/** Address as http(s) link (adds https:// when missing); null for anything else, e.g. javascript: links. */
export function safeWebUrl(input: string): string | null {
  const raw = input.trim()
  if (!raw || raw.length > MAX_JOURNAL_URL || /\s/.test(raw)) return null
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^[^/]+:\d+(\/|$)/.test(raw) ? raw : `https://${raw}`
  try {
    const u = new URL(withScheme)
    if ((u.protocol !== 'https:' && u.protocol !== 'http:') || !u.hostname.includes('.')) return null
    return u.toString()
  } catch {
    return null
  }
}

/** Entries of the link list have a web address; they are kept apart from the notes. */
export function isLinkEntry(entry: Pick<JournalEntry, 'url'>): boolean {
  return !!entry.url
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Validates a stored or imported entry; null if it is broken. */
export function journalEntryFromData(value: unknown): JournalEntry | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.title !== 'string' ||
    typeof value.text !== 'string' ||
    !Array.isArray(value.tags) ||
    value.tags.length > MAX_TAGS ||
    !value.tags.every((t) => typeof t === 'string' && t.length <= MAX_TAG_LENGTH) ||
    typeof value.createdAt !== 'number' ||
    typeof value.updatedAt !== 'number' ||
    !(value.deletedAt === null || value.deletedAt === undefined || typeof value.deletedAt === 'number')
  ) {
    return null
  }
  const url = typeof value.url === 'string' ? safeWebUrl(value.url) : null
  return {
    id: value.id,
    ...(url ? { url } : {}),
    title: value.title.slice(0, MAX_JOURNAL_TITLE),
    text: value.text.slice(0, MAX_JOURNAL_TEXT),
    tags: value.tags as string[],
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
    deletedAt: typeof value.deletedAt === 'number' ? value.deletedAt : null,
  }
}

/** File name without its extension, as title of an imported entry. */
export function titleFromFileName(name: string): string {
  return name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim()
}

/** Imported file text: unified line breaks, no blank lines at the ends. */
export function cleanImportedText(text: string): string {
  return text.replace(/^﻿/, '').replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').trim()
}

/** Text of a PDF in reading order: pieces on the same height form a line, top to bottom. */
export function pdfPagesToText(pages: PdfTextItem[][]): string {
  return pages
    .map((items) => {
      const sorted = items.filter((i) => i.str.trim() !== '').sort((a, b) => b.y - a.y || a.x - b.x)
      const lines: { y: number; parts: PdfTextItem[] }[] = []
      for (const item of sorted) {
        const line = lines.find((l) => Math.abs(l.y - item.y) <= Math.max(2, item.height / 2))
        if (line) line.parts.push(item)
        else lines.push({ y: item.y, parts: [item] })
      }
      return lines
        .map((l) =>
          l.parts
            .sort((a, b) => a.x - b.x)
            .map((p) => p.str)
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim(),
        )
        .join('\n')
    })
    .join('\n\n')
    .trim()
}

export function dateTimeText(time: number): string {
  return new Date(time).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })
}

/** One entry as plain text (for the text export). */
export function entryToText(entry: JournalEntry): string {
  const head = [entryTitle(entry), `Erstellt: ${dateTimeText(entry.createdAt)} · Geändert: ${dateTimeText(entry.updatedAt)}`]
  if (entry.tags.length > 0) head.push(`Schlagwörter: ${entry.tags.join(', ')}`)
  return `${head.join('\n')}\n\n${entry.text.trim()}\n`
}

export function entriesToText(entries: JournalEntry[]): string {
  return entries.map(entryToText).join('\n----------------------------------------\n\n')
}

/** Marker between the two texts when an entry was edited on two devices. */
export const JOURNAL_MERGE_MARK = '— Stand von einem anderen Gerät —'

/**
 * Two versions of one entry changed on two devices: the newer one stays, a different text of the
 * other is appended below it (nothing written is lost), tags are joined. An entry that was edited
 * on one device and moved to the trash on the other stays out of the trash.
 */
export function mergeJournalEntries(a: JournalEntry, b: JournalEntry, now: number): JournalEntry {
  const [n, o] = a.updatedAt >= b.updatedAt ? [a, b] : [b, a]
  const nText = n.text.trim()
  const oText = o.text.trim()
  const keepOld = oText !== '' && oText !== nText && !nText.includes(oText)
  const text = keepOld ? `${n.text.trimEnd()}\n\n${JOURNAL_MERGE_MARK}\n\n${o.text.trim()}` : n.text
  const same = n.title === o.title && !keepOld
  return {
    ...n,
    ...(n.url || o.url ? { url: n.url ?? o.url } : {}),
    title: n.title.trim() ? n.title : o.title,
    text: text.slice(0, MAX_JOURNAL_TEXT),
    // Link list entry: the category is tags[0], so the newer version decides (a removed category stays removed).
    tags: n.url || o.url ? n.tags : [...new Set([...n.tags, ...o.tags])].slice(0, MAX_TAGS),
    createdAt: Math.min(n.createdAt, o.createdAt),
    updatedAt: now,
    deletedAt: same || (n.deletedAt !== null && o.deletedAt !== null) ? n.deletedAt : null,
  }
}

/** The same for records as they travel (unchecked data from Drive); null if one of them is broken. */
export function mergeJournalData(mine: unknown, theirs: unknown, now: number): unknown | null {
  const a = journalEntryFromData(mine)
  const b = journalEntryFromData(theirs)
  return a && b ? mergeJournalEntries(a, b, now) : null
}
