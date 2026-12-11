import type { RunSummary } from '../sessions/liveTraining'
import type { TrainingSession } from '../sessions/session'
import type { LiveResult } from './LiveTraining'

interface Props {
  session: TrainingSession
  summary: RunSummary
  canRecord: boolean
  onBack: () => void
  onDone: (result?: LiveResult) => void
}

const diffText = (planned: number, actual: number | null) => {
  if (actual === null) return 'nicht gemacht'
  const d = actual - planned
  return d === 0 ? '±0' : d > 0 ? `+${d}` : `−${-d}`
}

/** After "Beenden": planned and actual minutes per block, then into the attendance. */
export function LiveSummary({ session, summary, canRecord, onBack, onDone }: Props) {
  const big = 'min-h-12 rounded-xl px-4 text-base font-semibold active:scale-95'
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

      {canRecord && (
        <button type="button" className={`${big} bg-emerald-600`} onClick={() => onDone({ minutes: summary.actualMin, toAttendance: true })}>
          Dauer übernehmen ({summary.actualMin} Min) → Anwesenheit
        </button>
      )}
      {canRecord && (
        <p className="-mt-2 text-xs text-slate-400">
          Trägt die Dauer als „tatsächlich“ in die Anwesenheit ein (zählt für die Belastung) und öffnet die Liste für Anwesenheit und Anstrengung.
        </p>
      )}
      <div className="flex gap-2">
        <button type="button" className={`${big} flex-1 bg-slate-800`} onClick={onBack}>
          ← Zurück zum Training
        </button>
        <button type="button" className={`${big} flex-1 bg-slate-700`} onClick={() => onDone()}>
          Fertig
        </button>
      </div>
    </div>
  )
}
