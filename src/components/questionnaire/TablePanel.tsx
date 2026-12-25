import { useState, type ChangeEvent } from 'react'
import { isPdf, isText } from '../../import/fileImport'
import { linesOf, pdfTexts } from '../../teams/homePlanImport'
import { ownRowIndex, readTable } from '../../questionnaire/tableImport'
import type { FormSettings, TableRow } from '../../questionnaire/questionnaire'
import { buttonClass, inputClass } from '../ui'

/** The league table of the survey: pasted, read from a file or typed; the own team is marked. */
export function TablePanel({ settings, club, onChange }: { settings: FormSettings; club: string; onChange: (s: FormSettings) => void }) {
  const [text, setText] = useState('')
  const [info, setInfo] = useState('')
  const table = settings.table
  const own = ownRowIndex(table, settings.ownTeam || club)

  function take(rows: TableRow[]) {
    if (!rows.length) return setInfo('Keine Tabelle erkannt. Pro Zeile: Platz, Mannschaft, Spiele, S, U, N, Tore, Differenz, Punkte (oder nur Mannschaft und Punkte).')
    onChange({ ...settings, table: rows })
    setInfo(`${rows.length} Mannschaften übernommen.`)
    setText('')
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      if (isPdf(file)) take(readTable((await pdfTexts(file)).flatMap((p) => linesOf(p)).join('\n')))
      else if (isText(file) || /\.csv$/i.test(file.name)) take(readTable(await file.text()))
      else setInfo('Bitte eine PDF-, CSV- oder Textdatei wählen (oder die Tabelle einfügen).')
    } catch {
      setInfo('Die Datei konnte nicht gelesen werden.')
    }
  }

  const edit = (i: number, patch: Partial<TableRow>) => onChange({ ...settings, table: table.map((r, j) => (j === i ? { ...r, ...patch } : r)) })

  return (
    <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
      <h3 className="font-semibold text-white">Tabelle zur Befragung</h3>
      <p className="text-xs text-slate-400">Für Frage 2.2 und „Welcher Platz? Wie viele Punkte?“. Tabelle aus einer Webseite kopieren und hier einfügen, oder eine PDF/CSV-Datei einlesen.</p>
      <textarea className={`${inputClass} py-2 font-mono`} rows={4} value={text} placeholder={'1. SC Lilienfeld 13 9 2 2 31:19 12 29\n2. ASK Ybbs 13 9 1 3 36:16 20 28'} onChange={(e) => setText(e.target.value)} />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} disabled={!text.trim()} onClick={() => take(readTable(text))}>
          Tabelle übernehmen
        </button>
        <label className={`${buttonClass} cursor-pointer`}>
          📄 Datei einlesen (PDF/CSV)
          <input type="file" accept=".pdf,.csv,.txt,application/pdf,text/*" className="sr-only" onChange={onFile} />
        </label>
        {table.length > 0 && (
          <button type="button" className={buttonClass} onClick={() => onChange({ ...settings, table: [] })}>
            Tabelle leeren
          </button>
        )}
      </div>
      {info && <p role="status" className="text-sm text-slate-300">{info}</p>}
      {table.length > 0 && (
        <>
          <label className="flex flex-col gap-1 text-sm text-slate-300">
            Unsere Mannschaft in der Tabelle
            <select className={inputClass} value={settings.ownTeam} onChange={(e) => onChange({ ...settings, ownTeam: e.target.value })}>
              <option value="">{own >= 0 ? `${table[own].name} (erkannt)` : 'Nicht gewählt'}</option>
              {table.map((r) => (
                <option key={r.rank} value={r.name}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-slate-200">
              <thead className="text-left text-xs text-slate-400">
                <tr>
                  <th className="px-1">#</th>
                  <th className="px-1">Mannschaft</th>
                  <th className="px-1">Sp</th>
                  <th className="px-1">Tore</th>
                  <th className="px-1">P</th>
                </tr>
              </thead>
              <tbody>
                {table.map((r, i) => (
                  <tr key={r.rank} className={i === own ? 'bg-emerald-900/50' : ''}>
                    <td className="px-1">{r.rank}</td>
                    <td className="px-1">
                      <input className={`${inputClass} min-h-8 w-full`} value={r.name} aria-label={`Name Platz ${r.rank}`} onChange={(e) => edit(i, { name: e.target.value })} />
                    </td>
                    <td className="px-1">{r.played ?? ''}</td>
                    <td className="px-1">{r.goals}</td>
                    <td className="px-1">
                      <input className={`${inputClass} min-h-8 w-14`} inputMode="numeric" aria-label={`Punkte Platz ${r.rank}`} value={r.points} onChange={(e) => edit(i, { points: Number.parseInt(e.target.value, 10) || 0 })} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}
