import { useEffect, useRef, useState } from 'react'
import { useCloudRevision } from '../../cloud/cloudSync'
import { createId } from '../../teams/match'
import { createTipGame, currentDay, MAX_COMPETITION, MAX_NEWS, ranking, type TipGame } from '../../tipgame/tipGame'
import { withLeagueTeams } from '../../tipgame/tipLeague'
import { listTipLeagues } from '../../tipgame/tipLeagueDb'
import { useTipLeagues } from './useTipLeagues'
import { deleteTipGame, listTipGames, putTipGames } from '../../tipgame/tipGameDb'
import { pushStep, restore, type UndoStep } from '../../tipgame/tipUndo'
import { buttonClass, inputClass } from '../ui'
import { TipBonus } from './TipBonus'
import { badgeLookOf, BadgeStyleContext } from './badgeStyle'
import { TipDayPanel } from './TipDayPanel'
import { TipSettings } from './TipSettings'
import { TipLeagueTable, TipRanking } from './TipTables'
import { TipInfoBar, type InfoChange } from './TipInfoBar'
import { TipStats } from './TipStats'
import { TipHallOfFame } from './TipHallOfFame'
import { TipOnlineDialog } from './TipOnlineDialog'
import { statusText } from './onlineText'
import { useTipOnlineSync } from './useTipOnlineSync'
import { onlineConfig } from '../../tipgame/onlineApi'
import { openTipRound } from './tipRound'

type Tab = 'days' | 'ranking' | 'table' | 'bonus' | 'stats' | 'fame' | 'settings'
const TABS: { key: Tab; name: string }[] = [
  { key: 'days', name: 'Spieltage' },
  { key: 'ranking', name: 'Rangliste' },
  { key: 'table', name: 'Tabelle' },
  { key: 'bonus', name: 'Sondertipps' },
  { key: 'stats', name: 'Statistik' },
  { key: 'fame', name: 'Hall of Fame' },
  { key: 'settings', name: 'Einstellungen' },
]

const LAST_KEY = 'trainingsplaner.tipGame'

function seasonGuess(): string {
  const d = new Date()
  const y = d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1
  return `${y}/${String((y + 1) % 100).padStart(2, '0')}`
}

/** "🎯 Tippspiel": own competitions, kept by the game master on this device. */
/** The game with changed news, picture or link (empty values remove them). */
function withInfo(game: TipGame, change: InfoChange): TipGame {
  const next: TipGame = { ...game, ...change, updatedAt: Date.now() }
  if (!next.news?.trim()) delete next.news
  else next.news = next.news.slice(0, MAX_NEWS)
  if (!next.picture) delete next.picture
  if (!next.link) delete next.link
  return next
}

export function TipGameView() {
  const [games, setGames] = useState<TipGame[] | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(() => localStorage.getItem(LAST_KEY))
  const [tab, setTab] = useState<Tab>('days')
  const [dayId, setDayId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [newLeague, setNewLeague] = useState('')
  const [leagues, setLeagues] = useTipLeagues()
  const saveFailed = useRef(false)
  const [undo, setUndo] = useState<UndoStep[]>([])
  const [redo, setRedo] = useState<UndoStep[]>([])
  const [info, setInfo] = useState<string | null>(null)
  const [onlineOpen, setOnlineOpen] = useState(false)
  const cloudRevision = useCloudRevision()

  useEffect(() => {
    let cancelled = false
    listTipGames().then(
      (list) => {
        if (!cancelled) setGames(list.sort((a, b) => b.updatedAt - a.updatedAt))
      },
      (err) => {
        console.error(err)
        if (!cancelled) {
          setGames([])
          setError('Die Tippspiele konnten nicht geladen werden.')
        }
      },
    )
    return () => {
      cancelled = true
    }
    // reload when the Google Drive sync brought tip games from another device
  }, [cloudRevision])

  const game = games?.find((g) => g.id === selectedId) ?? games?.[0] ?? null
  const shownDayId = dayId && game?.days.some((d) => d.id === dayId) ? dayId : (game && currentDay(game)?.id) || null

  const sync = useTipOnlineSync(game, saveQuietly)

  function select(id: string) {
    setSelectedId(id)
    setDayId(null)
    localStorage.setItem(LAST_KEY, id)
  }

  function store(next: TipGame) {
    putTipGames([next]).then(
      () => {
        if (saveFailed.current) setError(null)
        saveFailed.current = false
      },
      (err) => {
        console.error(err)
        saveFailed.current = true
        setError('Speichern hat nicht geklappt – bitte noch einmal ändern oder die Seite neu laden.')
      },
    )
  }

  function remember(id: string, before: TipGame | null, after: TipGame | null, separate = false) {
    setUndo((u) => pushStep(u, { id, before, after, at: Date.now() }, separate || !before || !after))
    setRedo([])
    setInfo(null)
  }

  /** Puts a stored state back (undo or redo) and saves it. The online link stays as it is now. */
  function put(id: string, stored: TipGame | null) {
    const current = games?.find((g) => g.id === id)
    let state = stored
    if (state && current) {
      state = { ...state }
      if (current.online) state.online = current.online
      else delete state.online
    }
    setGames((list) => restore(list ?? [], id, state))
    if (state) store(state)
    else void deleteTipGame(id).catch((err) => console.error(err))
    if (state) setSelectedId(id)
  }

  function undoLast() {
    const step = undo.at(-1)
    if (!step) return
    setUndo(undo.slice(0, -1))
    setRedo([...redo, step])
    put(step.id, step.before)
    setInfo(step.before === null ? 'Neues Tippspiel zurückgenommen.' : step.after === null ? 'Tippspiel wiederhergestellt.' : 'Letzte Änderung zurückgenommen.')
  }

  function redoLast() {
    const step = redo.at(-1)
    if (!step) return
    setRedo(redo.slice(0, -1))
    setUndo([...undo, step])
    put(step.id, step.after)
    setInfo('Änderung wiederholt.')
  }

  // Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z (or Ctrl+Y), not while typing in a field
  const keys = useRef({ undoLast, redoLast })
  useEffect(() => {
    keys.current = { undoLast, redoLast }
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (!(e.ctrlKey || e.metaKey) || (t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName)))) return
      const k = e.key.toLowerCase()
      if (k === 'z' && !e.shiftKey) keys.current.undoLast()
      else if ((k === 'z' && e.shiftKey) || k === 'y') keys.current.redoLast()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  /** `separate`: an own undo step even right after another change (deleting, importing). */
  function save(next: TipGame, separate = false) {
    remember(next.id, games?.find((g) => g.id === next.id) ?? null, next, separate)
    setGames((list) => (list ?? []).map((g) => (g.id === next.id ? next : g)))
    store(next)
  }



  /** Saves without an undo step (online link, tips fetched from the server). */
  function saveQuietly(next: TipGame) {
    setGames((list) => (list ?? []).map((g) => (g.id === next.id ? next : g)))
    store(next)
  }

  /** New tip game; with a league name a league-specific one (teams from the catalogue when it has that league). */
  async function handleNew(leagueName = '') {
    const name = leagueName.trim().slice(0, MAX_COMPETITION)
    let g: TipGame = { ...createTipGame(createId('tg'), Date.now(), seasonGuess()), name: name ? `Tippspiel ${name}` : games?.length ? `Tippspiel ${games.length + 1}` : 'Tippspiel' }
    if (name) {
      g.league = name
      // read the catalogue again: a league may just have been saved in the settings
      const fresh = await listTipLeagues().catch(() => leagues)
      const known = fresh.find((l) => l.name.toLocaleLowerCase('de') === name.toLocaleLowerCase('de'))
      if (known) g = withLeagueTeams(g, { ...known, name }, Date.now(), createId).game
    }
    setCreating(false)
    setNewLeague('')
    remember(g.id, null, g)
    setGames((list) => [g, ...(list ?? [])])
    void putTipGames([g]).catch((err) => {
      console.error(err)
      setError('Speichern hat nicht geklappt.')
    })
    select(g.id)
    setTab('settings')
  }

  function handleDelete(g: TipGame) {
    remember(g.id, g, null)
    setGames((list) => (list ?? []).filter((x) => x.id !== g.id))
    void deleteTipGame(g.id).catch((err) => console.error(err))
    setSelectedId(null)
  }

  if (games === null) return <p className="p-4 text-sm text-slate-400">Wird geladen …</p>

  const newsBlock = game ? <TipInfoBar game={game} onChange={(change) => save(withInfo(game, change))} /> : null
  const leader = game ? ranking(game).find((r) => r.rank === 1 && r.points > 0) : undefined
  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex shrink-0 flex-col gap-2 border-b border-slate-700 bg-slate-900 px-3 pt-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-lg" aria-hidden="true">
            🎯
          </span>
          {games.length > 0 && game ? (
            <select className={`${inputClass} min-w-0 flex-1 sm:max-w-80 sm:flex-none`} aria-label="Tippspiel" value={game.id} onChange={(e) => select(e.target.value)}>
              {games.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                  {g.season ? ` (${g.season})` : ''}
                </option>
              ))}
            </select>
          ) : (
            <span className="flex-1 text-sm text-slate-400">Noch kein Tippspiel</span>
          )}
          <button type="button" className={buttonClass} aria-expanded={creating} onClick={() => {
              if (!creating) listTipLeagues().then(setLeagues, (err) => console.error(err))
              setCreating(!creating)
            }}>
            + Neues Tippspiel
          </button>
          <button type="button" className={buttonClass} disabled={!undo.length} onClick={undoLast} title="Letzte Änderung zurücknehmen (Strg+Z)" aria-label="Rückgängig">
            ↶<span className="hidden sm:inline"> Rückgängig</span>
          </button>
          <button type="button" className={buttonClass} disabled={!redo.length} onClick={redoLast} title="Zurückgenommene Änderung wiederholen (Strg+Umschalt+Z)" aria-label="Wiederholen">
            ↷<span className="hidden sm:inline"> Wiederholen</span>
          </button>
          {game && onlineConfig() && (
            <button
              type="button"
              className={`${buttonClass} ${game.online ? 'border-emerald-600 text-emerald-200' : ''}`}
              onClick={() => setOnlineOpen(true)}
              title={game.online ? `Online · Code ${game.online.code}${statusText(sync.status) ? ` · ${statusText(sync.status)}` : ''}` : 'Tippspiel online stellen: Mitspieler melden sich selbst an und tippen direkt'}
            >
              🌐<span className="hidden sm:inline"> {game.online ? game.online.code : 'Online'}</span>
              {sync.status.error && game.online ? ' ⚠' : ''}
            </button>
          )}
          {onlineConfig() && (
            <button type="button" className={buttonClass} onClick={() => openTipRound()} title="Bei einem Online-Tippspiel mittippen (Link oder Code vom Spielleiter)">
              🔑<span className="hidden sm:inline"> Mittippen</span>
            </button>
          )}
          {info && <span className="text-xs text-emerald-300">{info}</span>}
          {game && (
            <span className="w-full text-xs text-slate-400 sm:w-auto">
              {game.players.length} Mitspieler · {game.days.length} Spieltage
              {leader && ` · vorne: ${leader.name} (${leader.points})`}
            </span>
          )}
        </div>
        {creating && (
          <div role="group" aria-label="Neues Tippspiel" className="mb-2 flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-800/60 p-3 text-sm text-slate-200">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className={buttonClass} onClick={() => void handleNew()}>
                🌍 Frei – nationale und internationale Spiele
              </button>
              <span className="text-slate-400">oder ligaspezifisch:</span>
              <input
                className={`${inputClass} min-w-40 flex-1 sm:max-w-64`}
                aria-label="Liga des neuen Tippspiels"
                list="tip-new-league"
                maxLength={MAX_COMPETITION}
                placeholder="Liga wählen oder eintippen"
                value={newLeague}
                onChange={(e) => setNewLeague(e.target.value)}
              />
              <datalist id="tip-new-league">
                {leagues.map((l) => (
                  <option key={l.id} value={l.name}>
                    {`${l.teams.length} Mannschaften`}
                  </option>
                ))}
              </datalist>
              <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} disabled={!newLeague.trim()} onClick={() => void handleNew(newLeague)}>
                🏆 Liga-Tippspiel anlegen
              </button>
            </div>
            <p className="text-xs text-slate-400">
              {leagues.length
                ? `Gespeicherte Ligen: ${leagues.map((l) => l.name).join(', ')} – deren Mannschaften kommen gleich mit.`
                : 'Ligen mit ihren Mannschaften speicherst du unter „Einstellungen → Mannschaften und Ligen importieren“.'}{' '}
              Auch im Liga-Tippspiel sind Pokal- und internationale Spiele möglich; die Tabelle zeigt dann zuerst die Liga.
            </p>
          </div>
        )}
        {game && (
          <nav aria-label="Bereiche des Tippspiels" className="-mb-px flex gap-1 overflow-x-auto">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                aria-current={tab === t.key ? 'page' : undefined}
                onClick={() => setTab(t.key)}
                className={`min-h-10 shrink-0 rounded-t-md border-b-2 px-3 text-sm font-medium ${tab === t.key ? 'border-emerald-500 bg-slate-800 text-white' : 'border-transparent text-slate-400 hover:text-white'}`}
              >
                {t.name}
              </button>
            ))}
          </nav>
        )}
      </div>
      {game && onlineOpen && (
        <TipOnlineDialog
          game={game}
          status={sync.status}
          onChange={saveQuietly}
          onPublished={sync.markPublished}
          onRefresh={() => void sync.pull()}
          onClose={() => setOnlineOpen(false)}
        />
      )}
      <main className="min-h-0 flex-1 overflow-y-auto p-3">
        <BadgeStyleContext.Provider value={game ? badgeLookOf(game) : { style: 'crest' }}>
        <div className="mx-auto flex max-w-5xl flex-col gap-3">
          {error && <p className="rounded-lg bg-red-900/50 px-3 py-2 text-sm text-red-200">{error}</p>}
          {!game ? (
            <div className="rounded-xl border border-slate-700 bg-slate-900 p-4 text-sm text-slate-300">
              <p className="mb-2 font-semibold text-white">Tippspiel für deine Gruppe</p>
              <p>
                Lege ein Tippspiel an – für jede Liga, ein Turnier oder die eigenen Spiele. Du trägst Mannschaften, Spieltage und Mitspieler ein, sammelst die Tipps (z. B. aus der WhatsApp-Gruppe) und die Ergebnisse; Rangliste und Tabelle rechnet die App. Alles bleibt auf diesem Gerät.
              </p>
            </div>
          ) : tab === 'days' ? (
            <>
              {newsBlock}
              <TipDayPanel game={game} dayId={shownDayId} onDay={setDayId} onChange={save} />
            </>
          ) : tab === 'ranking' ? (
            <>
              {newsBlock}
              <TipRanking game={game} />
            </>
          ) : tab === 'table' ? (
            <TipLeagueTable game={game} />
          ) : tab === 'bonus' ? (
            <TipBonus game={game} onChange={save} />
          ) : tab === 'stats' ? (
            <TipStats game={game} />
          ) : tab === 'fame' ? (
            <TipHallOfFame games={games} game={game} onChange={save} />
          ) : (
            <TipSettings key={game.id} game={game} onChange={save} onDelete={() => handleDelete(game)} />
          )}
        </div>
        </BadgeStyleContext.Provider>
      </main>
    </div>
  )
}
