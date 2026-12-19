import { PITCH } from './dimensions'
import type { CustomGrid, GridLabelKind, GridLabelPosition, GridLabelSize, GridType, PitchStyle } from './pitchStyle'

/* Everything about grids: zones, letters, own grids, lines, labels and cells (re-exported by pitchStyle.ts). */

export const GRID_LABEL_KINDS: { value: GridLabelKind | null; label: string }[] = [
  { value: null, label: 'Wie Raster' },
  { value: 'none', label: 'Keine' },
  { value: 'numbers', label: 'Zahlen 1, 2, 3 …' },
  { value: 'letters', label: 'Buchstaben A, B, C …' },
]

export const GRID_LABEL_POSITIONS: { value: GridLabelPosition; label: string }[] = [
  { value: 'corner', label: 'Ecke oben links' },
  { value: 'center', label: 'Mitte der Zone' },
  { value: 'outside', label: 'Außen am Feldrand (bei Streifen)' },
]

export const GRID_LABEL_SIZES: { value: GridLabelSize; label: string }[] = [
  { value: 'small', label: 'Klein' },
  { value: 'medium', label: 'Mittel' },
  { value: 'large', label: 'Groß' },
]

export const DEFAULT_CUSTOM_GRID: CustomGrid = { columns: [20, 30, 20], rows: [15, 20, 15] }
export const MAX_CUSTOM_PARTS = 20
export const MAX_CUSTOM_SIZE = 150

export const GRID_LABELS: Record<GridType, string> = {
  none: 'Kein Raster',
  thirds: 'Drittel',
  lanes: 'Korridore (5 Längsstreifen)',
  lanesCross: 'Korridore mit Querlinien',
  positional: 'Positionsspiel-Raster (20 Zonen)',
  zones20: 'Zonenraster 1–20 (nummeriert)',
  zones20Plain: 'Zonenraster 20 Zonen (ohne Nummern)',
  zones9: 'Zonenraster 9 Zonen (3 Drittel × 3 Streifen)',
  zones15: 'Zonenraster 15 Zonen (3 Drittel × 5 Korridore)',
  zones30: 'Zonenraster 30 Zonen (6 Querzonen × 5 Korridore)',
  pressThirds: 'Farbig: 3 Drittel (Pressinghöhe)',
  pressLanes: 'Farbig: 5 Längskorridore (Außen, Halbraum, Zentrum)',
  zones12: 'Farbig: 12 Zonen (3 Drittel × 4 Korridore)',
  zones18: 'Farbig: 18 Zonen (3 Drittel × 6 Korridore)',
  lettersLong: 'Zonen A–F: 6 Längsstreifen',
  lettersAcross: 'Zonen A–F: 6 Querstreifen',
  letters3x2: 'Zonen A–F: 3 × 2 Felder',
  penalty: 'Strafraum-Raster (ca. 12 × 10 m)',
  penaltyFine: 'Strafraum-Raster fein (ca. 9 × 6,7 m)',
  squares5: 'Quadrate 5 × 5 m (ab Mitte)',
  squares10: 'Quadrate 10 × 10 m (ab Mitte)',
  squares15: 'Quadrate 15 × 15 m (ab Mitte)',
  custom: 'Eigenes Raster …',
}

type FieldSize = { length: number; width: number }
const BIG_PITCH: FieldSize = { length: PITCH.length, width: PITCH.width }

/** Square grids are drawn in real meters on the field, starting from its centre lines. */
export function isSquareGrid(grid: GridType): boolean {
  return grid === 'squares5' || grid === 'squares10' || grid === 'squares15'
}

export const GRID_ORDER: GridType[] = [
  'none',
  'thirds',
  'lanes',
  'lanesCross',
  'positional',
  'zones20',
  'zones20Plain',
  'zones9',
  'zones15',
  'zones30',
  'pressThirds',
  'pressLanes',
  'zones12',
  'zones18',
  'lettersLong',
  'lettersAcross',
  'letters3x2',
  'penalty',
  'penaltyFine',
  'squares5',
  'squares10',
  'squares15',
  'custom',
]

/** Groups of the grid choice in the field dialog (same values as GRID_ORDER, only sorted). */
export const GRID_GROUPS: { label: string; grids: GridType[] }[] = [
  { label: 'Ohne Raster', grids: ['none'] },
  { label: 'Drittel und Korridore', grids: ['thirds', 'lanes', 'lanesCross'] },
  { label: 'Zonenmodelle', grids: ['positional', 'zones9', 'zones15', 'zones20', 'zones20Plain', 'zones30'] },
  { label: 'Farbig (Pressing und Analyse)', grids: ['pressThirds', 'pressLanes', 'zones12', 'zones18'] },
  { label: 'Buchstaben', grids: ['lettersLong', 'lettersAcross', 'letters3x2'] },
  { label: 'Strafraum', grids: ['penalty', 'penaltyFine'] },
  { label: 'Quadrate', grids: ['squares5', 'squares10', 'squares15'] },
  { label: 'Eigenes Raster', grids: ['custom'] },
]

/**
 * Cell divisions of the penalty-area grids: the distance from the halfway line to the
 * penalty area line (36 m) and from the middle to the penalty area side (20.16 m) are split
 * into equal parts, so grid lines hit every penalty area line exactly.
 */
const PENALTY_GRID_PARTS: Record<'penalty' | 'penaltyFine', { length: number; width: number }> = {
  penalty: { length: 3, width: 2 },
  penaltyFine: { length: 4, width: 3 },
}

/** Lines at center ± k·step that lie strictly inside (0, max). */
function symmetricPositions(center: number, step: number, max: number): number[] {
  const positions = [center]
  for (let d = step; center - d > 1e-9; d += step) positions.push(center - d)
  for (let d = step; center + d < max - 1e-9; d += step) positions.push(center + d)
  return positions.sort((a, b) => a - b)
}

/**
 * Club zone grid (as on common tactic sheets): numbered 1–20 from the own goal.
 * Wings run along the penalty area sides; between penalty area and halfway line each wing
 * is split in the middle, and the centre has three lanes along the goal area sides.
 */
function zones20Layout() {
  const { length, width, penaltyAreaDepth, penaltyAreaWidth, goalAreaWidth } = PITCH
  const mid = width / 2
  const wingTop = mid - penaltyAreaWidth / 2
  const wingBottom = mid + penaltyAreaWidth / 2
  const laneTop = mid - goalAreaWidth / 2
  const laneBottom = mid + goalAreaWidth / 2
  const ownBox = penaltyAreaDepth
  const oppBox = length - penaltyAreaDepth
  const half = length / 2
  const ownWingSplit = (ownBox + half) / 2
  const oppWingSplit = (half + oppBox) / 2

  const lines: number[][] = [
    // Penalty area lines and halfway line across the whole width
    [ownBox, 0, ownBox, width],
    [half, 0, half, width],
    [oppBox, 0, oppBox, width],
    // Wing borders along the whole length
    [0, wingTop, length, wingTop],
    [0, wingBottom, length, wingBottom],
    // Centre lanes between the penalty areas
    [ownBox, laneTop, oppBox, laneTop],
    [ownBox, laneBottom, oppBox, laneBottom],
    // Wing splits in each half
    [ownWingSplit, 0, ownWingSplit, wingTop],
    [ownWingSplit, wingBottom, ownWingSplit, width],
    [oppWingSplit, 0, oppWingSplit, wingTop],
    [oppWingSplit, wingBottom, oppWingSplit, width],
  ]

  const zone = (n: number, x1: number, x2: number, y1: number, y2: number) => ({
    number: n,
    x: (x1 + x2) / 2,
    y: (y1 + y2) / 2,
    cell: { x1, y1, x2, y2 },
  })
  const labels = [
    zone(1, 0, ownBox, 0, wingTop),
    zone(2, 0, ownBox, wingTop, wingBottom),
    zone(3, 0, ownBox, wingBottom, width),
    zone(4, ownBox, ownWingSplit, 0, wingTop),
    zone(5, ownWingSplit, half, 0, wingTop),
    zone(6, ownBox, half, wingTop, laneTop),
    zone(7, ownBox, half, laneTop, laneBottom),
    zone(8, ownBox, half, laneBottom, wingBottom),
    zone(9, ownBox, ownWingSplit, wingBottom, width),
    zone(10, ownWingSplit, half, wingBottom, width),
    zone(11, half, oppWingSplit, 0, wingTop),
    zone(12, oppWingSplit, oppBox, 0, wingTop),
    zone(13, half, oppBox, wingTop, laneTop),
    zone(14, half, oppBox, laneTop, laneBottom),
    zone(15, half, oppBox, laneBottom, wingBottom),
    zone(16, half, oppWingSplit, wingBottom, width),
    zone(17, oppWingSplit, oppBox, wingBottom, width),
    zone(18, oppBox, length, 0, wingTop),
    zone(19, oppBox, length, wingTop, wingBottom),
    zone(20, oppBox, length, wingBottom, width),
  ]
  return { lines, labels }
}

type ModelGrid = 'zones9' | 'zones15' | 'zones30'

export function isModelGrid(grid: GridType): grid is ModelGrid {
  return grid === 'zones9' || grid === 'zones15' || grid === 'zones30'
}

/**
 * Zone models counted from the own goal, lane by lane: 9 = 3 thirds × 3 strips, 15 = 3 thirds ×
 * 5 lanes (along the penalty and goal area sides), 30 = 6 cross zones × 5 lanes (Cruyff model).
 */
function modelGridLayout(grid: ModelGrid) {
  const { length, width, penaltyAreaWidth, goalAreaWidth } = PITCH
  const mid = width / 2
  const steps = grid === 'zones30' ? 6 : 3
  const xs = Array.from({ length: steps + 1 }, (_, i) => (i / steps) * length)
  const ys =
    grid === 'zones9'
      ? [0, width / 3, (2 * width) / 3, width]
      : [0, mid - penaltyAreaWidth / 2, mid - goalAreaWidth / 2, mid + goalAreaWidth / 2, mid + penaltyAreaWidth / 2, width]
  const lanes = ys.length - 1
  const lines = [...xs.slice(1, -1).map((x) => [x, 0, x, width]), ...ys.slice(1, -1).map((y) => [0, y, length, y])]
  const labels: GridLabel[] = []
  const cells: { x1: number; y1: number; x2: number; y2: number }[] = []
  for (let c = 0; c < steps; c++) {
    for (let l = 0; l < lanes; l++) {
      const cell = { x1: xs[c], y1: ys[l], x2: xs[c + 1], y2: ys[l + 1] }
      cells.push(cell)
      labels.push({ text: String(c * lanes + l + 1), x: (cell.x1 + cell.x2) / 2, y: (cell.y1 + cell.y2) / 2, cell })
    }
  }
  return { lines, labels, cells }
}

export interface GridLabel {
  text: string
  x: number
  y: number
  /** Font size in meters (missing = usual size) */
  size?: number
  /** Grid cell of the label: then it is drawn small in the cell's top left corner (as seen on screen) */
  cell?: { x1: number; y1: number; x2: number; y2: number }
  /** Drawn on a light badge (colored grids) */
  badge?: boolean
  /** Name of a pressing mark label (see `pitchMarks.ts`); only these can be renamed and moved */
  id?: string
}

type ColorGrid = 'pressThirds' | 'pressLanes' | 'zones12' | 'zones18'

export function isColorGrid(grid: GridType): grid is ColorGrid {
  return grid === 'pressThirds' || grid === 'pressLanes' || grid === 'zones12' || grid === 'zones18'
}

/** Own colors of the thirds (from the own goal) and of the lanes (wing, half-space, centre). */
const THIRD_COLORS = ['#2f80ed', '#f2c94c', '#eb3b3b']
const LANE_COLORS = { wing: '#22c55e', half: '#06b6d4', centre: '#eab308' }
/** Opacity of the colored zones */
export const COLOR_GRID_OPACITY = 0.5

export interface GridFill {
  x1: number
  y1: number
  x2: number
  y2: number
  color: string
}

/**
 * Colored grids for pressing and match analysis: the three thirds from goal to goal
 * (defensive, middle, attacking), five lanes along the length (wing, half-space, centre,
 * along the penalty and goal area sides) and 12 or 18 numbered zones (thirds × 4 or 6 lanes),
 * counted from the own goal like the club grid.
 */
function colorGridLayout(grid: ColorGrid): { lines: number[][]; fills: GridFill[]; labels: GridLabel[] } {
  const { length, width, penaltyAreaWidth, goalAreaWidth } = PITCH
  const thirds = [0, length / 3, (2 * length) / 3, length]
  const vertical = (x: number) => [x, 0, x, width]
  const horizontal = (y: number) => [0, y, length, y]
  if (grid === 'pressThirds') {
    const names = ['Defensivdrittel', 'Mitteldrittel', 'Angriffsdrittel']
    return {
      lines: [thirds[1], thirds[2]].map(vertical),
      fills: names.map((_, i) => ({ x1: thirds[i], y1: 0, x2: thirds[i + 1], y2: width, color: THIRD_COLORS[i] })),
      labels: names.map((text, i) => ({ text, x: (thirds[i] + thirds[i + 1]) / 2, y: width / 2, badge: true })),
    }
  }
  if (grid === 'pressLanes') {
    const mid = width / 2
    const ys = [0, mid - penaltyAreaWidth / 2, mid - goalAreaWidth / 2, mid + goalAreaWidth / 2, mid + penaltyAreaWidth / 2, width]
    const names = ['Außen', 'Halbraum', 'Zentrum', 'Halbraum', 'Außen']
    const colors = [LANE_COLORS.wing, LANE_COLORS.half, LANE_COLORS.centre, LANE_COLORS.half, LANE_COLORS.wing]
    return {
      lines: ys.slice(1, -1).map(horizontal),
      fills: names.map((_, i) => ({ x1: 0, y1: ys[i], x2: length, y2: ys[i + 1], color: colors[i] })),
      // Labels in the first quarter, so they stay clear of the centre circle.
      labels: names.map((text, i) => ({ text, x: length / 4, y: (ys[i] + ys[i + 1]) / 2, badge: true })),
    }
  }
  const lanes = grid === 'zones12' ? 4 : 6
  const ys = Array.from({ length: lanes + 1 }, (_, i) => (i / lanes) * width)
  const fills: GridFill[] = []
  const labels: GridLabel[] = []
  for (let t = 0; t < 3; t++) {
    for (let l = 0; l < lanes; l++) {
      const cell = { x1: thirds[t], y1: ys[l], x2: thirds[t + 1], y2: ys[l + 1] }
      fills.push({ ...cell, color: THIRD_COLORS[t] })
      labels.push({ text: String(t * lanes + l + 1), x: (cell.x1 + cell.x2) / 2, y: (cell.y1 + cell.y2) / 2, badge: true })
    }
  }
  return { lines: [...[thirds[1], thirds[2]].map(vertical), ...ys.slice(1, -1).map(horizontal)], fills, labels }
}

/** Colored areas of a grid (empty for the plain grids), relative to the big pitch. */
export function gridFills(grid: GridType): GridFill[] {
  return isColorGrid(grid) ? colorGridLayout(grid).fills : []
}

/** Distance of the letters outside the pitch lines (meters), inside the grass margin */
const OUTSIDE_LABEL_DISTANCE = 2.2

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

/** Letter zones: 6 strips along the length (lanes from touchline to touchline), 6 across (from goal to goal) or 3 × 2 fields. */
function letterLayout(grid: 'lettersLong' | 'lettersAcross' | 'letters3x2') {
  const { length, width } = PITCH
  const lines: number[][] = []
  const labels: GridLabel[] = []
  if (grid === 'lettersLong') {
    const step = width / 6
    for (let i = 1; i < 6; i++) lines.push([0, i * step, length, i * step])
    // Letters outside the pitch, behind the left goal line next to each strip
    LETTERS.forEach((text, i) => labels.push({ text, x: -OUTSIDE_LABEL_DISTANCE, y: (i + 0.5) * step }))
  } else if (grid === 'lettersAcross') {
    const step = length / 6
    for (let i = 1; i < 6; i++) lines.push([i * step, 0, i * step, width])
    // Letters outside the pitch, above the top touchline
    LETTERS.forEach((text, i) => labels.push({ text, x: (i + 0.5) * step, y: -OUTSIDE_LABEL_DISTANCE }))
  } else {
    const stepX = length / 3
    for (let i = 1; i < 3; i++) lines.push([i * stepX, 0, i * stepX, width])
    lines.push([0, width / 2, length, width / 2])
    // A B C in the upper row, D E F in the lower one
    // A B C outside above the top touchline, D E F below the bottom one
    LETTERS.forEach((text, i) =>
      labels.push({
        text,
        x: ((i % 3) + 0.5) * stepX,
        y: i < 3 ? -OUTSIDE_LABEL_DISTANCE : width + OUTSIDE_LABEL_DISTANCE,
      }),
    )
  }
  return { lines, labels }
}

/** Own grid: the given columns and rows, centred on the pitch, with its outer border. */
export function customGridLayout(grid: CustomGrid): { lines: number[][]; bounds: { x: number; y: number; width: number; height: number } } {
  const totalX = grid.columns.reduce((a, b) => a + b, 0)
  const totalY = grid.rows.reduce((a, b) => a + b, 0)
  const x0 = (PITCH.length - totalX) / 2
  const y0 = (PITCH.width - totalY) / 2
  const lines: number[][] = []
  let x = x0
  for (let i = 0; i <= grid.columns.length; i++) {
    lines.push([x, y0, x, y0 + totalY])
    x += grid.columns[i] ?? 0
  }
  let y = y0
  for (let i = 0; i <= grid.rows.length; i++) {
    lines.push([x0, y, x0 + totalX, y])
    y += grid.rows[i] ?? 0
  }
  return { lines, bounds: { x: x0, y: y0, width: totalX, height: totalY } }
}

/** Parses "20 30 20", "20, 30, 20" or "12,5; 10" into sizes in meters; null if invalid. */
export function parseGridSizes(text: string): number[] | null {
  const parts = text
    .trim()
    .split(/\s*;\s*|\s+|,\s+/)
    .flatMap((part) => ((part.match(/,/g) ?? []).length > 1 ? part.split(',') : [part]))
    .filter((part) => part !== '')
  if (parts.length === 0 || parts.length > MAX_CUSTOM_PARTS) return null
  const sizes = parts.map((part) => Number(part.replace(',', '.')))
  return sizes.every((n) => Number.isFinite(n) && n > 0 && n <= MAX_CUSTOM_SIZE) ? sizes : null
}

/** Zone labels to show for a grid (numbers of the club grid, letters of the letter grids). */
export function gridLabels(grid: GridType): GridLabel[] {
  if (grid === 'zones20')
    return zones20Layout().labels.map((l) => ({ text: String(l.number), x: l.x, y: l.y, cell: l.cell }))
  if (isModelGrid(grid)) return modelGridLayout(grid).labels
  if (grid === 'lettersLong' || grid === 'lettersAcross' || grid === 'letters3x2') return letterLayout(grid).labels
  if (isColorGrid(grid)) return colorGridLayout(grid).labels
  return []
}

type Cell = { x1: number; y1: number; x2: number; y2: number }

/**
 * Zones of a grid as rectangles. Grids made of lines across the whole pitch (or the own grid's
 * area) give every crossing cell; the club grid has its own zones in its own order.
 */
export function gridCells(
  grid: GridType,
  custom: CustomGrid = DEFAULT_CUSTOM_GRID,
  size: FieldSize = BIG_PITCH,
): { cells: Cell[]; fixedOrder: boolean } {
  if (grid === 'none') return { cells: [], fixedOrder: false }
  if (grid === 'zones20' || grid === 'zones20Plain') return { cells: zones20Layout().labels.map((l) => l.cell), fixedOrder: true }
  if (isModelGrid(grid)) return { cells: modelGridLayout(grid).cells, fixedOrder: true }
  // Numbered zones keep their count from the own goal.
  if (grid === 'zones12' || grid === 'zones18') return { cells: colorGridLayout(grid).fills.map(({ color: _c, ...cell }) => cell), fixedOrder: true }
  const bounds =
    grid === 'custom'
      ? customGridLayout(custom).bounds
      : isSquareGrid(grid)
        ? { x: 0, y: 0, width: size.length, height: size.width }
        : { x: 0, y: 0, width: PITCH.length, height: PITCH.width }
  const x0 = bounds.x
  const x1 = bounds.x + bounds.width
  const y0 = bounds.y
  const y1 = bounds.y + bounds.height
  const inside = (v: number, a: number, b: number) => v > a + 1e-6 && v < b - 1e-6
  const lines = gridLines(grid, custom, size)
  const xs = [...new Set(lines.filter((l) => l[0] === l[2] && inside(l[0], x0, x1)).map((l) => l[0]))]
  const ys = [...new Set(lines.filter((l) => l[1] === l[3] && inside(l[1], y0, y1)).map((l) => l[1]))]
  const columns = [x0, ...xs.sort((a, b) => a - b), x1]
  const rows = [y0, ...ys.sort((a, b) => a - b), y1]
  const cells: Cell[] = []
  for (let r = 0; r < rows.length - 1; r++) {
    for (let c = 0; c < columns.length - 1; c++) {
      cells.push({ x1: columns[c], y1: rows[r], x2: columns[c + 1], y2: rows[r + 1] })
    }
  }
  return { cells, fixedOrder: false }
}

/** 1 → A, 26 → Z, 27 → AA … */
export function letterName(n: number): string {
  let name = ''
  let rest = n
  while (rest > 0) {
    const digit = (rest - 1) % 26
    name = String.fromCharCode(65 + digit) + name
    rest = Math.floor((rest - 1) / 26)
  }
  return name
}

const LABEL_SIZES: Record<GridLabelSize, { corner: number; center: number }> = {
  small: { corner: 1.6, center: 2.2 },
  medium: { corner: 2.2, center: 3.2 },
  large: { corner: 3.2, center: 4.6 },
}

/**
 * Zone labels for the pitch. Without own settings the grid's usual labels; with them every zone
 * gets a number or letter, counted row by row from the top left as seen on screen
 * (`upright` = 90 in portrait); the club grid keeps its own numbering.
 */
export function pitchGridLabels(style: PitchStyle, upright = 0, size: FieldSize = BIG_PITCH): GridLabel[] {
  const own = style.gridLabelStyle
  if (!own) return gridLabels(style.grid)
  if (own.kind === 'none') return []
  const { cells, fixedOrder } = gridCells(style.grid, style.customGrid, size)
  if (cells.length === 0) return []
  // Screen frame: in portrait the screen's x runs along the pitch width and its y against the length.
  const portrait = upright % 180 !== 0
  const toScreen = (x: number, y: number) => (portrait ? { x: y, y: -x } : { x, y })
  const fromScreen = (x: number, y: number) => (portrait ? { x: -y, y: x } : { x, y })
  const screenCells = cells.map((cell) => {
    const a = toScreen(cell.x1, cell.y1)
    const b = toScreen(cell.x2, cell.y2)
    return { cell, left: Math.min(a.x, b.x), right: Math.max(a.x, b.x), top: Math.min(a.y, b.y), bottom: Math.max(a.y, b.y) }
  })
  const ordered = fixedOrder
    ? screenCells
    : [...screenCells].sort((p, q) => (Math.abs(p.top - q.top) > 1e-6 ? p.top - q.top : p.left - q.left))
  const sizes = LABEL_SIZES[own.size]
  const text = (n: number) => (own.kind === 'letters' ? letterName(n) : String(n))
  // Outside only for strips: one row (labels above) or one column (labels to the left) on screen.
  const oneRow = new Set(ordered.map((c) => c.top.toFixed(3))).size === 1
  const oneColumn = new Set(ordered.map((c) => c.left.toFixed(3))).size === 1
  const position = own.position === 'outside' && !oneRow && !oneColumn ? 'corner' : own.position
  return ordered.map((c, i) => {
    const label = text(i + 1)
    const centerX = (c.cell.x1 + c.cell.x2) / 2
    const centerY = (c.cell.y1 + c.cell.y2) / 2
    if (position === 'corner') return { text: label, x: centerX, y: centerY, cell: c.cell, size: sizes.corner }
    if (position === 'center') return { text: label, x: centerX, y: centerY, size: sizes.center }
    const distance = OUTSIDE_LABEL_DISTANCE + (sizes.center - LABEL_SIZES.medium.center) / 2
    const at = oneColumn
      ? fromScreen(c.left - distance, (c.top + c.bottom) / 2)
      : fromScreen((c.left + c.right) / 2, c.top - distance)
    return { text: label, x: at.x, y: at.y, size: sizes.center }
  })
}

/**
 * Grids are laid out on the big pitch; on a smaller field they are stretched to its size
 * (the own grid keeps its sizes in meters and is only centred). Text shrinks with the field.
 */
export function fitGridToField(
  grid: GridType,
  size: { length: number; width: number },
): { point: (x: number, y: number) => { x: number; y: number }; textScale: number } {
  const sx = size.length / PITCH.length
  const sy = size.width / PITCH.width
  const textScale = Math.sqrt(sx * sy)
  if (sx === 1 && sy === 1) return { point: (x, y) => ({ x, y }), textScale: 1 }
  // Squares are laid out on the field itself (real meters), see gridLines.
  if (isSquareGrid(grid)) return { point: (x, y) => ({ x, y }), textScale }
  if (grid === 'custom') {
    const dx = (size.length - PITCH.length) / 2
    const dy = (size.width - PITCH.width) / 2
    return { point: (x, y) => ({ x: x + dx, y: y + dy }), textScale }
  }
  return { point: (x, y) => ({ x: x * sx, y: y * sy }), textScale }
}

/** Moves a grid label onto a smaller field (see fitGridToField). */
export function fitGridLabel(label: GridLabel, fit: ReturnType<typeof fitGridToField>, usualSize: number): GridLabel {
  const at = fit.point(label.x, label.y)
  const result: GridLabel = { ...label, x: at.x, y: at.y }
  if (fit.textScale !== 1) result.size = (label.size ?? usualSize) * fit.textScale
  if (label.cell) {
    const a = fit.point(label.cell.x1, label.cell.y1)
    const b = fit.point(label.cell.x2, label.cell.y2)
    result.cell = { x1: a.x, y1: a.y, x2: b.x, y2: b.y }
  }
  return result
}

/**
 * Grid lines in meters ([x1, y1, x2, y2] each), relative to the full pitch.
 * Lanes follow the sides of the penalty and goal areas (wings, half-spaces, centre);
 * the positional grid adds cross lines at the penalty areas and the halfway line;
 * lanes with cross lines add one cross line in the middle of each half.
 */
export function gridLines(grid: GridType, custom: CustomGrid = DEFAULT_CUSTOM_GRID, size: FieldSize = BIG_PITCH): number[][] {
  const { length, width, penaltyAreaDepth, penaltyAreaWidth, goalAreaWidth } = PITCH
  const mid = width / 2
  const horizontal = (y: number) => [0, y, length, y]
  const vertical = (x: number) => [x, 0, x, width]
  const lanes = [
    mid - penaltyAreaWidth / 2,
    mid - goalAreaWidth / 2,
    mid + goalAreaWidth / 2,
    mid + penaltyAreaWidth / 2,
  ].map(horizontal)

  switch (grid) {
    case 'none':
      return []
    case 'thirds':
      return [length / 3, (2 * length) / 3].map(vertical)
    case 'lanes':
      return lanes
    case 'lanesCross':
      // Cross lines halfway between the penalty areas and the halfway line.
      return [...lanes, ...[(penaltyAreaDepth + length / 2) / 2, length - (penaltyAreaDepth + length / 2) / 2].map(vertical)]
    case 'positional':
      return [...lanes, ...[penaltyAreaDepth, length / 2, length - penaltyAreaDepth].map(vertical)]
    case 'zones20':
    case 'zones20Plain':
      return zones20Layout().lines
    case 'zones9':
    case 'zones15':
    case 'zones30':
      return modelGridLayout(grid).lines
    case 'pressThirds':
    case 'pressLanes':
    case 'zones12':
    case 'zones18':
      return colorGridLayout(grid).lines
    case 'lettersLong':
    case 'lettersAcross':
    case 'letters3x2':
      return letterLayout(grid).lines
    case 'custom':
      return customGridLayout(custom).lines
    case 'penalty':
    case 'penaltyFine': {
      const parts = PENALTY_GRID_PARTS[grid]
      const stepX = (length / 2 - penaltyAreaDepth) / parts.length
      const stepY = penaltyAreaWidth / 2 / parts.width
      return [
        ...symmetricPositions(length / 2, stepX, length).map(vertical),
        ...symmetricPositions(mid, stepY, width).map(horizontal),
      ]
    }
    case 'squares5':
    case 'squares10':
    case 'squares15': {
      // Real squares on the field itself, lined up from its centre lines (halfway line and
      // the middle axis lengthwise), so both halves look the same.
      const step = Number(grid.slice('squares'.length))
      return [
        ...symmetricPositions(size.length / 2, step, size.length).map((x) => [x, 0, x, size.width]),
        ...symmetricPositions(size.width / 2, step, size.width).map((y) => [0, y, size.length, y]),
      ]
    }
  }
}
