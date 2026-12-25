import { useWakeLock } from '../hooks/useWakeLock'
import { unlockSound } from '../hooks/beep'
import { LiveRotationCard } from './LiveRotationCard'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { TagActionSet } from '../teams/tagActionSet'
import { eventText, matchPlayerLabel, matchScore, sortedEvents, type Match, type MatchEventKind, type MatchPlayer } from '../teams/match'
import {
  addLiveEvent,
  clockText,
  LIVE_PHASE_LABELS,
  liveMinute,
  livePhase,
  nextPhase,
  pitchLineup,
  removeLiveEvent,
  shiftClock,
  type LivePhase,
} from '../teams/liveMatch'
import { useFocusTrap } from '../hooks/useFocusTrap'
import type { MatchTag } from '../teams/matchTagData'
import { dropAssistPlace } from '../teams/tagGoal'
import { addGoalTag, removeEventAndTags, removeTag, tagsOfEvent, tagToastText } from '../teams/matchTags'
import { ChoiceSheet, Toast, type ToastData } from './tagging/Sheet'
import { TaggingView } from './tagging/TaggingView'
import { QuickRatingSheet } from './QuickRatingSheet'
import { matchQuickInfo } from '../teams/performanceStats'
import { withSuggestedZeros, ratingTotal } from '../teams/performance'
import type { Position, Team, TeamPlayer } from '../teams/team'
import { aboutText, type LiveNote } from '../sessions/liveNotes'
import { saveNotes, storedNotes } from '../sessions/liveNotesStorage'
import { matchNoteLabel, matchNotesToProfiles, withLiveNotes } from '../teams/matchNotes'
import { todayIso } from '../store/drillHelpers'
import { LiveNotesSheet } from './LiveNotesSheet'
import { MatchNotesCard } from './MatchNotesCard'

interface Props {
  match: Match
  teamName: string
  onChange: (change: Partial<Match>) => void
  onClose: () => void
  /** Own goalkeepers (squad position TW) for voice commands */
  keeperIds?: string[]
  /** Positions per squad player id: live rating on the player tiles (missing = none) */
  positions?: Record<string, Position | null>
  /** The team's own action buttons and how to change them (missing = all actions, no editing) */
  actionSet?: TagActionSet
  onActionSetChange?: (set: TagActionSet | null) => void
  /** Players of the line-up as squad players, for "⭐ Jetzt bewerten" after the final whistle */
  ratingPlayers?: TeamPlayer[]
  /** The squad and how to change its players: notes about players go into their profiles (missing = general notes only) */
  squad?: { team: Team; onPlayers: (players: TeamPlayer[]) => void }
}

/** What is being entered: the steps of the picker at the bottom. The minute is taken when the big button is tapped. */
type Step =
  | { kind: 'goal'; minute: string; scorer?: string | null }
  | { kind: 'opponent'; minute: string }
  | { kind: 'ownGoal'; minute: string }
  | { kind: 'card'; minute: string; card?: 'yellow' | 'yellowRed' | 'red' }
  | { kind: 'sub'; minute: string; out?: string }
  /** Shot → goal from the tagging: the scorer is the tagged player, only the assist is asked */
  | { kind: 'tagGoal'; minute: string; tag: MatchTag }

const NEXT_LABEL: Record<LivePhase | 'before', string> = {
  before: '▶ Anpfiff',
  first: '⏸ Halbzeit',
  halftime: '▶ 2. Halbzeit',
  second: '⏹ Abpfiff',
  ended: '',
}

/** Full-screen live mode for the touchline: clock, score, big buttons and the latest events. */
export function LiveMatch({ match, teamName, onChange, onClose, keeperIds, actionSet, onActionSetChange, ratingPlayers = [], positions, squad }: Props) {
  const [rating, setRating] = useState(false)
  const quick = matchQuickInfo(match)
  const ratedCount = ratingPlayers.filter((p) => ratingTotal(match.ratings, p.id) !== null || match.ratings?.players[p.id]?.score === 0).length
  function openRating() {
    const next = withSuggestedZeros(match.ratings, quick.zero)
    if (next !== match.ratings) onChange({ ratings: next })
    setRating(true)
  }
  /** "📝 Notiz", kept on this device until taken over after the final whistle */
  const [notes, setNotes] = useState<LiveNote[]>(() => storedNotes(match.id))
  const [noting, setNoting] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  useWakeLock()
  const [now, setNow] = useState(() => Date.now())
  const [step, setStep] = useState<Step | null>(null)
  /** Event whose "Rückgängig" button is shown */
  const [undoId, setUndoId] = useState<string | null>(null)
  const [view, setView] = useState<'game' | 'analysis'>('game')
  /** Question in a sheet: blow the whistle, or take back a goal that has a tag */
  const [ask, setAsk] = useState<{ kind: 'advance' } | { kind: 'event'; id: string } | null>(null)
  const [toast, setToast] = useState<ToastData | null>(null)
  // Undo buttons in toasts work on the latest state, not on the match of the moment they were shown.
  const latest = useRef(match)
  useEffect(() => {
    latest.current = match
  }, [match])
  const notify = useCallback((t: Omit<ToastData, 'id'>) => setToast({ ...t, id: Date.now() + Math.random() }), [])
  const hideToast = useCallback(() => setToast(null), [])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // The note sheet closes itself (and keeps its text).
      if (e.key !== 'Escape' || noting) return
      e.stopPropagation()
      if (step) setStep(null)
      else if (ask) setAsk(null)
      else onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [step, ask, noting, onClose])

  const phase = livePhase(match)
  const running = phase === 'first' || phase === 'second'
  const score = matchScore(match)
  const lineup = pitchLineup(match)
  const opponent = match.opponent.trim() || 'Gegner'
  const [homeName, awayName] = match.venue === 'home' ? [teamName, opponent] : [opponent, teamName]
  const [homeGoals, awayGoals] = match.venue === 'home' ? [score.for, score.against] : [score.against, score.for]
  const recent = sortedEvents(match.events).reverse()

  function open(kind: 'goal' | 'opponent' | 'card' | 'sub') {
    setUndoId(null)
    setStep({ kind, minute: liveMinute(match, Date.now()) })
  }

  function add(kind: MatchEventKind, minute: string, playerId: string | null, otherId: string | null = null) {
    onChange(addLiveEvent(match, kind, minute, playerId, otherId).change)
    setStep(null)
  }

  function advance() {
    // Sound for the substitution plan's signal needs a tap first.
    unlockSound()
    // Half-time and final whistle are asked in a sheet (no browser pop-up during the match).
    if (phase === 'first' || phase === 'second') setAsk({ kind: 'advance' })
    else onChange(nextPhase(match, Date.now()))
  }

  function changeNotes(next: LiveNote[]) {
    setNotes(next)
    if (!saveNotes(match.id, next)) window.alert('Der Speicher des Geräts ist voll – die Notiz bleibt nur, solange das Live-Spiel offen ist.')
  }

  /** After the final whistle: general notes into the report, notes about players into their profiles. */
  function takeNotes(toReport: boolean, toProfiles: boolean) {
    let left = notes
    const problems: string[] = []
    const general = notes.filter((n) => !n.about)
    if (toReport && general.length > 0) {
      const text = withLiveNotes(match.notes, general)
      if (text === null) problems.push('Im Spielbericht ist unter „Notizen“ nicht mehr genug Platz. Kürze dort den Text und versuch es noch einmal.')
      else {
        onChange({ notes: text })
        left = left.filter((n) => n.about)
      }
    }
    const personal = notes.filter((n) => n.about)
    if (toProfiles && personal.length > 0 && squad) {
      const { players, missed } = matchNotesToProfiles(squad.team, match, personal, todayIso(), Date.now())
      if (players) squad.onPlayers(players)
      left = left.filter((n) => !n.about || missed.includes(n))
      if (missed.length > 0) problems.push(`Nicht alle Notizen kamen ins Profil: ${missed.map(aboutText).join(', ')} – der Spieler ist nicht mehr im Kader oder sein Profil ist voll.`)
    }
    changeNotes(left)
    if (problems.length > 0) window.alert(`${problems.join('\n\n')}\n\nDiese Notizen bleiben hier im Live-Spiel.`)
    else notify({ text: '✓ Notizen übernommen' })
  }

  function undoEvent(id: string) {
    setUndoId(null)
    if (tagsOfEvent(match, id).length > 0) setAsk({ kind: 'event', id })
    else onChange(removeLiveEvent(match, id))
  }

  function undoTag(id: string) {
    const current = latest.current
    const tag = current.tags?.find((t) => t.id === id)
    if (!tag) return
    onChange(removeTag(current, id, true))
    notify({ text: `↶ Zurückgenommen: ${tagToastText(current, tag).slice(2)}${tag.eventId ? ' (mit Tor)' : ''}` })
  }

  function saveGoalTag(tag: MatchTag, assistId: string | null) {
    // The place of an assist only counts when there was an assist.
    onChange(addGoalTag(match, assistId ? tag : dropAssistPlace(tag), assistId))
    setStep(null)
    notify({ text: tagToastText(match, tag), undo: () => undoTag(tag.id) })
  }

  function handleGoalTag(tag: MatchTag) {
    // Own goal: ask for the assist like the goal button does; goal against: straight in.
    if (tag.side === 'own' && tag.action === 'shot') setStep({ kind: 'tagGoal', minute: tag.minute, tag })
    else saveGoalTag(tag, null)
  }

  const scoreLine = (
    <div className="grid w-full max-w-lg grid-cols-[1fr_auto_1fr] items-center gap-2">
      <span className="truncate text-right text-sm font-semibold text-slate-200">{homeName}</span>
      <span className={`${view === 'analysis' ? 'text-3xl' : 'text-5xl'} font-black tabular-nums`} aria-label={`Spielstand ${homeGoals} zu ${awayGoals}`}>
        {homeGoals}:{awayGoals}
      </span>
      <span className="truncate text-sm font-semibold text-slate-200">{awayName}</span>
    </div>
  )

  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Live-Spiel"
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-slate-950 text-white outline-none"
    >
      <header className="flex shrink-0 items-center gap-2 border-b border-slate-800 px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
        <button type="button" className="min-h-11 rounded-lg bg-slate-800 px-3 text-sm font-semibold" onClick={onClose}>
          ← Zurück
        </button>
        <div role="tablist" aria-label="Ansicht im Live-Spiel" className="mx-auto flex rounded-lg bg-slate-800 p-0.5">
          {(
            [
              ['game', 'Spiel'],
              ['analysis', 'Analyse'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={view === key}
              onClick={() => setView(key)}
              className={`min-h-10 rounded-md px-4 text-sm font-semibold ${view === key ? 'bg-emerald-600' : 'text-slate-300'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-1 text-xs font-bold">
          <span aria-hidden className={`h-2 w-2 rounded-full bg-white ${running ? 'animate-pulse' : 'opacity-50'}`} />
          LIVE
        </span>
      </header>

      {view === 'analysis' && (
        <>
          <section className="flex shrink-0 flex-col items-center gap-1 border-b border-slate-800 px-3 py-2">
            {scoreLine}
            <div className="flex w-full max-w-lg items-center justify-center gap-3">
              <span className="text-xs text-slate-400">{LIVE_PHASE_LABELS[phase]}</span>
              <span className="font-mono text-2xl font-bold tabular-nums">{clockText(match, now)}</span>
              {running && <span className="text-sm text-slate-300">{liveMinute(match, now)}′</span>}
              {phase !== 'ended' && (
                <button
                  type="button"
                  onClick={advance}
                  className={`min-h-10 rounded-lg px-3 text-sm font-bold ${running ? 'bg-slate-700' : 'bg-emerald-600'}`}
                >
                  {NEXT_LABEL[phase]}
                </button>
              )}
            </div>
          </section>
          {/* Anchor for the toast over the hint line; sheets keep the whole screen. */}
          <div className="relative">{toast && <Toast toast={toast} onDone={hideToast} />}</div>
          <TaggingView match={match} onChange={onChange} onGoalTag={handleGoalTag} undoTag={undoTag} notify={notify} onLeave={() => setView('game')} keeperIds={keeperIds} actionSet={actionSet} onActionSetChange={onActionSetChange} teamName={teamName} positions={positions} />
        </>
      )}

      <div className={`min-h-0 flex-1 overflow-y-auto ${view === 'analysis' ? 'hidden' : ''}`}>
        <section className="flex flex-col items-center gap-1 px-3 pt-4 pb-3">
          <span className="text-sm text-slate-400">{LIVE_PHASE_LABELS[phase]}</span>
          {scoreLine}
          <div className="mt-2 flex items-center gap-3">
            {running && (
              <button
                type="button"
                className="h-11 w-11 rounded-full bg-slate-800 text-sm font-bold"
                aria-label="Uhr eine Minute zurück"
                title="Uhr eine Minute zurück"
                onClick={() => onChange(shiftClock(match, -1, Date.now()))}
              >
                −1′
              </button>
            )}
            <span className="font-mono text-4xl font-bold tabular-nums">{clockText(match, now)}</span>
            {running && (
              <button
                type="button"
                className="h-11 w-11 rounded-full bg-slate-800 text-sm font-bold"
                aria-label="Uhr eine Minute vor"
                title="Uhr eine Minute vor (z. B. zu spät gestartet)"
                onClick={() => onChange(shiftClock(match, 1, Date.now()))}
              >
                +1′
              </button>
            )}
          </div>
          {running && <span className="text-sm text-slate-400">{liveMinute(match, now)}. Minute</span>}
          {phase !== 'ended' ? (
            <button
              type="button"
              onClick={advance}
              className={`mt-2 min-h-12 rounded-xl px-6 text-base font-bold ${
                running ? 'bg-slate-700 hover:bg-slate-600' : 'bg-emerald-600 hover:bg-emerald-500'
              }`}
            >
              {NEXT_LABEL[phase]}
            </button>
          ) : (
            <>
              <p className="mt-2 text-sm text-slate-400">Spiel beendet – Ereignisse kannst du weiter nachtragen.</p>
              {ratingPlayers.length > 0 && (
                <button type="button" onClick={openRating} className="mt-2 min-h-12 rounded-xl bg-emerald-600 px-6 text-base font-bold hover:bg-emerald-500">
                  ⭐ Jetzt bewerten{ratedCount > 0 ? ` (${ratedCount}/${ratingPlayers.length})` : ''}
                </button>
              )}
            </>
          )}
        </section>

        <div className="px-3">
          {notes.length > 0 && phase === 'halftime' && <MatchNotesCard title="Notizen für die Halbzeit" notes={notes} />}
          {notes.length > 0 && phase === 'ended' && <MatchNotesCard title={`Notizen (${notes.length})`} notes={notes} onTake={takeNotes} />}
          <LiveRotationCard match={match} now={now} onChange={onChange} />
        </div>

        <section aria-label="Ereignis eintragen" className="mx-auto grid max-w-lg grid-cols-2 gap-2 px-3">
          <BigButton className="bg-emerald-700 hover:bg-emerald-600" onClick={() => open('goal')}>
            ⚽ Tor
          </BigButton>
          <BigButton className="bg-red-800 hover:bg-red-700" onClick={() => open('opponent')}>
            ⚽ Gegentor
          </BigButton>
          <BigButton className="bg-amber-700 hover:bg-amber-600" onClick={() => open('card')}>
            🟨 Karte
          </BigButton>
          <BigButton className="bg-sky-800 hover:bg-sky-700" onClick={() => open('sub')}>
            🔁 Wechsel
          </BigButton>
          <button type="button" className="col-span-2 min-h-14 rounded-2xl bg-slate-800 text-lg font-bold shadow hover:bg-slate-700" onClick={() => setNoting(true)}>
            📝 Notiz{notes.length > 0 ? ` (${notes.length})` : ''}
          </button>
        </section>

        <section className="mx-auto max-w-lg px-3 py-4">
          <h3 className="mb-1 text-xs font-semibold tracking-wide text-slate-400 uppercase">
            Auf dem Feld ({lineup.onPitch.length})
          </h3>
          <p className="mb-3 text-sm text-slate-300">
            {lineup.onPitch.length > 0
              ? lineup.onPitch.map((p) => matchPlayerLabel(p)).join(' · ')
              : 'Niemand – im Spielbericht unter „Bearbeiten“ die Startelf wählen.'}
          </p>
          <h3 className="mb-1 text-xs font-semibold tracking-wide text-slate-400 uppercase">Spielverlauf</h3>
          {recent.length === 0 && <p className="text-sm text-slate-500">Noch keine Ereignisse.</p>}
          <ul className="flex flex-col gap-1">
            {recent.map((event) => (
              <li key={event.id} className="rounded-lg bg-slate-900">
                <button
                  type="button"
                  className="flex min-h-11 w-full items-center gap-3 px-3 text-left text-sm"
                  aria-expanded={undoId === event.id}
                  onClick={() => setUndoId(undoId === event.id ? null : event.id)}
                >
                  <span className="w-12 shrink-0 font-mono text-slate-400 tabular-nums">
                    {event.minute ? `${event.minute}′` : '–'}
                  </span>
                  <span className="min-w-0 flex-1">{eventText(event, match.players)}</span>
                </button>
                {undoId === event.id && (
                  <div className="flex justify-end px-3 pb-2">
                    <button
                      type="button"
                      className="min-h-10 rounded-lg bg-red-700 px-3 text-sm font-semibold hover:bg-red-600"
                      onClick={() => undoEvent(event.id)}
                    >
                      ↶ Rückgängig
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>

      {step && (
        <Picker
          step={step}
          onPick={setStep}
          onAdd={add}
          onTagGoal={saveGoalTag}
          onCancel={() => setStep(null)}
          onPitch={lineup.onPitch}
          bench={lineup.bench}
        />
      )}
      {ask?.kind === 'advance' && (
        <ChoiceSheet
          title={phase === 'first' ? 'Halbzeit pfeifen?' : 'Spiel abpfeifen?'}
          onCancel={() => setAsk(null)}
          options={[
            {
              label: phase === 'first' ? '⏸ Halbzeit' : '⏹ Abpfiff',
              onClick: () => {
                setAsk(null)
                onChange(nextPhase(match, Date.now()))
              },
              className: 'bg-emerald-700 hover:bg-emerald-600',
            },
          ]}
        />
      )}
      {ask?.kind === 'event' && (
        <ChoiceSheet
          title="Tor mit Tag zurücknehmen?"
          text="Dieses Tor wurde beim Taggen eingetragen („Schuss · Tor“). Soll der Tag auch weg?"
          onCancel={() => setAsk(null)}
          options={[
            {
              label: 'Tor und Tag löschen',
              onClick: () => {
                onChange(removeEventAndTags(match, ask.id, true))
                setAsk(null)
              },
              className: 'bg-red-700 hover:bg-red-600',
            },
            {
              label: 'Nur Tor löschen',
              onClick: () => {
                onChange(removeEventAndTags(match, ask.id, false))
                setAsk(null)
              },
            },
          ]}
        />
      )}
      {noting && (
        <LiveNotesSheet
          notes={notes}
          squad={squad && ratingPlayers.length > 0 ? { team: squad.team, players: ratingPlayers } : null}
          block={matchNoteLabel(match, now)}
          labelOf={(n) => n.block}
          placeholder="z. B. Abstände zu groß, rechts mehr Druck machen"
          hint="In der Halbzeit siehst du alle Notizen auf einen Blick. Nach dem Abpfiff kommen Notizen zu Spielern auf Wunsch in ihr Profil, alle anderen in den Spielbericht."
          clock={<span className="font-mono text-lg font-bold tabular-nums">{clockText(match, now)}</span>}
          onChange={changeNotes}
          onClose={() => setNoting(false)}
        />
      )}
      {rating && (
        <QuickRatingSheet
          title={`${teamName} – ${match.opponent.trim() || 'Gegner'}`}
          players={ratingPlayers}
          ratings={match.ratings}
          hints={quick.hints}
          onChange={(ratings) => onChange({ ratings: ratings ?? undefined })}
          onClose={() => setRating(false)}
        />
      )}
    </div>
  )
}

function BigButton({ className, onClick, children }: { className: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`min-h-20 rounded-2xl text-xl font-bold shadow ${className}`}>
      {children}
    </button>
  )
}

interface PickerProps {
  step: Step
  onPick: (step: Step) => void
  onAdd: (kind: MatchEventKind, minute: string, playerId: string | null, otherId?: string | null) => void
  onTagGoal: (tag: MatchTag, assistId: string | null) => void
  onCancel: () => void
  onPitch: MatchPlayer[]
  bench: MatchPlayer[]
}

interface PickerContent {
  title: string
  /** Big choice buttons (kind of card, kind of goal against) */
  options?: { label: string; onClick: () => void; className: string }[]
  /** Players to choose from */
  players?: MatchPlayer[]
  choose?: (id: string | null) => void
  /** Choices besides the players, e.g. "Ohne Vorlage" */
  extra?: { label: string; id: string | null }[]
}

function pickerContent({ step, onPick, onAdd, onTagGoal, onPitch, bench }: PickerProps): PickerContent {
  const minute = step.minute
  switch (step.kind) {
    case 'goal':
      if (step.scorer === undefined) {
        return {
          title: 'Wer hat das Tor geschossen?',
          players: onPitch,
          choose: (id) => onPick({ ...step, scorer: id }),
          extra: [{ label: 'Unbekannt', id: null }],
        }
      }
      return {
        title: 'Wer hat vorgelegt?',
        players: onPitch.filter((p) => p.playerId !== step.scorer),
        choose: (id) => onAdd('goal', minute, step.scorer ?? null, id),
        extra: [{ label: 'Ohne Vorlage', id: null }],
      }
    case 'tagGoal':
      return {
        title: 'Tor! Wer hat vorgelegt?',
        players: onPitch.filter((p) => p.playerId !== step.tag.playerId),
        choose: (id) => onTagGoal(step.tag, id),
        extra: [{ label: 'Ohne Vorlage', id: null }],
      }
    case 'opponent':
      return {
        title: 'Gegentor – wie?',
        options: [
          { label: '⚽ Gegentor', onClick: () => onAdd('opponentGoal', minute, null), className: 'bg-red-800 hover:bg-red-700' },
          { label: '⚽ Eigentor …', onClick: () => onPick({ kind: 'ownGoal', minute }), className: 'bg-slate-700 hover:bg-slate-600' },
        ],
      }
    case 'ownGoal':
      return { title: 'Eigentor von …', players: onPitch, choose: (id) => onAdd('ownGoal', minute, id) }
    case 'card': {
      if (!step.card) {
        return {
          title: 'Welche Karte?',
          options: [
            { label: '🟨 Gelb', onClick: () => onPick({ ...step, card: 'yellow' }), className: 'bg-amber-500 text-slate-950 hover:bg-amber-400' },
            { label: '🟧 Gelb-Rot', onClick: () => onPick({ ...step, card: 'yellowRed' }), className: 'bg-orange-600 hover:bg-orange-500' },
            { label: '🟥 Rot', onClick: () => onPick({ ...step, card: 'red' }), className: 'bg-red-700 hover:bg-red-600' },
          ],
        }
      }
      const card = step.card
      return {
        title: card === 'yellow' ? 'Gelb für … (die zweite wird Gelb-Rot)' : card === 'red' ? 'Rot für …' : 'Gelb-Rot für …',
        players: onPitch,
        choose: (id) => onAdd(card, minute, id),
      }
    }
    case 'sub':
      if (!step.out) {
        return { title: 'Wer geht raus?', players: onPitch, choose: (id) => id && onPick({ ...step, out: id }) }
      }
      return { title: 'Wer kommt rein?', players: bench, choose: (id) => onAdd('sub', minute, step.out ?? null, id) }
  }
}

/** Sheet at the bottom: choose the player(s) for the event, step by step. */
function Picker(props: PickerProps) {
  const { title, options = [], players = [], choose, extra = [] } = pickerContent(props)
  const minute = props.step.minute
  return (
    <div className="absolute inset-0 z-10 flex flex-col justify-end bg-black/60" onClick={props.onCancel}>
      <div
        className="flex max-h-[80%] flex-col rounded-t-2xl border-t border-slate-700 bg-slate-900 pb-[env(safe-area-inset-bottom)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-slate-800 px-4 py-3">
          <h3 className="min-w-0 flex-1 font-semibold">{title}</h3>
          {minute && <span className="font-mono text-sm text-slate-400">{minute}′</span>}
          <button type="button" className="min-h-10 rounded-lg bg-slate-800 px-3 text-sm" onClick={props.onCancel}>
            Abbrechen
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2 overflow-y-auto p-3 sm:grid-cols-3">
          {options.map((o) => (
            <button key={o.label} type="button" onClick={o.onClick} className={`min-h-16 rounded-xl text-lg font-bold ${o.className}`}>
              {o.label}
            </button>
          ))}
          {choose &&
            players.map((p) => (
              <button
                key={p.playerId}
                type="button"
                onClick={() => choose(p.playerId)}
                className="flex min-h-14 items-center gap-2 rounded-xl bg-slate-800 px-3 text-left hover:bg-slate-700"
              >
                <span className="w-8 shrink-0 text-center text-lg font-black tabular-nums">{p.number || '–'}</span>
                <span className="min-w-0 truncate text-sm">{p.name || 'Spieler'}</span>
              </button>
            ))}
          {choose &&
            extra.map((x) => (
              <button
                key={x.label}
                type="button"
                onClick={() => choose(x.id)}
                className="min-h-14 rounded-xl border border-dashed border-slate-600 px-3 text-sm text-slate-300 hover:bg-slate-800"
              >
                {x.label}
              </button>
            ))}
          {choose && players.length === 0 && extra.length === 0 && (
            <p className="col-span-full text-sm text-slate-400">Keine Spieler zur Auswahl.</p>
          )}
        </div>
      </div>
    </div>
  )
}
