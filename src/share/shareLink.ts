// Shares a drill as a link without a server: the drill is packed (fflate) into the part of
// the address after "#", which browsers never send to the web server.

import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate'
import { DrillFileError, FILE_FORMAT, FILE_VERSION, parseDrill } from '../model/serialize'
import type { Drill } from '../model/types'

/** Name of the hash parameter that carries the drill. */
const HASH_KEY = 'uebung'
/** Version of the link encoding (not of the drill file format), for later changes. */
const LINK_VERSION = '1'

/** Most characters a QR code can hold in byte mode with the lowest error correction (version 40-L). */
export const QR_MAX_LENGTH = 2953

export interface ShareOptions {
  /** Removes the name tags of the players (default: true) */
  withoutNames?: boolean
}

export interface SharePrepared {
  drill: Drill
  /** Imported pictures, crests or a background picture were left out */
  droppedPictures: boolean
}

/**
 * The drill as it goes into the link: without imported pictures (they would make the link
 * huge) and, unless asked otherwise, without player names.
 */
export function prepareForSharing(drill: Drill, options: ShareOptions = {}): SharePrepared {
  const withoutNames = options.withoutNames ?? true
  const pictureIds = Object.keys(drill.images ?? {})
  let droppedPictures = pictureIds.length > 0 || drill.pitch.background !== undefined
  const scenes = drill.scenes.map((scene) => ({
    ...scene,
    items: scene.items
      .filter((item) => {
        if (item.type !== 'image') return true
        droppedPictures = true
        return false
      })
      .map((item) => {
        let next = item
        if (item.type === 'crest' && item.label !== '') {
          droppedPictures = true
          next = { ...next, label: '' }
        }
        if (withoutNames && item.name) next = { ...next, name: '' }
        return next
      }),
  }))
  const pitch = { ...drill.pitch }
  delete pitch.background
  delete pitch.backgroundOpacity
  if (pitch.surround?.crest) {
    pitch.surround = { ...pitch.surround }
    delete pitch.surround.crest
  }
  if (pitch.turf?.picture) {
    pitch.turf = { ...pitch.turf }
    delete pitch.turf.picture
  }
  const shared: Drill = { ...drill, pitch, scenes }
  delete shared.images
  return { drill: shared, droppedPictures }
}

/** Compact JSON: no spaces, numbers rounded to hundredths (1 cm is plenty on a pitch). */
export function compactJson(drill: Drill): string {
  return JSON.stringify({ format: FILE_FORMAT, version: FILE_VERSION, ...drill }, (_key, value: unknown) =>
    typeof value === 'number' && !Number.isInteger(value) ? Math.round(value * 100) / 100 : value,
  )
}

export function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function fromBase64Url(text: string): Uint8Array {
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/** The hash part ("#uebung=…") for a drill that is already prepared for sharing. */
export function encodeDrillHash(drill: Drill): string {
  const packed = deflateSync(strToU8(compactJson(drill)), { level: 9 })
  return `#${HASH_KEY}=${LINK_VERSION}.${toBase64Url(packed)}`
}

/** Full link to share: the app's own address (without an old hash) plus the drill. */
export function shareUrl(drill: Drill, base: string): string {
  return base.replace(/#.*$/, '') + encodeDrillHash(drill)
}

/** True if the hash carries a shared drill (it may still turn out to be broken). */
export function hasDrillHash(hash: string): boolean {
  return new RegExp(`^#?${HASH_KEY}=`).test(hash)
}

/** Reads a shared drill from the hash. Throws DrillFileError with a German message. */
export function decodeDrillHash(hash: string): Drill {
  const match = new RegExp(`^#?${HASH_KEY}=([^.&]+)\\.([A-Za-z0-9_-]+)`).exec(hash)
  if (!match) throw new DrillFileError('Der Link enthält keine Übung.')
  if (match[1] !== LINK_VERSION) {
    throw new DrillFileError('Der Link stammt aus einer neueren Version des Trainingsplaners.')
  }
  let text: string
  try {
    text = strFromU8(inflateSync(fromBase64Url(match[2])))
  } catch {
    throw new DrillFileError('Der Link ist unvollständig oder beschädigt. Bitte den ganzen Link noch einmal kopieren.')
  }
  try {
    return parseDrill(text)
  } catch (error) {
    if (error instanceof DrillFileError) {
      throw new DrillFileError(error.message.replace(/^Die Datei/, 'Der Link'))
    }
    throw error
  }
}
