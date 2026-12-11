import { useState } from 'react'
import { drillUsage } from '../library/libraryFind'
import type { LibraryEntry } from '../library/library'
import type { Category } from '../model/types'
import { shortDate } from '../export/messages'
import { CONTENT_COLORS, contentLabel, nextPlannedSession, suggestDrills, withSuggestedDrill, type TagMinutes } from '../sessions/content'
import type { TrainingSession } from '../sessions/session'

function dayMonth(date: string): string {
  return `${date.slice(8, 10)}.${date.slice(5, 7)}.`
}

/**
 * Up to three library drills per gap (long untrained or too little); one tap adds the drill to
 * the next planned session of the team.
 */
export function ContentSuggestions({
  gaps,
  entries,
  sessions,
  team,
  today,
  onSave,
}: {
  gaps: Category[]
  entries: LibraryEntry[]
  sessions: TrainingSession[]
  team: string | null
  today: string
  onSave: (session: TrainingSession) => void
}) {
  const [notice, setNotice] = useState<string | null>(null)
  if (gaps.length === 0) return null
  const usage = drillUsage(sessions, today)
  const next = nextPlannedSession(sessions, team, today)
  // Drills already in that session (e.g. one planned for today) are not suggested again.
  const inNext = new Set((next?.blocks ?? []).map((b) => b.drillId).filter((id): id is string => !!id))
  const nextText = next ? `${shortDate(next.date)}${next.startTime ? ` ${next.startTime}` : ''}` : ''

  return (
    <section className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-4">
      <h3 className="font-semibold text-white">Vorschläge für Lücken</h3>
      <p className="text-xs text-slate-400">
        {next
          ? `„+“ legt die Übung in die nächste geplante Einheit: „${next.title}“ (${nextText}), in den Hauptteil.`
          : 'Keine geplante Einheit ab heute – zuerst eine Einheit anlegen, dann lassen sich Übungen mit „+“ hineinlegen.'}
      </p>
      {notice && <p className="rounded-md bg-emerald-900/50 px-3 py-1.5 text-sm text-emerald-200">{notice}</p>}
      {gaps.map((c) => {
        const drills = suggestDrills(entries, c, usage, inNext)
        return (
          <div key={c} className="flex flex-col gap-1">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-200">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: CONTENT_COLORS[c] }} />
              {contentLabel(c)}
            </span>
            {drills.length === 0 && <p className="text-xs text-slate-500">Keine passende Übung in der Bibliothek (Kategorie in den Details der Übung setzen).</p>}
            <ul className="flex flex-col gap-1">
              {drills.map((e) => {
                const u = usage.get(e.id)
                return (
                  <li key={e.id} className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950/40 px-3 py-1.5 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-slate-100">{e.drill.title}</span>
                      <span className="text-xs text-slate-400">
                        {e.rating ? `${'★'.repeat(e.rating)} · ` : ''}
                        {u?.last ? `zuletzt ${dayMonth(u.last)}` : 'noch nie im Training'}
                        {e.drill.info.durationMin ? ` · ${e.drill.info.durationMin} min` : ''}
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={!next}
                      aria-label={`${e.drill.title} in die nächste Einheit`}
                      title={next ? `In „${next.title}“ (${nextText})` : 'Keine geplante Einheit'}
                      onClick={() => {
                        if (!next) return
                        onSave(withSuggestedDrill(next, e, Date.now()))
                        setNotice(`„${e.drill.title}“ ist jetzt in „${next.title}“ (${nextText}).`)
                      }}
                      className="flex min-h-10 min-w-10 items-center justify-center rounded-md bg-emerald-600 text-lg font-bold text-white hover:bg-emerald-500 disabled:opacity-40"
                    >
                      +
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </section>
  )
}

/** Minutes per own tag of the drills. */
export function TagList({ tags }: { tags: TagMinutes[] }) {
  if (tags.length === 0) return null
  return (
    <section className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-4">
      <h3 className="font-semibold text-white">Schlagwörter</h3>
      <div className="flex flex-wrap gap-1.5">
        {tags.map((t) => (
          <span key={t.tag} className="rounded-full bg-slate-800 px-2.5 py-1 text-xs text-slate-200">
            {t.tag} <b className="tabular-nums">{t.minutes} min</b>
          </span>
        ))}
      </div>
    </section>
  )
}
