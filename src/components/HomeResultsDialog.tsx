import { useEffect, useRef, useState } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { homeStatusInfo, periodLabel, type HomeProgram } from '../teams/homeProgram'
import { linesOf, pdfTexts } from '../teams/homePlanImport'
import { applyResults, resultsFromChat, resultsFromCsv, type ResultsRead } from '../teams/homeResultsImport'
import { markColor } from '../teams/performance'
import { playerLabel, type Team } from '../teams/team'
import { buttonClass, inputClass } from './ui'

const clock = () => Date.now()

/** A table when the first line has several ; or tab separated cells and is no chat line. */
function looksLikeTable(text: string): boolean {
  const first = text.replace(/^﻿/, '').split(/\r?\n/).find((l) => l.trim()) ?? ''
  if (/^\[?\d{1,2}\.\d{1,2}\.\d{2,4},?\s+\d{1,2}:\d{2}/.test(first)) return false
  return first.split(';').length >= 3 || first.split('\t').length >= 3
}

/**
 * "Ergebnisse einlesen": paste messages from the group chat or a table, or open a CSV/TXT/PDF file;
 * the preview shows who did which unit, ticked entries are written into the programme.
 */
export function HomeResultsDialog({
  program,
  team,
  shown,
  onClose,
  onApply,
}: {
  program: HomeProgram
  team: Team
  /** Period shown in the editor: for lines without day or unit */
  shown: string
  onClose: () => void
  onApply: (p: HomeProgram) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  const fileInput = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [read, setRead] = useState<ResultsRead | null>(null)
  const [skipped, setSkipped] = useState<Set<number>>(new Set())
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const analyse = (value: string) => {
    setRead(looksLikeTable(value) ? resultsFromCsv(value, program, team) : resultsFromChat(value, program, team, shown))
    setSkipped(new Set())
  }

  async function openFile(file: File) {
    setBusy(true)
    try {
      const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
      const value = isPdf ? (await pdfTexts(file)).flatMap((page) => linesOf(page.filter((t) => t.str.trim()))).join('\n') : await file.text()
      setText(value)
      analyse(value)
    } catch (err) {
      console.error(err)
      window.alert('Die Datei konnte nicht gelesen werden.')
    } finally {
      setBusy(false)
    }
  }

  const byId = new Map(team.players.map((p) => [p.id, p]))
  const chosen = read ? read.hits.filter((_, i) => !skipped.has(i)) : []

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="home-results-title"
        className="flex max-h-full w-full max-w-2xl flex-col gap-3 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none"
      >
        <h2 id="home-results-title" className="text-base font-semibold text-white">
          Ergebnisse einlesen
        </h2>
        <p className="text-xs text-slate-400">
          Meldungen aus der Gruppe einfügen (z. B. „[28.12.26, 19:03] Max Muster: A + Kraft erledigt“ oder „Max: B gemacht, Note 4“) oder eine Tabelle/CSV (Name, dann je Einheit ✓/½/✗ bzw. ja/nein, optional
          Spalte „Note“ 0–5; alte Noten 6–10 werden umgerechnet). Erkannt werden Spielername, Einheit (über Wörter wie A, B, DP1, Kraft und den Tag) und „nicht“/„teilweise“.
        </p>
        <textarea
          className={`${inputClass} min-h-32 font-mono text-xs`}
          aria-label="Text mit Ergebnissen"
          placeholder="Hier einfügen …"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setRead(null)
          }}
        />
        <div className="flex flex-wrap gap-2">
          <button type="button" className={`${buttonClass} !bg-emerald-700 hover:!bg-emerald-600`} disabled={!text.trim()} onClick={() => analyse(text)}>
            Erkennen
          </button>
          <button type="button" className={buttonClass} disabled={busy} onClick={() => fileInput.current?.click()}>
            {busy ? 'Wird gelesen …' : '📂 Datei (CSV, TXT, PDF)'}
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".csv,.txt,.pdf,text/csv,text/plain,application/pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void openFile(file)
            }}
          />
        </div>
        {read && (
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-white">
              Erkannt: {read.hits.length} {read.hits.length === 1 ? 'Eintrag' : 'Einträge'}
            </h3>
            {read.hits.length > 0 && (
              <ul className="flex flex-col divide-y divide-slate-800 rounded-lg border border-slate-700">
                {read.hits.map((h, i) => {
                  const p = byId.get(h.playerId)
                  const status = h.status ? homeStatusInfo(h.status) : null
                  return (
                    <li key={i}>
                      <label className="flex min-h-11 items-center gap-2 px-3 py-1.5 text-sm text-slate-200">
                        <input
                          type="checkbox"
                          className="h-5 w-5 accent-emerald-500"
                          checked={!skipped.has(i)}
                          onChange={() =>
                            setSkipped((set) => {
                              const next = new Set(set)
                              if (next.has(i)) next.delete(i)
                              else next.add(i)
                              return next
                            })
                          }
                        />
                        <span className="w-32 shrink-0 truncate font-semibold">{p ? playerLabel(p) : '?'}</span>
                        <span className="min-w-0 flex-1 truncate text-slate-300">{periodLabel(h.period, program)}</span>
                        {status && (
                          <span className="font-bold" style={{ color: status.color }} title={status.name}>
                            {status.short}
                          </span>
                        )}
                        {h.score !== null && (
                          <span className="rounded px-1.5 text-xs font-semibold" style={{ backgroundColor: markColor(h.score), color: h.score === 3 || h.score === 0 ? '#0f172a' : '#ffffff' }}>
                            Note {h.score}
                          </span>
                        )}
                      </label>
                      <p className="truncate px-10 pb-1 text-xs text-slate-500" title={h.source}>
                        {h.source}
                      </p>
                    </li>
                  )
                })}
              </ul>
            )}
            {read.unknown.length > 0 && (
              <details className="rounded-lg border border-amber-700/60 bg-amber-900/20 px-3 py-2 text-xs text-amber-200">
                <summary className="cursor-pointer">{read.unknown.length} Zeilen nicht zugeordnet (Spieler oder Einheit unklar)</summary>
                <ul className="mt-1 flex flex-col gap-0.5">
                  {read.unknown.slice(0, 50).map((line, i) => (
                    <li key={i} className="truncate">
                      {line}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={buttonClass} onClick={onClose}>
            Abbrechen
          </button>
          <button type="button" className={`${buttonClass} !bg-emerald-700 hover:!bg-emerald-600`} disabled={chosen.length === 0} onClick={() => onApply(applyResults(program, chosen, clock()))}>
            {chosen.length} eintragen
          </button>
        </div>
      </div>
    </div>
  )
}
