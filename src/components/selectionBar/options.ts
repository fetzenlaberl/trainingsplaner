import { NEON_COLORS } from '../../lines/styles'
import { GRAY_COLORS, PLAYER_COLORS } from '../../items/palette'
import { BORDER_COLORS } from '../../items/textBoxStyle'
import type { GoalView, Item, PlayerShape, PoleLean, SymbolStyle } from '../../model/types'

export { SYMBOL_TYPES } from '../../items/palette'

/** Coaches and match officials carry a short name (TR, SR, SA …) instead of a number. */
export const SHORT_NAME_TYPES: Item['type'][] = ['coach', 'referee', 'assistant', 'refereeFigure', 'assistantFigure']

export const SYMBOL_STYLES: { value: SymbolStyle | null; label: string }[] = [
  { value: null, label: 'Mit Rand' },
  { value: 'flat', label: 'Vollfarbe' },
  { value: 'outline', label: 'Umriss' },
]

export const GOAL_VIEWS: { value: GoalView; label: string }[] = [
  { value: 'front', label: 'Von vorne' },
  { value: 'back', label: 'Von hinten' },
  { value: 'left', label: 'Seite, Öffnung links' },
  { value: 'right', label: 'Seite, Öffnung rechts' },
  { value: 'frontLeft', label: 'Schräg von links' },
  { value: 'frontRight', label: 'Schräg von rechts' },
]

export const POLE_LEANS: { value: PoleLean; label: string }[] = [
  { value: 'left', label: 'Links' },
  { value: 'right', label: 'Rechts' },
  { value: 'front', label: 'Nach vorne' },
  { value: 'back', label: 'Nach hinten' },
]

export const ROTATE_STEP = 15

/** Main buttons in the bar, the rest under "Mehr" */
export type Part = 'main' | 'more'

export const SHAPE_LABELS: Record<PlayerShape, { icon: string; name: string }> = {
  circle: { icon: '●', name: 'Kreis' },
  triangle: { icon: '▲', name: 'Dreieck' },
  cross: { icon: '✕', name: 'Kreuz' },
  shirt: { icon: '👕', name: 'Trikot' },
  badge: { icon: '◉', name: 'Positions-Scheibe' },
}

export function formatMeters(value: number): string {
  return value.toFixed(1).replace('.', ',').replace(',0', '')
}

export const selectClass = 'min-h-10 rounded-md bg-slate-800 px-2 text-sm text-slate-200'

/** Text colors of text boxes (besides automatic black or white) */
export const TEXT_COLORS = [
  { value: '#111827', name: 'Schwarz' },
  { value: '#ffffff', name: 'Weiß' },
  { value: '#dc2626', name: 'Rot' },
  { value: '#2563eb', name: 'Blau' },
  { value: '#16a34a', name: 'Grün' },
  { value: '#f97316', name: 'Orange' },
  ...GRAY_COLORS,
  ...NEON_COLORS,
]

/** Background choice "none": only the frame and the text are drawn. */
/** "Standard" = the usual look of shorts (dark) and socks (shirt color). */
export const KIT_COLORS = [
  { value: '', name: 'Standard', swatch: 'linear-gradient(135deg, #1f2937 50%, #94a3b8 50%)' },
  ...PLAYER_COLORS,
]

export const NO_FILL_OPTION = {
  value: 'none',
  name: 'Ohne (nur Rahmen)',
  swatch: 'repeating-conic-gradient(#94a3b8 0% 25%, #e2e8f0 0% 50%) 50% / 8px 8px',
}

export const BORDER_OPTIONS = [{ value: '', name: 'Schwach', swatch: 'linear-gradient(135deg, #475569 45%, #94a3b8 55%)' }, ...BORDER_COLORS, ...NEON_COLORS]
