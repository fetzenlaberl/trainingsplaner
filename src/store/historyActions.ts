import { HISTORY_LIMIT, contentOf, recorded, restore, type SetDrill, type GetDrill } from './drillHelpers'
import type { DrillState } from './drillStore'

/** Undo and redo, snapshots for live edits. */
export function historyActions(set: SetDrill, get: GetDrill): Pick<DrillState, 'snapshot' | 'pushHistory' | 'undo' | 'redo'> {
  return {
  snapshot: () => contentOf(get()),
  pushHistory: (before) =>
    set((s) => {
      const changed =
        before.fieldType !== s.fieldType || before.pitch !== s.pitch || before.scenes !== s.scenes || before.titleCard !== s.titleCard
      return changed ? recorded(s, before) : {}
    }),
  undo: () =>
    set((s) => {
      const previous = s.past.at(-1)
      if (!previous) return {}
      return {
        ...restore(previous, s.selectedIds),
        past: s.past.slice(0, -1),
        future: [contentOf(s), ...s.future],
      }
    }),
  redo: () =>
    set((s) => {
      const next = s.future[0]
      if (!next) return {}
      return {
        ...restore(next, s.selectedIds),
        past: [...s.past, contentOf(s)].slice(-HISTORY_LIMIT),
        future: s.future.slice(1),
      }
    }),
  }
}
