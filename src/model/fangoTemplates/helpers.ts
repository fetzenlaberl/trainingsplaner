// Shared helpers for the Fango drawings. One file per group in this folder.

import { PITCH } from '../../field/dimensions'
import type { PitchStyle } from '../../field/pitchStyle'
import {
  areaDrill as plainAreaDrill,
  type DrillOptions,
  pitchDrill,
  player,
  type Pt,
  pts,
  RED,
  WHITE,
  YELLOW,
} from '../extraTemplates'
import { addItem, addLine, addOutline, type Builder } from '../fieldTemplates'
import type { Drill } from '../types'

/** Striped grass like on the original drawings. */
export const GRASS: Partial<PitchStyle> = { color: 'grass', lineWidth: 'thin' }

export type Pos = [string, number, number]

export const W = PITCH.width
export const SKY_LINE = '#38bdf8'
export const MID_Y = W / 2

export function keeper(b: Builder, [x, y]: Pt, color = YELLOW): void {
  player(b, color, 'TW', [x, y])
}

/** Longer coaching note in a small white box (plain texts wrap after about 13 characters). */
export function note(b: Builder, label: string, [x, y]: Pt): void {
  addItem(b, 'textbox', x, y, { label, color: WHITE, size: b.k, box: b.k >= 1 ? { width: 'wide' } : { width: 'wide', font: 'small' } })
}

export function shot(b: Builder, from: Pt, to: Pt, step: number | null = null): void {
  addLine(b, 'shot', pts([from, to]), { color: WHITE, step })
}

export function dribble(b: Builder, list: Pt[], step: number | null = null): void {
  addLine(b, 'dribble', pts(list), { color: WHITE, step })
}

/** Curved ball flight (e.g. a cross or a free kick) through a middle point. */
export function flight(b: Builder, list: Pt[], color = YELLOW, step: number | null = null): void {
  addLine(b, 'pass', pts(list), { color, pattern: 'dashed', smooth: true, step })
}

export function marker(b: Builder, label: string, [x, y]: Pt, color = RED): void {
  addItem(b, 'marker', x, y, { label, color, size: b.k })
}

export function coach(b: Builder, [x, y]: Pt): void {
  addItem(b, 'coach', x, y, { label: 'TR', size: 1.3 })
}

export const half = (name: string, b: Builder, o: Omit<DrillOptions, 'pitch'>): Drill => pitchDrill(name, 'half', b, { ...o, pitch: GRASS })
export const full = (name: string, b: Builder, o: Omit<DrillOptions, 'pitch'>): Drill => pitchDrill(name, 'full', b, { ...o, pitch: GRASS })

export function corner(name: string, side: 'cornerLeft' | 'cornerRight', b: Builder, o: Omit<DrillOptions, 'pitch'>): Drill {
  const drill = pitchDrill(name, 'full', b, { ...o, pitch: GRASS })
  return { ...drill, fieldType: side, pitch: { ...drill.pitch, orientation: 'landscape' } }
}

/** Training form on an own area, with the white field outline underneath everything else. */
export function areaDrill(
  name: string,
  area: { length: number; width: number },
  b: Builder,
  o: Parameters<typeof plainAreaDrill>[3] & { outline?: boolean },
): Drill {
  if (o.outline !== false) {
    addOutline(b, area)
    b.zones.unshift(b.zones.pop()!)
  }
  return plainAreaDrill(name, area, b, o)
}

/** Numbered pass, run, dribble or shot (the number shows the order of the actions). */
export function numbered(
  b: Builder,
  type: 'pass' | 'run' | 'dribble' | 'shot',
  list: Pt[],
  step: number | null,
  color = type === 'pass' ? YELLOW : WHITE,
  pattern: 'solid' | 'dashed' = type === 'run' ? 'dashed' : 'solid',
): void {
  addLine(b, type, pts(list), { color, step, pattern })
}

/**
 * Turns one drawing per scene into a scene sequence. The builders must add their items in the
 * same order, so every item keeps its id and the animation moves it from scene to scene.
 */
export function withScenes(drill: Drill, scenes: { b: Builder; caption: string }[]): Drill {
  return {
    ...drill,
    scenes: scenes.map(({ b, caption }) => ({ ...drill.scenes[0], items: b.items, lines: b.lines, zones: b.zones, caption })),
  }
}
