// What stands next to a team's name in the tip game: the own simple crest (default) or a ball.
// All balls are drawn by the app itself (BallBadge.tsx) after the typical look of their time –
// no real product, logo or brand.

/** Ball looks through the eras ('mix' = every team its own one) */
export const BALL_ERAS = [
  { key: 'ball1900', name: 'Schnürball (um 1900)' },
  { key: 'ball1930', name: 'Lederball (1930er)' },
  { key: 'ball1950', name: 'Heller Lederball (1950er)' },
  { key: 'ball1970', name: 'Schwarz-weiß (1970er)' },
  { key: 'ball1990', name: 'Vereinsfarbe (1990er)' },
  { key: 'ballModern', name: 'Modern (heute)' },
] as const

export type BallEra = (typeof BALL_ERAS)[number]['key']
export type BadgeStyle = 'crest' | BallEra | 'ballMix'

export const BADGE_STYLES: { key: BadgeStyle; name: string }[] = [
  { key: 'crest', name: 'Wappen (Kürzel in Vereinsfarbe)' },
  ...BALL_ERAS,
  { key: 'ballMix', name: 'Bälle aus allen Epochen gemischt' },
]

const KEYS = new Set<string>(BADGE_STYLES.map((s) => s.key))

/** Only known styles, 'crest' (the default) is left out of the data. */
export function badgeStyleFromData(v: unknown): Exclude<BadgeStyle, 'crest'> | undefined {
  return typeof v === 'string' && KEYS.has(v) && v !== 'crest' ? (v as Exclude<BadgeStyle, 'crest'>) : undefined
}

/** The ball a team gets: the chosen era, with 'ballMix' always the same one for the same team. */
export function ballEraOf(style: BadgeStyle, teamKey: string): BallEra | null {
  if (style === 'crest') return null
  if (style !== 'ballMix') return style
  let h = 0
  for (const ch of teamKey) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return BALL_ERAS[h % BALL_ERAS.length].key
}

/** Choices for the number of matches per tip round taken from "Spiele der Woche" */
export const PICK_CHOICES = [10, 12, 15] as const
export type PickChoice = (typeof PICK_CHOICES)[number]
export const DEFAULT_PICK: PickChoice = 10

/** 12 or 15 are kept, everything else is the default 10 (left out of the data). */
export function maxPickFromData(v: unknown): 12 | 15 | undefined {
  return v === 12 || v === 15 ? v : undefined
}
