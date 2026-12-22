// Set-piece library: library entries tagged "Standard" (plus "Ecke", "Freistoß" … and
// "Angriff"/"Abwehr"), shown together in the library tab "Standards". Nothing new is stored: the
// grouping is read from the tags of the entries, so every backup and Drive sync already has it.

import { FANGO_TEMPLATES, type FangoTemplate } from '../model/fangoTemplates'
import type { LibraryEntry } from './library'

export const SET_PIECE_TAG = 'Standard'

export interface SetPieceKind {
  key: 'corner' | 'freekick' | 'penalty' | 'throwin' | 'kickoff'
  /** Heading of the group */
  title: string
  /** Tag that puts an entry into the group */
  tag: string
}

export const SET_PIECE_KINDS: SetPieceKind[] = [
  { key: 'corner', title: 'Ecken', tag: 'Ecke' },
  { key: 'freekick', title: 'Freistöße', tag: 'Freistoß' },
  { key: 'penalty', title: 'Elfmeter', tag: 'Elfmeter' },
  { key: 'throwin', title: 'Einwürfe', tag: 'Einwurf' },
  { key: 'kickoff', title: 'Anstoß', tag: 'Anstoß' },
]

const lower = (s: string) => s.toLocaleLowerCase('de')
const hasTag = (tags: string[] | undefined, tag: string) => (tags ?? []).some((t) => lower(t) === lower(tag))

export function isSetPiece(entry: Pick<LibraryEntry, 'tags'>): boolean {
  return hasTag(entry.tags, SET_PIECE_TAG)
}

export interface SetPieceGroup {
  key: SetPieceKind['key'] | 'other'
  title: string
  entries: LibraryEntry[]
}

/** The set-piece entries by kind (empty kinds left out; entries of no kind under "Weitere Standards"), sorted by title. */
export function groupSetPieces(entries: LibraryEntry[]): SetPieceGroup[] {
  const all = entries.filter(isSetPiece).sort((a, b) => a.drill.title.localeCompare(b.drill.title, 'de'))
  const groups: SetPieceGroup[] = SET_PIECE_KINDS.map((k) => ({ key: k.key, title: k.title, entries: all.filter((e) => hasTag(e.tags, k.tag)) }))
  const grouped = new Set(groups.flatMap((g) => g.entries.map((e) => e.id)))
  groups.push({ key: 'other', title: 'Weitere Standards', entries: all.filter((e) => !grouped.has(e.id)) })
  return groups.filter((g) => g.entries.length > 0)
}

/** Tags of set-piece entries besides the fixed ones (e.g. team or age group), for filtering. */
export function extraSetPieceTags(entries: LibraryEntry[]): string[] {
  const fixed = new Set([SET_PIECE_TAG, ...SET_PIECE_KINDS.map((k) => k.tag), 'Angriff', 'Abwehr'].map(lower))
  const found = new Map<string, string>()
  for (const e of entries.filter(isSetPiece)) for (const t of e.tags ?? []) if (!fixed.has(lower(t)) && !found.has(lower(t))) found.set(lower(t), t)
  return [...found.values()].sort((a, b) => a.localeCompare(b, 'de'))
}

export function filterSetPieceGroups(groups: SetPieceGroup[], tag: string | null): SetPieceGroup[] {
  if (!tag) return groups
  return groups.map((g) => ({ ...g, entries: g.entries.filter((e) => hasTag(e.tags, tag)) })).filter((g) => g.entries.length > 0)
}

/** Tags that go with the ready-made templates ("Standards" group of the template catalogue). */
const TEMPLATE_TAGS: Record<string, string[]> = {
  kickOff: ['Anstoß', 'Angriff'],
  cornerDefZone: ['Ecke', 'Abwehr'],
  cornerAttack: ['Ecke', 'Angriff'],
  cornerCommand: ['Ecke', 'Angriff'],
  fkBallLine: ['Freistoß', 'Angriff'],
  fkCross: ['Freistoß', 'Angriff'],
  fkTwo: ['Freistoß', 'Angriff'],
  fkOffside: ['Freistoß', 'Abwehr'],
  throwIn: ['Einwurf', 'Angriff'],
  setPieceCounter: ['Abwehr'],
}

export function setPieceTemplates(): FangoTemplate[] {
  return FANGO_TEMPLATES.filter((t) => t.group === 'standards')
}

export function templateTags(key: string): string[] {
  return [SET_PIECE_TAG, ...(TEMPLATE_TAGS[key] ?? [])]
}

/** Templates not yet in the library (by title of a set-piece entry). */
export function missingTemplates(entries: LibraryEntry[]): FangoTemplate[] {
  const titles = new Set(entries.filter(isSetPiece).map((e) => lower(e.drill.title)))
  return setPieceTemplates().filter((t) => !titles.has(lower(t.name)))
}

const KIND_OF_ACTION: Record<string, SetPieceKind['key']> = { corner: 'corner', freekick: 'freekick', throwin: 'throwin' }

export interface PlayRef {
  id: string
  title: string
}

/** Plays of the library that fit a set-piece action (kind tag "Ecke" for a corner …); attack plays before the rest. */
export function playsFor(entries: LibraryEntry[], actionId: string): PlayRef[] {
  const kind = SET_PIECE_KINDS.find((k) => k.key === KIND_OF_ACTION[actionId])
  if (!kind) return []
  const fits = entries.filter((e) => isSetPiece(e) && hasTag(e.tags, kind.tag))
  const attack = (e: LibraryEntry) => (hasTag(e.tags, 'Abwehr') && !hasTag(e.tags, 'Angriff') ? 1 : 0)
  return fits.sort((a, b) => attack(a) - attack(b) || a.drill.title.localeCompare(b.drill.title, 'de')).map((e) => ({ id: e.id, title: e.drill.title }))
}
