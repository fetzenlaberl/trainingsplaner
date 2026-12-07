// Font families for texts and text boxes. Only fonts that come with Windows, macOS, iPadOS or
// Android are named (in that order of fallbacks), so everything works offline without loading fonts.

export type TextFamily = 'heavy' | 'narrow' | 'mono'

export const FONT_STACKS: Record<TextFamily | 'standard', string> = {
  standard: 'Arial, Helvetica, sans-serif',
  heavy: "'Arial Black', 'Avenir Next Heavy', 'Helvetica Neue', Impact, sans-serif",
  narrow: "'Arial Narrow', 'Avenir Next Condensed', 'Helvetica Neue Condensed', 'Roboto Condensed', sans-serif-condensed, sans-serif",
  mono: "'Courier New', Menlo, 'Roboto Mono', ui-monospace, monospace",
}

export const TEXT_FAMILIES: { value: TextFamily | null; name: string }[] = [
  { value: null, name: 'Standard' },
  { value: 'heavy', name: 'Kräftig' },
  { value: 'narrow', name: 'Schmal' },
  { value: 'mono', name: 'Technisch' },
]

export const FAMILY_VALUES: TextFamily[] = ['heavy', 'narrow', 'mono']

/** Average width of a letter relative to its height, per family (for grips and frames). */
export const LETTER_WIDTH: Record<TextFamily | 'standard', number> = { standard: 0.62, heavy: 0.8, narrow: 0.47, mono: 0.62 }

export function fontStack(family: TextFamily | undefined): string {
  return FONT_STACKS[family ?? 'standard']
}

/** Konva font style from bold and italic. */
export function konvaFontStyle(bold: boolean, italic: boolean): string {
  return [italic ? 'italic' : '', bold ? 'bold' : ''].filter(Boolean).join(' ') || 'normal'
}
