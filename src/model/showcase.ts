// "Showcase-Stil mit einem Tipp" (phase AB5): one tap gives a drill the presentation look –
// stadium grass, players as discs, texts/crests/pictures and coaching labels on the grass,
// spotlights under highlighted players, coaching labels typed in, and a 3D camera.

import { DISC_TYPES } from '../perspective/upright'
import { SPOT_TYPES } from '../items/spotlight'
import type { Camera, Item, Scene } from './types'
import type { PitchStyle } from '../field/pitchStyle'

/** Camera of the showcase look (from the stand, a little turned off the middle). */
export const SHOWCASE_CAMERA: Pick<Camera, 'on' | 'tilt' | 'turn'> = { on: true, tilt: 52, turn: 0 }

export const SHOWCASE_GRASS = 'grassPro'

function showcaseItem(item: Item): Item {
  const next: Item = { ...item }
  if (DISC_TYPES.includes(item.type)) next.flat = true
  if (item.type === 'text') next.textFlat = true
  if (item.type === 'crest' || item.type === 'image') next.flat = true
  if (item.type === 'textbox' && item.box?.shape === 'label') {
    next.flat = true
    next.typeIn = true
  }
  if (item.highlight && SPOT_TYPES.includes(item.type)) next.spot = true
  return next
}

/** Pitch and scenes in the showcase look; a stadium grass already chosen stays. */
export function showcaseLook(pitch: PitchStyle, scenes: Scene[]): { pitch: PitchStyle; scenes: Scene[] } {
  const nextPitch: PitchStyle = { ...pitch }
  if (!String(pitch.color).startsWith(SHOWCASE_GRASS)) {
    nextPitch.color = SHOWCASE_GRASS as PitchStyle['color']
    delete nextPitch.gradient
    delete nextPitch.turf
  }
  return { pitch: nextPitch, scenes: scenes.map((scene) => ({ ...scene, items: scene.items.map(showcaseItem) })) }
}
