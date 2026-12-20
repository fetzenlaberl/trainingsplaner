import type { ReactNode } from 'react'
import { dateText, type ScoutPlayer } from '../../scouting/scout'
import {
  DEFAULT_GAMES,
  DEFAULT_MONTHS,
  DEFAULT_WEEKS,
  dealCosts,
  ELIGIBILITY,
  euro,
  followUpDue,
  OUTCOMES,
  PIPELINE,
  pipelineProgress,
  TRIAL_STATES,
  type Eligibility,
  type PipelineOutcome,
  type PipelineStep,
  type ScoutDeal as Deal,
  type ScoutPipeline,
  type Tri,
  type TrialState,
} from '../../scouting/scoutDeal'
import { inputClass, toggleButtonClass } from '../ui'

const box = 'flex flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-3'
const field = 'flex flex-col gap-1 text-xs text-slate-400'

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T | undefined; options: { key: T; name: string }[]; onChange: (v: T | undefined) => void }) {
  return (
    <div className={field} role="radiogroup" aria-label={label}>
      {label}
      <div className="flex flex-wrap gap-1">
        {options.map((o) => (
          <button key={o.key} type="button" role="radio" aria-checked={value === o.key} className={toggleButtonClass(value === o.key)} onClick={() => onChange(value === o.key ? undefined : o.key)}>
            {o.name}
          </button>
        ))}
      </div>
    </div>
  )
}

const YES_NO: { key: Tri; name: string }[] = [
  { key: 'yes', name: 'Ja' },
  { key: 'no', name: 'Nein' },
]

function Num({ label, value, onChange, suffix, max, placeholder }: { label: ReactNode; value: number | undefined; onChange: (v: number | undefined) => void; suffix?: string; max: number; placeholder?: string }) {
  return (
    <label className={field}>
      {label}
      <span className="flex items-center gap-1">
        <input
          className={`${inputClass} h-9 w-full`}
          type="number"
          min={0}
          max={max}
          inputMode="numeric"
          placeholder={placeholder ?? 'offen'}
          value={value ?? ''}
          onChange={(e) => {
            const n = Number.parseInt(e.target.value, 10)
            onChange(e.target.value.trim() !== '' && Number.isInteger(n) && n >= 0 && n <= max ? n : undefined)
          }}
        />
        {suffix}
      </span>
    </label>
  )
}

/** "Transfer": practical conditions, cost calculation, pipeline and follow-up. */
export function ScoutDeal({ player, today, onChange }: { player: ScoutPlayer; today: string; onChange: (p: ScoutPlayer) => void }) {
  const deal = player.deal ?? {}
  const set = <K extends keyof Deal>(key: K, value: Deal[K] | undefined) => {
    const next: Deal = { ...deal }
    if (value === undefined || value === '' || value === false) delete next[key]
    else next[key] = value as Deal[K]
    const p: ScoutPlayer = { ...player, deal: next, updatedAt: Date.now() }
    if (!Object.keys(next).length) delete p.deal
    onChange(p)
  }
  const pipe = player.pipeline ?? {}
  const setPipe = (c: Partial<ScoutPipeline>) => {
    const next: ScoutPipeline = { ...pipe, ...c }
    for (const k of Object.keys(next) as (keyof ScoutPipeline)[]) if (next[k] === undefined) delete next[k]
    if (next.steps && !Object.keys(next.steps).length) delete next.steps
    const p: ScoutPlayer = { ...player, pipeline: next, updatedAt: Date.now() }
    if (!Object.keys(next).length) delete p.pipeline
    onChange(p)
  }
  const toggleStep = (key: PipelineStep) => {
    const steps = { ...(pipe.steps ?? {}) }
    if (key in steps) delete steps[key]
    else steps[key] = today
    setPipe({ steps })
  }
  const costs = dealCosts(player.deal)
  const progress = pipelineProgress(player.pipeline)
  const due = followUpDue(player.pipeline, today)

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <section aria-label="Transferstatus" className={box}>
        <div className="flex items-center gap-2">
          <h3 className="flex-1 text-sm font-semibold text-white">🧭 Transferstatus</h3>
          <span className="text-xs text-slate-400">
            {progress.done} von {progress.total}
            {progress.next ? ` · weiter: ${progress.next.name}` : ' · abgeschlossen'}
          </span>
        </div>
        <ol className="flex flex-col gap-1">
          {PIPELINE.map((s, i) => {
            const date = pipe.steps?.[s.key]
            const done = date !== undefined
            return (
              <li key={s.key} className="flex items-center gap-2 text-sm">
                <button type="button" role="checkbox" aria-checked={done} aria-label={`${s.name} erledigt`} className={`h-7 w-7 rounded-md text-sm ${done ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`} onClick={() => toggleStep(s.key)}>
                  {done ? '✓' : i + 1}
                </button>
                <span className={`flex-1 ${done ? 'text-slate-200' : 'text-slate-400'}`}>
                  {i + 1}. {s.name}
                </span>
                {done ? (
                  <input type="date" aria-label={`Datum ${s.name}`} className={`${inputClass} h-8 w-36 text-xs`} value={date} onChange={(e) => setPipe({ steps: { ...pipe.steps, [s.key]: e.target.value } })} />
                ) : (
                  <span className="text-xs text-slate-500">offen</span>
                )}
              </li>
            )
          })}
        </ol>
        <Choice<PipelineOutcome> label="Ausgang (wenn es nicht weitergeht)" value={pipe.outcome} options={OUTCOMES} onChange={(outcome) => setPipe({ outcome })} />
        <div className={field}>
          Wiedervorlage
          <div className="flex flex-wrap items-center gap-2">
            <input type="date" aria-label="Wiedervorlage am" className={`${inputClass} h-9 w-40`} value={pipe.followUp?.date ?? ''} onChange={(e) => setPipe({ followUp: e.target.value ? { date: e.target.value, note: pipe.followUp?.note ?? '' } : undefined })} />
            <input aria-label="Wiedervorlage Aufgabe" className={`${inputClass} h-9 min-w-40 flex-1`} placeholder="Was ist zu tun? (z. B. Trainer anrufen)" maxLength={300} disabled={!pipe.followUp} value={pipe.followUp?.note ?? ''} onChange={(e) => pipe.followUp && setPipe({ followUp: { ...pipe.followUp, note: e.target.value } })} />
          </div>
          {due && <span className="text-amber-300">⏰ fällig seit {dateText(pipe.followUp!.date)}</span>}
        </div>
      </section>

      <section aria-label="Transferdaten" className={box}>
        <h3 className="text-sm font-semibold text-white">📋 Transferdaten und Machbarkeit</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className={field}>
            Transferperiode
            <input className={`${inputClass} h-9`} placeholder="z. B. FJ 2027" maxLength={40} value={deal.period ?? ''} onChange={(e) => set('period', e.target.value)} />
          </label>
          <label className={field}>
            Vertragsdauer
            <input className={`${inputClass} h-9`} placeholder="offen" maxLength={60} value={deal.contractLength ?? ''} onChange={(e) => set('contractLength', e.target.value)} />
          </label>
          <Num label="Trainings pro Woche" value={deal.trainingsPerWeek} max={14} onChange={(v) => set('trainingsPerWeek', v)} />
          <label className="flex items-center gap-2 pt-5 text-xs text-slate-300">
            <input type="checkbox" checked={!!deal.trainingsMin} onChange={(e) => set('trainingsMin', e.target.checked)} /> mindestens (Mind. 1×)
          </label>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <Choice<Tri> label="Individuelles Training" value={deal.individualTraining} options={YES_NO} onChange={(v) => set('individualTraining', v)} />
          <Choice<Tri> label="Wintervorbereitung" value={deal.winterPrep} options={YES_NO} onChange={(v) => set('winterPrep', v)} />
          <Choice<Tri> label="Wechselbereitschaft" value={deal.willingToMove} options={YES_NO} onChange={(v) => set('willingToMove', v)} />
          <Choice<Tri> label="Sofort verfügbar" value={deal.availableNow} options={YES_NO} onChange={(v) => set('availableNow', v)} />
          <Choice<Eligibility> label="Spielberechtigung" value={deal.eligibility} options={ELIGIBILITY} onChange={(v) => set('eligibility', v)} />
          <Choice<TrialState> label="Probetraining" value={deal.trial} options={TRIAL_STATES} onChange={(v) => set('trial', v)} />
        </div>
        {deal.trial && (
          <label className={field}>
            Termin des Probetrainings
            <input type="date" className={`${inputClass} h-9 w-40`} value={deal.trialDate ?? ''} onChange={(e) => set('trialDate', e.target.value)} />
          </label>
        )}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Num label="Ablöse (einmalig)" value={deal.fee} max={10_000_000} suffix="€" onChange={(v) => set('fee', v)} />
          <Num label="Gehalt pro Monat" value={deal.salary} max={10_000_000} suffix="€" onChange={(v) => set('salary', v)} />
          <Num label="Punkteprämie" value={deal.pointsBonus} max={10_000_000} suffix="€" onChange={(v) => set('pointsBonus', v)} />
          <Num label="Fahrtkosten je Fahrt" value={deal.travel} max={10_000_000} suffix="€" onChange={(v) => set('travel', v)} />
        </div>
        <div className="rounded-lg bg-slate-950/50 p-2">
          <p className="mb-1 text-xs font-semibold text-slate-300">Kostenrechnung (aus den bekannten Beträgen)</p>
          <div className="grid grid-cols-3 gap-2">
            <Num label="Monate je Halbserie" value={deal.months} max={12} placeholder={String(DEFAULT_MONTHS)} onChange={(v) => set('months', v)} />
            <Num label="Wochen je Halbserie" value={deal.weeks} max={52} placeholder={String(DEFAULT_WEEKS)} onChange={(v) => set('weeks', v)} />
            <Num label="Geplante Einsätze" value={deal.plannedGames} max={60} placeholder={String(DEFAULT_GAMES)} onChange={(v) => set('plannedGames', v)} />
            <Num label="Erwartete Punkte (Prämie)" value={deal.plannedPoints} max={200} onChange={(v) => set('plannedPoints', v)} />
            <Num label="Tatsächlich gespielt" value={deal.playedGames} max={60} onChange={(v) => set('playedGames', v)} />
          </div>
          <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {(
              [
                ['Pro Halbserie', costs.halfSeason],
                ['Pro Saison', costs.season],
                ['Pro geplantem Einsatz', costs.perPlannedGame],
                ['Pro absolviertem Spiel', costs.perPlayedGame],
              ] as const
            ).map(([k, v]) => (
              <div key={k}>
                <dt className="text-[11px] text-slate-500">{k}</dt>
                <dd className="tabular-nums text-white">{euro(v)}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-1 text-xs text-slate-500">Halbserie = Ablöse + Gehalt × Monate + Fahrtkosten × Fahrten ({costs.trips}) + Prämie × erwartete Punkte; die Saison zählt die Ablöse nur einmal. Offene Beträge zählen als 0 €. Die Entfernung bewertet die Transfernote nicht.</p>
        </div>
      </section>
    </div>
  )
}
