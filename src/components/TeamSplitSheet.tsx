import { useEffect, useRef, useState, type ReactNode } from 'react'
import { teamsMessage } from '../export/messages'
import { useFocusTrap } from '../hooks/useFocusTrap'
import type { TrainingSession } from '../sessions/session'
import { fitSplit, movePlayer, SPLIT_TEAMS, splitTeams, TEAM_COUNTS, type SplitMode, type TeamSplit } from '../sessions/teamSplit'
import { saveSplit, storedSplit } from '../sessions/teamSplitStorage'
import { listAttendance } from '../teams/attendanceDb'
import { listMatches } from '../teams/matchDb'
import { squadForm } from '../teams/performanceStats'
import type { Team, TeamPlayer } from '../teams/team'
import { MessageDialog } from './MessageDialog'

const MODES: { key: SplitMode; name: string }[] = [
  { key: 'balanced', name: '⚖ Ausgeglichen' },
  { key: 'random', name: '🎲 Zufall' },
]

/** Latest marks per player ("Form"); without them everybody counts the same. */
async function loadMarks(team: Team): Promise<Map<string, number>> {
  try {
    const [matches, attendance] = await Promise.all([listMatches(), listAttendance()])
    return new Map([...squadForm(team, matches, attendance)].map(([id, form]) => [id, form.average]))
  } catch (err) {
    console.error(err)
    return new Map()
  }
}

/**
 * "👥 Teams": full-screen sheet with the present players in 2–4 teams. Made to be shown around,
 * so marks never appear here. `clock`: the countdown of the running training – then the sheet
 * starts with only the names in large letters ("🔍 Groß").
 */
export function TeamSplitSheet({ session, team, players, clock, onClose }: { session: Pick<TrainingSession, 'id' | 'date'>; team: Team; players: TeamPlayer[]; clock?: ReactNode; onClose: () => void }) {
  const sessionId = session.id
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  const marks = useRef<Map<string, number>>(new Map())
  const [split, setSplit] = useState<TeamSplit | null>(null)
  /** Player tapped to be moved */
  const [picked, setPicked] = useState<string | null>(null)
  /** Only the teams, in large letters */
  const [large, setLarge] = useState(clock !== undefined)
  const [messageOpen, setMessageOpen] = useState(false)
  const byId = new Map(players.map((p) => [p.id, p]))

  // Once when it opens: the stored teams, or new ones.
  const start = useRef({ team, players })
  useEffect(() => {
    let cancelled = false
    const { team: squad, players: here } = start.current
    loadMarks(squad).then((loaded) => {
      if (cancelled) return
      marks.current = loaded
      const stored = storedSplit(sessionId)
      const first: TeamSplit = stored
        ? fitSplit(stored, here.map((p) => p.id))
        : { mode: 'balanced', teams: splitTeams(here, 2, 'balanced', loaded, Math.random), out: [] }
      saveSplit(sessionId, first)
      setSplit(first)
    })
    return () => {
      cancelled = true
    }
  }, [sessionId])

  function store(next: TeamSplit) {
    saveSplit(sessionId, next)
    setSplit(next)
    setPicked(null)
  }

  function mix(current: TeamSplit, count: number, mode: SplitMode) {
    const active = players.filter((p) => !current.out.includes(p.id))
    store({ mode, out: current.out, teams: splitTeams(active, count, mode, marks.current, Math.random, current.teams) })
  }

  const active = split ? split.teams.flat().length : 0
  const pickedPlayer = picked ? byId.get(picked) : undefined
  const choice = (on: boolean) => `min-h-11 rounded-lg px-3 font-semibold disabled:opacity-40 ${on ? 'bg-emerald-700 text-white' : 'bg-slate-800 text-slate-200'}`

  const playerButton = (id: string) => {
    const p = byId.get(id)
    if (!p) return null
    if (large)
      return (
        <li key={id} className="px-2 py-0.5 text-xl leading-tight font-semibold break-words hyphens-auto sm:text-3xl">
          {p.name || (p.number ? `Nr. ${p.number}` : 'Ohne Namen')}
        </li>
      )
    return (
      <li key={id}>
        <button
          type="button"
          aria-pressed={picked === id}
          onClick={() => setPicked(picked === id ? null : id)}
          className={`flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left ${picked === id ? 'bg-slate-700 ring-2 ring-emerald-400' : 'bg-slate-800'}`}
        >
          <span className="w-6 shrink-0 text-right text-sm font-semibold text-slate-400 tabular-nums">{p.number}</span>
          <span className="min-w-0 flex-1 break-words">{p.name || 'Ohne Namen'}</span>
        </button>
      </li>
    )
  }

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label="Teams einteilen"
      tabIndex={-1}
      className="fixed inset-0 z-[60] flex flex-col bg-slate-950 text-slate-100 outline-none"
      onKeyDown={(e) => e.key === 'Escape' && !messageOpen && (picked ? setPicked(null) : onClose())}
    >
      <header className="flex items-center gap-2 border-b border-slate-800 px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-semibold">👥 {large ? 'Teams' : 'Teams einteilen'}</h2>
          <p className="truncate text-xs text-slate-400">
            {team.name} · {active} Spieler{split && split.out.length > 0 ? ` · ${split.out.length} ${split.out.length === 1 ? 'setzt' : 'setzen'} aus` : ''}
          </p>
        </div>
        {clock}
        <button
          type="button"
          className="min-h-11 rounded-lg bg-slate-800 px-3 text-sm font-semibold"
          disabled={!split}
          onClick={() => {
            setLarge(!large)
            setPicked(null)
          }}
          title={large ? 'Neu mischen, verschieben oder als Nachricht senden' : 'Nur die Teams in großer Schrift, zum Herzeigen'}
        >
          {large ? '✎ Ändern' : '🔍 Groß'}
        </button>
        <button type="button" className="min-h-11 rounded-lg bg-emerald-600 px-4 font-semibold" onClick={onClose}>
          Fertig
        </button>
      </header>

      {split && (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
            <div className="mx-auto flex max-w-5xl flex-col gap-3">
              <div className={`${large ? 'hidden' : 'flex'} flex-wrap gap-2`}>
                <div role="group" aria-label="Anzahl der Teams" className="flex gap-1">
                  {TEAM_COUNTS.map((n) => (
                    <button key={n} type="button" aria-pressed={split.teams.length === n} disabled={active < n} className={choice(split.teams.length === n)} onClick={() => split.teams.length !== n && mix(split, n, split.mode)}>
                      {n}
                      <span className="sr-only"> Teams</span>
                    </button>
                  ))}
                </div>
                <div role="group" aria-label="Art der Einteilung" className="flex gap-1">
                  {MODES.map((m) => (
                    <button key={m.key} type="button" aria-pressed={split.mode === m.key} disabled={active < split.teams.length} className={choice(split.mode === m.key)} onClick={() => split.mode !== m.key && mix(split, split.teams.length, m.key)}>
                      {m.name}
                    </button>
                  ))}
                </div>
                <button type="button" disabled={active < split.teams.length} className="min-h-11 rounded-lg bg-sky-700 px-4 font-semibold text-white disabled:opacity-40" onClick={() => mix(split, split.teams.length, split.mode)}>
                  🔀 Neu mischen
                </button>
                <button type="button" className="min-h-11 rounded-lg bg-slate-800 px-4 font-semibold" onClick={() => setMessageOpen(true)} title="Die Teams als Nachricht kopieren, teilen oder in WhatsApp öffnen">
                  💬 Nachricht
                </button>
              </div>

              <div className={`grid grid-cols-2 items-start gap-2 ${split.teams.length === 3 ? 'md:grid-cols-3' : split.teams.length === 4 ? 'md:grid-cols-4' : ''}`}>
                {split.teams.map((ids, i) => (
                  <section key={i} aria-label={`Team ${SPLIT_TEAMS[i].name}`} className="overflow-hidden rounded-xl border-2 bg-slate-900" style={{ borderColor: SPLIT_TEAMS[i].color }}>
                    <h3 className="flex items-center justify-between px-3 py-2 text-lg font-bold" style={{ backgroundColor: SPLIT_TEAMS[i].color, color: SPLIT_TEAMS[i].text }}>
                      {SPLIT_TEAMS[i].name}
                      <span className="tabular-nums">{ids.length}</span>
                    </h3>
                    <ul className="flex flex-col gap-1 p-1.5">{ids.map(playerButton)}</ul>
                  </section>
                ))}
              </div>

              {split.out.length > 0 && (
                <section aria-label="Setzt aus" className="rounded-xl border border-slate-700 bg-slate-900 p-1.5">
                  <h3 className="px-1.5 py-1 font-semibold text-slate-300">Setzt aus</h3>
                  <ul className="grid grid-cols-2 gap-1">{split.out.map(playerButton)}</ul>
                </section>
              )}
              <p className={`${large ? 'hidden' : ''} text-xs text-slate-400`}>Spieler antippen, um ihn in ein anderes Team zu verschieben oder aussetzen zu lassen. „Ausgeglichen“ verteilt Torhüter und Positionen und achtet auf ähnlich starke Teams.</p>
            </div>
          </div>

          {pickedPlayer && picked && (
            <div role="group" aria-label={`${pickedPlayer.name || 'Spieler'} verschieben`} className="border-t border-slate-700 bg-slate-900 px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-2">
                <span className="w-full truncate font-semibold sm:w-auto">{pickedPlayer.name || 'Ohne Namen'} →</span>
                {split.teams.map(
                  (ids, i) =>
                    !ids.includes(picked) && (
                      <button key={i} type="button" className="min-h-12 flex-1 rounded-lg px-3 font-bold" style={{ backgroundColor: SPLIT_TEAMS[i].color, color: SPLIT_TEAMS[i].text }} onClick={() => store(movePlayer(split, picked, i))}>
                        {SPLIT_TEAMS[i].name}
                      </button>
                    ),
                )}
                {!split.out.includes(picked) && (
                  <button type="button" className="min-h-12 flex-1 rounded-lg bg-slate-700 px-3 font-semibold" onClick={() => store(movePlayer(split, picked, null))}>
                    Setzt aus
                  </button>
                )}
              </div>
            </div>
          )}
          {messageOpen && <MessageDialog title="Teams als Nachricht" initial={teamsMessage(split, players, session.date)} onClose={() => setMessageOpen(false)} />}
        </>
      )}
    </div>
  )
}
