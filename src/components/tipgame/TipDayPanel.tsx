import { useEffect, useRef, useState } from 'react'
import { createId } from '../../teams/match'
import { tipPoints, competitionColor, competitionOf, competitions, dayPoints, dayWinners, jokerOf, kickoffText, matchPoints, MAX_COMPETITION, started, withJoker, withMatch, withoutDay, withoutMatch, withTip, type TipDay, type TipGame } from '../../tipgame/tipGame'
import { buttonClass, dangerButtonClass, inputClass, toggleButtonClass } from '../ui'
import { TipDayImage } from './TipDayImage'
import { TipRepliesDialog, TipResultsDialog, TipSendDialog } from './TipDialogs'
import { quickAvailable, quickOpenMatches, withQuickTips } from '../../tipgame/tipQuick'
import { pointsClass, scoreText } from '../../tipgame/tipFormat'
import { CompetitionChip, PlaceTag, ScoreInput, TeamBadge, TeamName, useTables } from './TipParts'
import { expertNameOf } from '../../tipgame/tipExpert'
import { TipExpertDuel, TipExpertTips } from './TipExpert'
import { TipScheduleImport } from './TipScheduleImport'
import { TipFixturesDialog } from './TipFixturesDialog'
import { applyFixtureResults, fetchFixtures, fetchStampText, loadFetchStamp, saveFetchStamp, resultRange, resultsDueAt, teamPlace, waitingForResult } from '../../tipgame/fixtures'
import { AMATEUR_PREFIX, amateurFixtures, loadAmateur } from '../../tipgame/amateurFixtures'

const clock = () => Date.now()

function nowText(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** One match day: matches with kick-off and result, tips per fellow player and the overview. */
export function TipDayPanel({ game, dayId, onDay, onChange }: { game: TipGame; dayId: string | null; onDay: (id: string) => void; onChange: (g: TipGame, separate?: boolean) => void }) {
  const [now] = useState(nowText)
  const [editing, setEditing] = useState(false)
  const [playerId, setPlayerId] = useState<string | null>(null)
  const [newHome, setNewHome] = useState('')
  const [newAway, setNewAway] = useState('')
  const [dialog, setDialog] = useState<'send' | 'replies' | 'results' | 'fixtures' | 'amateur' | 'image' | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const [newCompetition, setNewCompetition] = useState('')
  const index = Math.max(0, game.days.findIndex((d) => d.id === dayId))
  const day: TipDay | undefined = game.days[index]
  const team = (id: string) => game.teams.find((t) => t.id === id)
  const tables = useTables()
  const place = (m: TipDay['matches'][number], id: string) => teamPlace(tables, team(id), competitionOf(game, m))
  const player = game.players.find((p) => p.id === playerId) ?? game.players[0]
  const [fetching, setFetching] = useState(false)
  // when results were last fetched successfully (time of the fetch, not of the display) and whether the latest try failed
  const [fetchStamp, setFetchStamp] = useState(loadFetchStamp)
  const [fetchFailed, setFetchFailed] = useState(false)
  const gameRef = useRef(game)
  gameRef.current = game
  const autoTried = useRef(new Set<string>())

  /** Results of imported matches that have kicked off, from the same sources as the import. */
  async function fetchResults(auto: boolean) {
    const waiting = waitingForResult(gameRef.current, Date.now(), day?.id)
    const range = resultRange(waiting)
    if (!range) {
      if (!auto) setNotice('Kein importiertes Spiel wartet auf ein Ergebnis.')
      return
    }
    setFetching(true)
    try {
      // pasted amateur lists answer from the device, the others online
      const load = waiting.some((m) => !m.ext!.startsWith(AMATEUR_PREFIX)) ? await fetchFixtures(range.from, range.to, undefined, resultsDueAt(waiting, Date.now())) : null
      const res = applyFixtureResults(gameRef.current, [...(load?.fixtures ?? []), ...amateurFixtures(loadAmateur())], Date.now())
      // the feed's own time when it came from the feed file, else now (asked the sources just now)
      const stamp = load?.fetchedAt || new Date().toISOString()
      saveFetchStamp(stamp)
      setFetchStamp(stamp)
      setFetchFailed(false)
      if (res.count) onChange(res.game, true)
      // where the data came from helps to see why a result is still missing
      const stand = load?.fetchedAt ? ` (Datenstand ${new Date(load.fetchedAt).toLocaleString('de-AT', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })})` : load ? ' (gerade aus dem Internet geholt)' : ''
      if (res.count || !auto) setNotice(res.count ? `${res.count} Ergebnis${res.count === 1 ? '' : 'se'} ${auto ? 'automatisch ' : ''}übernommen${stand}.` : `Noch keine neuen Ergebnisse${stand}.`)
    } catch (err) {
      console.error(err)
      setFetchFailed(true)
      if (!auto) setNotice('Ergebnisse konnten nicht geholt werden. Bist du online?')
    } finally {
      setFetching(false)
    }
  }

  // once per match day and visit: fetch missing results by itself
  useEffect(() => {
    if (!day || autoTried.current.has(day.id) || !navigator.onLine) return
    if (!waitingForResult(game, Date.now(), day.id).length) return
    autoTried.current.add(day.id)
    void fetchResults(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day?.id])

  // while the page stays open: ask again every 5 minutes (and when the tab comes back), as long as a match waits for its result
  const fetchingRef = useRef(false)
  fetchingRef.current = fetching
  useEffect(() => {
    if (!day) return
    const again = () => {
      if (document.visibilityState === 'hidden' || !navigator.onLine || fetchingRef.current) return
      if (!waitingForResult(gameRef.current, Date.now(), day.id).length) return
      void fetchResults(true)
    }
    const timer = window.setInterval(again, 5 * 60000)
    document.addEventListener('visibilitychange', again)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', again)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day?.id])

  function addDay() {
    const id = createId('td')
    onChange({ ...game, days: [...game.days, { id, name: `${game.days.length + 1}. Spieltag`, matches: [] }], updatedAt: clock() })
    onDay(id)
    setEditing(true)
  }

  const importBox = (intoDay: string) => (
    <section aria-label="Spieltag importieren" className="rounded-xl border border-slate-700 bg-slate-900 p-3">
      <h3 className="mb-2 text-sm font-semibold text-white">Spieltag / Spielplan importieren</h3>
      <TipScheduleImport
        game={game}
        intoDay={intoDay}
        onApply={(g, summary) => {
          onChange(g, true)
          setNotice(summary)
          setImporting(false)
          if (!day && g.days[0]) onDay(g.days[0].id)
        }}
      />
    </section>
  )

  const fixturesDialog = (dialog === 'fixtures' || dialog === 'amateur') && (
    <TipFixturesDialog
      game={game}
      day={day}
      amateur={dialog === 'amateur'}
      onClose={() => setDialog(null)}
      onApply={(next, summary, id) => {
        onChange(next, true)
        setNotice(summary)
        setDialog(null)
        onDay(id)
      }}
    />
  )

  if (!day)
    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-col items-start gap-2 rounded-xl border border-slate-700 bg-slate-900 p-4 text-sm text-slate-300">
          <p>Noch keine Spieltage. Lege einen an, importiere unten einen vorbereiteten Spieltag (CSV/PDF) oder füge unter „Einstellungen“ einen ganzen Spielplan ein.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonClass} onClick={addDay}>
              + Spieltag
            </button>
            <button type="button" className={buttonClass} onClick={() => setDialog('fixtures')} title="Spiele von Champions League, Europa League, Topligen … dieser Woche übernehmen">
              🌍 Profi-Spiele der Woche
            </button>
            <button type="button" className={buttonClass} onClick={() => setDialog('amateur')} title="Spiele der NÖFV-Ligen aus eingefügten Spielplänen übernehmen">
              ⚽ NÖFV-Spiele der Woche
            </button>
          </div>
        </div>
        {importBox('')}
        {fixturesDialog}
      </div>
    )
  const competitionList = competitions(game).filter(Boolean)
  const showCompetition = competitionList.length > 1 || (competitionList.length === 1 && competitionList[0] !== game.league)

  const points = dayPoints(game, day)
  const winners = dayWinners(game, day)
  const finished = day.matches.filter((m) => m.result).length

  function addMatch() {
    if (!newHome || !newAway || newHome === newAway) return
    const last = day!.matches.at(-1)
    onChange({
      ...game,
      days: game.days.map((d) => (d.id !== day!.id ? d : { ...d, matches: [...d.matches, { id: createId('tm'), home: newHome, away: newAway, date: last?.date ?? '', time: last?.time ?? '', result: null, ...(newCompetition.trim() && newCompetition.trim() !== game.league ? { competition: newCompetition.trim().slice(0, MAX_COMPETITION) } : {}) }] })),
      updatedAt: clock(),
    })
    setNewHome('')
    setNewAway('')
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={buttonClass} aria-label="Spieltag davor" disabled={index === 0} onClick={() => onDay(game.days[index - 1].id)}>
          ‹
        </button>
        <select className={`${inputClass} min-w-40`} aria-label="Spieltag" value={day.id} onChange={(e) => onDay(e.target.value)}>
          {game.days.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <button type="button" className={buttonClass} aria-label="Spieltag danach" disabled={index === game.days.length - 1} onClick={() => onDay(game.days[index + 1].id)}>
          ›
        </button>
        <span className="text-sm text-slate-400">
          {finished} von {day.matches.length} Ergebnissen
        </span>
        <span className="flex-1" />
        <button type="button" className={buttonClass} onClick={() => setDialog('image')} title="Spieltag als Bild für die Gruppe (teilen oder als PNG speichern)">
          🖼 Bild
        </button>
        <button type="button" className={toggleButtonClass(editing)} aria-pressed={editing} onClick={() => setEditing(!editing)}>
          ✎ Spiele bearbeiten
        </button>
        <button type="button" className={toggleButtonClass(importing)} aria-pressed={importing} onClick={() => setImporting(!importing)} title="Vorbereiteten Spieltag oder Spielplan aus CSV/PDF übernehmen">
          📄 Import
        </button>
        <button type="button" className={buttonClass} onClick={() => setDialog('fixtures')} title="Spiele von Champions League, Europa League, Topligen … dieser Woche übernehmen">
          🌍 Profi-Spiele der Woche
        </button>
        <button type="button" className={buttonClass} onClick={() => setDialog('amateur')} title="Spiele der NÖFV-Ligen aus eingefügten Spielplänen übernehmen">
          ⚽ NÖFV-Spiele der Woche
        </button>
        <button type="button" className={buttonClass} onClick={addDay}>
          + Spieltag
        </button>
      </div>
      {importing && importBox(day.name)}

      {editing && (
        <div className="flex flex-wrap items-end gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3">
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            Name des Spieltags
            <input className={inputClass} value={day.name} maxLength={80} onChange={(e) => onChange({ ...game, days: game.days.map((d) => (d.id === day.id ? { ...d, name: e.target.value } : d)), updatedAt: clock() })} />
          </label>
          <span className="flex-1" />
          <button
            type="button"
            className={dangerButtonClass}
            onClick={() => {
              if (!window.confirm(`„${day.name}“ mit allen Spielen und Tipps löschen? (Oben „↶ Rückgängig“ holt ihn zurück.)`)) return
              onChange(withoutDay(game, day.id, clock()), true)
              const next = game.days[index + 1] ?? game.days[index - 1]
              if (next) onDay(next.id)
            }}
          >
            🗑 Spieltag löschen
          </button>
        </div>
      )}

      <datalist id="tip-day-competitions">
        {[...new Set([...competitionList, 'Länderspiel', 'Champions League', 'Europa League', 'Conference League', 'Pokal'])].map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <section aria-label="Spiele und Ergebnisse" className="rounded-xl border border-slate-700 bg-slate-900">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 px-3 py-2">
          <h3 className="flex-1 text-sm font-semibold text-white">Spiele und Ergebnisse</h3>
          <button type="button" className={buttonClass} disabled={day.matches.length === 0} onClick={() => setDialog('results')} title="Ergebnisse aus Webseite, PDF/CSV oder Chat übernehmen">
            📥 Ergebnisse einlesen
          </button>
          {day.matches.some((m) => m.ext) && (
            <button type="button" className={buttonClass} disabled={fetching} onClick={() => void fetchResults(false)} title="Ergebnisse der übernommenen Spiele aus dem Internet holen">
              {fetching ? '🔄 …' : '🔄 Ergebnisse holen'}
            </button>
          )}
        </div>
        {day.matches.some((m) => m.ext) && (fetchStamp || fetchFailed) && (
          <p role="status" className={`px-3 pt-2 text-xs ${fetchFailed ? 'text-amber-300' : 'text-slate-400'}`}>
            {fetchFailed && 'Abruf gerade nicht möglich. '}
            {fetchStamp ? `Ergebnisse zuletzt erfolgreich geholt: ${fetchStampText(fetchStamp)}` : 'Noch nie erfolgreich geholt.'}
          </p>
        )}
        {day.matches.length === 0 && <p className="px-3 py-2 text-sm text-slate-400">Noch keine Spiele – unten eintragen („✎ Spiele bearbeiten“).</p>}
        <ul className="divide-y divide-slate-800">
          {day.matches.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-2 border-l-4 px-3 py-2" style={{ borderLeftColor: competitionColor(game, m) ?? 'transparent' }}>
              <span className="w-full shrink-0 text-xs text-slate-400 tabular-nums sm:w-28">
                {kickoffText(m) || 'Termin offen'}
                {started(m, now) && !m.result && <span className="block text-amber-300">läuft / vorbei</span>}
                {showCompetition && competitionOf(game, m) && <CompetitionChip name={competitionOf(game, m)} color={competitionColor(game, m)} className="mt-0.5 flex" />}
              </span>
              <span className="grid min-w-0 flex-1 grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm text-slate-100">
                <TeamName team={team(m.home)} align="right" place={place(m, m.home)} />
                <ScoreInput autoNext label={`Ergebnis ${team(m.home)?.name} gegen ${team(m.away)?.name}`} value={m.result} onChange={(result) => onChange(withMatch(game, day.id, m.id, { result }, clock()))} />
                <TeamName team={team(m.away)} place={place(m, m.away)} />
              </span>
              {editing && (
                <span className="flex flex-wrap items-center gap-1">
                  <input type="date" aria-label="Datum" className={`${inputClass} h-10 w-36`} value={m.date} onChange={(e) => onChange(withMatch(game, day.id, m.id, { date: e.target.value }, clock()))} />
                  <input type="time" aria-label="Anstoß" className={`${inputClass} h-10 w-24`} value={m.time} onChange={(e) => onChange(withMatch(game, day.id, m.id, { time: e.target.value }, clock()))} />
                  <input
                    aria-label="Wettbewerb"
                    title="Wettbewerb (leer = Liga des Tippspiels / ohne)"
                    placeholder={game.league || 'Wettbewerb'}
                    list="tip-day-competitions"
                    maxLength={MAX_COMPETITION}
                    className={`${inputClass} h-10 w-36`}
                    value={m.competition ?? ''}
                    onChange={(e) => onChange(withMatch(game, day.id, m.id, { competition: e.target.value.trim() && e.target.value !== game.league ? e.target.value : undefined }, clock()))}
                  />
                </span>
              )}
              <button
                type="button"
                className="h-10 w-10 shrink-0 rounded-lg text-slate-500 hover:bg-red-800 hover:text-white"
                aria-label={`Spiel ${team(m.home)?.name} gegen ${team(m.away)?.name} löschen`}
                title="Spiel löschen (↶ Rückgängig oben holt es zurück)"
                onClick={() => {
                  onChange(withoutMatch(game, day.id, m.id, clock()), true)
                  setNotice(`${team(m.home)?.name} – ${team(m.away)?.name} gelöscht${game.tips[m.id] ? ' (mit Tipps)' : ''}. Oben „↶ Rückgängig“ holt es zurück.`)
                }}
              >
                🗑
              </button>
            </li>
          ))}
        </ul>
        {editing && (
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-800 px-3 py-2">
            {game.teams.length < 2 ? (
              <p className="text-sm text-slate-400">Zuerst unter „Einstellungen“ mindestens zwei Mannschaften anlegen.</p>
            ) : (
              <>
                <select className={inputClass} aria-label="Heimmannschaft" value={newHome} onChange={(e) => setNewHome(e.target.value)}>
                  <option value="">Heim …</option>
                  {game.teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <span className="text-slate-400">–</span>
                <select className={inputClass} aria-label="Gastmannschaft" value={newAway} onChange={(e) => setNewAway(e.target.value)}>
                  <option value="">Gast …</option>
                  {game.teams
                    .filter((t) => t.id !== newHome)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </select>
                <input
                  aria-label="Wettbewerb des neuen Spiels"
                  placeholder={game.league || 'Wettbewerb (optional)'}
                  list="tip-day-competitions"
                  maxLength={MAX_COMPETITION}
                  className={`${inputClass} w-40`}
                  value={newCompetition}
                  onChange={(e) => setNewCompetition(e.target.value)}
                />
                <button type="button" className={buttonClass} disabled={!newHome || !newAway || newHome === newAway} onClick={addMatch}>
                  + Spiel
                </button>
              </>
            )}
          </div>
        )}
      </section>

      <section aria-label="Tipps eintragen" className="rounded-xl border border-slate-700 bg-slate-900">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 px-3 py-2">
          <h3 className="flex-1 text-sm font-semibold text-white">Tipps eintragen</h3>
          {quickAvailable(game, day.id) && player && (
            <button
              type="button"
              className={buttonClass}
              disabled={quickOpenMatches(game, day, player.id, now).length === 0}
              onClick={() => {
                const r = withQuickTips(game, day, player.id, nowText(), clock())
                if (r.count) onChange(r.game, true)
                setNotice(r.count ? `🎲 Quicktipp für ${player.name}: ${r.count} offene Spiele getippt. Oben „↶ Rückgängig“ nimmt es zurück.` : 'Keine offenen Spiele ohne Tipp.')
              }}
              title="Alle offenen Spiele ohne Tipp zufällig tippen (schon abgegebene Tipps und angepfiffene Spiele bleiben)"
            >
              🎲 Quicktipp
            </button>
          )}
          <button type="button" className={buttonClass} disabled={day.matches.length === 0} onClick={() => setDialog('send')} title="Link/QR-Code für die Mitspieler, Nachricht an die Gruppe, Erinnerung">
            📤 Tippschein
          </button>
          <button type="button" className={buttonClass} disabled={day.matches.length === 0} onClick={() => setDialog('replies')} title="Tipps aus Nachrichten der Gruppe übernehmen">
            📥 Tipps einlesen
          </button>
        </div>
        {notice && (
          <p role="status" className="px-3 pt-2 text-sm text-emerald-300">
            {notice}
          </p>
        )}
        {game.players.length === 0 ? (
          <p className="px-3 py-2 text-sm text-slate-400">Noch keine Mitspieler – unter „Einstellungen“ eintragen.</p>
        ) : (
          <div className="flex flex-col gap-2 p-3">
            <div role="group" aria-label="Mitspieler" className="flex flex-wrap gap-1">
              {game.players.map((p) => {
                const count = day.matches.filter((m) => game.tips[m.id]?.[p.id]).length
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={player?.id === p.id}
                    onClick={() => setPlayerId(p.id)}
                    className={`min-h-9 rounded-full px-3 text-sm ${player?.id === p.id ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
                  >
                    {p.name}
                    <span className={`ml-1 text-xs ${count === day.matches.length && count > 0 ? 'text-emerald-300' : 'opacity-60'}`}>
                      {count}/{day.matches.length}
                    </span>
                  </button>
                )
              })}
            </div>
            {player && (
              <ul className="flex flex-col divide-y divide-slate-800">
                {day.matches.map((m) => {
                  const tip = game.tips[m.id]?.[player.id]
                  const late = started(m, now)
                  const p = tip && m.result ? matchPoints(game, day.id, m.id, player.id, tip, m.result) : null
                  const joker = jokerOf(game, day.id, player.id) === m.id
                  return (
                    <li key={m.id} className="flex flex-wrap items-center gap-2 py-1.5 text-sm text-slate-200">
                      <span className="flex min-w-0 flex-1 items-center gap-1.5">
                        <TeamBadge team={team(m.home)} size={20} />
                        <PlaceTag place={place(m, m.home)} />
                        <span className="truncate">
                          {team(m.home)?.name} – {team(m.away)?.name}
                        </span>
                        <PlaceTag place={place(m, m.away)} />
                        <TeamBadge team={team(m.away)} size={20} />
                      </span>
                      {late && !tip && <span className="text-xs text-amber-300" title="Das Spiel hat schon begonnen">nach Anstoß</span>}
                      <ScoreInput autoNext label={`Tipp ${player.name}: ${team(m.home)?.name} gegen ${team(m.away)?.name}`} value={tip} onChange={(s) => onChange(withTip(game, m.id, player.id, s, clock()))} />
                      {game.jokerOn && (
                        <button
                          type="button"
                          aria-pressed={joker}
                          aria-label={`Joker ${player.name}: ${team(m.home)?.name} gegen ${team(m.away)?.name}`}
                          title={joker ? 'Joker: zählt doppelt (antippen zum Entfernen)' : 'Joker auf dieses Spiel setzen (eines je Spieltag)'}
                          onClick={() => onChange(withJoker(game, day.id, player.id, joker ? null : m.id, clock()))}
                          className={`h-10 w-10 rounded-lg text-lg ${joker ? 'bg-amber-500' : 'bg-slate-800 opacity-50 hover:opacity-100'}`}
                        >
                          🃏
                        </button>
                      )}
                      <span className={`w-12 rounded px-1 text-center text-xs font-semibold tabular-nums ${p ? pointsClass(p.points, p.exact, p.tendency) : 'text-slate-600'}`}>{p ? `${p.points} P.` : ''}</span>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}
      </section>

      <TipExpertTips game={game} day={day} now={now} onChange={onChange} />

      {game.players.length > 0 && day.matches.length > 0 && (
        <section aria-label="Übersicht des Spieltags" className="rounded-xl border border-slate-700 bg-slate-900 p-3">
          <h3 className="mb-2 text-sm font-semibold text-white">
            Übersicht {day.name}
            {winners.length > 0 && <span className="ml-2 text-xs font-normal text-amber-300">🏅 Spieltagssieg: {winners.map((id) => game.players.find((p) => p.id === id)?.name).join(', ')}</span>}
          </h3>
          <div className="overflow-x-auto">
            <table className="border-separate border-spacing-0 text-sm text-slate-200">
              <thead>
                <tr className="text-xs text-slate-400">
                  <th className="sticky left-0 z-10 bg-slate-900 px-2 pb-1 text-left">Mitspieler</th>
                  {day.matches.map((m) => (
                    <th key={m.id} className="px-1 pb-1 font-normal" title={`${team(m.home)?.name} – ${team(m.away)?.name}`}>
                      <span className="flex flex-col items-center leading-tight">
                        <span className="whitespace-nowrap">
                          {team(m.home)?.short}–{team(m.away)?.short}
                        </span>
                        <span className="font-semibold text-slate-200 tabular-nums">{scoreText(m.result)}</span>
                      </span>
                    </th>
                  ))}
                  <th className="px-2 pb-1 text-right">Punkte</th>
                </tr>
              </thead>
              <tbody>
                {[...game.players]
                  .sort((a, b) => points[b.id] - points[a.id] || a.name.localeCompare(b.name, 'de'))
                  .map((p) => (
                    <tr key={p.id}>
                      <td className="sticky left-0 z-10 border-t border-slate-800 bg-slate-900 px-2 py-1 whitespace-nowrap">
                        {winners.includes(p.id) && <span className="mr-1">🏅</span>}
                        {p.name}
                      </td>
                      {day.matches.map((m) => {
                        const tip = game.tips[m.id]?.[p.id]
                        const r = tip && m.result ? matchPoints(game, day.id, m.id, p.id, tip, m.result) : null
                        const joker = jokerOf(game, day.id, p.id) === m.id
                        return (
                          <td key={m.id} className="border-t border-slate-800 px-1 py-1 text-center">
                            <span className={`inline-block min-w-11 rounded px-1 tabular-nums ${r ? pointsClass(r.points, r.exact, r.tendency) : 'text-slate-400'}`} title={r ? `${r.points} Punkte` : undefined}>
                              {tip ? scoreText(tip) : '·'}
                              {joker && <span aria-label="Joker"> 🃏</span>}
                            </span>
                          </td>
                        )
                      })}
                      <td className="border-t border-slate-800 px-2 py-1 text-right font-bold tabular-nums">{points[p.id]}</td>
                    </tr>
                  ))}
                {game.expert && (
                  <tr className="text-amber-200">
                    <td className="sticky left-0 z-10 border-t border-slate-700 bg-slate-900 px-2 py-1 whitespace-nowrap italic">🎓 {expertNameOf(game, day)}</td>
                    {day.matches.map((m) => {
                      const tip = game.expert!.tips[m.id]
                      const r = tip && m.result ? tipPoints(game.rules, tip, m.result) : null
                      return (
                        <td key={m.id} className="border-t border-slate-700 px-1 py-1 text-center">
                          <span className={`inline-block min-w-11 rounded px-1 tabular-nums ${r ? pointsClass(r.points, r.exact, r.tendency) : 'text-slate-400'}`}>{tip ? scoreText(tip) : '·'}</span>
                        </td>
                      )
                    })}
                    <td className="border-t border-slate-700 px-2 py-1 text-right font-bold tabular-nums">{day.matches.reduce((sum, m) => sum + (game.expert!.tips[m.id] && m.result ? tipPoints(game.rules, game.expert!.tips[m.id], m.result).points : 0), 0)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <TipExpertDuel game={game} day={day} />
          <p className="mt-2 text-xs text-slate-500">Grün = genau richtig, hellgrün = richtige Tendenz, grau = daneben. Punkte zählen nur bei Spielen mit Ergebnis.{game.jokerOn ? ' 🃏 = Joker, zählt doppelt.' : ''}</p>
        </section>
      )}
      {dialog === 'results' && (
        <TipResultsDialog
          game={game}
          day={day}
          onClose={() => setDialog(null)}
          onApply={(next, summary) => {
            onChange(next, true)
            setNotice(summary)
            setDialog(null)
          }}
        />
      )}
      {fixturesDialog}
      {dialog === 'send' && <TipSendDialog game={game} day={day} onClose={() => setDialog(null)} />}
      {dialog === 'image' && <TipDayImage game={game} dayId={day.id} onClose={() => setDialog(null)} />}
      {dialog === 'replies' && (
        <TipRepliesDialog
          game={game}
          day={day}
          onClose={() => setDialog(null)}
          onApply={(next, summary) => {
            onChange(next, true)
            setNotice(summary)
            setDialog(null)
          }}
        />
      )}
    </div>
  )
}
