import { useRef, useState } from 'react'
import type { Match } from '../../teams/match'
import { applyTouchline, decodeCsv, parseTouchlineCsv, touchlinePreview, type TouchlineRow, type TouchlineSide } from '../../teams/touchlineImport'

const button = 'min-h-10 rounded-lg px-3 text-sm font-semibold'

/** "Touchline-CSV importieren" in the match editor: read the file, preview, then add the tags. */
export function TouchlineImport({ match, onChange }: { match: Match; onChange: (change: Partial<Match>) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<{ name: string; rows: TouchlineRow[]; at: number } | null>(null)
  const [side, setSide] = useState<TouchlineSide>(match.venue === 'away' ? 'away' : 'home')
  const [message, setMessage] = useState<string | null>(null)

  async function read(f: File) {
    setMessage(null)
    try {
      const result = parseTouchlineCsv(decodeCsv(await f.arrayBuffer()))
      if ('error' in result) setMessage(result.error)
      else setFile({ name: f.name, rows: result.rows, at: Date.now() })
    } catch (err) {
      console.error(err)
      setMessage('Die Datei konnte nicht gelesen werden.')
    }
  }

  const preview = file ? touchlinePreview(file.rows, match, side, file.at) : null

  return (
    <section className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-4" aria-label="Touchline-Import">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto font-semibold text-white">Touchline-CSV importieren</h3>
        <input
          ref={input}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void read(f)
            e.target.value = ''
          }}
        />
        <button type="button" className={`${button} bg-slate-800 hover:bg-slate-700`} onClick={() => input.current?.click()}>
          Datei wählen …
        </button>
      </div>
      {!file && !message && <p className="text-xs text-slate-400">Ereignisse aus „touchline_ereignisse.csv“ als Tags in diesen Spielbericht übernehmen – mit Vorschau.</p>}
      {message && <p className="text-sm text-amber-300">{message}</p>}
      {file && preview && (
        <div className="flex flex-col gap-2 rounded-lg bg-slate-800/60 p-3 text-sm text-slate-200">
          <p className="text-xs text-slate-400">
            {file.name} · {file.rows.length} Zeilen
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span>Wir sind in der Datei:</span>
            {(
              [
                ['home', 'Heim'],
                ['away', 'Gast'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={side === key}
                onClick={() => setSide(key)}
                className={`${button} ${side === key ? 'bg-emerald-600' : 'bg-slate-700'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <p>
            <strong>{preview.tags.length} Aktionen</strong> ({preview.own} wir, {preview.opponent} Gegner), {preview.placed} mit Ort:{' '}
            {preview.counts.map((c) => `${c.label} ${c.count}`).join(' · ') || '–'}
          </p>
          {preview.unknownNumbers.length > 0 && (
            <p className="text-amber-300">
              Nummer {preview.unknownNumbers.join(', ')} steht nicht in der Aufstellung – diese Aktionen kommen als „Wir“ ohne Spieler.
            </p>
          )}
          {preview.skipped.length > 0 && (
            <p className="text-slate-400">Übersprungen: {preview.skipped.map((s) => `${s.count}× ${s.reason}`).join(', ')}</p>
          )}
          <p className="text-xs text-slate-400">
            Eigene Spieler über die Rückennummer, Gegner ohne Spieler. Ort nur, wo die Datei einen hat; „Box/Außerhalb“ und die Angriffsseite sonst als Notiz.
            {(match.tags?.length ?? 0) > 0 && ` Im Spiel gibt es schon ${match.tags!.length} Tags – die neuen kommen dazu.`}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={preview.tags.length === 0}
              className={`${button} bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40`}
              onClick={() => {
                onChange(applyTouchline(match, preview.tags))
                setMessage(`✓ ${preview.tags.length} Aktionen übernommen.`)
                setFile(null)
              }}
            >
              {preview.tags.length} Aktionen übernehmen
            </button>
            <button type="button" className={`${button} bg-slate-700`} onClick={() => setFile(null)}>
              Abbrechen
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
