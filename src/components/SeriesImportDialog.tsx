import { useRef, useState } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import type { LibraryEntry } from '../library/library'
import { createThumbnail } from '../library/libraryActions'
import { putEntries } from '../library/libraryDb'
import type { DrillSeries } from '../library/series'
import { putSeries } from '../library/seriesDb'
import { libraryForSeries, seriesFromFile, type ParsedSeriesFile } from '../library/seriesFile'
import { buttonClass } from './ui'

const clock = () => Date.now()

interface Props {
  file: ParsedSeriesFile
  entries: LibraryEntry[]
  onClose: () => void
  /** The stored series and the drills added to the library */
  onImported: (series: DrillSeries, added: LibraryEntry[]) => void
}

/** Preview of an opened series file: its steps, which drills are already in the library. */
export function SeriesImportDialog({ file, entries, onClose, onImported }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  const [now] = useState(clock)
  const [saving, setSaving] = useState(false)
  const library = libraryForSeries(file, entries, now)
  const addedIds = new Set(library.added.map((e) => e.id))
  const known = new Set(library.ids.filter((id) => !addedIds.has(id))).size

  async function confirm() {
    setSaving(true)
    try {
      const added = await Promise.all(library.added.map(async (e) => ({ ...e, thumbnail: await createThumbnail(e.drill) })))
      const series = seriesFromFile(file, library.ids, clock())
      if (added.length) await putEntries(added)
      await putSeries([series])
      onImported(series, added)
    } catch (err) {
      console.error(err)
      setSaving(false)
      window.alert('Die Reihe konnte nicht gespeichert werden.')
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget && !saving) onClose()
      }}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="series-import-title"
        className="flex max-h-full w-full max-w-lg flex-col gap-3 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none"
      >
        <h2 id="series-import-title" className="text-base font-semibold text-white">
          Übungsreihe öffnen
        </h2>
        <div className="rounded-lg bg-slate-800 p-3 text-sm">
          <div className="font-semibold text-white">{file.title || 'Übungsreihe'}</div>
          {file.description && <div className="mt-1 line-clamp-3 text-slate-300">{file.description}</div>}
          <ol className="mt-2 flex flex-col gap-0.5 text-slate-300">
            {file.steps.map((s, i) => (
              <li key={i}>
                {i + 1}. {file.drills[s.drill]?.drill.title || 'Übung ohne Titel'}
                {s.note && <span className="text-slate-400"> – {s.note}</span>}
              </li>
            ))}
          </ol>
        </div>
        <p className="text-sm text-slate-300">
          {file.drills.length === 0
            ? 'Keine Übungen in der Datei.'
            : `${file.drills.length} ${file.drills.length === 1 ? 'Übung' : 'Übungen'}: ${known} schon in der Bibliothek, ${library.added.length} ${library.added.length === 1 ? 'kommt' : 'kommen'} neu dazu.`}
        </p>
        <div className="flex justify-end gap-2">
          <button type="button" className={buttonClass} disabled={saving} onClick={onClose}>
            Abbrechen
          </button>
          <button type="button" className={`${buttonClass} !bg-emerald-700 hover:!bg-emerald-600`} disabled={saving} onClick={() => void confirm()}>
            {saving ? 'Wird gespeichert …' : 'Übernehmen'}
          </button>
        </div>
      </div>
    </div>
  )
}
