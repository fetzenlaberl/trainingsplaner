// Size, visible part and goals of the field in the 3D figure view (no three.js, tested).

import type { FieldType } from '../field/dimensions'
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

const SIZES: Partial<Record<FieldType, [number, number]>> = {
  futsal: [40, 20],
  hall: [40, 20],
  corridor: [50, 25],
  quarter: [52, 34],
}

export function fieldLayout(fieldType: FieldType, pitch: Pick<PitchStyle, 'area'> | undefined): FieldLayout {
  let L = 105, W = 68
  if (fieldType === 'empty') {
    const a = pitch?.area
    L = a && +a.length > 0 ? +a.length : 40
    W = a && +a.width > 0 ? +a.width : 30
  } else {
    const s = SIZES[fieldType]
    if (s) [L, W] = s
  }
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
