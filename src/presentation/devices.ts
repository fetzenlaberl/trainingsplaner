// Devices the presentation is shown on. The choice changes the size of the text and the way it is
// operated (touch zones for the tablet, keys/remote for the TV), nothing else.

export type PresentationDevice = 'laptop' | 'ipad' | 'firetv' | 'appletv'

export const PRESENTATION_DEVICES: { value: PresentationDevice; label: string; hint: string; textScale: number; touch: boolean }[] = [
  { value: 'laptop', label: 'Windows-Laptop / Beamer', hint: 'Tastatur oder Maus; Pfeiltasten blättern', textScale: 1.15, touch: false },
  { value: 'ipad', label: 'iPad', hint: 'Antippen am Rand oder wischen', textScale: 1, touch: true },
  { value: 'firetv', label: 'Fire TV', hint: 'Fernbedienung: links/rechts blättern, Auswahl = Abspielen', textScale: 1.45, touch: false },
  { value: 'appletv', label: 'Apple TV', hint: 'Fernbedienung: links/rechts blättern, Auswahl = Abspielen', textScale: 1.45, touch: false },
]

export function deviceInfo(device: PresentationDevice) {
  return PRESENTATION_DEVICES.find((d) => d.value === device) ?? PRESENTATION_DEVICES[0]
}

export interface PresentationSettings {
  device: PresentationDevice
  /** Animation plays (off = only the picture of the first scene) */
  animate: boolean
  clock: boolean
  points: boolean
  /** Extra text size in steps (-2…+3) on top of the device */
  textStep: number
  /** Seconds per slide until the next one comes by itself (0 = off) */
  auto: number
  /** After the last slide start again (only with `auto`) */
  loop: boolean
}

/** Offered times per slide in seconds. */
export const AUTO_CHOICES = [10, 20, 30, 60]

export const DEFAULT_PRESENTATION: PresentationSettings = { device: 'laptop', animate: true, clock: false, points: false, textStep: 0, auto: 0, loop: false }

const STORAGE_KEY = 'trainingsplaner.presentation'

export function parsePresentationSettings(raw: unknown): PresentationSettings {
  const o = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  const device = PRESENTATION_DEVICES.some((d) => d.value === o.device) ? (o.device as PresentationDevice) : DEFAULT_PRESENTATION.device
  const step = typeof o.textStep === 'number' && Number.isFinite(o.textStep) ? Math.round(o.textStep) : 0
  return {
    device,
    animate: o.animate !== false,
    clock: o.clock === true,
    points: o.points === true,
    textStep: Math.min(3, Math.max(-2, step)),
    auto: AUTO_CHOICES.includes(o.auto as number) ? (o.auto as number) : 0,
    loop: o.loop === true,
  }
}

export function loadPresentationSettings(): PresentationSettings {
  try {
    return parsePresentationSettings(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'))
  } catch {
    return DEFAULT_PRESENTATION
  }
}

export function savePresentationSettings(settings: PresentationSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // Not critical: the choice is just forgotten.
  }
}

/** Factor for all text on the slide. */
export function textFactor(settings: PresentationSettings): number {
  return deviceInfo(settings.device).textScale * (1 + settings.textStep * 0.15)
}

/** Text size of a slide (px) for a window of this width. */
export function slideFontSize(settings: PresentationSettings, width: number): number {
  return Math.max(14, Math.min(40, (width / 100) * 1.1 * textFactor(settings)))
}
