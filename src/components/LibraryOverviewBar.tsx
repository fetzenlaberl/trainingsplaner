import { useState } from 'react'
import type { LibraryEntry } from '../library/library'
import type { OverviewSize } from '../export/overview'
import { downloadBlob } from '../export/download'
import { buttonClass } from './ui'

const SIZE_KEY = 'trainingsplaner.overviewSize'

function loadSize(): OverviewSize {
  try {
    return localStorage.getItem(SIZE_KEY) === '6' ? 6 : 4
  } catch {
    return 4
  }
}

interface Props {
  picking: boolean
  /** Chosen drills in the order they were tapped */
  picked: LibraryEntry[]
  onStart: () => void
  /** Opens "Bewegung umstellen" */
  onUpgrade: () => void
  onAllVisible: () => void
  onNone: () => void
  onDone: () => void
}

/** "☐ Übersicht drucken": choose drills in the library and print them 4 or 6 per A4 page. */
export function OverviewBar({ picking, picked, onStart, onUpgrade, onAllVisible, onNone, onDone }: Props) {
  const [size, setSize] = useState<OverviewSize>(loadSize)
  const [busy, setBusy] = useState(false)
  if (!picking) {
    return (
      <div className="mb-3 flex flex-wrap justify-end gap-2">
        <button type="button" className={`${buttonClass} text-xs`} onClick={onUpgrade} title="„Echtes Tempo“ und „Haltung automatisch“ in vielen Übungen auf einmal einschalten">
          🏃 Bewegung umstellen …
        </button>
        <button type="button" className={`${buttonClass} text-xs`} onClick={onStart} title="Mehrere Übungen auswählen und 4 oder 6 pro A4-Seite drucken">
          ☐ Übersicht drucken …
        </button>
      </div>
    )
  }
  const chooseSize = (next: OverviewSize) => {
    setSize(next)
    try {
      localStorage.setItem(SIZE_KEY, String(next))
    } catch {
      // Only a convenience.
    }
  }
  async function print() {
    setBusy(true)
    try {
      const { overviewPdf } = await import('../export/overviewPdf')
      const blob = await overviewPdf(picked, size, 'Übungsübersicht')
      downloadBlob(blob, 'Übungsübersicht.pdf')
    } catch (err) {
      console.error(err)
      window.alert('Die Übersicht konnte nicht erstellt werden. Bitte versuche es noch einmal.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div
      role="toolbar"
      aria-label="Übersicht drucken"
      className="sticky top-0 z-10 mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-sky-600 bg-slate-900/95 p-2 text-sm text-slate-200 shadow-lg"
    >
      <span className="font-semibold">{picked.length === 0 ? 'Übungen antippen' : `${picked.length} ausgewählt`}</span>
      <button type="button" className={`${buttonClass} text-xs`} onClick={onAllVisible}>
        Alle sichtbaren
      </button>
      <button type="button" className={`${buttonClass} text-xs`} onClick={onNone} disabled={picked.length === 0}>
        Keine
      </button>
      <div role="group" aria-label="Übungen pro Seite" className="flex gap-1">
        {([4, 6] as const).map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={size === n}
            onClick={() => chooseSize(n)}
            className={`min-h-10 rounded-md px-3 text-xs font-semibold ${size === n ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
          >
            {n} pro Seite
          </button>
        ))}
      </div>
      <button
        type="button"
        className={`${buttonClass.replace('bg-slate-800', 'bg-emerald-700').replace('hover:bg-slate-700', 'hover:bg-emerald-600')} text-white`}
        disabled={picked.length === 0 || busy}
        onClick={() => void print()}
      >
        {busy ? 'PDF wird erstellt …' : '🖨 PDF erstellen'}
      </button>
      <button type="button" className={`${buttonClass} ml-auto text-xs`} onClick={onDone}>
        Fertig
      </button>
    </div>
  )
}
