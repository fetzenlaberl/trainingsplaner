// Link list ("Links" tab of the journal): web addresses for resources, stored as journal entries
// with a `url` (title = name, tags[0] = category, text = note), so Drive sync, merge and backup
// of the journal apply unchanged.

import { plainText } from './journalFormat'
import { entryTitle, journalTrash, type JournalEntry } from './journal'

export const LINK_CATEGORIES = ['Training', 'Taktik', 'Videos', 'Regeln', 'Verband', 'Ausbildung', 'Tools', 'Sonstiges'] as const
export const NO_CATEGORY = 'Ohne Kategorie'
export const MAX_CATEGORY_LENGTH = 30

export function linkCategory(entry: Pick<JournalEntry, 'tags'>): string {
  return entry.tags[0] ?? NO_CATEGORY
}

/** Host name without "www." for display. */
export function linkHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

/** Title to show: the own title, else the host name. */
export function linkTitle(entry: JournalEntry): string {
  return entry.title.trim() || (entry.url ? linkHost(entry.url) : entryTitle(entry))
}

/** Active links (not in the trash) matching the search and category, by category and title. */
export function filterLinks(entries: JournalEntry[], query: string, category: string | null): JournalEntry[] {
  const needle = query.trim().toLowerCase()
  return entries
    .filter(
      (e) =>
        !!e.url &&
        e.deletedAt === null &&
        (category === null || linkCategory(e) === category) &&
        (needle === '' || `${e.title}\n${e.url}\n${plainText(e.text)}\n${e.tags.join(' ')}`.toLowerCase().includes(needle)),
    )
    .sort((a, b) => linkCategory(a).localeCompare(linkCategory(b), 'de') || linkTitle(a).localeCompare(linkTitle(b), 'de'))
}

/** Categories in use (with the presets), presets first. */
export function usedCategories(entries: JournalEntry[]): string[] {
  const used = entries.filter((e) => !!e.url && e.deletedAt === null && e.tags[0]).map((e) => e.tags[0])
  return [...new Set([...LINK_CATEGORIES, ...used])]
}

/** Trash of the link list (same limit as the journal trash). */
export function linkTrash(entries: JournalEntry[]) {
  return journalTrash(entries.filter((e) => !!e.url))
}

/** Links as plain text (for copying or a text file). */
export function linksToText(entries: JournalEntry[]): string {
  let last = ''
  const lines: string[] = []
  for (const e of entries) {
    const cat = linkCategory(e)
    if (cat !== last) {
      if (lines.length > 0) lines.push('')
      lines.push(cat.toUpperCase())
      last = cat
    }
    lines.push(`- ${linkTitle(e)}: ${e.url}`)
    const note = plainText(e.text).trim()
    if (note) lines.push(`  ${note.replace(/\n+/g, ' ')}`)
  }
  return `${lines.join('\n')}\n`
}

/** Address for comparing: lower case host, no "www.", no trailing slash or #fragment. */
export function normalizeLinkUrl(url: string): string {
  try {
    const u = new URL(url)
    u.hash = ''
    return `${u.protocol}//${u.host.replace(/^www\./i, '').toLowerCase()}${u.pathname.replace(/\/+$/, '')}${u.search}`
  } catch {
    return url.trim().toLowerCase()
  }
}

/** Active link with the same address (other than `exceptId`), or null. */
export function findDuplicateLink(entries: JournalEntry[], url: string, exceptId?: string): JournalEntry | null {
  const key = normalizeLinkUrl(url)
  return entries.find((e) => !!e.url && e.deletedAt === null && e.id !== exceptId && normalizeLinkUrl(e.url) === key) ?? null
}
