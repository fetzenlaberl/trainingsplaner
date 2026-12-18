// Makes a picture small enough for the online data of a tip game (a JPEG data address, at most MAX_PICTURE).

import { MAX_PICTURE } from './tipGame'

const LONGEST_SIDE = 1100

function toJpeg(source: CanvasImageSource, width: number, height: number): string {
  let scale = Math.min(1, LONGEST_SIDE / Math.max(width, height))
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas')
  for (let round = 0; round < 8; round++) {
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
    for (const quality of [0.8, 0.65, 0.5]) {
      const url = canvas.toDataURL('image/jpeg', quality)
      if (url.length <= MAX_PICTURE) return url
    }
    scale *= 0.8
  }
  throw new Error('too big')
}

/** A picture file → small JPEG data address (rejects when it cannot be read as an image). */
export async function compressPicture(file: Blob): Promise<string> {
  const bitmap = await createImageBitmap(file)
  try {
    return toJpeg(bitmap, bitmap.width, bitmap.height)
  } finally {
    bitmap.close()
  }
}

/** A drawn canvas (e.g. the match day image) → small JPEG data address. */
export function compressCanvas(canvas: HTMLCanvasElement): string {
  return toJpeg(canvas, canvas.width, canvas.height)
}
