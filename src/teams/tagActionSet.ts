// Own action set of a team for live tagging: which action buttons are shown and in which order.
// Only the buttons change – voice commands, the tag list and the evaluation know every action,
// so nothing that was tagged gets lost. Actions added to the catalogue later appear at the end.

import { TAG_ACTIONS, type TagActionDef, type TagActionId } from './tagActions'

export interface TagActionSet {
  /** Order of the actions (missing ones follow in catalogue order) */
  order: TagActionId[]
  /** Actions without buttons */
  hidden: TagActionId[]
}

const IDS = TAG_ACTIONS.map((a) => a.id)
const isId = (v: unknown): v is TagActionId => typeof v === 'string' && (IDS as string[]).includes(v)
const unique = (list: unknown): TagActionId[] => (Array.isArray(list) ? [...new Set(list.filter(isId))] : [])

/** Reads a stored set; unknown ids are left out; a set that changes nothing is null. */
export function tagActionSetFromData(value: unknown): TagActionSet | null {
  if (typeof value !== 'object' || value === null) return null
  const v = value as Record<string, unknown>
  return normalizeSet({ order: unique(v.order), hidden: unique(v.hidden) })
}

/** All actions in the order of the set. */
export function orderedActions(set: TagActionSet | null | undefined): TagActionDef[] {
  const order = set?.order ?? []
  return [...order, ...IDS.filter((id) => !order.includes(id))].map((id) => TAG_ACTIONS.find((a) => a.id === id)!)
}

/** Actions that get buttons. */
export function visibleActions(set: TagActionSet | null | undefined): TagActionDef[] {
  return orderedActions(set).filter((a) => !set?.hidden.includes(a.id))
}

/** Drops what changes nothing: the catalogue order and no hidden action give null. */
export function normalizeSet(set: TagActionSet): TagActionSet | null {
  const full = orderedActions(set).map((a) => a.id)
  const order = full.join() === IDS.join() ? [] : full
  // At least one action keeps its button.
  const hidden = set.hidden.length >= IDS.length ? set.hidden.slice(0, IDS.length - 1) : set.hidden
  return order.length === 0 && hidden.length === 0 ? null : { order, hidden }
}

export function toggleAction(set: TagActionSet | null | undefined, id: TagActionId): TagActionSet | null {
  const base = set ?? { order: [], hidden: [] }
  const hidden = base.hidden.includes(id) ? base.hidden.filter((h) => h !== id) : [...base.hidden, id]
  if (hidden.length >= IDS.length) return normalizeSet(base)
  return normalizeSet({ ...base, hidden })
}

export function moveAction(set: TagActionSet | null | undefined, id: TagActionId, direction: -1 | 1): TagActionSet | null {
  const order = orderedActions(set).map((a) => a.id)
  const i = order.indexOf(id)
  const j = i + direction
  if (i < 0 || j < 0 || j >= order.length) return set ?? null
  ;[order[i], order[j]] = [order[j], order[i]]
  return normalizeSet({ order, hidden: set?.hidden ?? [] })
}

/** Team field for a set: `{ tagActions }` or nothing. */
export function withActionSet(set: TagActionSet | null): { tagActions?: TagActionSet } {
  return set ? { tagActions: set } : {}
}

/** Team change for a new set; `tagActions: undefined` removes a set (the team is saved as a whole). */
export function actionSetChange(set: TagActionSet | null): { tagActions: TagActionSet | undefined } {
  return { tagActions: set ?? undefined }
}
