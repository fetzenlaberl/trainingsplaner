// Which turf the 3D figure view shows (no three.js, tested): the pitch design of the drill, or
// the own choice of the view.

import { CHECK_CELL, checkCell, FINE_CHECK_CELL, PITCH_COLORS, resolveMowing } from '../field/pitchColors'
import { patternGeometry, type PatternGeometry } from '../field/mowPatterns'
import { PITCH } from '../field/dimensions'
import { DEFAULT_PITCH_STYLE, type OwnTurf, type PitchStyle } from '../field/pitchStyle'
import { UEFA_BANDS } from '../field/turfImage'

/** 'drill': as the drill draws it; 'classic': the natural turf; 'stadium': dense, freshly mown stadium turf */
export type TurfChoice = 'drill' | 'classic' | 'stadium'
/** Mowing pattern of the 3D view; 'drill': as the drill draws it */
export type TurfPattern = 'drill' | 'across' | 'along' | 'check' | 'none'

export interface Turf {
  stadium: boolean
  /** 0 = stripes across, 1 = stripes along, 2 = check, 3 = none, 4 = the usual fine stripes of the natural turf, 5 = diagonal, 6 = diamonds, 7 = circles, 8 = check with rings, 9 = stripes across with a check in the boxes */
  kind: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9
  /** Size of a stripe or check cell in meters (along, across) */
  cell: [number, number]
  /** Center, bands, rings and boxes of the special patterns (5–9) */
  geometry: PatternGeometry
  /** Colors of the lighter and darker mown grass */
  light: string
  dark: string
}

const KINDS = { across: 0, along: 1, check: 2, none: 3, diagonal: 5, diamond: 6, circles: 7, checkCircle: 8, boxCheck: 9 } as const
type Tone = { light: string; dark: string }
/** Stadium turf: one natural green, plus the four tinted stadium designs of the flat pitch */
const STADIUM: Tone = { light: '#5b9236', dark: '#2c6322' }
const STADIUM_TINTS: Partial<Record<PitchStyle['color'], Tone>> = {
  grassProLight: { light: '#76ad48', dark: '#47842f' },
  grassProDark: { light: '#437a2c', dark: '#1f4d1b' },
  grassProEmerald: { light: '#439361', dark: '#1f6341' },
  grassProOlive: { light: '#7f9038', dark: '#525f22' },
}
/** The natural turf of the 3D view, by the color of the drill (as before) */
function classicTone(color: string): Tone {
  if (/dark|fir|forest/i.test(color)) return { light: '#3f7034', dark: '#35622c' }
  if (/light|mint/i.test(color)) return { light: '#7ba64a', dark: '#6b973f' }
  if (/emerald/i.test(color)) return { light: '#3b7a45', dark: '#39773f' }
  return { light: '#5c8a3c', dark: '#4d7a33' }
}

/** Own turf of the turf editor: its colors and pattern; a painted pattern is not shown here (plain grass). */
function ownTurf(turf: OwnTurf, size: { length: number; width: number }, pattern: TurfPattern): Turf {
  const name = pattern !== 'drill' ? pattern : turf.pattern === 'painted' ? 'none' : turf.pattern
  const fit = (total: number, step: number) => total / Math.max(2, Math.round(total / step))
  const band = turf.uefa && size.length === PITCH.length ? PITCH.length / UEFA_BANDS : turf.band
  const shade = (t: number) => mixHex(turf.dark, turf.light, 0.5 + (t - 0.5) * turf.contrast)
  return {
    stadium: turf.blades > 0,
    kind: KINDS[name],
    cell: [fit(size.length, band), fit(size.width, band)],
    geometry: patternGeometry(size, turf),
    light: shade(1),
    dark: shade(0),
  }
}

function mixHex(a: string, b: string, t: number): string {
  const channel = (hex: string, i: number) => Number.parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)
  return `#${[0, 1, 2].map((i) => Math.min(255, Math.max(0, Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * t))).toString(16).padStart(2, '0')).join('')}`
}

export function resolveTurf(pitch: PitchStyle | undefined, size: { length: number; width: number }, choice: TurfChoice, pattern: TurfPattern): Turf {
  const style = pitch ?? DEFAULT_PITCH_STYLE
  if (style.turf && choice === 'drill') return ownTurf(style.turf, size, pattern)
  // Plain designs say nothing about mowing: stadium turf chosen for them gets the usual stripes across.
  const stadiumDesign = style.color.startsWith('grassPro') || style.color === 'grassStadium'
  const unmown = style.mowing === undefined && style.mowPattern === undefined && PITCH_COLORS[style.color].stripe === null && !stadiumDesign
  const own = unmown ? { kind: 'across' as const, count: 14 } : resolveMowing(style)
  const name = pattern === 'drill' ? own.kind : pattern
  // Counts of the design hold for the big pitch; small fields get stripes of the same width.
  const count = name === own.kind && own.count > 0 ? own.count : name === 'along' ? 9 : name === 'boxCheck' ? 18 : 14
  const step = name === 'along' ? PITCH.width / count : PITCH.length / count
  const fit = (total: number, s: number) => total / Math.max(2, Math.round(total / s))
  const check = name === 'checkCircle' ? FINE_CHECK_CELL : name === 'check' ? (own.kind === 'check' && pattern === 'drill' ? checkCell(own.count) : CHECK_CELL) : null
  const cell: [number, number] = check ? [fit(size.length, check.length), fit(size.width, check.width)] : [fit(size.length, step), fit(size.width, step)]
  const stadium = choice === 'stadium' || (choice === 'drill' && stadiumDesign)
  // A drill that never chose a mowing pattern (plain or usual stripes) keeps the look the 3D view always had.
  const scheme = PITCH_COLORS[style.color]
  const usual = !stadium && pattern === 'drill' && style.mowing === undefined && style.mowPattern === undefined && (unmown || (own.kind === 'across' && scheme.stripeCount === undefined && scheme.pattern !== 'fineStripes'))
  const kind = usual ? 4 : KINDS[name]
  const colors = stadium ? ((choice === 'drill' ? STADIUM_TINTS[style.color] : undefined) ?? STADIUM) : classicTone(style.color)
  return { stadium, kind, cell, geometry: patternGeometry(size), ...colors }
}
