/** Reads a picture file and shrinks it to a small PNG (data URL) for the form header. Nothing is uploaded. */
export async function crestFromFile(file: File, size = 200): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Das ist kein Bild.')
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error('Das Bild konnte nicht geöffnet werden.'))
      i.src = url
    })
    const scale = Math.min(1, size / Math.max(img.naturalWidth, img.naturalHeight))
    const w = Math.max(1, Math.round(img.naturalWidth * scale))
    const h = Math.max(1, Math.round(img.naturalHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Das Bild konnte nicht verkleinert werden.')
    ctx.drawImage(img, 0, 0, w, h)
    return canvas.toDataURL('image/png')
  } finally {
    URL.revokeObjectURL(url)
  }
}
