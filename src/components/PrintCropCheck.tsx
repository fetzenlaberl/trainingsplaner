import { usePrintCropStore, usePrintScenesStore } from '../store/printCropStore'

/** "🔍 Nur Ausschnitt drucken" next to a PDF button: the same setting as in the menu "Datei". */
export function PrintCropCheck({ label = 'Nur Ausschnitt drucken' }: { label?: string }) {
  const { on, toggle } = usePrintCropStore()
  return (
    <label className="flex min-h-10 items-center gap-1.5 text-sm text-slate-300" title="Kleine Übungen größer drucken: nur der Teil des Felds, der gebraucht wird. Übungen über das ganze Feld bleiben ganz.">
      <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={on} onChange={toggle} />
      🔍 {label}
    </label>
  )
}

/** "🎬 Alle Szenen zeigen" at the PDF of a session, home programme or series. */
export function PrintScenesCheck() {
  const { on, toggle } = usePrintScenesStore()
  return (
    <label className="flex min-h-10 items-center gap-1.5 text-sm text-slate-300" title="Übungen mit mehreren Szenen bekommen alle Bilder mit Nummer und Bildunterschrift statt nur der ersten Szene.">
      <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={on} onChange={toggle} />
      🎬 Alle Szenen zeigen
    </label>
  )
}
