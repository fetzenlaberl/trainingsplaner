// Handing a finished file (PDF) to other apps through the device's share sheet.

/** Whether this device can hand files to other apps (share sheet, e.g. on tablets and phones). */
export function canShareFiles(): boolean {
  try {
    return typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File([''], 'x.pdf', { type: 'application/pdf' })] })
  } catch {
    return false
  }
}

/**
 * Opens the share sheet with a file. 'done' (shared or cancelled), 'blocked' (the browser wants a
 * fresh tap first, e.g. after a long PDF build) or 'unsupported'.
 */
export async function shareFile(file: File, title: string): Promise<'done' | 'blocked' | 'unsupported'> {
  if (!canShareFiles()) return 'unsupported'
  try {
    await navigator.share({ files: [file], title })
    return 'done'
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return 'done'
    if (err instanceof DOMException && err.name === 'NotAllowedError') return 'blocked'
    throw err
  }
}

/** A PDF blob as a file to share. */
export function pdfFile(blob: Blob, fileName: string): File {
  return new File([blob], fileName, { type: 'application/pdf' })
}
