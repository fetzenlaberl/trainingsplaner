import { createId } from '../../teams/match'
import { dateText, type ScoutPlayer } from '../../scouting/scout'
import { createTrial, decisionName, MAX_TRIALS, sortedTrials, TRIAL_CRITERIA, TRIAL_DECISIONS, trialAverage, type ScoutTrial, type TrialDecision } from '../../scouting/scoutTrial'
import { downloadTrialPdf } from '../../scouting/scoutSheets'
import { buttonClass, dangerButtonClass, inputClass } from '../ui'
import { MarkBadge, MarkButtons } from './ScoutParts'

/** "Probetraining": protocol of every trial training (date, place, marks, feedback, decision) and the printable sheet. */
export function ScoutTrialSection({ player, today, onChange }: { player: ScoutPlayer; today: string; onChange: (p: ScoutPlayer) => void }) {
  const all = player.trials ?? []
  const list = sortedTrials(all)
  const setAll = (next: ScoutTrial[]) => {
    const p: ScoutPlayer = { ...player, trials: next, updatedAt: Date.now() }
    if (!next.length) delete p.trials
    onChange(p)
  }
  const set = (t: ScoutTrial, c: Partial<ScoutTrial>) => setAll(all.map((x) => (x.id === t.id ? { ...x, ...c } : x)))
  return (
    <section aria-label="Probetraining" className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="flex-1 text-sm font-semibold text-white">🏃 Probetraining ({all.length})</h3>
        <button type="button" className={buttonClass} onClick={() => void downloadTrialPdf(player, null, today)}>
          📄 Leeres Protokoll
        </button>
        <button type="button" className={buttonClass} disabled={all.length >= MAX_TRIALS} onClick={() => setAll([...all, createTrial(createId('st'), today)])}>
          + Probetraining
        </button>
      </div>
      {all.length === 0 && <p className="text-sm text-slate-400">Noch kein Probetraining. Datum, Eindruck, Noten, Rückmeldung der Mannschaft und die Entscheidung festhalten – das leere Protokoll lässt sich auch ausdrucken.</p>}
      <ul className="flex flex-col gap-2">
        {list.map((t) => (
          <li key={t.id} className="flex flex-col gap-2 rounded-lg border border-slate-800 p-2">
            <div className="flex flex-wrap items-center gap-2">
              <input type="date" aria-label="Datum" className={`${inputClass} h-10 w-40`} value={t.date} onChange={(e) => e.target.value && set(t, { date: e.target.value })} />
              <input aria-label="Ort" placeholder="Ort / Platz" maxLength={120} className={`${inputClass} h-10 min-w-40 flex-1`} value={t.place} onChange={(e) => set(t, { place: e.target.value })} />
              <input aria-label="Geleitet von" placeholder="Beobachtet von" maxLength={80} className={`${inputClass} h-10 w-44`} value={t.watcher} onChange={(e) => set(t, { watcher: e.target.value })} />
              <input
                type="number"
                min={0}
                max={300}
                aria-label="Minuten"
                placeholder="Min."
                className={`${inputClass} h-10 w-20`}
                value={t.minutes ?? ''}
                onChange={(e) => set(t, { minutes: e.target.value === '' ? null : Math.max(0, Math.min(300, Math.round(Number(e.target.value)))) })}
              />
              <MarkBadge value={trialAverage(t)} title="Durchschnitt der Noten" />
            </div>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {TRIAL_CRITERIA.map((c) => (
                <div key={c.key} className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-300">{c.name}</span>
                  <MarkButtons
                    value={t.marks[c.key] ?? 0}
                    label={c.name}
                    onChange={(m) => {
                      const marks = { ...t.marks }
                      if (m) marks[c.key] = m
                      else delete marks[c.key]
                      set(t, { marks })
                    }}
                  />
                </div>
              ))}
            </div>
            <textarea aria-label="Eindruck" placeholder="Eindruck: was ist aufgefallen?" maxLength={4000} className={`${inputClass} min-h-16 py-2 text-sm`} value={t.notes} onChange={(e) => set(t, { notes: e.target.value })} />
            <textarea aria-label="Rückmeldung" placeholder="Rückmeldung von Mitspielern und Trainern" maxLength={2000} className={`${inputClass} min-h-12 py-2 text-sm`} value={t.feedback} onChange={(e) => set(t, { feedback: e.target.value })} />
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1 text-xs text-slate-400">
                Entscheidung
                <select className={`${inputClass} h-10`} value={t.decision} onChange={(e) => set(t, { decision: e.target.value as TrialDecision })}>
                  {TRIAL_DECISIONS.map((d) => (
                    <option key={d.key} value={d.key}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </label>
              <span className="text-xs text-slate-500">
                {dateText(t.date)} · {decisionName(t.decision)}
              </span>
              <button type="button" className={`${buttonClass} ml-auto`} onClick={() => void downloadTrialPdf(player, t, today)}>
                📄 Protokoll
              </button>
              <button type="button" className={dangerButtonClass} onClick={() => setAll(all.filter((x) => x.id !== t.id))}>
                Löschen
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
