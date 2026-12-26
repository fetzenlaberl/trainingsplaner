import { useEffect, useState } from 'react'
import type { Attendance } from '../teams/attendance'
import { markColor, markText, MAX_MARK } from '../teams/performance'
import { criteriaAverages, playerForm, playerRatingPoints, trendArrow, type CriterionAverage, type RatingPoint } from '../teams/performanceStats'
import { listAttendanceMarked } from '../teams/attendanceDb'
import { isPlayed, type Match } from '../teams/match'
import { listMatches } from '../teams/matchDb'
import {
  addRating,
  MAX_RATINGS,
  RATING_AREAS,
  ratingTrend,
  removeRating,
  setScore,
  sortedRatings,
  updateRating,
  type PlayerProfile,
  type PlayerRating,
} from '../teams/playerProfile'
import { attendanceText, homeText, inRange, playerSeasonRows, presetRange } from '../teams/seasonStats'
import { listHomePrograms } from '../teams/homeProgramDb'
import { homeEntries, type HomeEntry } from '../teams/homeProgram'
import type { Team } from '../teams/team'
import { RatingStars } from './LibraryEntryNotes'
import { PlayerTagHistory } from './tagging/PlayerTagHistory'
import { playerTagHistory } from '../teams/tagSeason'
import { TrashIcon } from './TrashIcon'
import { buttonClass, dangerButtonClass, inputClass } from './ui'
import { useCloudRevision } from '../cloud/cloudSync'

/** Season figures of one player (current season 1 July – 30 June): training, matches, minutes, goals. */
export function PlayerSeasonLine({ team, playerId, today }: { team: Team; playerId: string; today: string }) {
  const [data, setData] = useState<{ matches: Match[]; attendance: Attendance[]; home: HomeEntry[] } | null>(null)
  const cloudRevision = useCloudRevision()
  useEffect(() => {
    let cancelled = false
    Promise.all([listMatches(), listAttendanceMarked(), listHomePrograms()]).then(
      ([matches, attendance, programs]) => {
        if (!cancelled)
          setData({
            matches: matches.filter((m) => m.teamId === team.id),
            attendance: attendance.filter((a) => a.teamId === team.id),
            home: homeEntries(programs.filter((p) => p.teamId === team.id)),
          })
      },
      (err) => {
        console.error(err)
        if (!cancelled) setData({ matches: [], attendance: [], home: [] })
      },
    )
    return () => {
      cancelled = true
    }
  }, [team.id, cloudRevision])
  if (!data) return null
  const range = presetRange('season', today)
  const seasonMatches = data.matches.filter((m) => isPlayed(m, today) && inRange(m.date, range))
  const row = playerSeasonRows(
    team,
    seasonMatches,
    data.attendance.filter((a) => inRange(a.date, range)),
    data.home.filter((e) => inRange(e.date, range)),
  ).find((r) => r.playerId === playerId)
  if (!row) return null
  const season = `${range.from.slice(0, 4)}/${range.to.slice(2, 4)}`
  const parts = [
    `Training ${attendanceText(row)}`,
    ...(row.homeRecorded ? [`Heimprogramm ${homeText(row)}`] : []),
    `${row.appearances} ${row.appearances === 1 ? 'Spiel' : 'Spiele'}`,
    `${row.minutes} Min.`,
    `${row.goals} ${row.goals === 1 ? 'Tor' : 'Tore'}`,
    `${row.assists} ${row.assists === 1 ? 'Vorlage' : 'Vorlagen'}`,
    ...(row.matchMarks ? [`Note Spiele Ø ${markText(row.matchMark)} (${row.matchMarks})`] : []),
    ...(row.trainingMarks ? [`Note Training Ø ${markText(row.trainingMark)} (${row.trainingMarks})`] : []),
    ...(row.motmMatches + row.motmTrainings ? [`🏆 Man of the Match ${row.motmMatches + row.motmTrainings}×`] : []),
  ]
  const points = playerRatingPoints(
    playerId,
    seasonMatches,
    data.attendance.filter((a) => inRange(a.date, range)),
  )
  return (
    <>
      <p className="rounded-lg bg-slate-800/60 px-3 py-2 text-sm text-slate-300">
        <span className="font-semibold text-slate-200">Saison {season}:</span> {parts.join(' · ')}
      </p>
      <MarkTrend points={points} />
      <CriteriaAverages list={criteriaAverages(playerId, seasonMatches, data.attendance.filter((a) => inRange(a.date, range)))} />
      <PlayerTagHistory history={playerTagHistory(playerId, seasonMatches)} />
    </>
  )
}

/** Performance marks of the season as bars (matches dark, trainings light), the last 20, oldest left. */
function MarkTrend({ points }: { points: RatingPoint[] }) {
  if (points.length === 0) return null
  const shown = points.slice(-20)
  const form = playerForm(points)
  return (
    <div className="flex flex-col gap-1 rounded-lg bg-slate-800/60 px-3 py-2">
      <span className="text-xs text-slate-400">Leistungsnoten 0–5 (■ Spiel, □ Training, 🏆 Man of the Match)</span>
      {form && (
        <span className="text-sm text-slate-200">
          Form (Schnitt der letzten {form.count}): <b style={{ color: markColor(form.average) }}>{markText(form.average)}</b>{' '}
          {form.trend && <span title={form.trend === 'up' ? 'besser als davor' : 'schwächer als davor'}>{trendArrow(form.trend)}</span>}
        </span>
      )}
      <div className="mt-3 flex h-12 items-end gap-1" aria-label="Verlauf der Leistungsnoten">
        {shown.map((p, i) => (
          <span
            key={`${p.date}-${i}`}
            title={`${p.date.split('-').reverse().join('.')} ${p.kind === 'match' ? 'Spiel' : 'Training'} ${p.label}: ${markText(p.total)}${p.motm ? ' · Man of the Match' : ''}`}
            className="relative flex h-full w-3 items-end"
          >
            <span
              className={`w-3 rounded-t-sm ${p.kind === 'training' ? 'opacity-50' : ''}`}
              style={{ height: `${(p.total / MAX_MARK) * 100}%`, backgroundColor: markColor(p.total) }}
            />
            {p.motm && <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-[10px] leading-none">🏆</span>}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Measured strengths: mean points per criterion of the detailed ratings this season. */
function CriteriaAverages({ list }: { list: CriterionAverage[] }) {
  if (list.length === 0) return null
  return (
    <div className="flex flex-col gap-1 rounded-lg bg-slate-800/60 px-3 py-2">
      <span className="text-xs text-slate-400">Eigenschaften im Schnitt (aus den Bewertungen mit Eigenschaften, 1–5)</span>
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-1">
        {list.map((c) => (
          <div key={c.name} className="contents">
            <span className="truncate text-sm text-slate-300">{c.name}</span>
            <span className="h-2 rounded-full bg-slate-700">
              <span className="block h-2 rounded-full" style={{ width: `${(c.avg / MAX_MARK) * 100}%`, backgroundColor: markColor(c.avg) }} />
            </span>
            <span className="text-right text-sm font-semibold tabular-nums text-slate-200" title={`${c.count}× bewertet`}>
              {markText(c.avg)}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Small bars per area: the last assessments, oldest left. */
export function RatingTrendView({ profile }: { profile: PlayerProfile }) {
  if (profile.ratings.length === 0) return null
  return (
    <div className="grid grid-cols-[auto_1fr_auto] items-end gap-x-3 gap-y-1.5" aria-label="Verlauf der Einschätzungen">
      {RATING_AREAS.map(({ key, name }) => {
        const trend = ratingTrend(profile.ratings, key)
        const last = trend.at(-1)?.score
        const before = trend.at(-2)?.score
        const change = last === undefined || before === undefined ? 0 : last - before
        return (
          <div key={key} className="contents">
            <span className="text-sm text-slate-300">{name}</span>
            <div className="flex h-7 items-end gap-1" title={trend.map((t) => t.score).join(' → ')}>
              {trend.length === 0 && <span className="self-center text-xs text-slate-600">–</span>}
              {trend.map((t, i) => (
                <span
                  key={`${t.date}-${i}`}
                  className={`w-4 rounded-t-sm ${i === trend.length - 1 ? 'bg-emerald-500' : 'bg-slate-500'}`}
                  style={{ height: `${(t.score / 5) * 100}%` }}
                />
              ))}
            </div>
            <span className="w-10 text-right text-sm font-semibold text-slate-200">
              {last ?? ''}{' '}
              {change !== 0 && (
                <span className={`text-xs ${change > 0 ? 'text-emerald-400' : 'text-rose-400'}`} aria-label={change > 0 ? 'besser' : 'schlechter'}>
                  {change > 0 ? '▲' : '▼'}
                </span>
              )}
            </span>
          </div>
        )
      })}
    </div>
  )
}

/** Assessments: "+ Einschätzung", each with date, stars per area and a short comment. */
export function RatingList({ profile, today, onChange }: { profile: PlayerProfile; today: string; onChange: (p: PlayerProfile) => void }) {
  const ratings = sortedRatings(profile.ratings)
  return (
    <details className="group flex flex-col gap-2 rounded-lg border border-slate-700 p-2">
      <summary className="cursor-pointer list-none text-sm text-slate-300">
        <span className="group-open:hidden">▸</span>
        <span className="hidden group-open:inline">▾</span> Einschätzung von Hand (Technik, Taktik, Athletik, Einstellung 1–5) · {ratings.length}
        <span className="block text-xs text-slate-500">Die Leistungsnoten aus Spielen und Trainings stehen oben; das hier ist die eigene Einschätzung alle paar Wochen.</span>
      </summary>
    <div className="mt-2 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-200">
          Einschätzungen <span className="font-normal text-slate-400">· {ratings.length}</span>
        </h3>
        <button
          type="button"
          className={buttonClass}
          disabled={profile.ratings.length >= MAX_RATINGS}
          title="Neue Einschätzung mit heutigem Datum; die Sterne starten wie bei der letzten"
          onClick={() => onChange(addRating(profile, today))}
        >
          + Einschätzung
        </button>
      </div>
      {ratings.length === 0 && (
        <p className="text-sm text-slate-500">Noch keine Einschätzung. Tipp: alle 4–6 Wochen kurz eintragen, dann sieht man den Verlauf.</p>
      )}
      <RatingTrendView profile={profile} />
      <ul className="flex flex-col gap-2">
        {ratings.slice(0, VISIBLE).map((rating) => (
          <RatingCard key={rating.id} rating={rating} profile={profile} onChange={onChange} />
        ))}
      </ul>
      {ratings.length > VISIBLE && (
        <details className="rounded-lg border border-slate-700 p-2">
          <summary className="flex min-h-9 cursor-pointer items-center px-1 text-sm text-slate-300">Ältere Einschätzungen ({ratings.length - VISIBLE})</summary>
          <ul className="mt-2 flex flex-col gap-2">
            {ratings.slice(VISIBLE).map((rating) => (
              <RatingCard key={rating.id} rating={rating} profile={profile} onChange={onChange} />
            ))}
          </ul>
        </details>
      )}
    </div>
    </details>
  )
}

/** How many assessments are open; older ones fold away. */
const VISIBLE = 2

function RatingCard({ rating, profile, onChange }: { rating: PlayerRating; profile: PlayerProfile; onChange: (p: PlayerProfile) => void }) {
  return (
          <li className="flex flex-col gap-1.5 rounded-lg border border-slate-700 bg-slate-800/40 p-2">
            <div className="flex items-center gap-2">
              <input
                type="date"
                className={`${inputClass} py-1 text-sm`}
                aria-label="Datum der Einschätzung"
                value={rating.date}
                onChange={(e) => e.target.value && onChange(updateRating(profile, rating.id, { date: e.target.value }))}
              />
              <button
                type="button"
                className={`${dangerButtonClass} ml-auto`}
                aria-label="Einschätzung löschen"
                title="Einschätzung löschen"
                onClick={() => {
                  if (window.confirm('Diese Einschätzung löschen?')) onChange(removeRating(profile, rating.id))
                }}
              >
                <TrashIcon />
              </button>
            </div>
            <div className="grid grid-cols-[6rem_auto] items-center gap-x-2 sm:grid-cols-[6rem_auto_6rem_auto]">
              {RATING_AREAS.map(({ key, name }) => (
                <div key={key} className="contents">
                  <span className="text-sm text-slate-400">{name}</span>
                  <RatingStars label={name} rating={rating.scores[key]} onChange={(score) => onChange(setScore(profile, rating.id, key, score))} />
                </div>
              ))}
            </div>
            <input
              className={`${inputClass} text-sm`}
              aria-label="Kommentar"
              placeholder="Kommentar (optional), z. B. „deutlich mutiger im 1 gegen 1“"
              maxLength={500}
              value={rating.comment}
              onChange={(e) => onChange(updateRating(profile, rating.id, { comment: e.target.value }))}
            />
          </li>
  )
}
