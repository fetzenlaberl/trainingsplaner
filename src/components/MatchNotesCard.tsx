import { useState } from 'react'
import { aboutText, type LiveNote } from '../sessions/liveNotes'

/**
 * Notes in the live match: at half-time a list to talk from, after the final whistle with the
 * choice where they go (`onTake`).
 */
export function MatchNotesCard({ title, notes, onTake }: { title: string; notes: LiveNote[]; onTake?: (toReport: boolean, toProfiles: boolean) => void }) {
  const [toReport, setToReport] = useState(true)
  const [toProfiles, setToProfiles] = useState(true)
  const general = notes.some((n) => !n.about)
  const personal = notes.some((n) => n.about)
  const check = (label: string, on: boolean, set: (on: boolean) => void) => (
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input type="checkbox" className="h-5 w-5 shrink-0 accent-emerald-500" checked={on} onChange={(e) => set(e.target.checked)} />
      {label}
    </label>
  )
  return (
    <section aria-label={title} className="mx-auto mb-3 flex max-w-lg flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3">
      <h3 className="font-semibold">📝 {title}</h3>
      <ul className="flex flex-col gap-2">
        {notes.map((n) => (
          <li key={n.id}>
            <span className="text-xs text-slate-400">{n.block}</span>
            {n.about && <span className="text-sm font-semibold break-words text-emerald-300"> · 👤 {aboutText(n)}</span>}
            <p className="break-words whitespace-pre-wrap">{n.text}</p>
          </li>
        ))}
      </ul>
      {onTake && (
        <>
          {general && check('Allgemeine Notizen in den Spielbericht', toReport, setToReport)}
          {personal && check('Spieler-Notizen ins Profil (nicht in den Spielbericht)', toProfiles, setToProfiles)}
          <button
            type="button"
            className="min-h-12 rounded-xl bg-emerald-600 px-4 text-base font-bold hover:bg-emerald-500 disabled:opacity-40"
            disabled={!(general && toReport) && !(personal && toProfiles)}
            onClick={() => onTake(toReport, toProfiles)}
          >
            ✓ Notizen übernehmen
          </button>
          <p className="text-xs text-slate-400">Bis dahin liegen sie nur auf diesem Gerät.</p>
        </>
      )}
    </section>
  )
}
