import type { Orientation } from '../field/orientation'
import { isLightPitch, PITCH_COLORS, resolveMowing, stripeColor, type OwnTurf, type PitchColor, type PitchStyle, type TurfKind } from '../field/pitchStyle'

/** The parts of a pitch style that say how the grass is mown */
export type MowingChoice = Pick<PitchStyle, 'mowing' | 'mowPattern'>

/**
 * Small preview of a pitch design as CSS background: its colors and how it is mown, as seen on
 * screen (in portrait the pitch is turned). Without a chosen mowing it shows the design's own pattern.
 */
export function swatchBackground(color: PitchColor, mowing: MowingChoice, orientation: Orientation): string {
  const { kind, count } = resolveMowing({ color, mowing: mowing.mowing, mowPattern: mowing.mowPattern })
  return patternBackground({ kind, fine: count > 9, base: PITCH_COLORS[color].base, stripe: stripeColor(color), pale: isLightPitch(color) }, orientation)
}

/** Small preview of an own turf */
export function turfBackground(turf: OwnTurf, orientation: Orientation): string {
  return patternBackground({ kind: turf.pattern, fine: turf.band < 9, base: turf.dark, stripe: turf.light, pale: false }, orientation)
}

interface Pattern {
  kind: TurfKind
  /** Small check cells */
  fine: boolean
  base: string
  stripe: string
  /** White or paper: a second mowing pass has to be darker to be seen */
  pale: boolean
}

function patternBackground({ kind, fine, base, stripe, pale }: Pattern, orientation: Orientation): string {
  const landscape = orientation === 'landscape'
  const stripes = (angle: number, size = 5) => `repeating-linear-gradient(${angle}deg, ${base} 0 ${size}px, ${stripe} ${size}px ${size * 2}px)`
  const check = (size: number) => `repeating-conic-gradient(${base} 0 25%, ${stripe} 0 50%) 0 0 / ${size}px ${size}px`
  // Second mowing pass over the first one, or over the plain color
  const shade = pale ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.13)'
  const veil = (angle: number, size: number) => `repeating-linear-gradient(${angle}deg, ${shade} 0 ${size}px, transparent ${size}px ${size * 2}px)`
  switch (kind) {
    case 'none':
      return base
    case 'across':
      return stripes(landscape ? 90 : 0)
    case 'along':
      return stripes(landscape ? 0 : 90)
    case 'check':
      return check(fine ? 9 : 14)
    case 'diagonal':
      return stripes(landscape ? 135 : 45)
    case 'diamond': {
      const angle = landscape ? 145 : 125
      return `${veil(angle, 5)}, ${veil(180 - angle, 5)}, ${base}`
    }
    case 'circles':
      return `repeating-radial-gradient(circle, ${stripe} 0 4px, ${base} 4px 8px)`
    case 'checkCircle':
      return `radial-gradient(circle, ${stripe} 0 3px, ${base} 3px 6px, ${stripe} 6px 9px, ${base} 9px 12px, transparent 12px), ${check(9)}`
    case 'boxCheck': {
      const box = (place: string) => `${veil(landscape ? 0 : 90, 2)} ${place} / ${landscape ? '22% 60%' : '60% 22%'} no-repeat`
      return `${box(landscape ? 'left center' : 'center top')}, ${box(landscape ? 'right center' : 'center bottom')}, ${stripes(landscape ? 90 : 0)}`
    }
    case 'painted':
      // A few cells painted by hand
      return `linear-gradient(${stripe}, ${stripe}) 30% 25% / 8px 8px no-repeat, linear-gradient(${stripe}, ${stripe}) 50% 75% / 16px 8px no-repeat, linear-gradient(${stripe}, ${stripe}) 72% 25% / 8px 8px no-repeat, ${base}`
  }
}
