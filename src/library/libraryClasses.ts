// Fixed catalogues to sort library drills by topic ("Thema") and game idea ("Spielidee"),
// next to the free tags. Entries store the catalogue keys (`themes`, `ideas`).

import type { Drill } from '../model/types'

export interface ClassOption {
  key: string
  name: string
  /** Lower-case word stems that suggest this option in a title or description */
  words: string[]
}

/** Topic: what is practised. */
export const THEMES: ClassOption[] = [
  { key: 'passing', name: 'Passspiel', words: ['pass', 'kombination', 'doppelpass'] },
  { key: 'control', name: 'Ballannahme/-kontrolle', words: ['annahme', 'ballkontrolle', 'mitnahme', 'kontrolle'] },
  { key: 'dribbling', name: 'Dribbling/1-gegen-1', words: ['dribbl', '1 gegen 1', '1-gegen-1', '1v1', 'finte'] },
  { key: 'shooting', name: 'Torschuss', words: ['torschuss', 'abschluss', 'schuss', 'schießen', 'torabschluss'] },
  { key: 'crossing', name: 'Flanken', words: ['flanke', 'flanken'] },
  { key: 'heading', name: 'Kopfball', words: ['kopfball', 'köpfen'] },
  { key: 'rondo', name: 'Rondo', words: ['rondo'] },
  { key: 'positional', name: 'Positionsspiel/Räume', words: ['positionsspiel', 'zone', 'halbraum', 'raumaufteilung', 'staffelung', 'freilaufen'] },
  { key: 'smallsided', name: 'Kleine Spielform', words: ['spielform', ' gegen ', 'überzahl', 'unterzahl'] },
  { key: 'goalkeeper', name: 'Torwart', words: ['torwart', 'tormann', 'keeper'] },
  { key: 'coordination', name: 'Koordination/Athletik', words: ['koordination', 'leiter', 'hürde', 'sprint', 'lauf', 'athletik', 'beweglichkeit'] },
  { key: 'warmup', name: 'Aufwärmen', words: ['aufwärm', 'aktivierung'] },
]

/** Game idea: which phase of the game the drill belongs to. */
export const IDEAS: ClassOption[] = [
  { key: 'buildUp', name: 'Spielaufbau', words: ['aufbau', 'spielaufbau', 'herausspielen'] },
  { key: 'attack', name: 'Angriff/Kombination', words: ['angriff', 'kombination', 'tiefenlauf', 'tiefenläufe', 'überlauf', 'flügel'] },
  { key: 'finishing', name: 'Torabschluss', words: ['torabschluss', 'abschluss', 'torschuss', 'chancenverwertung'] },
  { key: 'transitionOff', name: 'Umschalten auf Angriff', words: ['umschalten auf angriff', 'konter', 'umschaltspiel', 'umschalten'] },
  { key: 'transitionDef', name: 'Umschalten auf Abwehr', words: ['umschalten auf abwehr', 'gegenpressing', 'rückwärts'] },
  { key: 'pressing', name: 'Pressing', words: ['pressing', 'anlaufen', 'pressen'] },
  { key: 'defending', name: 'Verteidigen', words: ['verteidig', 'abwehr', 'zweikampf', 'abwehrverhalten'] },
  { key: 'setPieces', name: 'Standards', words: ['standard', 'ecke', 'freistoß', 'einwurf', 'elfmeter'] },
]

export type ClassKind = 'themes' | 'ideas'

const CATALOGUE: Record<ClassKind, ClassOption[]> = { themes: THEMES, ideas: IDEAS }

export function classOptions(kind: ClassKind): ClassOption[] {
  return CATALOGUE[kind]
}

/** Display name of a key, or the key itself if unknown. */
export function className(kind: ClassKind, key: string): string {
  return CATALOGUE[kind].find((o) => o.key === key)?.name ?? key
}

/** Keeps only known keys, once each, in catalogue order. Anything else (also non-arrays) gives []. */
export function normalizeClass(kind: ClassKind, list: unknown): string[] {
  if (!Array.isArray(list)) return []
  return CATALOGUE[kind].map((o) => o.key).filter((key) => list.includes(key))
}

/** Options whose words occur in the title and description of the drill (a hint, never saved on its own). */
export function suggestClass(kind: ClassKind, drill: Drill): string[] {
  const text = ` ${`${drill.title} ${drill.description}`.toLocaleLowerCase('de')} `
  return CATALOGUE[kind].filter((o) => o.words.some((w) => text.includes(w))).map((o) => o.key)
}
