import { create } from 'zustand'
import type { LinePattern, LineWeight } from '../lines/styles'
import type { BallHeight, LineEnd, Point } from '../model/types'
import { DEFAULT_ZONE_COLOR } from '../items/zones'
import type { LineType } from '../model/types'

/** 'area' = "Fläche zeichnen": tap free corners of a zone; 'lasso' = select by tapping corners or circling */
export type Tool = 'select' | LineType | 'area' | 'lasso'

const PEN_ONLY_KEY = 'trainingsplaner.penOnly'

function loadPenOnly(): boolean {
  try {
    return localStorage.getItem(PEN_ONLY_KEY) === '1'
  } catch {
    return false
  }
}

interface ToolState {
  tool: Tool
  lineColor: string
  /** Pattern for new lines; 'auto' = usual pattern of the line type */
  linePattern: LinePattern | 'auto'
  lineWeight: LineWeight
  /** End at the last point of new lines; 'auto' = usual end of the line type */
  lineHead: LineEnd | 'auto'
  /** End at the first point of new lines */
  lineTail: LineEnd
  /** Ball flight height of new passes and shots */
  lineHeight: BallHeight
  /** New lines get the next action step number */
  numberSteps: boolean
  /** Numbered new lines get the same step as the last one (actions at the same time) */
  sameStep: boolean
  /** Every tap adds an element to the selection or removes it (for touch screens) */
  multiSelect: boolean
  /** Only a pen (Apple Pencil) draws lines; a finger moves and zooms the view (remembered per device) */
  penOnly: boolean
  /** Quick menu next to an item (screen position of the click or long press) */
  quickMenu: { itemId: string; x: number; y: number } | null
  /** Item or line currently being dragged on the pitch (its handles are hidden meanwhile) */
  draggingId: string | null
  /** Zone whose corners are being edited (instead of resize/rotate handles) */
  editingCornersId: string | null
  /** Text, text box or crest whose input window is open */
  editingContentId: string | null
  /** Fixed elements can be selected (to free them again); they still cannot be moved */
  showLocked: boolean
  /** Corners tapped so far with "Fläche zeichnen" (field meters) */
  areaPoints: Point[]
  /** Corners of the lasso being drawn (meters) */
  lassoPoints: Point[]
  /** Title and info cards can be moved, turned and zoomed on the picture */
  editCards: boolean
  /** Color of the next drawn area */
  areaColor: string
  /** The next drawn area gets rounded corners */
  areaRounded: boolean
  setAreaPoints: (points: Point[]) => void
  setLassoPoints: (points: Point[]) => void
  setEditCards: (on: boolean) => void
  setAreaColor: (color: string) => void
  setAreaRounded: (rounded: boolean) => void
  setTool: (tool: Tool) => void
  setLineColor: (color: string) => void
  setLinePattern: (pattern: LinePattern | 'auto') => void
  setLineWeight: (weight: LineWeight) => void
  setLineHead: (head: LineEnd | 'auto') => void
  setLineTail: (tail: LineEnd) => void
  setLineHeight: (height: BallHeight) => void
  setNumberSteps: (numberSteps: boolean) => void
  setSameStep: (sameStep: boolean) => void
  setMultiSelect: (multiSelect: boolean) => void
  setPenOnly: (penOnly: boolean) => void
  setQuickMenu: (menu: { itemId: string; x: number; y: number } | null) => void
  setDraggingId: (id: string | null) => void
  setEditingCornersId: (id: string | null) => void
  setEditingContentId: (id: string | null) => void
  setShowLocked: (showLocked: boolean) => void
}

export const useToolStore = create<ToolState>((set) => ({
  tool: 'select',
  lineColor: '#ffffff',
  linePattern: 'auto',
  lineWeight: 'extraThin',
  lineHead: 'auto',
  lineTail: 'none',
  lineHeight: 'flat',
  numberSteps: false,
  sameStep: false,
  multiSelect: false,
  penOnly: typeof localStorage === 'undefined' ? false : loadPenOnly(),
  quickMenu: null,
  draggingId: null,
  editingCornersId: null,
  areaPoints: [],
  lassoPoints: [],
  editCards: false,
  areaColor: DEFAULT_ZONE_COLOR,
  areaRounded: false,
  editingContentId: null,
  showLocked: false,
  setShowLocked: (showLocked) => set({ showLocked }),
  // Switching tools drops an unfinished area.
  setTool: (tool) => set({ tool, areaPoints: [], lassoPoints: [] }),
  setAreaPoints: (areaPoints) => set({ areaPoints }),
  setLassoPoints: (lassoPoints) => set({ lassoPoints }),
  setEditCards: (editCards) => set({ editCards }),
  setAreaColor: (areaColor) => set({ areaColor }),
  setAreaRounded: (areaRounded) => set({ areaRounded }),
  setLineColor: (lineColor) => set({ lineColor }),
  setLinePattern: (linePattern) => set({ linePattern }),
  setLineWeight: (lineWeight) => set({ lineWeight }),
  setLineHead: (lineHead) => set({ lineHead }),
  setLineTail: (lineTail) => set({ lineTail }),
  setLineHeight: (lineHeight) => set({ lineHeight }),
  setNumberSteps: (numberSteps) => set({ numberSteps }),
  setSameStep: (sameStep) => set({ sameStep }),
  setMultiSelect: (multiSelect) => set({ multiSelect }),
  setPenOnly: (penOnly) => {
    try {
      localStorage.setItem(PEN_ONLY_KEY, penOnly ? '1' : '0')
    } catch {
      // Not critical: the setting is just not remembered.
    }
    set({ penOnly })
  },
  setQuickMenu: (quickMenu) => set({ quickMenu }),
  setDraggingId: (draggingId) => set({ draggingId }),
  setEditingCornersId: (editingCornersId) => set({ editingCornersId }),
  setEditingContentId: (editingContentId) => set({ editingContentId }),
}))
