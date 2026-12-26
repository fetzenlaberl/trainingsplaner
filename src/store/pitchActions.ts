import { DEFAULT_BOARD_TEXT_COLOR, MAX_SURROUND_TEXT, type PitchSurround } from '../field/surround'
import { parseStadium } from '../field/stadium'
import { parseArena } from '../field/arena'
import { MAX_AREA, MIN_AREA } from '../field/dimensions'
import { cleanFunctional, cleanTweaks, FUNNEL_DEFAULTS, marksAlpha, funnelLook, funnelSizes, hasMarks, MARKS_OPACITY, PRESS_COLORS, type PitchMarks, type PitchStyle, withTurf } from '../field/pitchStyle'
import { withSavedTurf } from '../field/savedTurf'
import { emptyDrill } from '../model/serialize'
import { withSection } from '../model/drillSections'
import { applyDesign as applyDesignToDrill, setPlayerNames } from '../design/design'
import { createId, turnTailTip, recorded, type SetDrill, type GetDrill } from './drillHelpers'
import type { DrillState } from './drillStore'

/** Title, description, info and the look of the field (pitch style, background, orientation, design). */
export function pitchActions(set: SetDrill, get: GetDrill): Pick<DrillState, 'setTitle' | 'setDescription' | 'setSection' | 'replaceSections' | 'setCategory' | 'setInfo' | 'setArea' | 'setFieldType' | 'setPitchColor' | 'setGrid' | 'setFieldArea' | 'setCustomGrid' | 'addImage' | 'setPitchBackground' | 'setPitchSurround' | 'setPitchMarks' | 'setPitchLines' | 'setTurf' | 'applySavedTurf' | 'applyDesign' | 'setOrientation' | 'setPitchNotesLive' | 'setHideFootnote' | 'setStepTiming' | 'setFaceRun' | 'setAutoPose' | 'setTitleCard'> {
  return {
  setTitle: (title) => set({ title }),
  setDescription: (description) => set({ description }),
  setSection: (key, text) => set((s) => ({ sections: withSection(s.sections, key, text) })),
  replaceSections: (sections, description) =>
    set((s) => ({ ...recorded(s), sections, ...(description !== undefined ? { description } : {}) })),
  setCategory: (category) => set({ category }),
  setInfo: (change) => set((s) => ({ info: { ...s.info, ...change } })),
  setArea: (area) => set({ area }),
  setFieldType: (fieldType) =>
    set((s) => (s.fieldType === fieldType ? {} : { ...recorded(s), fieldType })),
  setPitchColor: (color) =>
    set((s) => {
      if (s.pitch.color === color && !s.pitch.gradient && !s.pitch.turf) return {}
      // Choosing a design ends an own color gradient or turf.
      const pitch = { ...s.pitch, color }
      delete pitch.gradient
      delete pitch.turf
      return { ...recorded(s), pitch }
    }),
  setGrid: (grid) =>
    set((s) => (s.pitch.grid === grid ? {} : { ...recorded(s), pitch: { ...s.pitch, grid } })),
  setFieldArea: (area) =>
    set((s) => {
      const pitch = { ...s.pitch }
      if (area) {
        const clamp = (v: number) => Math.round(Math.min(Math.max(v, MIN_AREA), MAX_AREA))
        pitch.area = { length: clamp(area.length), width: clamp(area.width) }
      } else {
        if (!pitch.area) return {}
        delete pitch.area
      }
      return { ...recorded(s), pitch }
    }),
  setCustomGrid: (customGrid) => set((s) => ({ ...recorded(s), pitch: { ...s.pitch, grid: 'custom', customGrid } })),
  addImage: (src) => {
    // The same picture imported twice is stored once.
    const existing = Object.entries(get().images).find(([, value]) => value === src)
    if (existing) return existing[0]
    const id = createId('img')
    set((s) => ({ images: { ...s.images, [id]: src } }))
    return id
  },
  setPitchBackground: (change) =>
    set((s) => {
      const pitch = { ...s.pitch, ...change }
      if (!pitch.background) {
        delete pitch.background
        delete pitch.backgroundOpacity
      }
      if (pitch.backgroundOpacity === undefined || pitch.backgroundOpacity >= 1) delete pitch.backgroundOpacity
      return { ...recorded(s), pitch }
    }),
  setPitchSurround: (surround) =>
    set((s) => {
      const pitch = { ...s.pitch }
      if (surround) {
        const next: PitchSurround = { kind: surround.kind }
        const text = surround.text?.slice(0, MAX_SURROUND_TEXT)
        const hasBoards = surround.kind === 'boards' || (surround.kind === 'stadium' && surround.board !== false)
        if (hasBoards && text && text.trim() !== '') next.text = text
        if (hasBoards && surround.crest) next.crest = surround.crest
        if (hasBoards && surround.textColor) next.textColor = surround.textColor
        if (surround.kind === 'boards' && surround.rounded) next.rounded = true
        if (surround.kind === 'stadium') Object.assign(next, parseStadium({ ...surround }))
        // Only the stadium colors: `colors` left over from the "Stadion" must not count as an old arena file
        if (surround.kind === 'arena') Object.assign(next, parseArena({ arenaColors: surround.arenaColors }))
        if (next.textColor && !/^#[0-9a-fA-F]{6}$/.test(next.textColor)) delete next.textColor
        if (next.textColor?.toLowerCase() === DEFAULT_BOARD_TEXT_COLOR) delete next.textColor
        pitch.surround = next
      } else delete pitch.surround
      return { ...recorded(s), pitch }
    }),
  setPitchMarks: (change) =>
    set((s) => {
      const marks: PitchMarks = { ...s.pitch.marks, ...change }
      // Default values are left out, so files stay as before.
      if (marks.dir !== 'left') delete marks.dir
      if (!marks.pressLines) delete marks.pressLines
      if (!marks.pressZones) delete marks.pressZones
      if (!marks.halfSpaces) delete marks.halfSpaces
      if (marks.ballSide !== 'top' && marks.ballSide !== 'bottom') delete marks.ballSide
      const functional = cleanFunctional(marks.functional)
      if (functional.length > 0) marks.functional = functional
      else delete marks.functional
      const tweaks = cleanTweaks(marks.tweaks)
      if (tweaks) marks.tweaks = tweaks
      else delete marks.tweaks
      if (marks.alpha === undefined || Math.abs(marksAlpha(marks) - MARKS_OPACITY) < 1e-9) delete marks.alpha
      else marks.alpha = marksAlpha(marks)
      if (!marks.funnel) {
        delete marks.funnel
        delete marks.funnelDepth
        delete marks.funnelEnd
        delete marks.funnelWidth
        delete marks.funnelColor
        delete marks.funnelAlpha
      } else {
        // Sizes are kept in range; the usual values are left out.
        const sizes = funnelSizes(marks)
        const same = (a: number, b: number) => Math.abs(a - b) < 1e-9
        if (marks.funnelDepth === undefined || same(sizes.depth, FUNNEL_DEFAULTS.depth)) delete marks.funnelDepth
        else marks.funnelDepth = sizes.depth
        if (marks.funnelEnd === undefined || same(sizes.end, FUNNEL_DEFAULTS.end)) delete marks.funnelEnd
        else marks.funnelEnd = sizes.end
        if (marks.funnelWidth === undefined || same(sizes.width, FUNNEL_DEFAULTS.width)) delete marks.funnelWidth
        else marks.funnelWidth = sizes.width
        const look = funnelLook(marks)
        if (marks.funnelColor === undefined || look.color.toLowerCase() === PRESS_COLORS.funnel) delete marks.funnelColor
        else marks.funnelColor = look.color.toLowerCase()
        if (marks.funnelAlpha === undefined || same(look.alpha, MARKS_OPACITY)) delete marks.funnelAlpha
        else marks.funnelAlpha = look.alpha
      }
      const pitch = { ...s.pitch }
      if (hasMarks(marks)) pitch.marks = marks
      else delete pitch.marks
      return { ...recorded(s), pitch }
    }),
  setTurf: (turf, live = false) =>
    set((s) => ({ ...(live ? {} : recorded(s)), pitch: withTurf(s.pitch, turf) })),
  applySavedTurf: (saved) => {
    const image = saved.image && saved.turf.picture ? get().addImage(saved.image) : undefined
    set((s) => ({ ...recorded(s), pitch: withSavedTurf(s.pitch, s.fieldType, saved, image) }))
  },
  setPitchLines: (change) =>
    set((s) => {
      const pitch = { ...s.pitch, ...change }
      // An own color gradient or another mowing pattern ends an own turf.
      if (change.gradient || 'mowing' in change || 'mowPattern' in change) delete pitch.turf
      // Default values are left out, so files stay as before.
      if (pitch.lineWidth === 'normal') delete pitch.lineWidth
      if (pitch.lineColor === undefined) delete pitch.lineColor
      if (!pitch.roundedCorners) delete pitch.roundedCorners
      if (!pitch.retreatLines) delete pitch.retreatLines
      if (!pitch.showNotes) delete pitch.showNotes
      if (pitch.mowing === undefined) delete pitch.mowing
      if (pitch.mowPattern === undefined) delete pitch.mowPattern
      if (pitch.lighting === undefined) delete pitch.lighting
      if (pitch.lightSource === undefined || pitch.lightSource === 'center') delete pitch.lightSource
      if (pitch.lightKind === undefined || pitch.lightKind === 'spot') delete pitch.lightKind
      if (pitch.gradient === undefined) delete pitch.gradient
      if (pitch.gridLabelStyle === undefined) delete pitch.gridLabelStyle
      return { ...recorded(s), pitch }
    }),
  applyDesign: (design, names = {}) =>
    set((s) => {
      if (!design && Object.keys(names).length === 0) return {}
      const named = setPlayerNames({ ...emptyDrill(), fieldType: s.fieldType, pitch: s.pitch, scenes: s.scenes }, names)
      const styled = design ? applyDesignToDrill(named, design) : named
      return { ...recorded(s), pitch: styled.pitch, scenes: styled.scenes }
    }),
  setOrientation: (orientation) =>
    set((s) =>
      s.pitch.orientation === orientation
        ? {}
        : {
            ...recorded(s),
            pitch: { ...s.pitch, orientation },
            scenes: s.scenes.map((scene) => ({ ...scene, items: scene.items.map((item) => turnTailTip(item, orientation)) })),
          },
    ),
  setPitchNotesLive: (notes) =>
    set((s) => {
      const pitch: PitchStyle = { ...s.pitch, notes }
      if (!notes) delete pitch.notes
      return { pitch }
    }),
  setHideFootnote: (hideFootnote) => set({ hideFootnote }),
  setStepTiming: (stepTiming) => set({ stepTiming }),
  setFaceRun: (faceRun) => set({ faceRun }),
  setAutoPose: (autoPose) => set({ autoPose }),
  setTitleCard: (titleCard, live = false) => set((s) => (s.titleCard === titleCard ? {} : { ...(live ? {} : recorded(s)), titleCard })),
  }
}
