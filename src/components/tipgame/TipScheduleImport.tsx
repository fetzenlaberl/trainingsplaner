import { useState } from 'react'
import { downloadBlob } from '../../export/download'
import { createId } from '../../teams/match'
import { applySchedule, fileText, parseSchedule, SCHEDULE_TEMPLATE, type ParsedSchedule } from '../../tipgame/scheduleImport'
import { competitions, MAX_COMPETITION, type TipGame } from '../../tipgame/tipGame'
import { buttonClass, inputClass } from '../ui'

const todayText = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * Fixture list or a prepared match day from a CSV/PDF/text file or pasted text, with a competition for
 * matches without one (national league, cup, Champions League, international match …).
 * `intoDay` = name of the shown match day for matches without a day of their own.
 */
export function TipScheduleImport({ game, intoDay = '', knownCompetitions = [], onApply }: { game: TipGame; intoDay?: string; knownCompetitions?: string[]; onApply: (g: TipGame, summary: string) => void }) {
  const [text, setText] = useState('')
  const [competition, setCompetition] = useState(game.league ?? '')
  const [preview, setPreview] = useState<ParsedSchedule | null>(null)
  const [reading, setReading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const listId = `tip-competitions-${game.id}-${intoDay ? 'day' : 'all'}`
  const suggestions = [...new Set([...competitions(game), ...knownCompetitions, 'Länderspiel', 'Champions League', 'Europa League', 'Conference League', 'Pokal', 'WM', 'EM'].filter(Boolean))]

  async function readFile(file: File) {
    setReading(true)
    setError(null)
    try {
      const t = await fileText(file)
      setText(t)
      setPreview(parseSchedule(t, game, todayText(), competition, intoDay))
    } catch (err) {
      console.error(err)
      setError('Die Datei konnte nicht gelesen werden.')
    } finally {
      setReading(false)
    }
  }

  const count = preview?.days.reduce((n, d) => n + d.matches.length, 0) ?? 0
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-slate-400">
        CSV-Datei (z. B. die Vorlage, in Excel ausgefüllt), PDF oder Text von einer Webseite/Nachricht. Zeilen wie „1. Spieltag“ beginnen einen Spieltag, „Sa 12.09. 15:30 SV Alpha - FC Beta“ wird ein Spiel (ein Ergebnis wie „2:1“ wird übernommen).
        {intoDay ? ` Spiele ohne eigenen Spieltag kommen in „${intoDay}“.` : ''} Neue Mannschaften werden angelegt.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <label className={`${buttonClass} cursor-pointer`}>
          📄 Datei wählen (CSV/PDF)
          <input
            type="file"
            accept=".csv,.txt,.pdf,text/csv,text/plain,application/pdf"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void readFile(f)
              e.target.value = ''
            }}
          />
        </label>
        <button type="button" className={buttonClass} onClick={() => downloadBlob(new Blob([SCHEDULE_TEMPLATE], { type: 'text/csv;charset=utf-8' }), 'Spieltag-Vorlage.csv')} title="CSV mit den Spalten Spieltag; Datum; Uhrzeit; Heim; Gast; Wettbewerb; Ergebnis">
          ⬇ Vorlage (CSV)
        </button>
        <label className="flex min-w-48 flex-1 items-center gap-2 text-xs text-slate-400">
          Wettbewerb
          <input
            className={`${inputClass} min-w-0 flex-1`}
            list={listId}
            maxLength={MAX_COMPETITION}
            placeholder="leer = ohne / Liga des Tippspiels"
            value={competition}
            onChange={(e) => {
              setCompetition(e.target.value)
              setPreview(null)
            }}
          />
          <datalist id={listId}>
            {suggestions.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
      </div>
      <textarea
        className={`${inputClass} min-h-28 py-2 font-mono text-xs`}
        aria-label="Spielplan"
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          setPreview(null)
        }}
        placeholder={'1. Spieltag\nSa 12.09. 15:30 SV Alpha - FC Beta\nSo 13.09. 10:30 Union Gamma - Neustadt'}
      />
      {reading && <p className="text-sm text-slate-400">Datei wird gelesen …</p>}
      {error && <p className="text-sm text-red-300">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonClass} disabled={!text.trim()} onClick={() => setPreview(parseSchedule(text, game, todayText(), competition, intoDay))}>
          Vorschau
        </button>
        {preview && count > 0 && (
          <button
            type="button"
            className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`}
            onClick={() => {
              onApply(applySchedule(game, preview, Date.now(), createId), `${count} Spiel${count === 1 ? '' : 'e'} übernommen${preview.newTeams.length ? `, neue Mannschaften: ${preview.newTeams.join(', ')}` : ''}.`)
              setPreview(null)
              setText('')
            }}
          >
            Übernehmen ({count} Spiel{count === 1 ? '' : 'e'})
          </button>
        )}
      </div>
      {preview && (
        <div className="rounded-lg bg-slate-800/60 p-2 text-sm text-slate-200">
          {preview.days.length === 0 && <p className="text-amber-300">Keine Spiele erkannt.</p>}
          {preview.days.map((d) => (
            <div key={d.name} className="mb-1">
              <p className="font-semibold">
                {d.name}
                {game.days.some((x) => x.name === d.name) && <span className="ml-1 text-xs font-normal text-slate-400">(gibt es schon – Spiele werden angehängt)</span>}
              </p>
              <ul className="ml-3 text-xs text-slate-300">
                {d.matches.map((m, i) => (
                  <li key={i}>
                    {m.date && `${m.date.split('-').reverse().join('.')} `}
                    {m.time && `${m.time} `}
                    {m.home} – {m.away}
                    {m.result && ` ${m.result.home}:${m.result.away}`}
                    {m.competition && <span className="ml-1 rounded bg-slate-700 px-1 text-[11px]">{m.competition}</span>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {preview.newTeams.length > 0 && <p className="text-xs text-emerald-300">Neue Mannschaften: {preview.newTeams.join(', ')}</p>}
          {preview.unread.length > 0 && <p className="text-xs text-amber-300">Nicht verstanden ({preview.unread.length}): {preview.unread.slice(0, 5).join(' · ')}</p>}
        </div>
      )}
    </div>
  )
}
