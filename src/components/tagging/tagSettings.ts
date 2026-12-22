// How tagging is operated on this device (a preference, not match data): the order of the
// taps and whether the chosen player stays chosen after a tag.

export type TagOrder = 'playerFirst' | 'actionFirst'

export interface TagSettings {
  order: TagOrder
  keepPlayer: boolean
  /** "📍 Ort": ask for the place after actions where a place is useful */
  askPlace: boolean
  /** Ask for the place after every action */
  placeAlways: boolean
  /** Ask for the part of the goal (and the place of the assist) after shots on target and goals */
  goalDetails: boolean
  /** 🎙 keeps listening while the command line is open */
  voiceContinuous: boolean
}

const KEY = 'trainingsplaner.tagSettings'

export const DEFAULT_TAG_SETTINGS: TagSettings = { order: 'playerFirst', keepPlayer: false, askPlace: false, placeAlways: false, goalDetails: false, voiceContinuous: false }

export function loadTagSettings(): TagSettings {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<TagSettings> | null
    return {
      order: v?.order === 'actionFirst' ? 'actionFirst' : 'playerFirst',
      keepPlayer: v?.keepPlayer === true,
      askPlace: v?.askPlace === true,
      placeAlways: v?.placeAlways === true,
      goalDetails: v?.goalDetails === true,
      voiceContinuous: v?.voiceContinuous === true,
    }
  } catch {
    return DEFAULT_TAG_SETTINGS
  }
}

export function saveTagSettings(settings: TagSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings))
  } catch {
    // Not remembered; still used now.
  }
}

/** Short vibration after a tag, where the device supports it. */
export function buzz(): void {
  try {
    navigator.vibrate?.(30)
  } catch {
    // No vibration – fine.
  }
}
