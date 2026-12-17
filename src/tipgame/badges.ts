// What stands next to a team's name in the tip game: the own simple crest (default), one of the
// Fetzenlaberl logos in the team colour, or a ball.
// All balls are drawn by the app itself (BallBadge.tsx) after the typical look of their time –
// no real product, logo or brand.

/** Ball looks through the eras ('mix' = every team its own one) */
export const BALL_ERAS = [
  { key: 'ballRag', name: 'Fetzenlaberl (Stoffball)' },
  { key: 'ball1900', name: 'Schnürball (um 1900)' },
  { key: 'ball1930', name: 'Lederball (1930er)' },
  { key: 'ball1950', name: 'Heller Lederball (1950er)' },
  { key: 'ball1970', name: 'Schwarz-weiß (1970er)' },
  { key: 'ball1990', name: 'Vereinsfarbe (1990er)' },
  { key: 'ballModern', name: 'Modern (heute)' },
  { key: 'ballWinter', name: 'Winterball (orange)' },
  { key: 'ballNight', name: 'Schwarz mit Vereinsfarbe' },
  { key: 'ballGold', name: 'Goldener Ball' },
] as const

export type BallEra = (typeof BALL_ERAS)[number]['key']

/** Fango's own Fetzenlaberl logos (src/assets/tipgame), coloured in the team colour or one tint */
export const LOGOS = [
  { key: 'logo01', name: 'Fetzenlaberl Wappen' },
  { key: 'logo02', name: 'Fetzenlaberl Kreis' },
  { key: 'logo08', name: 'Fetzenlaberl Sterne' },
  { key: 'logo15', name: 'Fetzenlaberl 1935' },
  { key: 'logo04', name: 'Fetzenlaberl Mannschaft' },
  { key: 'logo14', name: 'Fetzenlaberl Mannschaft 1935' },
] as const

export type LogoKey = (typeof LOGOS)[number]['key']
export type BadgeStyle = 'crest' | BallEra | 'ballMix' | LogoKey

export const BADGE_STYLES: { key: BadgeStyle; name: string }[] = [
  { key: 'crest', name: 'Wappen (Kürzel in Vereinsfarbe)' },
  ...LOGOS,
  ...BALL_ERAS,
  { key: 'ballMix', name: 'Bälle aus allen Epochen gemischt' },
]

export const isLogo = (style: BadgeStyle): style is LogoKey => style.startsWith('logo')

/** Own colour for all badges (#rrggbb), else each team's colour */
export function tintFromData(v: unknown): string | undefined {
  return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : undefined
}

const KEYS = new Set<string>(BADGE_STYLES.map((s) => s.key))

/** Only known styles, 'crest' (the default) is left out of the data. */
export function badgeStyleFromData(v: unknown): Exclude<BadgeStyle, 'crest'> | undefined {
  return typeof v === 'string' && KEYS.has(v) && v !== 'crest' ? (v as Exclude<BadgeStyle, 'crest'>) : undefined
}

/** The ball a team gets: the chosen era, with 'ballMix' always the same one for the same team. */
export function ballEraOf(style: BadgeStyle, teamKey: string): BallEra | null {
  if (style === 'crest' || isLogo(style)) return null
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
