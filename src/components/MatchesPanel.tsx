import { fileNameFromTitle } from '../model/serialize'
import { absenceKindInfo, absenceOn, absenceReason } from '../teams/absence'
import { useEffect, useState } from 'react'
import { LiveMatch } from './LiveMatch'
import { MatchLineupDialog } from './MatchLineupDialog'
import { RotationPanel } from './RotationPanel'
import { RatingsPanel } from './RatingsPanel'
import { PostMatchTagging } from './PostMatchTagging'
import { matchQuickInfo, matchRatedPlayers } from '../teams/performanceStats'
import { plannedMinutes } from '../teams/rotation'
import { OpponentPlayersEditor } from './tagging/OpponentPlayersEditor'
import {
  createEvent,
  createMatch,
  dateText,
  EVENT_KINDS,
  eventText,
  halfTimeText,
  MAX_MATCH_NOTES,
  matchOutcome,
  matchPlayerLabel,
  isPlayed,
  matchScore,
  matchTitle,
  meetingText,
  scoreText,
  sortedEvents,
  sortMatches,
  type Match,
  type MatchEvent,
  type MatchEventKind,
  type MatchPlayer,
} from '../teams/match'
import { todayIso } from '../store/drillHelpers'
import { deleteMatch, listMatches, putMatch } from '../teams/matchDb'
import { exportMatchPdf } from '../teams/matchPdf'
import { TagAnalysis } from './tagging/TagAnalysis'
import { TouchlineImport } from './tagging/TouchlineImport'
import { actionSetChange } from '../teams/tagActionSet'
import { MessageDialog } from './MessageDialog'
import { RpeSelect } from './RpeSelect'
import { withRpeValue } from '../teams/effort'
import { matchMessage, recentAttendance } from '../export/messages'
import { listAttendance } from '../teams/attendanceDb'
import type { Attendance } from '../teams/attendance'
import { CalendarButton } from './CalendarButton'
import { matchEvent } from '../export/calendar'
import { MATCH_LENGTHS, matchLength, matchPlayerStats, playedStats } from '../teams/matchStats'
import { basePosition, type Position, type Team } from '../teams/team'
import { useSaveState } from '../hooks/useSaveState'
import { AutoTextarea } from './AutoTextarea'
import { SaveButton } from './SaveButton'
import { TrashIcon } from './TrashIcon'
import { buttonClass, dangerButtonClass, inputClass } from './ui'
import { useCloudRevision } from '../cloud/cloudSync'

const OUTCOME_STYLE = {
  S: 'bg-emerald-600 text-white',
  U: 'bg-slate-500 text-white',
  N: 'bg-red-700 text-white',
} as const

function reportError(err: unknown) {
  console.error(err)
  window.alert('Der Spielbericht konnte nicht gespeichert werden.')
}

const changed = (match: Match, change: Partial<Match>): Match => ({ ...match, ...change, updatedAt: Date.now() })

/** Position per squad player id, for the role factors of the calculated rating. */
function playerPositions(team: Team): Record<string, Position | null> {
  return Object.fromEntries(team.players.map((p) => [p.id, p.position]))
}

/** Match reports of one team: list, view and edit (saved automatically). */
export function MatchesPanel({ team, onTeamChange, initialOpenId = null }: { team: Team; onTeamChange?: (change: Partial<Team>) => void; initialOpenId?: string | null }) {
  const [matches, setMatches] = useState<Match[] | null>(null)
  // A search hit opens its match report right away.
  const [openId, setOpenId] = useState<string | null>(initialOpenId)
  const [editing, setEditing] = useState(false)
  const [messageFor, setMessageFor] = useState<Match | null>(null)
  const [live, setLive] = useState(false)
  const [showLineup, setShowLineup] = useState(false)
  const [afterwards, setAfterwards] = useState(false)
  const cloudRevision = useCloudRevision()

  useEffect(() => {
    let cancelled = false
    listMatches().then(
      (all) => {
        if (!cancelled) setMatches(all.filter((m) => m.teamId === team.id))
      },
      (err) => {
        console.error(err)
        if (!cancelled) setMatches([])
      },
    )
    return () => {
      cancelled = true
    }
  }, [team.id, cloudRevision])

  const open = matches?.find((m) => m.id === openId) ?? null
  const { stateOf, track } = useSaveState()

  function save(match: Match) {
    setMatches((list) => sortMatches([...(list ?? []).filter((m) => m.id !== match.id), match]))
    track(match.id, putMatch(match), reportError)
  }

  function handleNew() {
    const match = createMatch(team, Date.now())
    save(match)
    setOpenId(match.id)
    setEditing(true)
  }

  function handleDelete(match: Match) {
    if (!window.confirm(`Spielbericht „${matchTitle(match, team.name)}“ vom ${dateText(match.date)} löschen?`)) return
    setMatches((list) => (list ?? []).filter((m) => m.id !== match.id))
    setOpenId(null)
    deleteMatch(match.id).catch(reportError)
  }

  if (matches === null) return <p className="text-sm text-slate-400">Wird geladen …</p>

  if (open) {
    const liveButton = (
      <button
        type="button"
        className={`${buttonClass} bg-red-700 font-bold hover:bg-red-600`}
        title="Spieluhr und große Knöpfe für Tore, Karten und Wechsel am Spielfeldrand"
        onClick={() => setLive(true)}
      >
        ● Live
      </button>
    )
    const afterButton = (
      <button
        type="button"
        className={buttonClass}
        title="Aktionen (Pass, Zweikampf, Schuss …) nach dem Spiel mit Minute eintragen, z. B. beim Video"
        onClick={() => setAfterwards(true)}
      >
        🏷 Analyse nachtragen
      </button>
    )
    const afterView = afterwards && (
      <PostMatchTagging
        match={open}
        teamName={team.name}
        onChange={(change) => save(changed(open, change))}
        onClose={() => setAfterwards(false)}
        keeperIds={team.players.filter((p) => basePosition(p.position) === 'TW').map((p) => p.id)}
        actionSet={team.tagActions}
        onActionSetChange={onTeamChange ? (set) => onTeamChange(actionSetChange(set)) : undefined}
      />
    )
    const liveView = live && (
      <LiveMatch
        match={open}
        teamName={team.name}
        onChange={(change) => save(changed(open, change))}
        onClose={() => setLive(false)}
        keeperIds={team.players.filter((p) => basePosition(p.position) === 'TW').map((p) => p.id)}
        actionSet={team.tagActions}
        onActionSetChange={onTeamChange ? (set) => onTeamChange(actionSetChange(set)) : undefined}
        ratingPlayers={matchRatedPlayers(open, team)}
        positions={playerPositions(team)}
        squad={onTeamChange && { team, onPlayers: (players) => onTeamChange({ players }) }}
      />
    )
    const back = (
      <button type="button" className={buttonClass} onClick={() => (editing ? setEditing(false) : setOpenId(null))}>
        ← {editing ? 'Fertig' : 'Alle Spielberichte'}
      </button>
    )
    return editing ? (
      <>
        {liveView}
        {afterView}
        <MatchEditor
        key={open.id}
        match={open}
        team={team}
        onChange={(change) => save(changed(open, change))}
        onTeamChange={onTeamChange}
        header={
          <div className="sticky -top-4 z-10 flex flex-wrap gap-2 bg-slate-900 py-2">
            {back}
            {liveButton}
            {afterButton}
            <SaveButton
              dirty={stateOf(open.id) === 'failed'}
              saving={stateOf(open.id) === 'saving'}
              onSave={() => save(changed(open, {}))}
              savedTitle="Spielbericht gespeichert"
            />
          </div>
        }
        />
      </>
    ) : (
      <>
        {liveView}
        {afterView}
        <MatchView
        match={open}
        teamName={team.name}
        positions={playerPositions(team)}
        header={
          <div className="flex flex-wrap gap-2">
            {back}
            {liveButton}
            {afterButton}
            <button type="button" className={buttonClass} onClick={() => setEditing(true)}>
              Bearbeiten
            </button>
            <button
              type="button"
              className={buttonClass}
              onClick={() =>
                exportMatchPdf(open, team.name, todayIso()).catch((err) => {
                  console.error(err)
                  window.alert('Das PDF konnte nicht erstellt werden.')
                })
              }
            >
              Als PDF speichern
            </button>
            <CalendarButton events={() => [matchEvent(open, team.name)]} fileName={`${fileNameFromTitle(matchTitle(open, team.name))}.ics`} label="📅 Kalender" />
            <button type="button" className={buttonClass} onClick={() => setMessageFor(open)} title="Fertige Nachricht für die Mannschafts-Gruppe: Treffpunkt, Anstoß, wer dabei ist">
              💬 Nachricht
            </button>
            <button type="button" className={buttonClass} onClick={() => setShowLineup(true)} title="Aufstellung in einer Grundordnung aufs Feld stellen und groß auf Beamer, Fernseher oder Tablet zeigen">
              📺 Präsentieren
            </button>
            {showLineup && <MatchLineupDialog match={open} team={team} onChange={(lineup) => save(changed(open, { lineup }))} onClose={() => setShowLineup(false)} />}
            {messageFor && (
              <MessageDialog
                title="Nachricht an die Gruppe"
                initial={matchMessage(messageFor, team.name)}
                toggle={messageFor.ratings?.motm ? { label: '🏆 Man of the Match nennen (die Noten selbst nie)', text: (on) => matchMessage(messageFor, team.name, on) } : undefined}
                onClose={() => setMessageFor(null)}
              />
            )}
            <button type="button" className={dangerButtonClass} onClick={() => handleDelete(open)}>
              <TrashIcon /> Löschen
            </button>
          </div>
        }
        />
      </>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} onClick={handleNew}>
          + Neuer Spielbericht
        </button>
        {matches.length > 0 && <MatchStats matches={matches} />}
      </div>
      {matches.length === 0 && (
        <p className="text-sm text-slate-400">
          Noch keine Spielberichte. Mit „+ Neuer Spielbericht“ legst du einen an – der Kader wird übernommen.
        </p>
      )}
      <ul className="flex flex-col gap-1.5">
        {matches.map((match) => {
          return (
            <li key={match.id}>
              <button
                type="button"
                onClick={() => {
                  setOpenId(match.id)
                  setEditing(false)
                }}
                className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-slate-700 bg-slate-900 p-3 text-left hover:bg-slate-800"
              >
                <span className="w-24 shrink-0 text-sm text-slate-400 tabular-nums">{dateText(match.date)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-white">{matchTitle(match, team.name)}</span>
                  {match.competition && <span className="block truncate text-xs text-slate-400">{match.competition}</span>}
                </span>
                {match.live && match.live.phase !== 'ended' && (
                  <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">● LIVE</span>
                )}
                {motmName(match) && (
                  <span className="max-w-32 truncate text-xs text-amber-300" title="Man of the Match">
                    🏆 {motmName(match)}
                  </span>
                )}
                <Score match={match} />
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** Score with S/U/N, or "geplant" as long as the match has not been played. */
function Score({ match, large = false }: { match: Match; large?: boolean }) {
  const badge = `rounded px-2 py-0.5 font-bold ${large ? 'text-sm' : 'text-xs'}`
  if (!isPlayed(match, todayIso())) return <span className={`${badge} bg-slate-700 text-slate-200`}>geplant</span>
  const outcome = matchOutcome(match)
  return (
    <>
      <span className={`font-bold text-white tabular-nums ${large ? 'text-4xl' : 'text-lg'}`}>{scoreText(match)}</span>
      <span className={`${badge} ${OUTCOME_STYLE[outcome]}`}>{outcome}</span>
    </>
  )
}

/** Short record of the played matches: wins, draws, losses and goals. */
function MatchStats({ matches: all }: { matches: Match[] }) {
  const matches = all.filter((m) => isPlayed(m, todayIso()))
  const planned = all.length - matches.length
  const outcomes = matches.map(matchOutcome)
  const goals = matches.reduce(
    (sum, m) => {
      const s = matchScore(m)
      return { for: sum.for + s.for, against: sum.against + s.against }
    },
    { for: 0, against: 0 },
  )
  const count = (o: string) => outcomes.filter((x) => x === o).length
  return (
    <span className="text-sm text-slate-300">
      {matches.length} {matches.length === 1 ? 'Spiel' : 'Spiele'} · {count('S')} S · {count('U')} U · {count('N')} N · Tore {goals.for}:{goals.against}
      {planned > 0 && ` · ${planned} geplant`}
    </span>
  )
}

/** Clean read-only view of one report. */
/** Name of the Man of the Match from the match's line-up ("" when none is set). */
function motmName(match: Match): string {
  const id = match.ratings?.motm
  const p = id ? match.players.find((mp) => mp.playerId === id) : undefined
  return p ? [p.number, p.name.trim()].filter(Boolean).join(' ') || 'Ohne Namen' : ''
}

function MatchView({ match, teamName, positions, header }: { match: Match; teamName: string; positions: Record<string, Position | null>; header: React.ReactNode }) {
  const starters = match.players.filter((p) => p.role === 'starter')
  const bench = match.players.filter((p) => p.role === 'bench')
  const half = halfTimeText(match)
  const motm = motmName(match)
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      {header}
      <div className="rounded-xl border border-slate-700 bg-slate-900 p-5 text-center">
        <p className="text-sm text-slate-400">
          {[dateText(match.date), match.time && `${match.time} Uhr`, match.competition].filter(Boolean).join(' · ')}
        </p>
        <h2 className="mt-1 text-xl font-semibold text-white">{matchTitle(match, teamName)}</h2>
        <p className="mt-2 flex items-center justify-center gap-3">
          <Score match={match} large />
        </p>
        <p className="mt-1 text-sm text-slate-400">
          {match.venue === 'home' ? 'Heimspiel' : 'Auswärtsspiel'}
          {half && ` · Halbzeit ${half}`}
        </p>
        {(match.place?.trim() || meetingText(match)) && (
          <p className="mt-1 text-sm text-slate-400">{[match.place?.trim() && `📍 ${match.place.trim()}`, meetingText(match)].filter(Boolean).join(' · ')}</p>
        )}
        {motm && <p className="mt-2 inline-block rounded-full bg-amber-500/20 px-3 py-1 text-sm font-semibold text-amber-300">🏆 Man of the Match: {motm}</p>}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <PlayerList title="Startelf" players={starters} />
        <PlayerList title="Ersatzbank" players={bench} />
      </div>

      <MinutesTable match={match} />

      <section className="rounded-xl border border-slate-700 bg-slate-900 p-4">
        <h3 className="mb-2 font-semibold text-white">Spielverlauf</h3>
        {match.events.length === 0 ? (
          <p className="text-sm text-slate-400">Keine Ereignisse eingetragen.</p>
        ) : (
          <ol className="flex flex-col gap-1">
            {sortedEvents(match.events).map((event) => (
              <li key={event.id} className="flex items-baseline gap-3 text-sm text-slate-200">
                <span className="w-12 shrink-0 text-right font-semibold tabular-nums text-slate-300">
                  {event.minute ? `${event.minute}.` : '–'}
                </span>
                <span aria-hidden="true" className="w-5 shrink-0 text-center">
                  {EVENT_KINDS.find((k) => k.kind === event.kind)?.symbol}
                </span>
                <span className={event.kind === 'opponentGoal' || event.kind === 'ownGoal' ? 'text-red-300' : ''}>
                  {eventText(event, match.players)}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <TagAnalysis match={match} teamName={teamName} positions={positions} />

      {match.notes.trim() && (
        <section className="rounded-xl border border-slate-700 bg-slate-900 p-4">
          <h3 className="mb-2 font-semibold text-white">Notizen</h3>
          <p className="text-sm whitespace-pre-wrap text-slate-200">{match.notes}</p>
        </section>
      )}
    </div>
  )
}

/** Minutes, goals, assists and cards of everyone who played. */
function MinutesTable({ match }: { match: Match }) {
  const all = matchPlayerStats(match)
  const planned = match.rotation ? plannedMinutes(match.rotation) : null
  // Before the match only the plan is worth showing: nobody has played yet.
  const open = !isPlayed(match, todayIso())
  if (open && !planned) return null
  // With a plan, also the players who were planned but did not play.
  const benched = new Set(all.filter((s) => !s.appeared).map((s) => s.playerId))
  const played = playedStats(planned ? all.map((s) => (planned.get(s.playerId) ? { ...s, appeared: true } : s)) : all)
  if (played.length === 0) return null
  const cell = 'px-2 py-1 text-right tabular-nums'
  return (
    <section className="rounded-xl border border-slate-700 bg-slate-900 p-4">
      <h3 className="mb-2 font-semibold text-white">
        {open ? 'Geplante Spielminuten' : 'Spielminuten'} <span className="text-sm font-normal text-slate-400">({matchLength(match)} min Spieldauer)</span>
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-slate-200">
          <thead className="text-xs text-slate-400">
            <tr>
              <th className="px-2 py-1 text-left font-normal">Spieler</th>
              <th className={`${cell} font-normal`}>Min.</th>
              {planned && (
                <th className={`${cell} font-normal`} title="Laut Wechselplan">
                  Plan
                </th>
              )}
              <th className={`${cell} font-normal`} title="Tore">⚽</th>
              <th className={`${cell} font-normal`} title="Vorlagen">Vorl.</th>
              <th className={`${cell} font-normal`} title="Karten">Karten</th>
            </tr>
          </thead>
          <tbody>
            {played.map((s) => (
              <tr key={s.playerId} className="border-t border-slate-800">
                <td className="px-2 py-1">
                  <span className="inline-block w-7 text-right font-semibold text-slate-400 tabular-nums">{s.number}</span> {s.name || 'Spieler'}
                  {open ? null : benched.has(s.playerId) ? (
                    <span className="ml-1 text-xs text-amber-300">(nicht gespielt)</span>
                  ) : (
                    !s.started && <span className="ml-1 text-xs text-slate-400">(eingewechselt)</span>
                  )}
                </td>
                <td className={cell}>{open ? '–' : (s.minutes ?? '?')}</td>
                {planned && <PlanCell plan={planned.get(s.playerId) ?? 0} played={open ? null : s.minutes} />}
                <td className={cell}>{s.goals || ''}</td>
                <td className={cell}>{s.assists || ''}</td>
                <td className={cell}>{['🟨'.repeat(s.yellow), '🟧'.repeat(s.yellowRed), '🟥'.repeat(s.red)].join('')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {planned && (
        <p className="mt-2 text-xs text-slate-400">Plan = Minuten laut Wechselplan; gelb = mindestens 5 Minuten Unterschied.</p>
      )}
      {!open && played.some((s) => s.minutes === null) && (
        <p className="mt-2 text-xs text-slate-400">? = bei einem Wechsel oder Platzverweis fehlt die Minute.</p>
      )}
    </section>
  )
}

function PlanCell({ plan, played }: { plan: number; played: number | null }) {
  const off = played !== null && Math.abs(played - plan) >= 5
  return (
    <td className={`px-2 py-1 text-right tabular-nums ${off ? 'text-amber-300' : 'text-slate-400'}`} title={off && played !== null ? `${played - plan > 0 ? '+' : ''}${played - plan} Min. gegenüber dem Plan` : undefined}>
      {plan}
    </td>
  )
}

function PlayerList({ title, players }: { title: string; players: MatchPlayer[] }) {
  return (
    <section className="rounded-xl border border-slate-700 bg-slate-900 p-4">
      <h3 className="mb-2 font-semibold text-white">
        {title} <span className="text-sm font-normal text-slate-400">({players.length})</span>
      </h3>
      {players.length === 0 ? (
        <p className="text-sm text-slate-400">–</p>
      ) : (
        <ul className="flex flex-col gap-0.5 text-sm text-slate-200">
          {players.map((p) => (
            <li key={p.playerId} className="flex gap-2">
              <span className="w-7 text-right font-semibold tabular-nums text-slate-400">{p.number}</span>
              <span>{p.name || 'Spieler'}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

const scoreValue = (v: string): number | null => {
  if (v.trim() === '') return null
  const n = Number.parseInt(v, 10)
  return Number.isNaN(n) ? null : Math.min(Math.max(n, 0), 99)
}

/** Form for one report; every change is saved right away. */
function MatchEditor({
  match,
  team,
  onChange,
  onTeamChange,
  header,
}: {
  match: Match
  team: Team
  onChange: (change: Partial<Match>) => void
  onTeamChange?: (change: Partial<Team>) => void
  header: React.ReactNode
}) {
  // Everyone of the squad, plus report players who have left the squad since.
  const rows: { playerId: string; name: string; number: string }[] = [
    ...team.players.map((p) => ({ playerId: p.id, name: p.name, number: p.number })),
    ...match.players.filter((mp) => !team.players.some((p) => p.id === mp.playerId)),
  ]
  const roleOf = (id: string) => match.players.find((p) => p.playerId === id)?.role ?? 'none'
  const [attendance, setAttendance] = useState<Attendance[]>([])
  const cloudRevision = useCloudRevision()
  useEffect(() => {
    let cancelled = false
    listAttendance().then(
      (all) => {
        if (!cancelled) setAttendance(all.filter((a) => a.teamId === team.id))
      },
      (err) => console.error(err),
    )
    return () => {
      cancelled = true
    }
  }, [team.id, cloudRevision])
  const [today] = useState(() => new Date().toISOString().slice(0, 10))
  const until = match.date || today
  const setRole = (row: (typeof rows)[number], role: 'starter' | 'bench' | 'none') => {
    const rest = match.players.filter((p) => p.playerId !== row.playerId)
    if (role === 'none') {
      onChange({ players: rest })
      return
    }
    const existing = match.players.find((p) => p.playerId === row.playerId)
    const player: MatchPlayer = existing ? { ...existing, role } : { ...row, role }
    // Keep the squad order.
    const order = rows.map((r) => r.playerId)
    onChange({ players: [...rest, player].sort((a, b) => order.indexOf(a.playerId) - order.indexOf(b.playerId)) })
  }
  const starters = match.players.filter((p) => p.role === 'starter').length

  const updateEvent = (id: string, change: Partial<MatchEvent>) =>
    onChange({ events: match.events.map((e) => (e.id === id ? { ...e, ...change } : e)) })
  const counted = matchScore({ ...match, goalsFor: null, goalsAgainst: null })

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      {header}

      <section className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-4">
        <h3 className="font-semibold text-white">Spiel</h3>
        <div className="flex flex-wrap gap-2">
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            Datum
            <input type="date" className={inputClass} value={match.date} onChange={(e) => onChange({ date: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            Anstoß
            <input type="time" className={inputClass} value={match.time} onChange={(e) => onChange({ time: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            Treffpunkt um
            <input
              type="time"
              className={inputClass}
              value={match.meetTime ?? ''}
              onChange={(e) => onChange({ meetTime: e.target.value || undefined })}
            />
          </label>
          <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs text-slate-400">
            Wettbewerb
            <input
              className={inputClass}
              placeholder="z. B. Meisterschaft, 10. Runde"
              maxLength={80}
              value={match.competition}
              onChange={(e) => onChange({ competition: e.target.value })}
            />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs text-slate-400">
            Treffpunkt (Ort)
            <input
              className={inputClass}
              placeholder="z. B. Vereinsheim, Parkplatz"
              maxLength={120}
              value={match.meetPlace ?? ''}
              onChange={(e) => onChange({ meetPlace: e.target.value })}
            />
          </label>
          <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs text-slate-400">
            Spielort / Adresse
            <input
              className={inputClass}
              placeholder="z. B. Sportplatz Musterstraße 1"
              maxLength={120}
              value={match.place ?? ''}
              onChange={(e) => onChange({ place: e.target.value })}
            />
          </label>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs text-slate-400">
            Gegner
            <input
              className={inputClass}
              placeholder="Name der gegnerischen Mannschaft"
              maxLength={80}
              value={match.opponent}
              onChange={(e) => onChange({ opponent: e.target.value })}
            />
          </label>
          <div role="group" aria-label="Heim oder auswärts" className="flex gap-1 rounded-lg bg-slate-800 p-1">
            {(['home', 'away'] as const).map((venue) => (
              <button
                key={venue}
                type="button"
                aria-pressed={match.venue === venue}
                onClick={() => onChange({ venue })}
                className={`min-h-8 rounded-md px-3 text-sm ${
                  match.venue === venue ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-700'
                }`}
              >
                {venue === 'home' ? 'Heim' : 'Auswärts'}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <ScoreInput
            label="Ergebnis (wir : Gegner)"
            ours={match.goalsFor}
            theirs={match.goalsAgainst}
            placeholder={counted}
            onChange={(goalsFor, goalsAgainst) => onChange({ goalsFor, goalsAgainst })}
          />
          <ScoreInput
            label="Halbzeit (wir : Gegner)"
            ours={match.halfFor}
            theirs={match.halfAgainst}
            onChange={(halfFor, halfAgainst) => onChange({ halfFor, halfAgainst })}
          />
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            Spieldauer
            <select
              className={inputClass}
              value={matchLength(match)}
              onChange={(e) => onChange({ durationMin: Number(e.target.value) })}
              title="Für die Spielminuten je Spieler"
            >
              {[...new Set([...MATCH_LENGTHS, matchLength(match)])].map((m) => (
                <option key={m} value={m}>
                  {m} min
                </option>
              ))}
            </select>
          </label>
          <p className="pb-2 text-xs text-slate-500">Leer lassen = Tore aus dem Spielverlauf zählen.</p>
        </div>
      </section>

      <section className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-4">
        <h3 className="font-semibold text-white">
          Aufstellung <span className="text-sm font-normal text-slate-400">· Startelf {starters}</span>
        </h3>
        <p className="text-xs text-slate-500">Anstr. = wie anstrengend das Spiel für den Spieler war (1 sehr leicht – 10 maximal), für die Belastung.</p>
        {rows.length === 0 && <p className="text-sm text-slate-400">Der Kader ist leer.</p>}
        <ul className="flex flex-col gap-1">
          {rows.map((row) => {
            const role = roleOf(row.playerId)
            const out = absenceOn(team.players.find((p) => p.id === row.playerId)?.absences, until)
            return (
              <li key={row.playerId} className="flex flex-wrap items-center gap-2">
                <span className={`min-w-0 flex-1 truncate text-sm ${out ? 'text-slate-500' : 'text-slate-200'}`}>
                  {matchPlayerLabel({ ...row, role: 'bench' })}
                  {out && (
                    <span className="ml-2 text-xs text-violet-300" title={out.note || 'Ausfall laut Kader'}>
                      {absenceKindInfo(out.kind).icon} {absenceReason(out)}
                    </span>
                  )}
                </span>
                <TrainingHint {...recentAttendance(attendance, row.playerId, until)} />
                {role !== 'none' && (
                  <RpeSelect
                    label={`Anstrengung ${row.name || row.number}`}
                    placeholder="Anstr. –"
                    value={match.rpe?.[row.playerId]}
                    onChange={(v) => onChange({ rpe: withRpeValue(match.rpe, row.playerId, v) })}
                  />
                )}
                <div role="group" aria-label={`Rolle von ${row.name || row.number}`} className="flex gap-1 rounded-lg bg-slate-800 p-1">
                  {(
                    [
                      ['starter', 'Startelf'],
                      ['bench', 'Bank'],
                      ['none', 'nicht dabei'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={role === key}
                      onClick={() => setRole(row, key)}
                      className={`min-h-8 rounded-md px-2 text-xs ${
                        role === key ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      <RotationPanel match={match} team={team} day={until} onChange={onChange} />

      <RatingsPanel
        ratings={match.ratings}
        players={matchRatedPlayers(match, team)}
        teamCriteria={team.ratingCriteria}
        hint="Spieler aus Startelf und Bank"
        suggestZero={matchQuickInfo(match).zero}
        quickHints={matchQuickInfo(match).hints}
        sheet={{ title: `Bewertung ${team.name} – ${match.opponent.trim() || 'Spiel'}`, subtitle: `${dateText(match.date)} · ${matchScore(match).for}:${matchScore(match).against}` }}
        onChange={(ratings) => onChange({ ratings: ratings ?? undefined })}
        onTeamCriteria={(ratingCriteria) => onTeamChange?.({ ratingCriteria })}
      />

      <section className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-4">
        <h3 className="font-semibold text-white">Spielverlauf</h3>
        <div className="flex flex-wrap gap-1">
          {EVENT_KINDS.map(({ kind, label, symbol }) => (
            <button
              key={kind}
              type="button"
              className={buttonClass}
              onClick={() => onChange({ events: [...match.events, createEvent(kind)] })}
            >
              <span aria-hidden="true">{symbol}</span> + {label}
            </button>
          ))}
        </div>
        {match.events.length === 0 && <p className="text-sm text-slate-400">Noch keine Ereignisse.</p>}
        <ul className="flex flex-col gap-1.5">
          {sortedEvents(match.events).map((event) => (
            <EventRow
              key={event.id}
              event={event}
              players={match.players}
              onChange={(change) => updateEvent(event.id, change)}
              onDelete={() =>
                onChange({
                  events: match.events.filter((e) => e.id !== event.id),
                  // A tag that created this goal keeps its data but loses the link.
                  ...(match.tags?.some((t) => t.eventId === event.id)
                    ? { tags: match.tags.map((t) => (t.eventId === event.id ? { ...t, eventId: undefined } : t)) }
                    : {}),
                })
              }
            />
          ))}
        </ul>
      </section>

      {match.tagMode === 'scouting' && (
        <section className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-4">
          <h3 className="font-semibold text-white">Gegnerspieler (Gegnerbeobachtung)</h3>
          <OpponentPlayersEditor
            players={match.opponentPlayers ?? []}
            tagged={new Set((match.tags ?? []).filter((t) => t.side === 'opponent' && t.playerId).map((t) => t.playerId!))}
            onChange={(list) => onChange({ opponentPlayers: list.length > 0 ? list : undefined })}
          />
        </section>
      )}

      <TouchlineImport match={match} onChange={onChange} />

      <section className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-4">
        <h3 className="font-semibold text-white">Notizen</h3>
        <AutoTextarea
          label="Notizen"
          minLines={4}
          maxLength={MAX_MATCH_NOTES}
          placeholder="Was lief gut, was nicht? Besonderheiten, Verletzungen …"
          value={match.notes}
          onChange={(notes) => onChange({ notes })}
        />
      </section>
      <p className="text-xs text-slate-500">
        Wird automatisch gespeichert, nur in diesem Browser. Erfasst werden nur Spieler des eigenen Kaders.
      </p>
    </div>
  )
}

function ScoreInput({
  label,
  ours,
  theirs,
  placeholder,
  onChange,
}: {
  label: string
  ours: number | null
  theirs: number | null
  placeholder?: { for: number; against: number }
  onChange: (ours: number | null, theirs: number | null) => void
}) {
  return (
    <div className="flex flex-col gap-1 text-xs text-slate-400">
      {label}
      <div className="flex items-center gap-1">
        <input
          className={`${inputClass} w-14 text-center`}
          inputMode="numeric"
          aria-label={`${label}: wir`}
          placeholder={placeholder ? String(placeholder.for) : ''}
          value={ours ?? ''}
          onChange={(e) => onChange(scoreValue(e.target.value), theirs)}
        />
        <span className="text-white">:</span>
        <input
          className={`${inputClass} w-14 text-center`}
          inputMode="numeric"
          aria-label={`${label}: Gegner`}
          placeholder={placeholder ? String(placeholder.against) : ''}
          value={theirs ?? ''}
          onChange={(e) => onChange(ours, scoreValue(e.target.value))}
        />
      </div>
    </div>
  )
}

const PLAYER_CAPTION: Record<MatchEventKind, [string | null, string | null]> = {
  goal: ['Torschütze', 'Vorlage'],
  opponentGoal: [null, null],
  ownGoal: ['Spieler', null],
  yellow: ['Spieler', null],
  yellowRed: ['Spieler', null],
  red: ['Spieler', null],
  sub: ['raus', 'rein'],
}

function EventRow({
  event,
  players,
  onChange,
  onDelete,
}: {
  event: MatchEvent
  players: MatchPlayer[]
  onChange: (change: Partial<MatchEvent>) => void
  onDelete: () => void
}) {
  const [first, second] = PLAYER_CAPTION[event.kind]
  const select = (caption: string, value: string | null, set: (id: string | null) => void) => (
    <select
      className={`${inputClass} min-w-0 flex-1`}
      aria-label={caption}
      value={value ?? ''}
      onChange={(e) => set(e.target.value || null)}
    >
      <option value="">{caption} –</option>
      {players.map((p) => (
        <option key={p.playerId} value={p.playerId}>
          {matchPlayerLabel(p)}
          {p.role === 'bench' ? ' (Bank)' : ''}
        </option>
      ))}
    </select>
  )
  return (
    <li className="flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-800/60 p-1.5">
      <input
        className={`${inputClass} w-16 text-center`}
        aria-label="Minute"
        placeholder="Min."
        maxLength={6}
        value={event.minute}
        onChange={(e) => onChange({ minute: e.target.value })}
      />
      <select
        className={inputClass}
        aria-label="Ereignis"
        value={event.kind}
        onChange={(e) => onChange({ kind: e.target.value as MatchEventKind })}
      >
        {EVENT_KINDS.map((k) => (
          <option key={k.kind} value={k.kind}>
            {k.label}
          </option>
        ))}
      </select>
      {first && select(first, event.playerId, (playerId) => onChange({ playerId }))}
      {second && select(second, event.otherId, (otherId) => onChange({ otherId }))}
      <button type="button" className={dangerButtonClass} aria-label="Ereignis löschen" onClick={onDelete}>
        <TrashIcon />
      </button>
    </li>
  )
}

/** "Training 3/4" in the last four weeks before the match; grey without records, amber below half. */
function TrainingHint({ present, total }: { present: number; total: number }) {
  if (total === 0) return null
  return (
    <span
      className={`text-xs tabular-nums ${present * 2 < total ? 'text-amber-300' : 'text-slate-400'}`}
      title="Beim Training da (letzte 4 Wochen vor dem Spiel)"
    >
      Training {present}/{total}
    </span>
  )
}
