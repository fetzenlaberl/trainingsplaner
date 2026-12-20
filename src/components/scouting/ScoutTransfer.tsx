import { useState } from 'react'
import type { ScoutPlayer } from '../../scouting/scout'
import {
  CUSTOM_PREFIX,
  FIT_RATINGS,
  fitGrade,
  gradeText,
  loadCustomPrinciples,
  loadScenario,
  loadTransferWeights,
  MAX_CUSTOM_PRINCIPLES,
  PRINCIPLES,
  SCENARIOS,
  saveCustomPrinciples,
  saveScenario,
  saveTransferWeights,
  suggestedGrade,
  TRANSFER_CRITERIA,
  transferGrade,
  weightsOf,
  type FitRating,
  type OwnTransferWeights,
  type TransferKey,
} from '../../scouting/scoutTransfer'
import { buttonClass, inputClass, toggleButtonClass } from '../ui'

const box = 'flex flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-3'
const ratingColor: Record<FitRating, string> = { excellent: 'bg-emerald-600 text-white', good: 'bg-lime-600 text-white', potential: 'bg-sky-600 text-white', critical: 'bg-red-600 text-white' }
/** School grade colours: 1 best (blue) … 5 worst (red) */
const gradeColor = ['', 'bg-blue-600', 'bg-emerald-600', 'bg-yellow-600', 'bg-orange-600', 'bg-red-600']

/** "Trainer-Fit" (how the player suits the own game idea) and the weighted transfer grade. */
export function ScoutTransfer({ player, onChange }: { player: ScoutPlayer; onChange: (p: ScoutPlayer) => void }) {
  const [custom, setCustom] = useState<string[]>(loadCustomPrinciples)
  const [newPrinciple, setNewPrinciple] = useState('')
  const [scenario, setScenarioState] = useState(loadScenario)
  const [own, setOwn] = useState<OwnTransferWeights>(loadTransferWeights)
  const weights = weightsOf(scenario, own)
  const result = transferGrade(player, weights)
  const fit = player.fit ?? {}
  const fitAvg = fitGrade(player)
  const principles = [...PRINCIPLES, ...custom.map((c) => ({ key: `${CUSTOM_PREFIX}${c}`, name: c }))]
  // principles of other players that are not in this device's list
  const extra = Object.keys(fit).filter((k) => !principles.some((p) => p.key === k)).map((k) => ({ key: k, name: k.slice(CUSTOM_PREFIX.length) }))

  const setFit = (key: string, rating: FitRating | null) => {
    const next = { ...fit }
    if (rating) next[key] = rating
    else delete next[key]
    const p: ScoutPlayer = { ...player, fit: next, updatedAt: Date.now() }
    if (!Object.keys(next).length) delete p.fit
    onChange(p)
  }
  const setGrade = (key: TransferKey, grade: number | null) => {
    const next = { ...(player.transferGrades ?? {}) }
    if (grade) next[key] = grade
    else delete next[key]
    const p: ScoutPlayer = { ...player, transferGrades: next, updatedAt: Date.now() }
    if (!Object.keys(next).length) delete p.transferGrades
    onChange(p)
  }
  const setWeight = (key: TransferKey, value: number) => {
    const next = { ...own, [scenario]: { ...(own[scenario] ?? {}), [key]: Math.min(100, Math.max(0, Math.round(value) || 0)) } }
    setOwn(next)
    saveTransferWeights(next)
  }
  const addPrinciple = () => {
    const name = newPrinciple.trim().slice(0, 50)
    if (!name || custom.includes(name) || PRINCIPLES.some((p) => p.name.toLowerCase() === name.toLowerCase()) || custom.length >= MAX_CUSTOM_PRINCIPLES) return
    const next = [...custom, name]
    setCustom(next)
    saveCustomPrinciples(next)
    setNewPrinciple('')
  }

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <section aria-label="Trainer-Fit" className={box}>
        <div className="flex items-center gap-2">
          <h3 className="flex-1 text-sm font-semibold text-white">🎯 Trainer-Fit (eigene Spielidee)</h3>
          {fitAvg !== null && <span className="text-xs text-slate-400">Ø Schulnote {gradeText(fitAvg)}</span>}
        </div>
        <ul className="flex flex-col gap-1.5">
          {[...principles, ...extra].map((p) => (
            <li key={p.key} className="grid grid-cols-[1fr_auto] items-center gap-2">
              <span className="text-sm text-slate-300">{p.name}</span>
              <div role="radiogroup" aria-label={p.name} className="flex flex-wrap justify-end gap-1">
                {FIT_RATINGS.map((r) => (
                  <button
                    key={r.key}
                    type="button"
                    role="radio"
                    aria-checked={fit[p.key] === r.key}
                    onClick={() => setFit(p.key, fit[p.key] === r.key ? null : r.key)}
                    className={`min-h-8 rounded-md px-2 text-xs ${fit[p.key] === r.key ? ratingColor[r.key] : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
                  >
                    {r.name}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
        <p className="text-xs text-slate-500">Nichts gewählt heißt „Offen“ und zählt nie als schlecht. Nochmal antippen nimmt die Wahl zurück.</p>
        <div className="flex flex-wrap items-center gap-2">
          <input aria-label="Eigenes Spielprinzip" className={`${inputClass} h-9 min-w-40 flex-1`} placeholder="Eigenes Spielprinzip hinzufügen …" maxLength={50} value={newPrinciple} onChange={(e) => setNewPrinciple(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addPrinciple()} />
          <button type="button" className={buttonClass} disabled={!newPrinciple.trim() || custom.length >= MAX_CUSTOM_PRINCIPLES} onClick={addPrinciple}>
            + Prinzip
          </button>
        </div>
        {custom.length > 0 && (
          <div className="flex flex-wrap gap-1 text-xs text-slate-400">
            Eigene (nur auf diesem Gerät):
            {custom.map((c) => (
              <button
                key={c}
                type="button"
                className="rounded bg-slate-800 px-2 py-0.5 hover:bg-slate-700"
                title="Aus der Liste entfernen (die Bewertungen der Spieler bleiben gespeichert)"
                onClick={() => {
                  const next = custom.filter((x) => x !== c)
                  setCustom(next)
                  saveCustomPrinciples(next)
                }}
              >
                {c} ✕
              </button>
            ))}
          </div>
        )}
      </section>

      <section aria-label="Transfernote" className={box}>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="flex-1 text-sm font-semibold text-white">⚖ Transfernote</h3>
          <div role="radiogroup" aria-label="Sportliche Situation" className="flex flex-wrap gap-1">
            {SCENARIOS.map((s) => (
              <button
                key={s.key}
                type="button"
                role="radio"
                aria-checked={scenario === s.key}
                className={toggleButtonClass(scenario === s.key)}
                onClick={() => {
                  setScenarioState(s.key)
                  saveScenario(s.key)
                }}
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-[1fr_4.5rem_auto] items-center gap-x-2 gap-y-1.5 text-xs text-slate-400">
          <span>Kriterium</span>
          <span>Gewicht</span>
          <span>Schulnote 1 (sehr gut) bis 5</span>
          {TRANSFER_CRITERIA.map((c) => {
            const grade = player.transferGrades?.[c.key] ?? 0
            const hint = suggestedGrade(player, c.key)
            return (
              <div key={c.key} className="contents">
                <span className="text-sm text-slate-300" title={c.hint}>
                  {c.name}
                </span>
                <span className="flex items-center gap-1">
                  <input className={`${inputClass} h-8 w-14 text-right`} type="number" min={0} max={100} step={5} inputMode="numeric" aria-label={`Gewicht ${c.name}`} value={weights[c.key]} onChange={(e) => setWeight(c.key, Number(e.target.value))} />%
                </span>
                <span className="flex flex-wrap items-center gap-1" role="radiogroup" aria-label={`Note ${c.name}`}>
                  {[1, 2, 3, 4, 5].map((g) => (
                    <button
                      key={g}
                      type="button"
                      role="radio"
                      aria-checked={grade === g}
                      onClick={() => setGrade(c.key, grade === g ? null : g)}
                      className={`h-8 w-8 rounded-md text-sm font-semibold ${grade === g ? `${gradeColor[g]} text-white ring-2 ring-white/70` : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
                    >
                      {g}
                    </button>
                  ))}
                  {hint !== null && grade !== hint && (
                    <button type="button" className="rounded bg-slate-800 px-1.5 py-1 text-[11px] text-emerald-300 hover:bg-slate-700" title="Vorschlag aus den vorhandenen Daten übernehmen" onClick={() => setGrade(c.key, hint)}>
                      Vorschlag {hint}
                    </button>
                  )}
                  {grade === 0 && <span className="text-[11px] text-slate-500">offen</span>}
                </span>
              </div>
            )
          })}
        </div>
        <p role="status" className="text-sm text-slate-200">
          <strong>Transfernote {gradeText(result.grade)}</strong> · Datenabdeckung {result.coverage} % · Gewichtung {result.total} %
        </p>
        <p className="text-xs text-slate-500">
          Nur benotete Kriterien zählen, die übrigen Gewichte werden hochgerechnet; die Datenabdeckung zeigt, wie viel davon benotet ist. Eine gute Note bei wenig Abdeckung ist nicht automatisch besser als eine etwas schlechtere bei hoher Abdeckung. Hier gelten Schulnoten (1 = sehr gut), bei den Fähigkeiten dagegen 5 = sehr gut.
          {Object.keys(own[scenario] ?? {}).length > 0 && (
            <button
              type="button"
              className="ml-2 underline"
              onClick={() => {
                const next = { ...own }
                delete next[scenario]
                setOwn(next)
                saveTransferWeights(next)
              }}
            >
              ↺ Standardgewichte „{SCENARIOS.find((s) => s.key === scenario)!.name}“
            </button>
          )}
        </p>
      </section>
    </div>
  )
}
