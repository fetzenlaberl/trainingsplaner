import { MAX_GUIDES } from '../model/serialize'
import { createId, type SetDrill } from './drillHelpers'
import type { DrillState } from './drillStore'

/** Rounded to centimeters, so files stay readable. */
const cm = (meters: number) => Math.round(meters * 100) / 100

/** Guide lines of the editor ("Hilfslinien"): saved with the drill, outside the undo history (like the camera). */
export function guideActions(set: SetDrill): Pick<DrillState, 'addGuide' | 'moveGuide' | 'removeGuide'> {
  return {
    addGuide: (axis, at) => {
      const id = createId('guide')
      set((s) => (s.guides.length >= MAX_GUIDES ? {} : { guides: [...s.guides, { id, axis, at: cm(at) }] }))
      return id
    },
    moveGuide: (id, at) =>
      set((s) => {
        const guide = s.guides.find((g) => g.id === id)
        if (!guide || guide.at === cm(at)) return {}
        return { guides: s.guides.map((g) => (g.id === id ? { ...g, at: cm(at) } : g)) }
      }),
    removeGuide: (id) =>
      set((s) => {
        const guides = id === null ? [] : s.guides.filter((g) => g.id !== id)
        return guides.length === s.guides.length ? {} : { guides }
      }),
  }
}
