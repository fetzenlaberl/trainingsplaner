import { useEffect, useState } from 'react'
import { attendanceCounts, attendanceSessionsOn, guessTeam, type Attendance } from '../teams/attendance'
import type { Team } from '../teams/team'
import { ATTENDANCE_CHANGED, listAttendance } from '../teams/attendanceDb'
import { listTeams } from '../teams/teamDb'
import type { TrainingSession } from '../sessions/session'
import { kindInfo, toIsoDate } from '../sessions/week'
import { absentListText, absentPlayers } from '../teams/absence'
import { useCloudRevision } from '../cloud/cloudSync'

interface Props {
  sessions: TrainingSession[]
  /** Opens the session with its attendance list */
  onOpen: (sessionId: string) => void
}

/** "Heute"-Karte above the sessions: today's trainings with a shortcut to the attendance. */
export function TodayAttendanceCard({ sessions, onOpen }: Props) {
  const [today] = useState(() => toIsoDate(new Date()))
  const todays = attendanceSessionsOn(sessions, today)
  const [data, setData] = useState<{ teams: Team[]; all: Attendance[] } | null>(null)
  const hasToday = todays.length > 0
  const cloudRevision = useCloudRevision()

  // Squads and attendance, again after every change of an attendance list.
  useEffect(() => {
    if (!hasToday) return
    let cancelled = false
    const load = () =>
      Promise.all([listTeams(), listAttendance()]).then(
        ([teams, all]) => {
          if (!cancelled) setData({ teams, all })
        },
        (err) => console.error(err),
      )
    void load()
    window.addEventListener(ATTENDANCE_CHANGED, load)
    return () => {
      cancelled = true
      window.removeEventListener(ATTENDANCE_CHANGED, load)
    }
  }, [hasToday, cloudRevision])

  function teamOf(session: TrainingSession): Team | null {
    if (!data) return null
    const saved = data.all.find((a) => a.id === session.id)
    return (saved && data.teams.find((t) => t.id === saved.teamId)) || guessTeam(data.teams, session.team)
  }

  /** "12/16 da · 2 offen", "Anwesenheit noch offen · 16 Spieler" or null without a squad */
  function lineText(session: TrainingSession): string | null {
    const team = teamOf(session)
    if (!data || !team) return null
    const saved = data.all.find((a) => a.id === session.id)
    if (!saved) return `Anwesenheit noch offen · ${team.players.length} Spieler`
    const c = attendanceCounts(saved, team.players)
    return `${c.present}/${team.players.length} da${c.open ? ` · ${c.open} offen` : ''}`
  }

  /** "2 fallen aus: Anna (verletzt bis 20.12.), Ben (Urlaub)" or null */
  function outText(session: TrainingSession): string | null {
    const team = teamOf(session)
    const out = team ? absentPlayers(team.players, today) : []
    if (out.length === 0) return null
    return `${out.length} ${out.length === 1 ? 'fällt' : 'fallen'} aus: ${absentListText(out)}`
  }

  if (todays.length === 0) return null
  return (
    <div className="flex shrink-0 flex-col gap-1 border-b border-slate-700 bg-emerald-950/60 px-3 py-2">
      {todays.map((session) => {
        const text = lineText(session)
        const out = outText(session)
        const kind = kindInfo(session.kind)
        return (
          <button
            key={session.id}
            type="button"
            onClick={() => onOpen(session.id)}
            className="flex min-h-12 w-full items-center gap-3 rounded-lg bg-emerald-900/50 px-3 py-1.5 text-left hover:bg-emerald-900"
          >
            <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-xs font-bold text-white">Heute</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-white">
                {session.title || kind.name}
                {session.startTime && <span className="font-normal text-emerald-200"> · {session.startTime}</span>}
              </span>
              {text && <span className="block truncate text-xs text-emerald-200">{text}</span>}
              {out && (
                <span className="block truncate text-xs text-violet-200" title={out}>
                  {out}
                </span>
              )}
            </span>
            <span className="shrink-0 text-sm font-semibold text-emerald-300">Anwesenheit ›</span>
          </button>
        )
      })}
    </div>
  )
}
