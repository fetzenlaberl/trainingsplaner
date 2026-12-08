// Quick line-ups for the tactics board: players of one or two teams in a formation, as symbols.

import { fieldSize, PITCH } from '../field/dimensions'
import { toView, viewRect } from '../field/orientation'
import { FORMATIONS, slotPosition, type FormationSlot } from '../teams/formations'
import { fitInPage, pageSize, type BoardPage } from './board'
import { makeSymbol, type BoardElement, type BoardSymbolKey } from './elements'
import { pageField } from './pageGeometry'

export type TeamSize = 11 | 9 | 7 | 5
export const TEAM_SIZES: TeamSize[] = [11, 9, 7, 5]

/** Formations offered per team size (11: the systems of the team line-up). */
export const LINEUP_FORMATIONS: Record<TeamSize, string[]> = {
  11: FORMATIONS.map((f) => f.key),
  9: ['3-3-2', '3-2-3', '4-3-1', '3-4-1'],
  7: ['2-3-1', '3-2-1', '3-1-2', '2-1-2-1'],
  5: ['2-2', '1-2-1', '2-1-1', '3-1'],
}

/** Slots of a formation: the team line-up's systems, or lines spread evenly ("3-3-2"). */
export function formationSlots(key: string): FormationSlot[] {
  const known = FORMATIONS.find((f) => f.key === key)
  if (known) return known.slots
  const lines = key.split('-').map(Number).filter((n) => Number.isInteger(n) && n > 0)
  const slots: FormationSlot[] = [{ position: 'TW', depth: 0.06, width: 0.5 }]
  lines.forEach((count, i) => {
    const depth = lines.length === 1 ? 0.6 : 0.3 + (0.6 * i) / (lines.length - 1)
    for (let j = 0; j < count; j++) slots.push({ position: 'ZM', depth, width: (j + 1) / (count + 1) })
  })
  return slots
}

export interface LineupOptions {
  formation: string
  /** Formation of the opponent (blue), or null for one team only */
  opponent: string | null
}

/** Field (meters, top-left corner) the teams are spread over and how meters map onto the page. */
function placement(page: BoardPage) {
  const field = pageField(page)
  const paper = pageSize(page.orientation)
  if (!field) {
    // Paper: an imaginary full pitch filling the page.
    const fit = fitInPage({ width: PITCH.length, height: PITCH.width }, paper)
    return { origin: { x: 0, y: 0 }, size: { length: PITCH.length, width: PITCH.width }, toPage: (x: number, y: number) => ({ x: fit.x + x * fit.scale, y: fit.y + y * fit.scale }) }
  }
  const { viewport, fit, pitch } = field
  const full = fieldSize(field.fieldType, pitch.area)
  // Part of a pitch shown (half field, penalty area …): spread the teams over what is visible.
  const partial = viewport.width < full.length - 0.5 || viewport.height < full.width - 0.5
  const origin = partial ? { x: viewport.x, y: viewport.y } : { x: 0, y: 0 }
  const size = partial ? { length: viewport.width, width: viewport.height } : full
  const vr = viewRect(viewport, field.orientation)
  const toPage = (x: number, y: number) => {
    const v = toView({ x, y }, field.orientation)
    return { x: fit.x + (v.x - vr.x) * fit.scale, y: fit.y + (v.y - vr.y) * fit.scale }
  }
  return { origin, size, toPage }
}

/** Symbols of the line-up (own team red playing left to right, opponent blue). */
export function lineupElements(page: BoardPage, options: LineupOptions, newId: () => string): BoardElement[] {
  const { origin, size, toPage } = placement(page)
  const out: BoardElement[] = []
  const team = (formation: string, side: 'left' | 'right', player: BoardSymbolKey, keeperColor: string) => {
    formationSlots(formation).forEach((slot) => {
      const m = slotPosition(slot, side, size)
      const p = toPage(origin.x + m.x, origin.y + m.y)
      const keeper = slot.position === 'TW'
      const symbol = makeSymbol(newId(), keeper ? 'keeper' : player, Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, out)
      out.push(keeper ? { ...symbol, color: keeperColor } : symbol)
    })
  }
  team(options.formation, 'left', 'player-red', '#facc15')
  if (options.opponent) team(options.opponent, 'right', 'player-blue', '#16a34a')
  return out
}

/** Player and keeper symbols (replaced by a new line-up). */
export function isPlayerSymbol(e: BoardElement): boolean {
  return e.kind === 'symbol' && (e.symbol === 'keeper' || e.symbol === 'player-red' || e.symbol === 'player-blue' || e.symbol === 'player-yellow')
}
