// A small portrait of a player in focus: the chosen image is cut to 3:4 around its middle and
// shrunk to 240 × 320 pixels as JPEG, so it stays small in the database and in files.

import { MAX_PHOTO } from './scout'

export const PHOTO_W = 240
export const PHOTO_H = 320

/** Part of the source image that fills a w × h frame (cover, centred). */
export function coverCrop(srcW: number, srcH: number, w: number, h: number): { sx: number; sy: number; sw: number; sh: number } {
  const scale = Math.max(w / srcW, h / srcH)
  const sw = w / scale
  const sh = h / scale
  return { sx: (srcW - sw) / 2, sy: (srcH - sh) / 2, sw, sh }
}

/** Reads an image file and returns the portrait as a JPEG data URL (null if it cannot be read). */
export async function photoFromFile(file: File): Promise<string | null> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    return null
  }
  const canvas = document.createElement('canvas')
  canvas.width = PHOTO_W
  canvas.height = PHOTO_H
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const c = coverCrop(bitmap.width, bitmap.height, PHOTO_W, PHOTO_H)
  ctx.drawImage(bitmap, c.sx, c.sy, c.sw, c.sh, 0, 0, PHOTO_W, PHOTO_H)
  bitmap.close()
  for (const quality of [0.82, 0.7, 0.55]) {
    const url = canvas.toDataURL('image/jpeg', quality)
    if (url.length <= MAX_PHOTO) return url
  }
  return null
}
