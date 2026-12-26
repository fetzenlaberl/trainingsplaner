// "Meine Rasen": own turfs of the turf editor saved by name, for every drill. A saved turf brings its
// picture and the light along and does not depend on a drill.

import { fieldSize, type FieldType } from './dimensions'
import {
  LIGHT_KINDS,
  LIGHT_SOURCES,
  LIGHTING_OPTIONS,
  parseTurf,
  resolveLighting,
  turfFromPitch,
  withTurf,
  type Lighting,
  type LightKind,
  type LightSource,
  type OwnTurf,
  type PitchStyle,
  type TurfPicture,
} from './pitchStyle'

export interface SavedTurf {
  id: string
  name: string
  turf: OwnTurf
  /** The picture on the turf as data URL (`turf.picture.image` is only a placeholder here) */
  image?: string
  lighting: Lighting
  lightSource?: LightSource
  lightKind?: LightKind
  /** Saved in portrait: there the picture is turned to stand upright on the screen */
  portrait?: true
  createdAt: number
  updatedAt: number
}

export const MAX_TURF_NAME = 60
/** Stands for the id in `Drill.images`, which every drill gives anew */
const PLACEHOLDER = 'saved'

export const cleanTurfName = (name: string) => name.replace(/\s+/g, ' ').trim().slice(0, MAX_TURF_NAME).trim()

export function createTurfId(): string {
  return `turf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

/** The turf on the pitch (also that of a usual design) as a saved one. */
export function savedTurfFrom(pitch: PitchStyle, images: Record<string, string>, name: string, id: string, now: number): SavedTurf {
  const { picture, ...turf } = turfFromPitch(pitch)
  const image = picture && images[picture.image]
  return {
    id,
    name: cleanTurfName(name),
    turf: { ...turf, ...(image ? { picture: { ...picture, image: PLACEHOLDER } } : {}) },
    ...(image ? { image } : {}),
    lighting: resolveLighting(pitch),
    ...(pitch.lightSource ? { lightSource: pitch.lightSource } : {}),
    ...(pitch.lightKind ? { lightKind: pitch.lightKind } : {}),
    ...(pitch.orientation === 'portrait' ? { portrait: true as const } : {}),
    createdAt: now,
    updatedAt: now,
  }
}

/** The pitch with a saved turf; `image` is the id its picture has in the drill. */
export function withSavedTurf(pitch: PitchStyle, fieldType: FieldType, saved: SavedTurf, image: string | undefined): PitchStyle {
  const lit: PitchStyle = { ...pitch, lighting: saved.lighting }
  delete lit.lightSource
  delete lit.lightKind
  if (saved.lightSource) lit.lightSource = saved.lightSource
  if (saved.lightKind) lit.lightKind = saved.lightKind
  const { picture, ...turf } = saved.turf
  return withTurf(lit, picture && image ? { ...turf, picture: { ...placed(picture, saved, pitch, fieldType), image } } : turf)
}

/** The picture upright on the screen as it was saved, and on the pitch even if that is a smaller one. */
function placed(picture: TurfPicture, saved: SavedTurf, pitch: PitchStyle, fieldType: FieldType): TurfPicture {
  const { turn: before = 0, ...next } = picture
  if (picture.mode === 'grass') return picture
  const portrait = pitch.orientation === 'portrait'
  const turn = (before + (portrait === (saved.portrait === true) ? 0 : portrait ? 90 : 270)) % 360
  const field = fieldSize(fieldType, pitch.area)
  if (next.x > field.length || next.y > field.width) {
    next.x = field.length / 2
    next.y = field.width / 2
    next.size = Math.min(next.size, Math.max(3, Math.round(field.length * 0.3)))
  }
  return { ...next, ...(turn === 90 || turn === 180 || turn === 270 ? { turn } : {}) }
}

/** Does the pitch look exactly like this saved turf? */
export function showsSavedTurf(pitch: PitchStyle, fieldType: FieldType, images: Record<string, string>, saved: SavedTurf): boolean {
  if (!pitch.turf) return false
  const id = pitch.turf.picture?.image
  if ((id && images[id]) !== saved.image) return false
  const looks = (p: PitchStyle) => JSON.stringify([parseTurf(p.turf), p.lighting, p.lightSource ?? 'center', p.lightKind ?? 'spot'])
  return looks(withSavedTurf(pitch, fieldType, saved, id)) === looks(pitch)
}

/** Reads a saved turf from IndexedDB, a backup or Google Drive; null if it is broken. */
export function savedTurfFromData(value: unknown): SavedTurf | null {
  if (typeof value !== 'object' || value === null) return null
  const v = value as Record<string, unknown>
  if (typeof v.id !== 'string' || v.id === '' || typeof v.name !== 'string') return null
  if (typeof v.createdAt !== 'number' || typeof v.updatedAt !== 'number') return null
  const turf = parseTurf(v.turf)
  const name = cleanTurfName(v.name)
  if (!turf || name === '') return null
  const image = turf.picture && typeof v.image === 'string' && v.image.startsWith('data:image/') ? v.image : undefined
  // Without its picture the turf itself is still good.
  if (!image) delete turf.picture
  const lighting = LIGHTING_OPTIONS.find((o) => o.value !== null && o.value === v.lighting)?.value ?? 'soft'
  const lightSource = LIGHT_SOURCES.find((o) => o.value === v.lightSource)?.value
  const lightKind = LIGHT_KINDS.find((o) => o.value === v.lightKind)?.value
  return {
    id: v.id,
    name,
    turf,
    ...(image ? { image } : {}),
    lighting,
    ...(lightSource ? { lightSource } : {}),
    ...(lightKind ? { lightKind } : {}),
    ...(v.portrait === true ? { portrait: true as const } : {}),
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
  }
}
