import { create } from 'zustand'
import type { TurfChoice, TurfPattern } from '../stage3d/turf'

// "3D-Figuren": whether the 3D figure view is open (not part of the drill) and its settings,
// kept per device (localStorage). The view itself lives in src/stage3d/.

export type FigureLight = 'tag' | 'abend' | 'flutlicht'
/**
 * 'regie': glides between the cameras remembered in the scenes (`scene.p3.cam`);
 * 'uebung': the camera of the normal 3D view (`drill.camera`, `scene.camera`);
 * 'nah': only the area where something moves.
 */
export type FigureCamera = 'seite' | 'nah' | 'ende' | 'tief' | 'oben' | 'ball' | 'regie' | 'uebung' | 'frei'

export interface Figures3dSettings {
  light: FigureLight
  /** Size of the figures: 1 = true to life */
  size: number
  /** Shirt numbers from the player's label */
  nums: boolean
  /** Turf and mowing pattern: as in the drill or an own choice */
  turf: TurfChoice
  pattern: TurfPattern
  /** Grid, pressing marks and retreat lines of the pitch, and their names */
  marks: boolean
  markLabels: boolean
  /** Texts, text boxes, crests and pictures of the drill */
  texts: boolean
  /** Standing players look at the ball (default) instead of the direction drawn */
  faceBall: boolean
}

export const FIGURE_SIZES = [
  { value: 1, label: 'Echt' },
  { value: 1.35, label: 'Groß' },
  { value: 1.8, label: 'Sehr groß' },
] as const

export const FIGURE_LIGHTS: { value: FigureLight; label: string }[] = [
  { value: 'tag', label: 'Tag' },
  { value: 'abend', label: 'Abendsonne' },
  { value: 'flutlicht', label: 'Flutlicht' },
]

export const FIGURE_TURFS: { value: TurfChoice; label: string }[] = [
  { value: 'drill', label: 'Rasen: wie Übung' },
  { value: 'classic', label: 'Naturrasen' },
  { value: 'stadium', label: 'Stadionrasen' },
]

export const FIGURE_PATTERNS: { value: TurfPattern; label: string }[] = [
  { value: 'drill', label: 'Muster: wie Übung' },
  { value: 'across', label: 'Streifen quer' },
  { value: 'along', label: 'Streifen längs' },
  { value: 'check', label: 'Großes Karo' },
  { value: 'none', label: 'Ohne Muster' },
]

const STORAGE_KEY = 'trainingsplaner.figures3d'
export const DEFAULT_FIGURES3D: Figures3dSettings = { light: 'tag', size: 1.35, nums: true, turf: 'drill', pattern: 'drill', marks: true, markLabels: true, texts: true, faceBall: true }

/** Reads the saved settings; anything unknown keeps its default. */
export function parseFigures3dSettings(raw: string | null): Figures3dSettings {
  try {
    const v = raw ? JSON.parse(raw) : null
    if (!v || typeof v !== 'object') return { ...DEFAULT_FIGURES3D }
    return {
      light: FIGURE_LIGHTS.some((l) => l.value === v.light) ? v.light : DEFAULT_FIGURES3D.light,
      size: FIGURE_SIZES.some((s) => s.value === v.size) ? v.size : DEFAULT_FIGURES3D.size,
      nums: typeof v.nums === 'boolean' ? v.nums : DEFAULT_FIGURES3D.nums,
      turf: FIGURE_TURFS.some((t) => t.value === v.turf) ? v.turf : DEFAULT_FIGURES3D.turf,
      pattern: FIGURE_PATTERNS.some((p) => p.value === v.pattern) ? v.pattern : DEFAULT_FIGURES3D.pattern,
      marks: typeof v.marks === 'boolean' ? v.marks : DEFAULT_FIGURES3D.marks,
      markLabels: typeof v.markLabels === 'boolean' ? v.markLabels : DEFAULT_FIGURES3D.markLabels,
      texts: typeof v.texts === 'boolean' ? v.texts : DEFAULT_FIGURES3D.texts,
      faceBall: typeof v.faceBall === 'boolean' ? v.faceBall : DEFAULT_FIGURES3D.faceBall,
    }
  } catch {
    return { ...DEFAULT_FIGURES3D }
  }
}

function load(): Figures3dSettings {
  try {
    return parseFigures3dSettings(localStorage.getItem(STORAGE_KEY))
  } catch {
    return { ...DEFAULT_FIGURES3D }
  }
}

interface Figures3dState {
  open: boolean
  camera: FigureCamera
  settings: Figures3dSettings
  /** Message after the view could not open (shown next to the button) */
  notice: string | null
  setOpen: (open: boolean) => void
  setCamera: (camera: FigureCamera) => void
  setSettings: (change: Partial<Figures3dSettings>) => void
  /** Closes the view after an error and keeps the message for the user. */
  fail: (notice: string) => void
  clearNotice: () => void
}

export const useFigures3dStore = create<Figures3dState>((set, get) => ({
  open: false,
  camera: 'seite',
  settings: typeof localStorage === 'undefined' ? { ...DEFAULT_FIGURES3D } : load(),
  notice: null,
  setOpen: (open) => set({ open, notice: null }),
  fail: (notice) => set({ open: false, notice }),
  clearNotice: () => set({ notice: null }),
  setCamera: (camera) => set({ camera }),
  setSettings: (change) => {
    const settings = { ...get().settings, ...change }
    set({ settings })
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
    } catch {
      // private mode: the settings only last while the page is open
    }
  },
}))

/** What the open 3D figure view can tell a picture or video export (set by Figures3dView). */
export interface LiveFiguresView {
  /** Camera place and look-at point (world meters) */
  pose: () => { position: [number, number, number]; target: [number, number, number]; lens?: number } | null
  /** Width / height of the view on screen */
  aspect: () => number
}
let live: LiveFiguresView | null = null

export function setLiveFiguresView(view: LiveFiguresView | null) {
  live = view
}

export function liveFiguresView(): LiveFiguresView | null {
  return live
}
