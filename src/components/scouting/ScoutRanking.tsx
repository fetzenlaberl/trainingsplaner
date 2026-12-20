import { useState } from 'react'
import { ageText, dateText, positionList, STATUSES, type ScoutPlayer } from '../../scouting/scout'
import { followUpDue, OUTCOMES, pipelineProgress } from '../../scouting/scoutDeal'
import { gradeText, loadScenario, loadTransferWeights, saveScenario, SCENARIOS, transferRanking, weightsOf } from '../../scouting/scoutTransfer'
import { toggleButtonClass } from '../ui'

/** "Rangliste": all open players by transfer grade (best first), with data coverage, step and follow-up. */
export function ScoutRanking({ players, today, onOpen }: { players: ScoutPlayer[]; today: string; onOpen: (id: string) => void }) {
  const [scenario, setScenario] = useState(loadScenario)
  const [all, setAll] = useState(false)
  const weights = weightsOf(scenario, loadTransferWeights())
  const open = players.filter((p) => all || (p.status !== 'signed' && p.status !== 'dropped'))
  const rows = transferRanking(open, weights)
  return (
    <section aria-label="Transfer-Rangliste" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex-1 text-lg font-semibold text-white">🏁 Transfer-Rangliste</h2>
        <div role="radiogroup" aria-label="Sportliche Situation" className="flex flex-wrap gap-1">
          {SCENARIOS.map((s) => (
            <button
              key={s.key}
              type="button"
              role="radio"
              aria-checked={scenario === s.key}
              className={toggleButtonClass(scenario === s.key)}
              onClick={() => {
                setScenario(s.key)
                saveScenario(s.key)
              }}
            >
              {s.name}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-1 text-sm text-slate-300">
          <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> auch Zugesagte und Abgehakte
        </label>
      </div>
      <p className="text-sm text-slate-400">Die Transfernote (Schulnote, 1 = sehr gut) kommt aus den Kriterien im Spieler; ohne Noten steht „–“. Bei gleicher Note steht die höhere Datenabdeckung vorn. Die Gewichte der gewählten Situation stellt man im Spieler unter „Transfernote“ ein.</p>
      {rows.length === 0 && <p className="text-sm text-slate-400">Keine Spieler.</p>}
      {rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="text-xs text-slate-400">
              <tr>
                <th className="p-1">#</th>
                <th className="p-1">Spieler</th>
                <th className="p-1">Transfernote</th>
                <th className="p-1">Abdeckung</th>
                <th className="p-1">Prio</th>
                <th className="p-1">Stand</th>
                <th className="p-1">Wiedervorlage</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ player: p, result }, i) => {
                const prog = pipelineProgress(p.pipeline)
                const status = STATUSES.find((s) => s.key === p.status)!
                const outcome = OUTCOMES.find((o) => o.key === p.pipeline?.outcome)
                const due = followUpDue(p.pipeline, today)
                return (
                  <tr key={p.id} className="border-t border-slate-800 hover:bg-slate-800/60">
                    <td className="p-1 tabular-nums text-slate-500">{result.grade === null ? '' : i + 1}</td>
                    <td className="p-1">
                      <button type="button" className="text-left text-slate-100 underline-offset-2 hover:underline" onClick={() => onOpen(p.id)}>
                        {p.name || 'Ohne Namen'}
                      </button>
                      <span className="block text-xs text-slate-400">{[positionList(p.positions).split(',')[0], ageText(p.born, today), p.club].filter(Boolean).join(' · ')}</span>
                    </td>
                    <td className="p-1 font-semibold tabular-nums text-white">{gradeText(result.grade)}</td>
                    <td className="p-1 tabular-nums text-slate-300">{result.grade === null ? '–' : `${result.coverage} %`}</td>
                    <td className="p-1 text-slate-300">{p.priority}</td>
                    <td className="p-1 text-xs text-slate-300">
                      {status.icon} {status.name}
                      <span className="block text-slate-500">
                        Schritt {prog.done}/{prog.total}
                        {outcome ? ` · ${outcome.name}` : ''}
                      </span>
                    </td>
                    <td className={`p-1 text-xs ${due ? 'text-amber-300' : 'text-slate-400'}`}>{p.pipeline?.followUp ? `${due ? '⏰ ' : ''}${dateText(p.pipeline.followUp.date)} ${p.pipeline.followUp.note}` : ''}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
