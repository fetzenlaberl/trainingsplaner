import { useState } from 'react'
import { createId } from '../../teams/match'
import { fileText } from '../../tipgame/scheduleImport'
import { MAX_COMPETITION, type TipGame } from '../../tipgame/tipGame'
import { leagueFromGame, leaguesInGame, parseTeamList, withLeagueTeams, type ParsedTeams, type TipLeague } from '../../tipgame/tipLeague'
import { deleteTipLeague, putTipLeagues } from '../../tipgame/tipLeagueDb'
import { useTipLeagues } from './useTipLeagues'
import { buttonClass, dangerButtonClass, inputClass } from '../ui'
import { TeamBadge } from './TipParts'

const box = 'flex flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-3'

/**
 * "Mannschaften und Ligen importieren": teams from CSV/PDF/text into the tip game and/or as a league
 * into the catalogue; the catalogue with "ins Tippspiel" and "aus diesem Tippspiel speichern".
 */
export function TipLeagues({ game, onChange }: { game: TipGame; onChange: (g: TipGame) => void }) {
  const [leagues, setLeagues] = useTipLeagues()
  const [text, setText] = useState('')
  const [name, setName] = useState(game.league ?? '')
  const [country, setCountry] = useState('')
  const [international, setInternational] = useState(false)
  const [toGame, setToGame] = useState(true)
  const [toCatalogue, setToCatalogue] = useState(true)
  const [preview, setPreview] = useState<ParsedTeams | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  function storeLeagues(list: TipLeague[], changed: TipLeague[]) {
    setLeagues([...list].sort((a, b) => a.name.localeCompare(b.name, 'de')))
    if (changed.length) putTipLeagues(changed).catch((err) => console.error(err))
  }

  function apply() {
    if (!preview?.teams.length) return
    const leagueName = name.trim().slice(0, MAX_COMPETITION)
    const parts: string[] = []
    if (toCatalogue && leagueName) {
      const old = leagues.find((l) => l.name.toLocaleLowerCase('de') === leagueName.toLocaleLowerCase('de'))
      const now = Date.now()
      const league: TipLeague = { id: old?.id ?? createId('tl'), name: leagueName, country: country.trim().slice(0, 40), international, teams: preview.teams.map((t) => ({ ...t, ...(country.trim() && !international && !t.country ? { country: country.trim().slice(0, 40) } : {}) })), createdAt: old?.createdAt ?? now, updatedAt: now }
      storeLeagues([...leagues.filter((l) => l.id !== league.id), league], [league])
      parts.push(`Liga „${leagueName}“ ${old ? 'aktualisiert' : 'gespeichert'} (${league.teams.length} Mannschaften)`)
    }
    if (toGame) {
      const { game: next, added } = withLeagueTeams(game, { name: leagueName, international: international || !leagueName, teams: preview.teams }, Date.now(), createId)
      onChange(next)
      parts.push(`${added} neue Mannschaft${added === 1 ? '' : 'en'} im Tippspiel`)
    }
    setNotice(parts.join(' · ') + '.')
    setPreview(null)
    setText('')
  }

  async function readFile(file: File) {
    setError(null)
    try {
      const t = await fileText(file)
      setText(t)
      setPreview(parseTeamList(t))
      if (!name.trim()) setName(file.name.replace(/\.(csv|txt|pdf)$/i, '').replace(/[_-]+/g, ' ').slice(0, MAX_COMPETITION))
    } catch (err) {
      console.error(err)
      setError('Die Datei konnte nicht gelesen werden.')
    }
  }

  const gameLeagues = leaguesInGame(game).filter((l) => !leagues.some((x) => x.name === l))
  return (
    <>
      <section aria-label="Mannschaften und Ligen importieren" className={box}>
        <h3 className="text-sm font-semibold text-white">Mannschaften und Ligen importieren</h3>
        <p className="text-xs text-slate-400">
          CSV (Spalten Mannschaft; Kürzel; Farbe; Land – nur „Mannschaft“ ist nötig), eine Liste mit einer Mannschaft pro Zeile oder eine Tabelle (auch als PDF): Platz, Punkte und Tore werden weggelassen.
        </p>
        <div className="grid gap-2 sm:grid-cols-[1fr_12rem]">
          <input className={inputClass} aria-label="Name der Liga" placeholder="Liga / Wettbewerb, z. B. Bundesliga" maxLength={MAX_COMPETITION} value={name} onChange={(e) => setName(e.target.value)} />
          <input className={inputClass} aria-label="Land der Liga" placeholder="Land (optional)" maxLength={40} value={country} onChange={(e) => setCountry(e.target.value)} />
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-200">
          <label className="flex min-h-9 items-center gap-2">
            <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={international} onChange={(e) => setInternational(e.target.checked)} />
            International (Mannschaften aus mehreren Ländern)
          </label>
          <label className="flex min-h-9 items-center gap-2">
            <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={toGame} onChange={(e) => setToGame(e.target.checked)} />
            Ins Tippspiel übernehmen
          </label>
          <label className="flex min-h-9 items-center gap-2">
            <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={toCatalogue} onChange={(e) => setToCatalogue(e.target.checked)} />
            Als Liga speichern (für weitere Tippspiele)
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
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
        </div>
        <textarea
          className={`${inputClass} min-h-24 py-2 font-mono text-xs`}
          aria-label="Mannschaften"
          placeholder={'SV Alpha\nFC Beta\noder: 1. Union Gamma 3 3 0 0 9:1 9'}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setPreview(null)
          }}
        />
        {error && <p className="text-sm text-red-300">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={buttonClass} disabled={!text.trim()} onClick={() => setPreview(parseTeamList(text))}>
            Vorschau
          </button>
          {preview && preview.teams.length > 0 && (
            <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} disabled={(!toGame && !toCatalogue) || (toCatalogue && !toGame && !name.trim())} onClick={apply}>
              Übernehmen ({preview.teams.length})
            </button>
          )}
        </div>
        {toCatalogue && !name.trim() && preview && <p className="text-xs text-amber-300">Zum Speichern als Liga bitte einen Namen eingeben.</p>}
        {preview && (
          <div className="rounded-lg bg-slate-800/60 p-2 text-sm text-slate-200">
            {preview.teams.length === 0 ? (
              <p className="text-amber-300">Keine Mannschaften erkannt.</p>
            ) : (
              <ul className="flex flex-wrap gap-1.5">
                {preview.teams.map((t) => (
                  <li key={t.name} className="flex items-center gap-1 rounded-full bg-slate-900 py-0.5 pr-2 pl-0.5 text-xs">
                    <TeamBadge team={{ id: t.name, ...t }} />
                    {t.name}
                    {t.country && <span className="text-slate-400">({t.country})</span>}
                  </li>
                ))}
              </ul>
            )}
            {preview.unread.length > 0 && <p className="mt-1 text-xs text-amber-300">Nicht übernommen ({preview.unread.length}): {preview.unread.slice(0, 5).join(' · ')}</p>}
          </div>
        )}
        {notice && (
          <p role="status" className="text-sm text-emerald-300">
            {notice}
          </p>
        )}
      </section>

      <section aria-label="Ligen" className={box}>
        <h3 className="text-sm font-semibold text-white">Gespeicherte Ligen ({leagues.length})</h3>
        {leagues.length === 0 ? (
          <p className="text-sm text-slate-400">Noch keine Liga gespeichert. Oben importieren – dann lässt sich jedes neue Tippspiel mit einer Liga starten.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-slate-800">
            {leagues.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-2 py-1.5">
                <span className="min-w-0 flex-1 text-sm text-slate-100">
                  <b>{l.name}</b>
                  <span className="ml-2 text-xs text-slate-400">
                    {l.international ? '🌍 international' : l.country || 'national'} · {l.teams.length} Mannschaften
                  </span>
                </span>
                <button
                  type="button"
                  className={buttonClass}
                  title="Mannschaften dieser Liga ins Tippspiel übernehmen (vorhandene bleiben)"
                  onClick={() => {
                    const { game: next, added } = withLeagueTeams(game, l, Date.now(), createId)
                    onChange(next)
                    setNotice(`${added} Mannschaft${added === 1 ? '' : 'en'} aus „${l.name}“ übernommen.`)
                  }}
                >
                  ↪ Ins Tippspiel
                </button>
                <button
                  type="button"
                  className={dangerButtonClass}
                  aria-label={`Liga ${l.name} löschen`}
                  onClick={() => {
                    if (!window.confirm(`Liga „${l.name}“ aus dem Katalog löschen? Tippspiele bleiben unverändert.`)) return
                    setLeagues(leagues.filter((x) => x.id !== l.id))
                    deleteTipLeague(l.id).catch((err) => console.error(err))
                  }}
                >
                  🗑
                </button>
              </li>
            ))}
          </ul>
        )}
        {gameLeagues.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
            Aus diesem Tippspiel als Liga speichern:
            {gameLeagues.map((n) => (
              <button
                key={n}
                type="button"
                className={buttonClass}
                onClick={() => {
                  const l = leagueFromGame(game, n, createId('tl'), Date.now())
                  storeLeagues([...leagues, l], [l])
                  setNotice(`Liga „${n}“ mit ${l.teams.length} Mannschaften gespeichert.`)
                }}
              >
                💾 {n}
              </button>
            ))}
          </div>
        )}
      </section>
    </>
  )
}
