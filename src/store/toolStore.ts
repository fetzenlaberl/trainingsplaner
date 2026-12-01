import { create } from 'zustand'
import type { LinePattern, LineWeight } from '../lines/styles'
import type { BallHeight, LineEnd } from '../model/types'
import type { LineType } from '../model/types'

export type Tool = 'select' | LineType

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
  editingContentId: null,
  showLocked: false,
  setShowLocked: (showLocked) => set({ showLocked }),
  setTool: (tool) => set({ tool }),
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
