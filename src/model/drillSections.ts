// Fixed parts of a drill's description ("Organisation", "Ablauf", "Coaching-Punkte", "Leichter",
// "Schwerer"). Each part is optional free text; empty parts are not saved and not shown.

export interface DrillSections {
  /** Field, material, set-up */
  organisation?: string
  /** How the drill runs */
  procedure?: string
  /** Coaching points, one per line */
  coaching?: string
  /** Variation: easier */
  easier?: string
  /** Variation: harder */
  harder?: string
}

export type SectionKey = keyof DrillSections

export const SECTION_FIELDS: { key: SectionKey; label: string; placeholder: string; lines: number }[] = [
  { key: 'organisation', label: 'Organisation', placeholder: 'Feld, Material, Aufstellung …', lines: 2 },
  { key: 'procedure', label: 'Ablauf', placeholder: 'Wer macht was, in welcher Reihenfolge …', lines: 3 },
  { key: 'coaching', label: 'Coaching-Punkte', placeholder: 'Ein Punkt pro Zeile', lines: 3 },
  { key: 'easier', label: 'Leichter', placeholder: 'z. B. mehr Platz, Überzahl, freie Kontakte', lines: 2 },
  { key: 'harder', label: 'Schwerer', placeholder: 'z. B. weniger Platz, Kontaktbegrenzung, Zeitdruck', lines: 2 },
]

export const MAX_SECTION_LENGTH = 4000

/** Sections from a file; unknown or empty parts are left out, missing = undefined. */
export function parseSections(value: unknown): DrillSections | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined
  const data = value as Record<string, unknown>
  const result: DrillSections = {}
  for (const { key } of SECTION_FIELDS) {
    const text = data[key]
    if (typeof text === 'string' && text.trim()) result[key] = text.slice(0, MAX_SECTION_LENGTH)
  }
  return hasSections(result) ? result : undefined
}

export function hasSections(sections: DrillSections | undefined): boolean {
  return !!sections && SECTION_FIELDS.some(({ key }) => (sections[key] ?? '').trim() !== '')
}

/** Sections with one part changed; an emptied part is removed. */
export function withSection(sections: DrillSections, key: SectionKey, text: string): DrillSections {
  const next = { ...sections }
  if (text === '') delete next[key]
  else next[key] = text.slice(0, MAX_SECTION_LENGTH)
  return next
}

/** Only the filled parts, for saving (undefined when nothing is filled). */
export function savedSections(sections: DrillSections | undefined): DrillSections | undefined {
  return parseSections(sections)
}

/** Coaching points as a list (one per line, bullet signs at the start removed). */
export function coachingPoints(sections: DrillSections | undefined): string[] {
  return (sections?.coaching ?? '')
    .split('\n')
    .map((line) => line.replace(/^\s*(?:[-–•*·]|\d+[.)])\s*/, '').trim())
    .filter(Boolean)
}

/** All text of the sections, for the search. */
export function sectionsText(sections: DrillSections | undefined): string {
  return SECTION_FIELDS.map(({ key }) => sections?.[key] ?? '').filter(Boolean).join('\n')
}

/** Short note for a library card, e.g. "Ablauf · 3 Coaching-Punkte · Variationen"; empty without sections. */
export function sectionsSummary(sections: DrillSections | undefined): string {
  if (!sections) return ''
  const points = coachingPoints(sections).length
  return [
    sections.organisation?.trim() ? 'Organisation' : '',
    sections.procedure?.trim() ? 'Ablauf' : '',
    points > 0 ? `${points} Coaching-${points === 1 ? 'Punkt' : 'Punkte'}` : '',
    sections.easier?.trim() || sections.harder?.trim() ? 'Variationen' : '',
  ]
    .filter(Boolean)
    .join(' · ')
}
