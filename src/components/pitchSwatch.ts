import type { Orientation } from '../field/orientation'
import { PITCH_COLORS, resolveMowing, stripeColor, type Mowing, type PitchColor } from '../field/pitchStyle'

/**
 * Small preview of a pitch design as CSS background: its colors and how it is mown, as seen on
 * screen (in portrait the pitch is turned). Without `mowing` it shows the design's own pattern.
 */
export function swatchBackground(color: PitchColor, mowing: Mowing | undefined, orientation: Orientation): string {
  const { base } = PITCH_COLORS[color]
  const { kind } = resolveMowing({ color, mowing, grid: 'none', orientation })
  if (kind === 'none') return base
  const stripe = stripeColor(color)
  if (kind === 'check') return `repeating-conic-gradient(${base} 0 25%, ${stripe} 0 50%) 0 0 / 14px 14px`
  const vertical = (kind === 'across') === (orientation === 'landscape')
  return `repeating-linear-gradient(${vertical ? 90 : 0}deg, ${base} 0 5px, ${stripe} 5px 10px)`
}
