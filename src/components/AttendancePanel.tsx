import { useEffect, useRef, useState } from 'react'
import {
  allPresent,
  ATTENDANCE_STATUSES,
  attendanceCounts,
  emptyAttendance,
  guessTeam,
  withMinutes,
  playersByNumber,
  withPresets,
  withStatus,
  type Attendance,
  type AttendanceStatus,
} from '../teams/attendance'
import { listAttendance, saveAttendance } from '../teams/attendanceDb'
import { lastTeamId, rememberTeamId } from '../teams/lastTeamStorage'
import { absenceKindInfo, absenceOn, absencePresets, absenceReason } from '../teams/absence'
import { listTeams, putTeam } from '../teams/teamDb'
import { listHomePrograms, putHomePrograms } from '../teams/homeProgramDb'
import { attendanceFromHomeRows, compareAttendance, homeSummary, unitForSession } from '../teams/homeAttendanceCompare'
import type { HomeProgram } from '../teams/homeProgram'
import { RatingsPanel } from './RatingsPanel'
import { MarkSelect, MotmButton } from './MarkSelect'
import { TeamSplitSheet } from './TeamSplitSheet'
import { isMotm, notPlayed, withMotm, withScore, type Ratings } from '../teams/performance'
import type { Team } from '../teams/team'
import type { TrainingSession } from '../sessions/session'
import { buttonClass, inputClass } from './ui'
import { RpeSelect } from './RpeSelect'
import { MAX_SESSION_MINUTES, MIN_SESSION_MINUTES, withRpeForAll, withRpeValue } from '../teams/effort'
import { totalMinutes } from '../sessions/session'
import { useCloudRevision } from '../cloud/cloudSync'

// "Anwesenheit" in a training session: one status per player of the chosen squad. Stays on
// this device (squads are not synced either).

function nowMs(): number {
  return Date.now()
}

async function loadAttendance(sessionId: string): Promise<Attendance | null> {
  return (await listAttendance()).find((a) => a.id === sessionId) ?? null
}

function reportError(err: unknown) {
  console.error(err)
  window.alert('Die Anwesenheit konnte nicht gespeichert werden.')
}

/**
 * `focus`: opened from the "Heute" card – the list opens and comes into view.
 * `presetMinutes`: measured length from "Training live" – put in as the actual length (saved at
 * once if the attendance exists, else with the first status).
 */
export function AttendancePanel({ session, focus = false, presetMinutes }: { session: TrainingSession; focus?: boolean; presetMinutes?: number }) {
  const [teams, setTeams] = useState<Team[] | null>(null)
  const [attendance, setAttendance] = useState<Attendance | null>(null)
  const [open, setOpen] = useState(focus)
  const [splitting, setSplitting] = useState(false)
  const [programs, setPrograms] = useState<HomeProgram[]>([])
  const cloudRevision = useCloudRevision()
  const sectionRef = useRef<HTMLElement>(null)
  /** Latest attendance, so quick taps in a row build on each other */
  const latest = useRef<Attendance | null>(null)
  useEffect(() => {
    latest.current = attendance
  }, [attendance])

  useEffect(() => {
    let cancelled = false
    Promise.all([listTeams(), loadAttendance(session.id), listHomePrograms().catch(() => [] as HomeProgram[])]).then(
      ([loadedTeams, loaded, loadedPrograms]) => {
        if (cancelled) return
        setTeams(loadedTeams)
        setPrograms(loadedPrograms)
        const team = (loaded && loadedTeams.find((t) => t.id === loaded.teamId)) || guessTeam(loadedTeams, session.team, lastTeamId())
        const base = loaded ?? (team ? emptyAttendance(session.id, team.id, session.date) : null)
        const preset = base && presetMinutes ? { ...withMinutes(base, presetMinutes, nowMs()), date: session.date } : base
        if (loaded && preset && preset !== base) saveAttendance(preset).catch(reportError)
        setAttendance(preset)
        if (loaded || focus) setOpen(true)
      },
      (err) => {
        console.error(err)
        if (!cancelled) setTeams([])
      },
    )
    return () => {
      cancelled = true
    }
    // Loaded once per session (the editor is remounted for another session).
  }, [session.id, session.team, session.date, focus, presetMinutes, cloudRevision])

  // Scrolls the list into view once it is there.
  const ready = attendance !== null
  useEffect(() => {
    if (focus && ready) sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [focus, ready])

  // Without squads on this device there is nothing to record (e.g. a phone without squads).
  if (!teams || teams.length === 0 || !attendance) return null
  const team = teams.find((t) => t.id === attendance.teamId) ?? teams[0]
  const players = playersByNumber(team.players)
  const counts = attendanceCounts(attendance, players)
  // Players who are out on the session's day (from their absences in the squad): pre-set, taken
  // over with the first entry and by "Alle da".
  const presets = absencePresets(team.players, session.date)
  const presetCount = Object.keys(presets).length
  const presentIds = players.filter((p) => attendance.statuses[p.id] === 'present').map((p) => p.id)
  const planned = totalMinutes(session)
  const withRpe = (a: Attendance, rpe: Record<string, number> | undefined): Attendance => {
    const { rpe: _old, ...rest } = a
    return { ...rest, ...(rpe ? { rpe } : {}), updatedAt: nowMs() }
  }

  /** Applies a change to the latest attendance and stores it. */
  function store(edit: (current: Attendance) => Attendance, usePresets = true) {
    if (!latest.current) return
    const first = usePresets && Object.keys(latest.current.statuses).length === 0
    const edited = edit(latest.current)
    const dated = { ...(first ? withPresets(edited, presets) : edited), date: session.date }
    latest.current = dated
    setAttendance(dated)
    saveAttendance(dated).catch(reportError)
  }

  function chooseTeam(teamId: string) {
    rememberTeamId(teamId)
    if (Object.keys(attendance!.statuses).length > 0 && !window.confirm('Die schon eingetragene Anwesenheit gehört zur anderen Mannschaft und wird entfernt. Weiter?')) return
    store(() => ({ ...emptyAttendance(session.id, teamId, session.date), updatedAt: nowMs() }), false)
  }

  // Home programme unit of this session (linked, or same day and title): take its entries over.
  const homeLink = unitForSession(programs, session, team.id)
  const homeTeam = homeLink ? teams.find((t) => t.id === homeLink.program.teamId) : undefined
  const homeInfo = homeLink && homeTeam ? homeSummary(homeLink.program, homeLink.unit, homeTeam.players) : null
  const homeCompare =
    homeLink && homeTeam
      ? compareAttendance(homeLink.program, homeLink.unit, homeTeam, attendance, attendance.teamId !== homeTeam.id ? team : undefined)
      : null

  function takeFromHome() {
    if (!homeLink || !homeTeam || !homeCompare) return
    const attEmpty = Object.keys(attendance!.statuses).length === 0
    let base = attendance!
    let cmp = homeCompare
    if (homeTeam.id !== base.teamId && attEmpty) {
      // Nothing entered yet: record it for the squad of the programme.
      base = { ...emptyAttendance(session.id, homeTeam.id, session.date), updatedAt: nowMs() }
      cmp = compareAttendance(homeLink.program, homeLink.unit, homeTeam, base)
    }
    const overwrite = cmp.counts.differs + cmp.values.differs > 0 && window.confirm(`${cmp.counts.differs + cmp.values.differs} Einträge unterscheiden sich zwischen Heimprogramm und Anwesenheit. Mit dem Heimprogramm überschreiben? (Abbrechen = nur Lücken füllen)`)
    const next = attendanceFromHomeRows(base, cmp.rows, cmp.toAtt, { sessionId: session.id, teamId: base.teamId, date: session.date }, overwrite, nowMs())
    if (!next) {
      window.alert('Es gibt nichts zu übernehmen – im Heimprogramm ist niemand eingetragen, der hier noch fehlt.')
      return
    }
    rememberTeamId(next.teamId)
    latest.current = next
    setAttendance(next)
    saveAttendance(next).catch(reportError)
    if (homeLink.byMatch) {
      const updated = { ...homeLink.program, units: (homeLink.program.units ?? []).map((u) => (u.id === homeLink.unit.id ? { ...u, sessionId: session.id } : u)), updatedAt: nowMs() }
      setPrograms((all) => all.map((p) => (p.id === updated.id ? updated : p)))
      putHomePrograms([updated]).catch(reportError)
    }
  }

  const withRatings = (a: Attendance, ratings: Ratings | null | undefined): Attendance => {
    const { ratings: _old, ...rest } = a
    return { ...rest, ...(ratings ? { ratings } : {}), updatedAt: nowMs() }
  }
  const presentPlayers = players.filter((p) => attendance.statuses[p.id] === 'present')
  const ratingsPanel = (attendance.ratings || presentPlayers.length > 0) && (
    <RatingsPanel
      ratings={attendance.ratings}
      players={presentPlayers}
      teamCriteria={team.ratingCriteria}
      hint="alle, die da waren"
      sheet={{ title: `Bewertung ${team.name} – ${session.title.trim() || 'Training'}`, subtitle: session.date ? session.date.split('-').reverse().join('.') : '' }}
      onChange={(ratings) => store((a) => withRatings(a, ratings), false)}
      onTeamCriteria={(ratingCriteria) => {
        setTeams((list) => (list ?? []).map((t) => (t.id === team.id ? { ...t, ratingCriteria } : t)))
        // On the stored squad: notes from "Training live" may have changed the profiles since.
        listTeams()
          .then((list) => putTeam({ ...(list.find((t) => t.id === team.id) ?? team), ratingCriteria, updatedAt: nowMs() }))
          .catch(reportError)
      }}
    />
  )

  return (
    <>
    <section ref={sectionRef} className="scroll-mt-16 sm:scroll-mt-32 rounded-xl border border-slate-700 bg-slate-900/60">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 px-3 py-2 text-left">
        <span className="text-slate-400">{open ? '▾' : '▸'}</span>
        <span className="font-semibold text-white">Anwesenheit</span>
        <span className="text-sm text-slate-400">
          {counts.present + counts.excused + counts.absent + counts.injured === 0
            ? `noch nicht eingetragen${homeInfo && homeInfo.open < homeTeam!.players.length ? ' · im Heimprogramm eingetragen' : ''}${presetCount ? ` · ${presetCount} ${presetCount === 1 ? 'fällt' : 'fallen'} aus` : ''}`
            : `${counts.present} von ${players.length} da` +
              (counts.excused ? ` · ${counts.excused} entschuldigt` : '') +
              (counts.absent ? ` · ${counts.absent} fehlen` : '') +
              (counts.injured ? ` · ${counts.injured} verletzt` : '')}
        </span>
      </button>
      {open && (
        <div className="flex flex-col gap-2 border-t border-slate-700 p-3">
          <div className="flex flex-wrap items-center gap-2">
            {teams.length > 1 && (
              <select className={inputClass} aria-label="Mannschaft" value={team.id} onChange={(e) => chooseTeam(e.target.value)}>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
            {teams.length === 1 && <span className="text-sm text-slate-300">{team.name}</span>}
            <button type="button" className={buttonClass} disabled={counts.open === 0} onClick={() => store((a) => allPresent(a, team, nowMs(), presets))} title="Alle ohne Eintrag als „da“ markieren – wer laut Kader ausfällt, bekommt seinen Ausfall">
              ✓ Alle da
            </button>
            <button type="button" className={buttonClass} disabled={presentPlayers.length < 2} onClick={() => setSplitting(true)} title="Alle, die da sind, in Teams einteilen – ab zwei Spielern mit „da“">
              👥 Teams
            </button>
            <span className="text-xs text-slate-400">Wird mit dem Kader über Google Drive abgeglichen, wenn verbunden.</span>
          </div>
          {homeLink && homeInfo && homeCompare && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-800 bg-emerald-950/30 px-2 py-1.5 text-sm text-slate-300">
              <span className="min-w-0 flex-1">
                🏠 Heimprogramm „{homeLink.program.title || 'Heimprogramm'}“ ({homeTeam!.name}): {homeInfo.there} da
                {homeInfo.absent ? ` · ${homeInfo.absent} fehlen` : ''}
                {homeInfo.injured ? ` · ${homeInfo.injured} verletzt` : ''}
                {homeInfo.quote !== null ? ` · Quote ${homeInfo.quote} %` : ''}
                {homeInfo.avgNote !== null ? ` · Note Ø ${homeInfo.avgNote}` : ''}
                {homeInfo.avgRpe !== null ? ` · Anstrengung Ø ${homeInfo.avgRpe}` : ''}
                {homeCompare.counts.onlyHome + homeCompare.counts.differs + homeCompare.values.onlyHome + homeCompare.values.differs > 0 && ` – ${homeCompare.counts.onlyHome} neu${homeCompare.counts.differs ? `, ${homeCompare.counts.differs} abweichend` : ''}`}
              </span>
              <button
                type="button"
                className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`}
                disabled={homeCompare.counts.onlyHome + homeCompare.counts.differs + homeCompare.values.onlyHome + homeCompare.values.differs === 0}
                onClick={takeFromHome}
                title="Übernimmt die Teilnehmer aus dem Heimprogramm in diese Anwesenheit (gemacht = da, nicht gemacht = fehlt, K und R = verletzt), dazu Note 0–5 und Anstrengung 1–10"
              >
                Anwesenheit aus Heimprogramm übernehmen
              </button>
            </div>
          )}
          {presentIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-800/60 px-2 py-1.5 text-sm text-slate-300">
              <span className="font-semibold text-slate-200">Nach dem Training:</span>
              <label className="flex items-center gap-1">
                Dauer
                <input
                  type="number"
                  className={`${inputClass} w-20 py-1 text-sm`}
                  aria-label="Tatsächliche Dauer in Minuten"
                  min={MIN_SESSION_MINUTES}
                  max={MAX_SESSION_MINUTES}
                  placeholder={planned ? String(planned) : '90'}
                  value={attendance.minutes ?? ''}
                  onChange={(e) => {
                    const n = Number.parseInt(e.target.value, 10)
                    store((a) => {
                      const { minutes: _old, ...rest } = a
                      const ok = !Number.isNaN(n) && n >= MIN_SESSION_MINUTES && n <= MAX_SESSION_MINUTES
                      return { ...rest, ...(ok ? { minutes: n } : {}), updatedAt: nowMs() }
                    })
                  }}
                />
                min
              </label>
              <label className="flex items-center gap-1" title="Setzt die Anstrengung für alle, die da waren – danach nur Ausreißer ändern">
                Anstrengung für alle
                <RpeSelect
                  label="Anstrengung für alle, die da waren"
                  value={undefined}
                  placeholder="wählen …"
                  onChange={(v) => v !== null && store((a) => withRpe(a, withRpeForAll(a.rpe, presentIds, v)))}
                />
              </label>
            </div>
          )}
          {players.length === 0 && <p className="text-sm text-slate-400">Der Kader dieser Mannschaft ist leer.</p>}
          <ul className="grid gap-1 sm:grid-cols-2">
            {players.map((p) => {
              const current = attendance.statuses[p.id] ?? null
              const out = absenceOn(p.absences, session.date)
              const suggested = current === null ? presets[p.id] : undefined
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-800 px-2 py-1">
                  <span className="w-7 text-right text-sm font-semibold text-slate-400 tabular-nums">{p.number}</span>
                  <span className="min-w-0 flex-1 truncate text-sm text-white">
                    {p.name || 'Ohne Namen'}
                    {out && (
                      <span className="block truncate text-xs text-violet-300" title={out.note || undefined}>
                        {absenceKindInfo(out.kind).icon} {absenceReason(out)}
                      </span>
                    )}
                  </span>
                  <div role="group" aria-label={`Anwesenheit ${p.name}`} className="flex gap-1">
                    {ATTENDANCE_STATUSES.map((st) => (
                      <button
                        key={st.key}
                        type="button"
                        title={st.name}
                        aria-label={`${p.name}: ${st.name}`}
                        aria-pressed={current === st.key}
                        onClick={() => store((a) => withStatus(a, p.id, a.statuses[p.id] === st.key ? null : (st.key as AttendanceStatus), nowMs()))}
                        className={`h-9 w-9 rounded-md text-sm font-bold ${current === st.key ? 'text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'} ${
                          suggested === st.key ? 'outline-2 outline-offset-1 outline-violet-400 outline-dashed' : ''
                        }`}
                        style={current === st.key ? { backgroundColor: st.color } : undefined}
                      >
                        {st.short}
                      </button>
                    ))}
                  </div>
                  {current === 'present' && (
                    <RpeSelect
                      label={`Anstrengung ${p.name}`}
                      placeholder="Anstr. –"
                      value={attendance.rpe?.[p.id]}
                      onChange={(v) => store((a) => withRpe(a, withRpeValue(a.rpe, p.id, v)))}
                    />
                  )}
                  {/* Performance mark in the same row (one mark mode; the criteria are in "⭐ Bewertung" below). */}
                  {current === 'present' && !attendance.ratings?.detailed && (
                    <MarkSelect
                      wide
                      zero
                      label={`Leistungsnote ${p.name} (0–5)`}
                      value={attendance.ratings?.players[p.id]?.score}
                      onChange={(n) => store((a) => withRatings(a, withScore(a.ratings, p.id, n)), false)}
                    />
                  )}
                  {current === 'present' && (
                    <MotmButton
                      active={isMotm(attendance.ratings, p.id)}
                      disabled={notPlayed(attendance.ratings, p.id)}
                      name={p.name}
                      onToggle={() => store((a) => withRatings(a, withMotm(a.ratings, p.id)), false)}
                    />
                  )}
                </li>
              )
            })}
          </ul>
          <p className="text-xs text-slate-400">
            {ATTENDANCE_STATUSES.map((s) => `${s.short} ${s.name}`).join(' · ')} – nochmal tippen entfernt den Eintrag.{presetCount > 0 && ' Gestrichelt = vorgemerkt, weil der Spieler laut Kader ausfällt; wird mit dem ersten Eintrag übernommen.'} Anstrengung (Anstr.): 1 = sehr leicht bis 10 = maximal, am besten kurz nach dem Training fragen. Note = Leistung 0–5 (5 sehr gut, 4 gut, 3 Durchschnitt, 2 schwach, 1 Totalversager, 0 nicht eingesetzt); 🏆 = Man of the Match; mit Eigenschaften unten unter „⭐ Bewertung“.
          </p>
        </div>
      )}
    </section>
    {ratingsPanel}
    {splitting && <TeamSplitSheet session={session} team={team} players={presentPlayers} onClose={() => setSplitting(false)} />}
    </>
  )
}
