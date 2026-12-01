import qrcode from 'qrcode-generator'
import { useMemo } from 'react'

/** Dark modules of the QR code for a text, or null if it does not fit into a QR code. */
export function qrModules(text: string): boolean[][] | null {
  try {
    // Type 0 = smallest version that fits; error correction L leaves the most room for data.
    const qr = qrcode(0, 'L')
    qr.addData(text, 'Byte')
    qr.make()
    const count = qr.getModuleCount()
    return Array.from({ length: count }, (_, row) => Array.from({ length: count }, (_, col) => qr.isDark(row, col)))
  } catch {
    return null
  }
}

/** QR code drawn as SVG (black on white with the usual quiet zone). */
export function QrCode({ text, size = 300, label }: { text: string; size?: number; label: string }) {
  const modules = useMemo(() => qrModules(text), [text])
  if (!modules) return null
  const quiet = 4
  const count = modules.length + quiet * 2
  // Whole pixels per module keep the edges sharp, so cameras read even dense codes.
  const pixels = count * Math.max(2, Math.floor(size / count))
  // One path for all dark modules keeps the SVG small even for big codes.
  let path = ''
  modules.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark) path += `M${x + quiet} ${y + quiet}h1v1h-1z`
    }),
  )
  return (
    <svg
      role="img"
      aria-label={label}
      width={pixels}
      height={pixels}
      style={{ maxWidth: '100%', height: 'auto' }}
      viewBox={`0 0 ${count} ${count}`}
      shapeRendering="crispEdges"
      className="rounded-md bg-white"
    >
      <rect width={count} height={count} fill="#ffffff" />
      <path d={path} fill="#000000" />
    </svg>
  )
}
