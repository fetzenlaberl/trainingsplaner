export const OPEN_EVENT = 'trainingsplaner:tip-online'

/** Opens "Mittippen": with a code the join form (or the round, if already joined), without the list. */
export function openTipRound(code?: string) {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: code ?? null }))
}
