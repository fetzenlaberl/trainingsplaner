// Lean in the 3D view ("⟋ Neigen"): standing signs and objects lean backwards, 90° lies flat on
// the ground. Drawn by squeezing the upright drawing to its length on the tilted ground
// (`leanFactor` in src/perspective/upright.ts); the flat 2D view does not change.

import type { Item, ItemType } from '../model/types'
import { isLyingDisc, isStanding, STANDING_TYPES } from '../perspective/upright'

/** Round things look the same from every side, so they do not lean. */
const ROUND: readonly ItemType[] = ['ball', 'medicineBall']

/** Types that can lean: signs (text, text box, crest) and every other standing object except balls. */
export const TILT_TYPES: readonly ItemType[] = STANDING_TYPES.filter((t) => !ROUND.includes(t))

/** Stands in 3D and is of a type that can lean (texts on the grass already lie flat). */
export function canTilt(item: Pick<Item, 'type'> & { textFlat?: boolean; flat?: boolean }): boolean {
  return TILT_TYPES.includes(item.type) && isStanding(item)
}

/** Types with a name tag or number that can lean on their own. */
export const LABEL_TILT_TYPES: readonly ItemType[] = ['player', 'figure', 'coach', 'referee', 'assistant', 'refereeFigure', 'assistantFigure']

/** Name and number of this item can lean in 3D. */
export function canLabelTilt(item: Pick<Item, 'type'> & { flat?: boolean }): boolean {
  // A disc lying on the grass has its number lying with it.
  return LABEL_TILT_TYPES.includes(item.type) && !isLyingDisc({ type: item.type, flat: item.flat })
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
