import { selection, type SetDrill, type GetDrill } from './drillHelpers'
import type { DrillState } from './drillStore'

/** Selection of elements. */
export function selectionActions(set: SetDrill, _get: GetDrill): Pick<DrillState, 'select' | 'selectMany' | 'toggleSelect'> {
  return {
  select: (id) => set(selection(id ? [id] : [])),
  selectMany: (ids) => set(selection(ids)),
  toggleSelect: (id) =>
    set((s) => selection(s.selectedIds.includes(id) ? s.selectedIds.filter((x) => x !== id) : [...s.selectedIds, id])),
  }
}
