import { useRef, useState, type ChangeEvent } from 'react'
import { ImportError, readPdfText } from '../../import/fileImport'
import { parseMatchReport, type ReportTeam } from '../../teams/matchReport'
import type { OpponentPlayer } from '../../teams/matchTagData'
import { MAX_OPPONENT_NAME, MAX_OPPONENT_NUMBER, MAX_OPPONENT_PLAYERS } from '../../teams/matchTagData'
import { createOpponent, importOpponents, sortedOpponents } from '../../teams/matchTags'
import { decodeCsv, parsePlayersCsv } from '../../teams/teamCsv'
import { MatchReportDialog } from '../MatchReportDialog'
import { buttonClass, inputClass } from '../ui'

/**
 * Opponent players for scouting: shirt number (required) and optional name, nothing else.
 * Typed in, or taken from a CSV file or a PDF match report (with preview).
 */
export function OpponentPlayersEditor({
  players,
  onChange,
  tagged,
}: {
  players: OpponentPlayer[]
  onChange: (players: OpponentPlayer[]) => void
  /** Ids of opponent players that already have tags (cannot be removed) */
  tagged: ReadonlySet<string>
}) {
  const [number, setNumber] = useState('')
  const [name, setName] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [reportTeams, setReportTeams] = useState<ReportTeam[] | null>(null)
  const [reading, setReading] = useState(false)
  const csvRef = useRef<HTMLInputElement>(null)
  const pdfRef = useRef<HTMLInputElement>(null)
  const sorted = sortedOpponents(players)
  const numberTaken = players.some((p) => p.number === number.trim())

  function add() {
    if (!number.trim() || numberTaken || players.length >= MAX_OPPONENT_PLAYERS) return
    onChange([...players, createOpponent(number, name)])
    setNumber('')
    setName('')
  }

  function take(incoming: { number: string; name: string }[]) {
    const { players: next, added } = importOpponents(players, incoming)
    onChange(next)
    setMessage(added ? `${added} Gegnerspieler übernommen.` : 'Keine neuen Spieler (Nummern schon vorhanden oder ohne Nummer).')
  }

  async function handleCsv(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const { players: found } = parsePlayersCsv(decodeCsv(await file.arrayBuffer()))
      if (found.length === 0) setMessage('In der Datei wurden keine Spieler gefunden.')
      else take(found)
    } catch (err) {
      console.error(err)
      setMessage('Die Datei konnte nicht gelesen werden.')
    }
  }

  async function handlePdf(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setReading(true)
    setMessage(null)
    try {
      const pages = await readPdfText(file)
      const teams = parseMatchReport(pages)
      if (teams.length === 0) setMessage('Im Spielbericht wurden keine Zeilen mit Nummer und Name gefunden (oder es ist ein Scan).')
      else setReportTeams(teams)
    } catch (err) {
      console.error(err)
      setMessage(err instanceof ImportError ? err.message : 'Das PDF konnte nicht gelesen werden.')
    } finally {
      setReading(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-slate-400">Nur Rückennummer und freiwillig ein Name – keine weiteren Daten über Gegnerspieler.</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-xs text-slate-400">
          Nr.
          <input
            className={`${inputClass} w-16`}
            inputMode="numeric"
            maxLength={MAX_OPPONENT_NUMBER}
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()}
          />
        </label>
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-slate-400">
          Name (freiwillig)
          <input className={inputClass} maxLength={MAX_OPPONENT_NAME} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        </label>
        <button type="button" className={buttonClass} disabled={!number.trim() || numberTaken} onClick={add}>
          + Spieler
        </button>
      </div>
      {numberTaken && <p className="text-xs text-amber-300">Die Nummer {number.trim()} gibt es schon.</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonClass} onClick={() => csvRef.current?.click()}>
          CSV importieren
        </button>
        <button type="button" className={buttonClass} disabled={reading} onClick={() => pdfRef.current?.click()}>
          {reading ? 'Lese PDF …' : 'PDF-Spielbericht'}
        </button>
        <input ref={csvRef} type="file" accept=".csv,text/csv,text/plain" hidden onChange={(e) => void handleCsv(e)} />
        <input ref={pdfRef} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => void handlePdf(e)} />
      </div>
      {message && <p className="text-sm text-slate-300">{message}</p>}
      {sorted.length === 0 ? (
        <p className="text-sm text-slate-500">Noch keine Gegnerspieler.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
          {sorted.map((p) => (
            <li key={p.id} className="flex items-center gap-2 rounded-lg bg-slate-800 px-3 py-1.5 text-sm">
              <span className="w-8 text-center font-black tabular-nums">{p.number}</span>
              <span className="min-w-0 flex-1 truncate text-slate-300">{p.name ?? ''}</span>
              {tagged.has(p.id) ? (
                <span className="text-xs text-slate-500">hat Tags</span>
              ) : (
                <button
                  type="button"
                  className="min-h-9 rounded-md px-2 text-slate-400 hover:bg-slate-700 hover:text-white"
                  aria-label={`Gegnerspieler ${p.number} entfernen`}
                  onClick={() => onChange(players.filter((x) => x.id !== p.id))}
                >
                  ✕
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {reportTeams && (
        <MatchReportDialog
          teams={reportTeams}
          onClose={() => setReportTeams(null)}
          onTake={(found) => {
            setReportTeams(null)
            take(found)
          }}
        />
      )}
    </div>
  )
}
