// Which layout the app uses: chosen by screen size (automatic), or fixed by the user to the
// phone layout or the full tablet/PC layout (e.g. for Android tablets that count as phones,
// or to see everything on a phone). Remembered per device.

export type LayoutMode = 'auto' | 'phone' | 'full'

export const LAYOUT_MODES: { value: LayoutMode; label: string; hint: string }[] = [
  { value: 'auto', label: 'Automatisch', hint: 'Nach Bildschirmgröße' },
  { value: 'phone', label: 'Handy-Ansicht', hint: 'Abgespeckt, ohne Zeichenwerkzeuge' },
  { value: 'full', label: 'Tablet-/PC-Ansicht', hint: 'Alles, auch auf kleinen Bildschirmen' },
]

const STORAGE_KEY = 'trainingsplaner.layoutMode'
/** Below this width the full layout is shown zoomed out (as if the screen were this wide). */
export const FULL_LAYOUT_MIN_WIDTH = 1024

export function parseLayoutMode(value: unknown): LayoutMode {
  return value === 'phone' || value === 'full' ? value : 'auto'
}

let mode: LayoutMode = (() => {
  try {
    return parseLayoutMode(localStorage.getItem(STORAGE_KEY))
  } catch {
    return 'auto'
  }
})()

const listeners = new Set<() => void>()

export function getLayoutMode(): LayoutMode {
  return mode
}

export function subscribeLayoutMode(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function setLayoutMode(next: LayoutMode): void {
  mode = next
  try {
    localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // only remembered until the page is reloaded
  }
  applyViewport()
  for (const l of listeners) l()
}

/** The forced full layout on a narrow screen: the browser shows a wider page, zoomed out. */
export function viewportContent(layout: LayoutMode, screenWidth: number): string {
  return layout === 'full' && screenWidth < FULL_LAYOUT_MIN_WIDTH ? `width=${FULL_LAYOUT_MIN_WIDTH}` : 'width=device-width, initial-scale=1.0'
}

export function applyViewport(): void {
  if (typeof document === 'undefined') return
  document.querySelector('meta[name="viewport"]')?.setAttribute('content', viewportContent(mode, window.screen?.width ?? window.innerWidth))
}
