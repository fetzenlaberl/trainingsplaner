import { createId } from '../../teams/match'
import { dateText, MAX_VISITS, type ScoutPlayer, type ScoutVisit } from '../../scouting/scout'
import { visitToReport } from '../../scouting/scoutVisits'
import { buttonClass, dangerButtonClass, inputClass } from '../ui'

/** "📅 Sichtung geplant": where and when the player can be seen next; afterwards it becomes a report. */
export function ScoutVisits({ player, today, onChange }: { player: ScoutPlayer; today: string; onChange: (p: ScoutPlayer) => void }) {
  const visits = [...(player.visits ?? [])].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
  const setVisits = (list: ScoutVisit[]) => {
    const next: ScoutPlayer = { ...player, visits: list, updatedAt: Date.now() }
    if (!list.length) delete next.visits
    onChange(next)
  }
  const set = (v: ScoutVisit, c: Partial<ScoutVisit>) => setVisits((player.visits ?? []).map((x) => (x.id === v.id ? { ...x, ...c } : x)))
  return (
    <section aria-label="Sichtung geplant" className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3">
      <div className="flex items-center gap-2">
        <h3 className="flex-1 text-sm font-semibold text-white">📅 Sichtung geplant</h3>
        <button
          type="button"
          className={buttonClass}
          disabled={visits.length >= MAX_VISITS}
          onClick={() => setVisits([...(player.visits ?? []), { id: createId('sv'), date: today, time: '', match: '', place: '', notes: '' }])}
        >
          + Termin
        </button>
      </div>
      {visits.length === 0 && <p className="text-sm text-slate-400">Kein Termin geplant. Alle Termine stehen im Reiter „Termine“ (auch als Kalender-Datei).</p>}
      <ul className="flex flex-col gap-2">
        {visits.map((v) => {
          const past = v.date < today
          return (
            <li key={v.id} className={`flex flex-col gap-2 rounded-lg border p-2 ${past ? 'border-amber-700/60' : 'border-slate-800'}`}>
              <div className="flex flex-wrap items-center gap-2">
                <input type="date" aria-label="Datum" className={`${inputClass} h-10 w-40`} value={v.date} onChange={(e) => e.target.value && set(v, { date: e.target.value })} />
                <input type="time" aria-label="Uhrzeit" className={`${inputClass} h-10 w-28`} value={v.time} onChange={(e) => set(v, { time: e.target.value })} />
                <input aria-label="Spiel / Anlass" placeholder="Spiel / Anlass" maxLength={120} className={`${inputClass} h-10 min-w-40 flex-1`} value={v.match} onChange={(e) => set(v, { match: e.target.value })} />
                <input aria-label="Ort" placeholder="Ort / Platz" maxLength={120} className={`${inputClass} h-10 min-w-32 flex-1`} value={v.place} onChange={(e) => set(v, { place: e.target.value })} />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input aria-label="Worauf achten" placeholder="Worauf achten? (optional)" maxLength={1000} className={`${inputClass} h-10 min-w-40 flex-1`} value={v.notes} onChange={(e) => set(v, { notes: e.target.value })} />
                {past && <span className="text-xs text-amber-300">vorbei ({dateText(v.date)})</span>}
                <button
                  type="button"
                  className={buttonClass}
                  title="Aus dem Termin einen Sichtungsbericht machen (Datum und Spiel werden übernommen)"
                  onClick={() => {
                    const r = visitToReport(player, v.id, createId('sr'), Date.now())
                    if (r) onChange(r.player)
                  }}
                >
                  📝 Bericht
                </button>
                <button type="button" className={dangerButtonClass} aria-label="Termin löschen" onClick={() => setVisits((player.visits ?? []).filter((x) => x.id !== v.id))}>
                  🗑
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
