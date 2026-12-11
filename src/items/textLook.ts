// Limits of the text look settings, shared by loading and editing.

export const MIN_LINE_HEIGHT = 0.8
export const MAX_LINE_HEIGHT = 2
export const DEFAULT_BAND_ALPHA = 0.7

/** Lean of a text in 3D in steps of 5 degrees within 0–90 (0 = upright). */
export function clampTilt(v: number): number {
  return Math.min(90, Math.max(0, Math.round(v / 5) * 5))
}

/** Line height in steps of 0.05 within 0.8–2. */
export function clampLineHeight(v: number): number {
  return Math.min(MAX_LINE_HEIGHT, Math.max(MIN_LINE_HEIGHT, Math.round(v * 20) / 20))
}

/** Opacity of the band behind a text, in whole percent within 10–100 %. */
export function clampBandAlpha(v: number): number {
  return Math.min(1, Math.max(0.1, Math.round(v * 100) / 100))
}
