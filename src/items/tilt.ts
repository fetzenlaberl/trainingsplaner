// Lean in the 3D view ("⟋ Neigen"): standing signs and objects lean backwards, 90° lies flat on
// the ground. Drawn by squeezing the upright drawing to its length on the tilted ground
// (`leanFactor` in src/perspective/upright.ts); the flat 2D view does not change.

import type { Item, ItemType } from '../model/types'
import { isStanding } from '../perspective/upright'

/** Types that can lean: signs (text, text box, crest). */
export const TILT_TYPES: readonly ItemType[] = ['text', 'textbox', 'crest']

/** Stands in 3D and is of a type that can lean (texts on the grass already lie flat). */
export function canTilt(item: Pick<Item, 'type'> & { textFlat?: boolean; flat?: boolean }): boolean {
  return TILT_TYPES.includes(item.type) && isStanding(item)
}

/** Types with a name tag or number that can lean on their own. */
export const LABEL_TILT_TYPES: readonly ItemType[] = ['player', 'figure', 'coach', 'referee', 'assistant', 'refereeFigure', 'assistantFigure']

/** Name and number of this item can lean in 3D. */
export function canLabelTilt(item: Pick<Item, 'type'>): boolean {
  return LABEL_TILT_TYPES.includes(item.type)
}

/** Quick choices of the "⟋ Neigen" panel. */
export const TILT_PRESETS: { value: number; name: string }[] = [
  { value: 0, name: 'Aufrecht' },
  { value: 30, name: 'Leicht' },
  { value: 60, name: 'Stark' },
  { value: 90, name: 'Flach' },
]

export function tiltText(tilt: number | undefined): string {
  return !tilt ? 'aufrecht' : tilt >= 90 ? 'flach' : `${tilt}°`
}
