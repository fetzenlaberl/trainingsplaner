import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { LibraryEntry } from '../library/library'
import { foldableParts } from '../model/descriptionBlocks'
import { coachingPoints } from '../model/drillSections'
import { blockEndSignal, unlockSound } from '../hooks/beep'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { useWakeLock } from '../hooks/useWakeLock'
import {
  addMinute,
  blockElapsed,
  blockPlanned,
  countdownText,
  goToBlock,
  pauseRun,
  finishRun,
  remainingMs,
  reopenRun,
  runSummary,
  resumeRun,
  startRun,
  type LiveRun,
} from '../sessions/liveTraining'
import { phaseInfo, type TrainingSession } from '../sessions/session'
import { DrillPlayer } from './DrillPlayer'
import { LiveSummary } from './LiveSummary'
import { clearLiveRun, saveLiveRun, storedRun } from '../sessions/liveRunStorage'
import { guessTeam, playersByNumber } from '../teams/attendance'
import { listAttendance } from '../teams/attendanceDb'
import { listTeams } from '../teams/teamDb'
import type { Team, TeamPlayer } from '../teams/team'
import { TeamSplitSheet } from './TeamSplitSheet'
import { LiveNotesSheet } from './LiveNotesSheet'
import type { LiveNote } from '../sessions/liveNotes'
import { saveNotes, storedNotes } from '../sessions/liveNotesStorage'

const clock = () => Date.now()

export interface LiveResult {
  /** Measured length to put in as the actual length */
  minutes?: number
  /** Open the attendance list */
  toAttendance?: boolean
}

interface Props {
  session: TrainingSession
  entries: LibraryEntry[]
  /** Closes the view; after the summary with the minutes to put into the attendance */
  onClose: (result?: LiveResult) => void
  /** The session has an attendance list (not a match, a squad on this device) */
  canRecord: boolean
}

/** Full-screen view for the pitch: the current block with picture, a countdown and big buttons. */
export function LiveTraining(props: Props) {
  // Into <body>: inside the sessions view an ancestor (sticky/transform) made "fixed" relative to the
  // detail pane, so the view sat beside the list and was cut off on the iPad.
  return createPortal(<LiveTrainingView {...props} />, document.body)
}

function LiveTrainingView({ session, entries, onClose, canRecord }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  useWakeLock()
  const blocks = session.blocks
  const [run, setRun] = useState<LiveRun>(() => storedRun(session) ?? startRun(session.id, blocks.length, clock()))
  const [now, setNow] = useState(clock)
  /** "⤢ Vollbild": only the picture, for showing it to the team; the clock goes on */
  const [large, setLarge] = useState(false)
  /** "👥 Teams": the present players, split into teams */
  const [splitting, setSplitting] = useState<{ team: Team; players: TeamPlayer[] } | null>(null)
  /** "📝 Notiz": written during the training, stored apart from the clock */
  const [notes, setNotes] = useState<LiveNote[]>(() => storedNotes(session.id))
  const [noting, setNoting] = useState(false)
  /** Players a note can be about: who is there, else the whole squad */
  const [noteSquad, setNoteSquad] = useState<{ team: Team; players: TeamPlayer[] } | null>(null)
  const signalled = useRef<string | null>(null)

  useEffect(() => {
    const timer = window.setInterval(() => setNow(clock()), 250)
    return () => window.clearInterval(timer)
  }, [])

  // Remembered on the device, so a reload or a call in between does not lose the clock.
  useEffect(() => {
    saveLiveRun(run)
  }, [run])

  const remaining = remainingMs(run, blocks, now)
  const running = run.since !== null
  // One signal when the planned time is up (again after "+1 Min").
  useEffect(() => {
    const key = `${run.index}:${run.extraMin[run.index]}`
    if (running && remaining <= 0 && blockPlanned(run, blocks) > 0 && signalled.current !== key) {
      signalled.current = key
      blockEndSignal()
    }
  }, [remaining, running, run, blocks])

  const block = blocks[run.index]
  const next = blocks[run.index + 1]
  const entry = block?.drillId ? entries.find((e) => e.id === block.drillId) : undefined
  const points = entry ? coachingPoints(entry.drill.sections) : []
  const parts = entry ? foldableParts(entry.drill.description, entry.drill.sections) : []
  const planned = blockPlanned(run, blocks)
  const progress = planned > 0 ? Math.min(1, blockElapsed(run, now) / planned) : 0
  const over = remaining < 0 || (planned > 0 && remaining === 0)
  const act = (change: (r: LiveRun, t: number) => LiveRun) => {
    unlockSound()
    setRun((r) => change(r, clock()))
  }

  function changeNotes(next: LiveNote[]) {
    setNotes(next)
    if (!saveNotes(session.id, next)) window.alert('Der Speicher des Geräts ist voll – die Notiz bleibt nur, solange das Training offen ist.')
  }

  function end() {
    if (!window.confirm('Training beenden? Danach siehst du, wie lange die Blöcke wirklich gedauert haben.')) return
    setRun((r) => finishRun(r, clock()))
  }

  function openNotes() {
    setNoting(true)
    Promise.all([listTeams(), listAttendance()]).then(
      ([teams, attendances]) => {
        const attendance = attendances.find((a) => a.id === session.id)
        const team = teams.find((t) => t.id === attendance?.teamId) ?? guessTeam(teams, session.team)
        if (!team) return
        const all = playersByNumber(team.players)
        const present = attendance?.teamId === team.id ? all.filter((p) => attendance.statuses[p.id] === 'present') : []
        setNoteSquad({ team, players: present.length > 0 ? present : all })
      },
      // Without the squad there are still general notes.
      (err) => console.error(err),
    )
  }

  /** Opens the teams; without anybody marked as present it offers the way to the attendance. */
  async function openTeams() {
    try {
      const [teams, attendances] = await Promise.all([listTeams(), listAttendance()])
      const attendance = attendances.find((a) => a.id === session.id)
      const team = teams.find((t) => t.id === attendance?.teamId)
      const players = team ? playersByNumber(team.players).filter((p) => attendance?.statuses[p.id] === 'present') : []
      if (team && players.length >= 2) setSplitting({ team, players })
      else if (teams.length === 0) window.alert('Zum Einteilen braucht die App deine Mannschaft: Lege sie zuerst unter „Mannschaft“ mit ihren Spielern an.')
      else if (window.confirm('Trage zuerst in der Anwesenheit ein, wer da ist (mindestens zwei Spieler). Jetzt dorthin? Die Uhr läuft weiter.')) onClose({ toAttendance: true })
    } catch (err) {
      console.error(err)
      window.alert('Die Anwesenheit konnte nicht geladen werden.')
    }
  }

  function leave(result?: LiveResult) {
    clearLiveRun()
    onClose(result)
  }

  if (!block) return null
  if (run.finished) {
    return (
      <div ref={ref} role="dialog" aria-modal="true" aria-label="Training beendet" className="fixed inset-0 z-50 overflow-y-auto bg-slate-950 text-slate-100">
        <LiveSummary
          session={session}
          summary={runSummary(run, blocks)}
          entries={entries}
          canRecord={canRecord}
          notes={notes}
          onNotesStored={changeNotes}
          onBack={() => setRun(reopenRun)}
          onDone={leave}
        />
      </div>
    )
  }
  const showLarge = large && entry !== undefined
  const phase = block.phase ? phaseInfo(block.phase) : null
  const clockBadge = <span className={`font-mono text-lg font-bold tabular-nums ${over ? 'text-red-400' : running ? 'text-emerald-300' : 'text-slate-300'}`}>{countdownText(remaining)}</span>
  const big = 'flex min-h-14 flex-1 items-center justify-center rounded-xl px-3 text-lg font-semibold active:scale-95 disabled:opacity-40'

  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-label="Training läuft" className={`fixed inset-0 z-50 flex flex-col bg-slate-950 text-slate-100 ${showLarge ? 'pb-[env(safe-area-inset-bottom)]' : ''}`}>
      <div className={`${showLarge ? 'hidden' : 'flex'} items-center gap-2 border-b border-slate-800 px-3 py-2`}>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm text-slate-400">{session.title}</div>
          <div className="text-sm font-semibold">
            Block {run.index + 1} von {blocks.length}
          </div>
        </div>
        <button type="button" className="rounded-lg bg-slate-800 px-3 py-2 text-sm" onClick={() => onClose()} title="Ansicht schließen – die Uhr läuft weiter">
          Schließen
        </button>
        <button type="button" className="rounded-lg bg-red-900/70 px-3 py-2 text-sm" onClick={end}>
          ⏹ Beenden
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col landscape:flex-row">
        <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden bg-slate-900">
          {entry ? (
            <DrillPlayer key={entry.id} drill={entry.drill} />
          ) : (
            <div className="flex h-full items-center justify-center p-6 text-center text-2xl text-slate-400">{block.board ? '🖊 Seite aus dem Zeichenbrett' : block.title || 'Freier Block'}</div>
          )}
          {entry && (
            <div className="absolute top-[max(0.5rem,env(safe-area-inset-top))] right-2 flex items-center gap-2">
              {showLarge && (
                <span className={`rounded-lg bg-slate-950/85 px-3 py-2 font-mono text-lg font-bold tabular-nums ${over ? 'text-red-400' : running ? 'text-emerald-300' : 'text-slate-300'}`}>{countdownText(remaining)}</span>
              )}
              <button type="button" className="min-h-11 rounded-lg bg-slate-950/85 px-3 text-sm font-semibold" onClick={() => setLarge(!showLarge)} title={showLarge ? 'Zurück zu Uhr und Coaching-Punkten' : 'Die Übung im Vollbild zeigen – die Uhr läuft weiter'}>
                {showLarge ? '⤡ Zurück' : '⤢ Vollbild'}
              </button>
            </div>
          )}
        </div>

        <div className={`${showLarge ? 'hidden' : 'flex'} max-h-[60%] shrink-0 flex-col gap-3 overflow-y-auto p-4 landscape:max-h-none landscape:w-80 landscape:xl:w-96`}>
          <div>
            {phase && (
              <span className="mr-2 rounded-full px-2 py-0.5 text-xs font-semibold text-white" style={{ background: phase.color }}>
                {phase.name}
              </span>
            )}
            <span className="text-xl font-semibold">{block.title || entry?.drill.title || 'Block'}</span>
          </div>

          <div className={`text-center font-mono text-7xl font-bold tabular-nums ${over ? 'text-red-400' : running ? 'text-emerald-300' : 'text-slate-300'}`} aria-live="off">
            {countdownText(remaining)}
          </div>
          <div className="h-2 shrink-0 overflow-hidden rounded-full bg-slate-800">
            <div className={`h-full ${over ? 'bg-red-500' : 'bg-emerald-500'}`} style={{ width: `${progress * 100}%` }} />
          </div>
          <div className="text-center text-sm text-slate-400">
            geplant {Math.round(planned / 60_000)} Min{run.extraMin[run.index] ? ` (+${run.extraMin[run.index]})` : ''}
            {!running && ' · angehalten'}
          </div>

          <div className="flex gap-2">
            <button type="button" className={`${big} bg-slate-800`} disabled={run.index === 0} onClick={() => act((r, t) => goToBlock(r, r.index - 1, t))} aria-label="Vorheriger Block">
              ⏮
            </button>
            <button type="button" className={`${big} ${running ? 'bg-amber-600' : 'bg-emerald-600'} flex-[2]`} onClick={() => act((r, t) => (r.since === null ? resumeRun(r, t) : pauseRun(r, t)))}>
              {running ? '⏸ Pause' : '▶ Start'}
            </button>
            <button type="button" className={`${big} bg-slate-800`} onClick={() => act((r) => addMinute(r))}>
              +1
            </button>
          </div>
          <button type="button" className={`${big} flex-none bg-sky-700`} disabled={!next} onClick={() => act((r, t) => goToBlock(r, r.index + 1, t))}>
            {next ? `⏭ Nächster Block` : 'Letzter Block'}
          </button>
          <div className="flex gap-2">
            <button type="button" className={`${big} bg-slate-800`} onClick={openNotes} title="Kurz etwas notieren oder diktieren – die Uhr läuft weiter">
              📝 Notiz{notes.length > 0 ? ` (${notes.length})` : ''}
            </button>
            {canRecord && (
              <button type="button" className={`${big} bg-slate-800`} onClick={() => void openTeams()} title="Alle, die da sind, in Teams einteilen und herzeigen – die Uhr läuft weiter">
                👥 Teams
              </button>
            )}
          </div>
          {next && (
            <div className="text-sm text-slate-400">
              Danach: <span className="text-slate-200">{next.title || 'Block'}</span> · {next.durationMin} Min
            </div>
          )}

          {block.notes.trim() && <p className="whitespace-pre-wrap rounded-lg bg-slate-900 p-3 text-sm">{block.notes.trim()}</p>}
          {points.length > 0 && (
            <div className="rounded-lg bg-slate-900 p-3 text-sm">
              <div className="mb-1 font-semibold">Coaching-Punkte</div>
              <ul className="list-disc pl-5">
                {points.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>
          )}
          {entry && parts.length > 0 && (
            // A new block starts with everything folded.
            <div key={`${run.index}-${entry.id}`} className="flex flex-col gap-2">
              {parts.map(({ heading, text }) => (
                <details key={heading} className="group rounded-lg bg-slate-900 text-sm">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-3 font-semibold [&::-webkit-details-marker]:hidden">
                    <span aria-hidden className="w-3 text-xs text-slate-400 transition-transform group-open:rotate-90">
                      ▸
                    </span>
                    {heading}
                  </summary>
                  <p className="px-3 pb-3 whitespace-pre-wrap">{text}</p>
                </details>
              ))}
            </div>
          )}
        </div>
      </div>
      {splitting && (
        <TeamSplitSheet
          session={session}
          team={splitting.team}
          players={splitting.players}
          clock={clockBadge}
          onClose={() => setSplitting(null)}
        />
      )}
      {noting && <LiveNotesSheet
          placeholder="z. B. Regel nochmal erklären, Feld nächstes Mal größer"
          hint="Nach „⏹ Beenden“ kommen Notizen zu Spielern auf Wunsch in ihr Profil, alle anderen als ein Eintrag ins Journal."
          notes={notes}
          squad={noteSquad}
          block={block.title.trim() || entry?.drill.title || 'Block'} clock={clockBadge} onChange={changeNotes} onClose={() => setNoting(false)} />}
    </div>
  )
}
