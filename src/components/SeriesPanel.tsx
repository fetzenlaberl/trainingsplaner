import { useEffect, useRef, useState } from 'react'
import type { LibraryEntry } from '../library/library'
import {
  addStep,
  createSeries,
  MAX_STEPS,
  moveStep,
  removeStep,
  seriesProgress,
  sortSeries,
  updateStep,
  type DrillSeries,
} from '../library/series'
import { deleteSeries, listSeries, putSeries } from '../library/seriesDb'
import { useCloudRevision } from '../cloud/cloudSync'
import { formatDate, type TrainingSession } from '../sessions/session'
import { todayIso } from '../store/drillHelpers'
import { DrillPicker } from './DrillPicker'
import { SeriesImportDialog } from './SeriesImportDialog'
import { parseSeriesFile, SERIES_FILE_EXTENSION, SeriesFileError, seriesToFile, type ParsedSeriesFile } from '../library/seriesFile'
import { PrintCropCheck } from './PrintCropCheck'
import { seriesPdf } from '../library/seriesPdf'
import { downloadBlob } from '../export/download'
import { shareOrDownload } from '../export/share'
import { fileNameFromTitle } from '../model/serialize'
import { TrashIcon } from './TrashIcon'
import { buttonClass, dangerButtonClass, inputClass } from './ui'

const clock = () => Date.now()

function reportError(err: unknown) {
  console.error(err)
  window.alert('Die Reihe konnte nicht gespeichert werden.')
}

/** "Reihen" in the library: drills in a fixed order from easy to hard, with a note per step. */
export function SeriesPanel({
  entries,
  sessions = [],
  initialOpenId = null,
  onChanged,
  onLibraryChanged,
}: {
  entries: LibraryEntry[]
  /** Sessions, for when each step was last trained */
  sessions?: TrainingSession[]
  initialOpenId?: string | null
  onChanged?: (all: DrillSeries[]) => void
  /** Drills were added to the library (opening a series file) */
  onLibraryChanged?: () => void
}) {
  const [all, setAll] = useState<DrillSeries[] | null>(null)
  const [openId, setOpenId] = useState<string | null>(initialOpenId)
  const [picking, setPicking] = useState(false)
  const [importing, setImporting] = useState<ParsedSeriesFile | null>(null)
  const [busy, setBusy] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const cloudRevision = useCloudRevision()

  useEffect(() => {
    let cancelled = false
    listSeries().then(
      (list) => {
        if (!cancelled) setAll(list)
      },
      (err) => {
        console.error(err)
        if (!cancelled) setAll([])
      },
    )
    return () => {
      cancelled = true
    }
  }, [cloudRevision])

  function store(next: DrillSeries) {
    const updated = [...(all ?? []).filter((s) => s.id !== next.id), next]
    setAll(updated)
    onChanged?.(updated)
    putSeries([next]).catch(reportError)
  }

  function handleNew() {
    const s = createSeries(clock())
    store(s)
    setOpenId(s.id)
  }

  function handleDelete(s: DrillSeries) {
    if (!window.confirm(`Reihe „${s.title || 'Ohne Namen'}“ löschen? Die Übungen bleiben in der Bibliothek.`)) return
    const updated = (all ?? []).filter((x) => x.id !== s.id)
    setAll(updated)
    onChanged?.(updated)
    setOpenId(null)
    deleteSeries(s.id).catch(reportError)
  }

  if (all === null) return <p className="p-4 text-sm text-slate-400">Wird geladen …</p>
  const sorted = sortSeries(all)
  const open = all.find((s) => s.id === openId) ?? null
  const byId = new Map(entries.map((e) => [e.id, e]))
  const progress = open ? seriesProgress(open, sessions, todayIso()) : null

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4">
      <div className="mx-auto flex max-w-5xl flex-col gap-4 md:flex-row md:items-start">
        <aside className={`flex flex-col gap-2 md:w-64 md:shrink-0 ${open ? 'max-md:hidden' : ''}`}>
          <div className="flex gap-2">
            <button type="button" className={`${buttonClass} flex-1 justify-center`} onClick={handleNew}>
              + Neue Reihe
            </button>
            <button type="button" className={buttonClass} onClick={() => fileInput.current?.click()} title="Eine Reihen-Datei (.reihe.json) öffnen">
              📂 Öffnen
            </button>
            <input
              ref={fileInput}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const chosen = e.target.files?.[0]
                e.target.value = ''
                if (!chosen) return
                chosen.text().then(
                  (text) => {
                    try {
                      setImporting(parseSeriesFile(text))
                    } catch (err) {
                      window.alert(err instanceof SeriesFileError ? err.message : 'Die Datei konnte nicht gelesen werden.')
                    }
                  },
                  () => window.alert('Die Datei konnte nicht gelesen werden.'),
                )
              }}
            />
          </div>
          {sorted.length === 0 && (
            <p className="text-sm text-slate-400">
              Noch keine Reihe. Eine Reihe stellt Übungen in eine feste Reihenfolge – vom Leichten zum Schweren –, die du über mehrere
              Einheiten trainierst.
            </p>
          )}
          <ul className="flex flex-col gap-1">
            {sorted.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  aria-current={s.id === openId}
                  onClick={() => setOpenId(s.id)}
                  className={`flex min-h-12 w-full flex-col rounded-lg px-3 py-1.5 text-left ${
                    s.id === openId ? 'bg-emerald-700 text-white' : 'bg-slate-900 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <span className="font-semibold">{s.title || 'Ohne Namen'}</span>
                  <span className="text-xs opacity-75">
                    {s.steps.length} {s.steps.length === 1 ? 'Schritt' : 'Schritte'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        {open ? (
          <section className="flex min-w-0 flex-1 flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className={`${buttonClass} md:hidden`} onClick={() => setOpenId(null)}>
                ← Alle Reihen
              </button>
              <input
                className={`${inputClass} min-w-40 flex-1 font-semibold`}
                aria-label="Name der Reihe"
                placeholder="z. B. Spielaufbau U13"
                maxLength={80}
                value={open.title}
                onChange={(e) => store({ ...open, title: e.target.value, updatedAt: clock() })}
              />
              <button type="button" className={dangerButtonClass} onClick={() => handleDelete(open)}>
                Reihe löschen
              </button>
            </div>
            <textarea
              className={`${inputClass} min-h-16`}
              aria-label="Ziel der Reihe"
              placeholder="Ziel der Reihe, z. B. sauber von hinten herausspielen gegen hohes Pressing"
              maxLength={1000}
              value={open.description}
              onChange={(e) => store({ ...open, description: e.target.value, updatedAt: clock() })}
            />
            <ol className="flex flex-col gap-2">
              {open.steps.map((step, index) => {
                const entry = byId.get(step.entryId)
                const p = progress?.steps[index]
                const isNext = progress?.next === index
                return (
                  <li
                    key={step.id}
                    className={`flex flex-wrap items-center gap-2 rounded-lg border p-2 ${isNext ? 'border-emerald-500 bg-emerald-900/20' : 'border-slate-700 bg-slate-800/40'}`}
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-sm font-bold text-white">
                      {index + 1}
                    </span>
                    <span className="flex h-12 w-18 shrink-0 items-center justify-center overflow-hidden rounded bg-emerald-900">
                      {entry?.thumbnail && <img src={entry.thumbnail} alt="" className="h-full w-full object-contain" />}
                    </span>
                    <div className="flex min-w-40 flex-1 flex-col gap-1">
                      <span className={`text-sm font-semibold ${entry ? 'text-white' : 'text-amber-300'}`}>
                        {entry ? entry.drill.title || 'Ohne Titel' : 'Übung nicht mehr in der Bibliothek'}
                      </span>
                      {p && (
                        <span className={`text-xs ${p.lastDate ? 'text-slate-400' : 'text-amber-300/80'}`}>
                          {[
                            p.lastDate ? `zuletzt trainiert ${formatDate(p.lastDate)}` : 'noch nie trainiert',
                            p.plannedDate ? `geplant ${formatDate(p.plannedDate)}` : '',
                            isNext ? 'als Nächstes dran' : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      )}
                      <input
                        className={`${inputClass} py-1 text-sm`}
                        aria-label={`Notiz zu Schritt ${index + 1}`}
                        placeholder="Notiz, z. B. weiter, wenn 80 % der Pässe ankommen"
                        maxLength={300}
                        value={step.note}
                        onChange={(e) => store(updateStep(open, step.id, { note: e.target.value }, clock()))}
                      />
                    </div>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        className={buttonClass}
                        aria-label="Nach oben"
                        disabled={index === 0}
                        onClick={() => store(moveStep(open, index, -1, clock()))}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className={buttonClass}
                        aria-label="Nach unten"
                        disabled={index === open.steps.length - 1}
                        onClick={() => store(moveStep(open, index, 1, clock()))}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className={dangerButtonClass}
                        aria-label="Schritt entfernen"
                        title="Schritt entfernen (die Übung bleibt in der Bibliothek)"
                        onClick={() => store(removeStep(open, step.id, clock()))}
                      >
                        <TrashIcon />
                      </button>
                    </div>
                  </li>
                )
              })}
            </ol>
            {open.steps.length === 0 && <p className="text-sm text-slate-400">Noch keine Schritte. Füge mit „+ Übung“ die erste Übung hinzu.</p>}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={buttonClass}
                disabled={open.steps.length >= MAX_STEPS || entries.length === 0}
                onClick={() => setPicking(true)}
              >
                + Übung
              </button>
              <span className="flex-1" />
              <PrintCropCheck />
              <button
                type="button"
                className={buttonClass}
                disabled={busy || open.steps.length === 0}
                title="Übersicht mit allen Schritten, dann je Schritt eine Seite mit Bild und Beschreibung"
                onClick={() => {
                  setBusy(true)
                  seriesPdf(open, entries)
                    .then(({ blob, fileName }) => downloadBlob(blob, fileName))
                    .catch((err) => {
                      console.error(err)
                      window.alert('Das PDF konnte nicht erstellt werden.')
                    })
                    .finally(() => setBusy(false))
                }}
              >
                {busy ? 'PDF wird erstellt …' : '📄 PDF'}
              </button>
              <button
                type="button"
                className={buttonClass}
                disabled={open.steps.length === 0}
                title="Reihe mit allen Übungen als Datei – für Co-Trainer oder ein anderes Gerät"
                onClick={() => {
                  const title = open.title.trim() || 'Übungsreihe'
                  const file = new File([seriesToFile(open, entries)], `${fileNameFromTitle(title)}${SERIES_FILE_EXTENSION}`, { type: 'application/json' })
                  shareOrDownload(file, title).catch((err) => {
                    console.error(err)
                    window.alert('Die Datei konnte nicht erstellt werden.')
                  })
                }}
              >
                💾 Als Datei
              </button>
            </div>
          </section>
        ) : (
          sorted.length > 0 && <p className="hidden text-sm text-slate-400 md:block">Wähle links eine Reihe oder lege eine neue an.</p>
        )}
      </div>
      {importing && (
        <SeriesImportDialog
          file={importing}
          entries={entries}
          onClose={() => setImporting(null)}
          onImported={(series, added) => {
            const updated = [...(all ?? []), series]
            setAll(updated)
            onChanged?.(updated)
            setOpenId(series.id)
            setImporting(null)
            if (added.length) onLibraryChanged?.()
          }}
        />
      )}
      {picking && open && (
        <DrillPicker
          entries={entries}
          onPick={(entry) => {
            store(addStep(open, entry.id, clock()))
            setPicking(false)
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  )
}
