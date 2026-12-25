import { useState } from 'react'
import { withFeedback, type LibraryEntry } from '../library/library'
import { putEntries } from '../library/libraryDb'
import { createJournalEntry } from '../journal/journal'
import { putJournalEntry } from '../journal/journalDb'
import { aboutText, notesForJournal, notesToProfiles, noteTime, type LiveNote } from '../sessions/liveNotes'
import type { RunSummary } from '../sessions/liveTraining'
import type { TrainingSession } from '../sessions/session'
import { todayIso } from '../store/drillHelpers'
import { dateText } from '../teams/match'
import { listTeams, putTeams } from '../teams/teamDb'
import type { LiveResult } from './LiveTraining'

const clock = () => Date.now()

interface Feedback {
  rating: number | null
  note: string
}

interface Props {
  session: TrainingSession
  summary: RunSummary
  entries: LibraryEntry[]
  canRecord: boolean
  /** Written during the training */
  notes: LiveNote[]
  /** Notes were put away; `left` stay on this device */
  onNotesStored: (left: LiveNote[]) => void
  onBack: () => void
  onDone: (result?: LiveResult) => void
}

const diffText = (planned: number, actual: number | null) => {
  if (actual === null) return 'nicht gemacht'
  const d = actual - planned
  return d === 0 ? '±0' : d > 0 ? `+${d}` : `−${-d}`
}

/** After "Beenden": planned and actual minutes per block, then into the attendance. */
export function LiveSummary({ session, summary, entries, canRecord, notes, onNotesStored, onBack, onDone }: Props) {
  const big = 'min-h-12 rounded-xl px-4 text-base font-semibold active:scale-95'
  const [feedback, setFeedback] = useState<Record<string, Feedback>>({})
  const [saving, setSaving] = useState(false)
  const [toJournal, setToJournal] = useState(true)
  const [toProfiles, setToProfiles] = useState(true)
  const general = notes.filter((n) => !n.about)
  const personal = notes.filter((n) => n.about)
  // Each library drill of the session once, in the order of the blocks.
  const drills = [...new Set(session.blocks.flatMap((b) => (b.drillId ? [b.drillId] : [])))].flatMap((id) => entries.filter((e) => e.id === id))
  const change = (id: string, part: Partial<Feedback>) => setFeedback((f) => ({ ...f, [id]: { ...(f[id] ?? { rating: null, note: '' }), ...part } }))

  /** Writes stars and experience into the library, the notes into journal and profiles, then closes. */
  function finish(result?: LiveResult) {
    const label = dateText(session.date || todayIso())
    const now = clock()
    const changed = drills.flatMap((e) => {
      const f = feedback[e.id]
      const next = f ? withFeedback(e, f.rating, f.note, label, now) : e
      return next === e ? [] : [next]
    })
    const journal = toJournal && general.length > 0
    const profiles = toProfiles && personal.length > 0
    if (changed.length === 0 && !journal && !profiles) return onDone(result)
    setSaving(true)
    const store = async () => {
      if (changed.length > 0) await putEntries(changed)
      // Each part is taken off the device once it is stored, so trying again adds nothing twice.
      let left = notes
      if (journal) {
        await putJournalEntry(createJournalEntry(now, notesForJournal(general, session, todayIso())))
        left = personal
        onNotesStored(left)
      }
      if (profiles) {
        const { changed: teams, missed } = notesToProfiles(await listTeams(), personal, session.date || todayIso(), now)
        await putTeams(teams)
        onNotesStored(left.filter((n) => !n.about || missed.includes(n)))
        if (missed.length > 0) window.alert(`Nicht alle Notizen kamen ins Profil: ${missed.map(aboutText).join(', ')} – der Spieler ist nicht mehr im Kader oder sein Profil ist voll. Diese Notizen bleiben auf diesem Gerät bei diesem Training.`)
      }
    }
    store().then(
      () => onDone(result),
      (err) => {
        console.error(err)
        setSaving(false)
        window.alert(journal || profiles ? 'Bewertung oder Notizen konnten nicht gespeichert werden. Bitte noch einmal versuchen.' : 'Die Bewertung konnte nicht gespeichert werden.')
      },
    )
  }
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4 p-4">
      <div>
        <div className="text-sm text-slate-400">{session.title}</div>
        <h2 className="text-2xl font-semibold">Training beendet</h2>
      </div>
      <table className="w-full text-sm">
        <thead className="text-left text-slate-400">
          <tr>
            <th className="py-1 font-normal">Block</th>
            <th className="py-1 text-right font-normal">geplant</th>
            <th className="py-1 text-right font-normal">tatsächlich</th>
            <th className="py-1 text-right font-normal" />
          </tr>
        </thead>
        <tbody>
          {summary.rows.map((r, i) => (
            <tr key={i} className="border-t border-slate-800">
              <td className="py-2 pr-2">{r.title}</td>
              <td className="py-2 text-right tabular-nums">{r.plannedMin} Min</td>
              <td className="py-2 text-right tabular-nums">{r.actualMin === null ? '–' : `${r.actualMin} Min`}</td>
              <td className={`py-2 pl-2 text-right tabular-nums ${r.actualMin === null ? 'text-slate-500' : r.actualMin > r.plannedMin ? 'text-amber-300' : 'text-slate-400'}`}>
                {diffText(r.plannedMin, r.actualMin)}
              </td>
            </tr>
          ))}
          <tr className="border-t-2 border-slate-600 font-semibold">
            <td className="py-2">Gesamt</td>
            <td className="py-2 text-right tabular-nums">{summary.plannedMin} Min</td>
            <td className="py-2 text-right tabular-nums">{summary.actualMin} Min</td>
            <td className="py-2 pl-2 text-right tabular-nums">{diffText(summary.plannedMin, summary.actualMin)}</td>
          </tr>
        </tbody>
      </table>

      {notes.length > 0 && (
        <section className="flex flex-col gap-2 rounded-xl bg-slate-900 p-3">
          <h3 className="font-semibold">📝 Notizen ({notes.length})</h3>
          <ul className="flex flex-col gap-1.5 text-sm">
            {notes.map((n) => (
              <li key={n.id}>
                <span className="text-xs text-slate-400">
                  {noteTime(n.at)} · {n.block}
                </span>
                {n.about && <div className="font-semibold break-words text-emerald-300">👤 {aboutText(n)}</div>}
                <p className="break-words whitespace-pre-wrap">{n.text}</p>
              </li>
            ))}
          </ul>
          {general.length > 0 && (
            <label className="flex min-h-11 items-center gap-2">
              <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={toJournal} onChange={(e) => setToJournal(e.target.checked)} />
              {personal.length > 0 ? 'Allgemeine Notizen ins Journal' : 'Als Eintrag ins Journal'}
            </label>
          )}
          {personal.length > 0 && (
            <label className="flex min-h-11 items-center gap-2">
              <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={toProfiles} onChange={(e) => setToProfiles(e.target.checked)} />
              Spieler-Notizen ins Profil (nicht ins Journal)
            </label>
          )}
          {((!toJournal && general.length > 0) || (!toProfiles && personal.length > 0)) && <p className="text-xs text-slate-400">Ohne Haken bleiben sie nur auf diesem Gerät und sind wieder da, wenn du dieses Training noch einmal startest.</p>}
        </section>
      )}

      {drills.length > 0 && (
        <section className="flex flex-col gap-3 rounded-xl bg-slate-900 p-3">
          <div>
            <h3 className="font-semibold">Wie lief&apos;s?</h3>
            <p className="text-xs text-slate-400">Freiwillig – landet bei der Übung in der Bibliothek (Bewertung und „Erfahrungen“ mit Datum).</p>
          </div>
          {drills.map((e) => {
            const f = feedback[e.id]
            const stars = f?.rating ?? e.rating ?? 0
            return (
              <div key={e.id} className="flex flex-col gap-1.5 border-t border-slate-800 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">{e.drill.title || 'Übung ohne Titel'}</span>
                  <span className="flex" role="group" aria-label={`Sterne für ${e.drill.title}`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        className={`h-11 w-10 text-2xl ${n <= stars ? (f?.rating ? 'text-amber-400' : 'text-amber-400/50') : 'text-slate-600'}`}
                        aria-label={`${n} Sterne`}
                        aria-pressed={f?.rating === n}
                        onClick={() => change(e.id, { rating: f?.rating === n ? null : n })}
                      >
                        ★
                      </button>
                    ))}
                  </span>
                </div>
                <input
                  className="min-h-11 rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm"
                  placeholder="Erfahrung, z. B. Feld zu eng, nächstes Mal größer"
                  maxLength={300}
                  value={f?.note ?? ''}
                  onChange={(ev) => change(e.id, { note: ev.target.value })}
                />
              </div>
            )
          })}
        </section>
      )}

      {canRecord && (
        <button type="button" className={`${big} bg-emerald-600`} disabled={saving} onClick={() => finish({ minutes: summary.actualMin, toAttendance: true })}>
          Dauer übernehmen ({summary.actualMin} Min) → Anwesenheit
        </button>
      )}
      {canRecord && (
        <p className="-mt-2 text-xs text-slate-400">
          Trägt die Dauer als „tatsächlich“ in die Anwesenheit ein (zählt für die Belastung) und öffnet die Liste für Anwesenheit und Anstrengung – dort mit „⚡ Schnell bewerten“ gleich die Noten 0–5 und den 🏆 Man of the Match vergeben.
        </p>
      )}
      <div className="flex gap-2">
        <button type="button" className={`${big} flex-1 bg-slate-800`} onClick={onBack}>
          ← Zurück zum Training
        </button>
        <button type="button" className={`${big} flex-1 bg-slate-700`} disabled={saving} onClick={() => finish()}>
          Fertig
        </button>
      </div>
    </div>
  )
}
