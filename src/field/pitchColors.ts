import type { SurfaceTexture } from './surfaceTextures'
import type { Lighting, Mowing, PitchColor, PitchStyle } from './pitchStyle'
import type { MowPattern } from './mowPatterns'

/* Color schemes of the pitch designs and how colors are drawn on them (re-exported by pitchStyle.ts). */

interface ColorScheme {
  label: string
  base: string
  /** Mowing stripes, or null for a plain surface */
  stripe: string | null
  /** How the stripes are mown (default: wide stripes) */
  pattern?: 'stripes' | 'fineStripes' | 'alongStripes' | 'check'
  /** Number of mowing stripes over the pitch length, when it differs from the usual 14 */
  stripeCount?: number
  /** Number of lengthwise stripes over the pitch width, when it differs from the usual 9 */
  alongCount?: number
  /**
   * Check pattern with darker rows (like a mown pitch seen from above): the colors of the two
   * check cells in the darker rows, [base cell, stripe cell].
   */
  darkRows?: [string, string]
  /** Texture drawn on top (grass blades, planks, grain …) */
  texture?: SurfaceTexture
  /** Soft floodlight: lighter in the middle, darker at the edges */
  lighting?: boolean
  /** 3D view with depth: haze and slight blur towards the back, darker corners (WebGL only) */
  depth?: boolean
  line: string
  grid: string
  goalFill: string
}

/** Stadium turf: 18 bands across as on UEFA pitches (see turfImage.ts), 11 along, so one runs through the middle of the goal. */
const STADIUM_BANDS = { stripeCount: 18, alongCount: 11 } as const

export const PITCH_COLORS: Record<PitchColor, ColorScheme> = {
  grass: {
    label: 'Rasengrün',
    base: '#2f7d32',
    stripe: '#388e3c',
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  grassFine: {
    label: 'Rasen fein gemäht',
    base: '#2b7631',
    stripe: '#33833a',
    pattern: 'fineStripes',
    texture: 'grass',
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  darkKaro: {
    label: 'Dunkles Karo (Arena)',
    // Dark slate plaid like on a night-time tactics board: big cells, every second row a bit darker.
    base: '#262b36',
    stripe: '#303644',
    pattern: 'check',
    darkRows: ['#222732', '#2a303c'],
    lighting: true,
    line: '#e8ecf4',
    grid: 'rgba(255,255,255,0.5)',
    goalFill: 'rgba(255,255,255,0.18)',
  },
  grassKaro: {
    label: 'Rasen Karo groß hell',
    // Measured from the reference picture: cells 11.5 × 10.2 m, every second row darker.
    base: '#7baf54',
    stripe: '#8abe6a',
    pattern: 'check',
    darkRows: ['#73a646', '#7caf54'],
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  grassLightFlat: {
    label: 'Rasen hell, ohne Streifen',
    base: '#8abe6a',
    stripe: null,
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  grassLightStripes: {
    label: 'Rasen hell mit breiten Streifen',
    base: '#8abe6a',
    stripe: '#77b65e',
    stripeCount: 10,
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  grassDarkStripes: {
    label: 'Rasen dunkelgrün Streifen (12)',
    // Measured from the reference picture: 12 stripes over the pitch length.
    base: '#198223',
    stripe: '#1e8a25',
    stripeCount: 12,
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  grassCheck: {
    label: 'Rasen Karo-Muster',
    base: '#2d7a32',
    stripe: '#368a3c',
    pattern: 'check',
    texture: 'grass',
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  grassPro: {
    label: 'Stadion-Rasen',
    base: '#2a7430',
    stripe: '#35873b',
    ...STADIUM_BANDS,
    texture: 'grassPro',
    lighting: true,
    depth: true,
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  grassProAlong: {
    label: 'Stadion-Rasen Längsstreifen',
    base: '#2a7430',
    stripe: '#35873b',
    pattern: 'alongStripes',
    ...STADIUM_BANDS,
    texture: 'grassPro',
    lighting: true,
    depth: true,
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  grassProCheck: {
    label: 'Stadion-Rasen Karo',
    base: '#2a7430',
    stripe: '#35873b',
    pattern: 'check',
    ...STADIUM_BANDS,
    texture: 'grassPro',
    lighting: true,
    depth: true,
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  grassProPlain: {
    label: 'Stadion-Rasen ohne Streifen',
    base: '#2d7a33',
    stripe: null,
    ...STADIUM_BANDS,
    texture: 'grassPro',
    lighting: true,
    depth: true,
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  grassProLight: {
    label: 'Stadion-Rasen hell',
    base: '#3a8c3b',
    stripe: '#469c46',
    ...STADIUM_BANDS,
    texture: 'grassPro',
    lighting: true,
    depth: true,
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  grassProDark: {
    label: 'Stadion-Rasen dunkel',
    base: '#1e5c25',
    stripe: '#266b2d',
    ...STADIUM_BANDS,
    texture: 'grassPro',
    lighting: true,
    depth: true,
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  grassProEmerald: {
    label: 'Stadion-Rasen smaragd',
    base: '#1b6b44',
    stripe: '#237b4f',
    ...STADIUM_BANDS,
    texture: 'grassPro',
    lighting: true,
    depth: true,
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  grassProOlive: {
    label: 'Stadion-Rasen oliv',
    base: '#4b6f2b',
    stripe: '#567c32',
    ...STADIUM_BANDS,
    texture: 'grassPro',
    lighting: true,
    depth: true,
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  grassStadium: {
    label: 'Stadion (Flutlicht)',
    base: '#28702e',
    stripe: '#318037',
    ...STADIUM_BANDS,
    texture: 'grassPro',
    lighting: true,
    depth: true,
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  grassPlain: {
    label: 'Rasengrün ohne Streifen',
    base: '#34843a',
    stripe: null,
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  darkGreen: {
    label: 'Dunkelgrün',
    base: '#1d5524',
    stripe: '#22612a',
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.55)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  darkGreenPlain: {
    label: 'Dunkelgrün ohne Streifen',
    base: '#1d5524',
    stripe: null,
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  firGreen: {
    label: 'Tannengrün',
    base: '#173f26',
    stripe: null,
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  forestGreen: {
    label: 'Waldgrün',
    base: '#256b30',
    stripe: null,
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  mossGreen: {
    label: 'Moosgrün',
    base: '#4d6b2c',
    stripe: null,
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  oliveGreen: {
    label: 'Olivgrün',
    base: '#636b2f',
    stripe: null,
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  emeraldGreen: {
    label: 'Smaragdgrün',
    base: '#0f7a55',
    stripe: null,
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  mintGreen: {
    label: 'Mintgrün',
    base: '#4fb488',
    stripe: null,
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  lightGreen: {
    label: 'Hellgrün',
    base: '#4caf50',
    stripe: '#58b95c',
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.7)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  blue: {
    label: 'Blau',
    base: '#1f5aa6',
    stripe: '#2564b3',
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  grey: {
    label: 'Grau',
    base: '#5b6470',
    stripe: null,
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.55)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  black: {
    label: 'Schwarz',
    base: '#111214',
    stripe: '#1a1c1f',
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.5)',
    goalFill: 'rgba(255,255,255,0.2)',
  },
  anthracite: {
    label: 'Anthrazit',
    base: '#30353c',
    stripe: '#373d45',
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.55)',
    goalFill: 'rgba(255,255,255,0.22)',
  },
  navy: {
    label: 'Dunkelblau',
    base: '#152a4d',
    stripe: '#1a3360',
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.55)',
    goalFill: 'rgba(255,255,255,0.22)',
  },
  purple: {
    label: 'Violett',
    base: '#47286f',
    stripe: '#51307e',
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.55)',
    goalFill: 'rgba(255,255,255,0.22)',
  },
  tartan: {
    label: 'Rot (Tartan)',
    base: '#a23b2f',
    stripe: null,
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.6)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  sand: {
    label: 'Sand',
    base: '#cdb27e',
    stripe: '#d4ba88',
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.75)',
    goalFill: 'rgba(255,255,255,0.3)',
  },
  redClay: {
    label: 'Rote Erde (Tenne)',
    base: '#a4502f',
    stripe: null,
    texture: 'clay',
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.65)',
    goalFill: 'rgba(255,255,255,0.25)',
  },
  wood: {
    label: 'Holz (Hallenboden)',
    base: '#c99a5e',
    stripe: null,
    texture: 'wood',
    line: '#1e293b',
    grid: 'rgba(30,41,59,0.5)',
    goalFill: 'rgba(30,41,59,0.1)',
  },
  asphalt: {
    label: 'Asphalt',
    base: '#404347',
    stripe: null,
    texture: 'asphalt',
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.55)',
    goalFill: 'rgba(255,255,255,0.22)',
  },
  concrete: {
    label: 'Beton',
    base: '#9b9d9a',
    stripe: null,
    texture: 'concrete',
    line: '#ffffff',
    grid: 'rgba(255,255,255,0.75)',
    goalFill: 'rgba(255,255,255,0.3)',
  },
  paperBeige: {
    label: 'Papier beige',
    base: '#e6d5b3',
    stripe: null,
    texture: 'paper',
    line: '#3b3429',
    grid: 'rgba(59,52,41,0.45)',
    goalFill: 'rgba(59,52,41,0.08)',
  },
  paperVintage: {
    label: 'Papier Vintage',
    base: '#d9bf90',
    stripe: null,
    texture: 'paperVintage',
    line: '#3b3429',
    grid: 'rgba(59,52,41,0.45)',
    goalFill: 'rgba(59,52,41,0.08)',
  },
  paperGrid: {
    label: 'Papier kariert',
    base: '#efe3c4',
    stripe: null,
    texture: 'paperGrid',
    line: '#3b3429',
    grid: 'rgba(59,52,41,0.45)',
    goalFill: 'rgba(59,52,41,0.08)',
  },
  paperRuled: {
    label: 'Papier liniert',
    base: '#ecd9a8',
    stripe: null,
    texture: 'paperRuled',
    line: '#3b3429',
    grid: 'rgba(59,52,41,0.45)',
    goalFill: 'rgba(59,52,41,0.08)',
  },
  paperNews: {
    label: 'Papier Zeitung (schmutzig weiß)',
    base: '#e9e4d6',
    stripe: null,
    texture: 'paperNews',
    line: '#3b3429',
    grid: 'rgba(59,52,41,0.45)',
    goalFill: 'rgba(59,52,41,0.08)',
  },
  white: {
    label: 'Weiß (druckfreundlich)',
    base: '#ffffff',
    stripe: null,
    line: '#374151',
    grid: 'rgba(55,65,81,0.45)',
    goalFill: 'rgba(55,65,81,0.08)',
  },
}

export const PITCH_COLOR_ORDER: PitchColor[] = [
  'grass',
  'grassPro',
  'grassProAlong',
  'grassProCheck',
  'grassProPlain',
  'grassProLight',
  'grassProDark',
  'grassProEmerald',
  'grassProOlive',
  'grassFine',
  'grassCheck',
  'grassKaro',
  'darkKaro',
  'grassLightFlat',
  'grassLightStripes',
  'grassDarkStripes',
  'grassStadium',
  'grassPlain',
  'darkGreen',
  'darkGreenPlain',
  'firGreen',
  'forestGreen',
  'mossGreen',
  'oliveGreen',
  'emeraldGreen',
  'mintGreen',
  'lightGreen',
  'blue',
  'navy',
  'purple',
  'tartan',
  'sand',
  'redClay',
  'wood',
  'asphalt',
  'concrete',
  'paperBeige',
  'paperVintage',
  'paperGrid',
  'paperRuled',
  'paperNews',
  'grey',
  'anthracite',
  'black',
  'white',
]

export type MowKind = 'across' | 'along' | 'check' | 'none' | Exclude<MowPattern, 'checkFine'>

/**
 * Resolved mowing: stripe direction and how many stripes over the pitch length (across) or width (along);
 * for the check the number of cells over the length. Special patterns have no count (0).
 */
export function resolveMowing(style: Pick<PitchStyle, 'color' | 'mowing' | 'mowPattern'>): { kind: MowKind; count: number } {
  if (style.mowPattern === 'checkFine') return { kind: 'check', count: FINE_CHECK_COUNT }
  if (style.mowPattern) return { kind: style.mowPattern, count: 0 }
  const scheme = PITCH_COLORS[style.color]
  const mowing: Mowing =
    style.mowing ??
    (scheme.stripe === null
      ? 'none'
      : scheme.pattern === 'fineStripes'
        ? 'acrossNarrow'
        : scheme.pattern === 'alongStripes'
          ? 'along'
          : scheme.pattern === 'check'
          ? 'check'
          : 'across')
  switch (mowing) {
    case 'acrossNarrow':
      return { kind: 'across', count: 28 }
    case 'across':
      return { kind: 'across', count: scheme.stripeCount ?? 14 }
    case 'acrossWide':
      return { kind: 'across', count: 8 }
    case 'alongNarrow':
      return { kind: 'along', count: 17 }
    case 'along':
      return { kind: 'along', count: scheme.alongCount ?? 9 }
    case 'alongWide':
      return { kind: 'along', count: 5 }
    case 'check':
      return { kind: 'check', count: 9 }
    case 'none':
      return { kind: 'none', count: 0 }
  }
}

/** The design shows depth in the 3D view (haze, blur and darker corners). */
export function hasDepth(style: PitchStyle): boolean {
  return PITCH_COLORS[style.color].depth === true
}

export function resolveLighting(style: PitchStyle): Lighting {
  return style.lighting ?? (PITCH_COLORS[style.color].lighting ? 'soft' : 'none')
}

/** Stripe color; designs without stripes get a slightly lighter shade of their base color. */
export function stripeColor(color: PitchColor): string {
  const scheme = PITCH_COLORS[color]
  if (scheme.stripe) return scheme.stripe
  const n = Number.parseInt(scheme.base.slice(1), 16)
  const channel = (shift: number) => {
    const v = (n >> shift) & 255
    // White surfaces get a faint grey shade, all others a lighter one.
    return Math.round(v > 240 ? v - 10 : v + (255 - v) * 0.08)
  }
  return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`
}

/** White elements would disappear on a white pitch; they are drawn in this color there. */
export const ON_WHITE_PITCH_COLOR = '#1f2937'

/** White and paper designs: light surfaces where white elements would disappear. */
export function isLightPitch(color: PitchColor): boolean {
  return color === 'white' || color.startsWith('paper')
}

/** Color to draw a user-chosen color with on the given pitch. */
export function displayColor(color: string, pitchColor: PitchColor): string {
  return isLightPitch(pitchColor) && color.toLowerCase() === '#ffffff' ? ON_WHITE_PITCH_COLOR : color
}

/**
 * Cell of the check pattern in meters: as on a mown pitch (11.5 m along the length, 10.2 m across),
 * measured from a reference picture. The field is divided into whole cells of about this size, so
 * the pattern starts at the touch and goal lines.
 */
export const CHECK_CELL = { length: 11.5, width: 10.2 }
/** Pattern "Karo fein" */
const FINE_CHECK_COUNT = 17
export const FINE_CHECK_CELL = { length: 6.2, width: 6.2 }

/** Cell size for the count of a resolved check pattern */
export function checkCell(count: number): { length: number; width: number } {
  return count === FINE_CHECK_COUNT ? FINE_CHECK_CELL : CHECK_CELL
}

/** The two colors of the darker rows of a check pattern, or null when all rows look the same. */
export function checkDarkRows(color: PitchColor): [string, string] | null {
  return PITCH_COLORS[color].darkRows ?? null
}
