import { useRef, useState } from 'react'
import type { SchockData } from '../../schocken/bank'
import { todayText } from '../../schocken/evening'
import { euro } from '../../schocken/rules'
import { downloadSchockenCsv, eveningMessage, exportSchockenPdf, records } from '../../schocken/schockenExport'
import { applyOldImport, planOldImport, readOldBackup, type OldImport } from '../../schocken/schockenImport'
import { MessageDialog } from '../MessageDialog'
import { buttonClass } from '../ui'

/** Message, PDF and CSV of the results. */
export function SchockenShare({ data }: { data: SchockData }) {
  const [message, setMessage] = useState(false)
  const [busy, setBusy] = useState(false)
  const e = data.evening
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className={buttonClass} disabled={!e || !e.roundCount} onClick={() => setMessage(true)} title={e ? undefined : 'Erst während eines Abends'}>
        💬 Nachricht
      </button>
      <button
        type="button"
        className={buttonClass}
        disabled={busy}
        onClick={() => {
          setBusy(true)
          exportSchockenPdf(data).finally(() => setBusy(false))
        }}
      >
        📄 PDF
      </button>
      <button type="button" className={buttonClass} onClick={() => downloadSchockenCsv(data)}>
        📊 CSV
      </button>
      {message && e && <MessageDialog title="Ergebnis an die Runde" initial={eveningMessage(data, e)} onClose={() => setMessage(false)} />}
    </div>
  )
}

/** Records over all evenings. */
export function SchockenRecords({ data }: { data: SchockData }) {
  const list = records(data)
  if (!list.length) return null
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
      <b className="text-slate-100">🏅 Rekorde</b>
      <ul className="flex flex-col gap-1 text-sm">
        {list.map((r) => (
          <li key={r.title} className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-slate-400">{r.title}:</span>
            <b className="text-slate-100">{r.name}</b>
            <span className="text-amber-300">{r.value}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Reads the backup file of the former Schocken app (with preview). */
export function SchockenOldImport({ data, onChange }: { data: SchockData; onChange: (change: (d: SchockData) => SchockData) => boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const [plan, setPlan] = useState<OldImport | null>(null)
  const [note, setNote] = useState('')

  async function read(file: File) {
    try {
      setPlan(planOldImport(data, readOldBackup(await file.text(), todayText())))
      setNote('')
    } catch (err) {
      setPlan(null)
      setNote((err as Error).message)
    }
  }

  const sum = (list: { cents: number }[]) => list.reduce((a, x) => a + x.cents, 0)
  const nothing = plan && !plan.entries.length && !plan.movements.length && !plan.past.length
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
      <b className="text-slate-100">📥 Alte Daten einlesen</b>
      <p className="text-sm text-slate-400">Sicherung (JSON) aus der bisherigen Schocken-App: Kasse, Ein- und Auszahlungen und die Ergebnisse des gespeicherten Abends kommen dazu. Zweimal einlesen schadet nicht.</p>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(ev) => {
          const f = ev.target.files?.[0]
          ev.target.value = ''
          if (f) void read(f)
        }}
      />
      <button type="button" className={`${buttonClass} self-start`} onClick={() => input.current?.click()}>
        Datei wählen …
      </button>
      {note && <p className="text-sm text-amber-200">{note}</p>}
      {plan && (
        <div className="flex flex-col gap-2 rounded bg-slate-800 p-2 text-sm text-slate-200">
          {nothing ? (
            <span>Alles aus dieser Datei ist schon da.</span>
          ) : (
            <ul className="list-disc pl-5">
              {plan.entries.length > 0 && (
                <li>
                  {plan.entries.length} Kassenbuchung(en) über {euro(sum(plan.entries))}, davon {euro(sum(plan.entries.filter((e) => !e.paid)))} offen
                </li>
              )}
              {plan.movements.length > 0 && <li>{plan.movements.length} Ein-/Auszahlung(en)</li>}
              {plan.past.map((p) => (
                <li key={p.id}>
                  Abend {p.date.split('-').reverse().join('.')}: {p.rows.map((r) => r.name).join(', ')}
                </li>
              ))}
            </ul>
          )}
          {plan.skipped > 0 && <span className="text-xs text-slate-400">{plan.skipped} Eintrag/Einträge schon vorhanden – übersprungen.</span>}
          <div className="flex gap-2">
            {!nothing && (
              <button
                type="button"
                className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`}
                onClick={() => {
                  if (onChange((d) => applyOldImport(d, plan, Date.now()))) {
                    setPlan(null)
                    setNote('Übernommen.')
                  }
                }}
              >
                Übernehmen
              </button>
            )}
            <button type="button" className={buttonClass} onClick={() => setPlan(null)}>
              Abbrechen
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
