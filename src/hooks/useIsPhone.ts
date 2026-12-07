import { useSyncExternalStore } from 'react'
import { getLayoutMode, setLayoutMode, subscribeLayoutMode, type LayoutMode } from '../settings/layoutMode'
import { useViewStore } from '../store/viewStore'

/** Small screens get the reduced phone layout: narrow portrait, or a low landscape touch screen. */
export const PHONE_QUERY = '(max-width: 639px), (max-height: 499px) and (pointer: coarse)'

/** Phone layout: fixed by the user's choice (layoutMode), otherwise by the screen size. */
export function isPhoneScreen(): boolean {
  const mode = getLayoutMode()
  if (mode !== 'auto') return mode === 'phone'
  return typeof window !== 'undefined' && window.matchMedia(PHONE_QUERY).matches
}

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia(PHONE_QUERY)
  media.addEventListener('change', onChange)
  const unsubscribe = subscribeLayoutMode(onChange)
  return () => {
    media.removeEventListener('change', onChange)
    unsubscribe()
  }
}

/** True while the phone layout applies (updates when the device is rotated). */
export function useIsPhone(): boolean {
  return useSyncExternalStore(subscribe, isPhoneScreen, () => false)
}

/** The layout chosen by the user (Automatisch / Handy / Tablet-PC). */
export function useLayoutMode(): LayoutMode {
  return useSyncExternalStore(subscribeLayoutMode, getLayoutMode, () => 'auto' as LayoutMode)
}

/** Switches the layout; the phone layout has no editor tools or drawing board, so it opens the library. */
export function chooseLayout(next: LayoutMode): void {
  setLayoutMode(next)
  const { view, setView } = useViewStore.getState()
  if (isPhoneScreen() && view !== 'library' && view !== 'sessions' && view !== 'journal') setView('library')
}
