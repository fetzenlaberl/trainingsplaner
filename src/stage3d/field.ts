// Size, visible part and goals of the field in the 3D figure view (no three.js, tested).

import { fieldSize, type FieldType } from '../field/dimensions'
import type { PitchStyle } from '../field/pitchStyle'
import type { GoalInfo } from './motion'

export interface FieldLayout {
  /** Length and width of the marked field (meters) */
  L: number
  W: number
  /** Field point that is the middle of the 3D world (x along the length, y across) */
  ox: number
  oy: number
  /** Only one half is shown (half: left half, halfRight: right half) */
  halfOnly: boolean
  /** Goals of the field itself (goal items come on top) */
  goals: (GoalInfo & { h: number })[]
}

export function fieldLayout(fieldType: FieldType, pitch: Pick<PitchStyle, 'area'> | undefined): FieldLayout {
  // same size as the flat field (an empty field without own size is as big as the big pitch)
  const { length: L, width: W } = fieldSize(fieldType, pitch?.area)
  const halfOnly = fieldType === 'half' || fieldType === 'halfRight'
  const ox = fieldType === 'half' ? L / 4 : fieldType === 'halfRight' ? (L * 3) / 4 : L / 2
  const goals: FieldLayout['goals'] = []
  if (fieldType !== 'empty') {
    const big = L === 105
    const w = big ? 7.32 : L >= 50 ? 5 : 3
    const h = big ? 2.44 : 2
    const depth = big ? 2 : 1.2
    if (fieldType !== 'halfRight') goals.push({ x: 0, y: W / 2, dir: [1, 0], w, h, depth })
    if (fieldType !== 'half') goals.push({ x: L, y: W / 2, dir: [-1, 0], w, h, depth })
  }
  return { L, W, ox, oy: W / 2, halfOnly, goals }
}
