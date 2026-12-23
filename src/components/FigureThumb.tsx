import { useFigureThumbs } from '../realfigures/figureThumbs'

/** Preview picture of a realistic figure (209 × 224 pixels, on grass). */
export function FigureThumb({ id, className }: { id: string; className: string }) {
  const src = useFigureThumbs()[id]
  return src ? <img src={src} alt="" draggable={false} className={`rounded object-cover ${className}`} /> : <span className={`rounded bg-emerald-800 ${className}`} />
}
