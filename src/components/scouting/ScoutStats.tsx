import { createId } from '../../teams/match'
import type { ScoutPlayer } from '../../scouting/scout'
import { INFO_KINDS, type InfoKind } from '../../scouting/scoutRefs'
import {
  careerLines,
  createStatLine,
  derive,
  formCompare,
  MAX_STAT_LINES,
  seasonGoals,
  STAT_COMPETITIONS,
  STAT_FIELDS,
  STAT_SCOPES,
  sumValues,
  type ScoutStatLine,
  type StatCompetition,
  type StatKey,
  type StatScope,
} from '../../scouting/scoutStats'
import { buttonClass, dangerButtonClass, inputClass } from '../ui'

const num = (v: number | null | undefined, digits = 2) => (v === null || v === undefined ? '–' : String(Number(v.toFixed(digits))).replace('.', ','))

/** Bars: label, value; the highest bar fills the height. */
function Bars({ title, bars, unit }: { title: string; bars: { label: string; value: number }[]; unit?: string }) {
  const max = Math.max(...bars.map((b) => b.value), 0.0001)
  return (
    <figure className="flex flex-col gap-1">
      <figcaption className="text-xs font-semibold text-slate-300">{title}</figcaption>
      <div className="flex items-end gap-3" role="img" aria-label={`${title}: ${bars.map((b) => `${b.label} ${num(b.value)}`).join(', ')}`}>
        {bars.map((b) => (
          <div key={b.label} className="flex w-20 flex-col items-center gap-1">
            <span className="text-xs tabular-nums text-slate-200">{num(b.value)}{unit}</span>
            <div className="w-10 rounded-t bg-emerald-500" style={{ height: `${Math.max(4, (b.value / max) * 64)}px` }} />
            <span className="text-center text-[11px] leading-tight text-slate-400">{b.label}</span>
          </div>
        ))}
      </div>
    </figure>
  )
}

function Summary({ title, lines }: { title: string; lines: ScoutStatLine[] }) {
  const sum = sumValues(lines)
  const d = derive(sum)
  const items: [string, string][] = [
    ['Spiele', num(sum.games, 0)],
    ['Tore', num(sum.goals, 0)],
    ['Minuten', num(sum.minutes, 0)],
    ['Tore/Spiel', num(d.goalsPerGame)],
    ['Tore/90', num(d.goalsPer90)],
    ['Min./Tor', num(d.minutesPerGoal, 0)],
    ['Einsatzquote', d.appearanceRate === null ? '–' : `${d.appearanceRate} %`],
  ]
  return (
    <div className="flex flex-col gap-1 rounded-lg bg-slate-950/50 p-2">
      <p className="text-xs font-semibold text-slate-300">{title}</p>
      <dl className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {items.map(([k, v]) => (
          <div key={k}>
            <dt className="text-[11px] text-slate-500">{k}</dt>
            <dd className="tabular-nums text-white">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/** "📊 Statistik": career, seasons and the last games; only entered numbers count. */
export function ScoutStats({ player, onChange }: { player: ScoutPlayer; onChange: (p: ScoutPlayer) => void }) {
  const all = player.stats ?? []
  const setAll = (next: ScoutStatLine[]) => {
    const p: ScoutPlayer = { ...player, stats: next, updatedAt: Date.now() }
    if (!next.length) delete p.stats
    onChange(p)
  }
  const set = (l: ScoutStatLine, c: Partial<ScoutStatLine>) => setAll(all.map((x) => (x.id === l.id ? { ...x, ...c } : x)))
  const setValue = (l: ScoutStatLine, key: StatKey, text: string) => {
    const values = { ...l.values }
    const n = Number.parseInt(text, 10)
    if (text.trim() !== '' && Number.isInteger(n) && n >= 0 && n <= 100_000) values[key] = n
    else delete values[key]
    set(l, { values })
  }
  const add = (scope: StatScope) => setAll([...all, createStatLine(createId('st'), scope)])
  const form = formCompare(all)
  const seasons = seasonGoals(all)
  const career = careerLines(all)
  return (
    <section aria-label="Statistik" className="flex flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="flex-1 text-sm font-semibold text-white">📊 Statistik</h3>
        {STAT_SCOPES.map((s) => (
          <button key={s.key} type="button" className={buttonClass} disabled={all.length >= MAX_STAT_LINES} title={s.hint} onClick={() => add(s.key)}>
            + {s.name}
          </button>
        ))}
      </div>
      {all.length === 0 && <p className="text-sm text-slate-400">Noch keine Zahlen. Karriere, einzelne Saisons und die letzten Spiele getrennt nach Meisterschaft, Cup und Freundschaftsspielen eintragen; was unbekannt ist, einfach leer lassen.</p>}
      {all.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2">
          {career.length > 0 && <Summary title="Karriere – Pflichtspiele" lines={career} />}
        </div>
      )}
      {(form.length > 1 || seasons.length > 1) && (
        <div className="flex flex-wrap gap-6">
          {form.length > 1 && <Bars title="Formvergleich: Tore pro 90 Minuten" bars={form.map((f) => ({ label: f.label, value: f.goalsPer90 ?? 0 }))} />}
          {seasons.length > 1 && <Bars title="Tore je Saison (inkl. Testspiele)" bars={seasons.map((s) => ({ label: s.label, value: s.goals }))} />}
        </div>
      )}
      {STAT_SCOPES.map((scope) => {
        const lines = all.filter((l) => l.scope === scope.key)
        if (!lines.length) return null
        return (
          <div key={scope.key} className="flex flex-col gap-2">
            <p className="text-xs font-semibold text-slate-300">{scope.name}</p>
            {lines.map((l) => {
              const d = derive(l.values)
              return (
                <div key={l.id} className="flex flex-col gap-2 rounded-lg border border-slate-800 p-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <input aria-label="Bezeichnung" placeholder={scope.hint} maxLength={40} className={`${inputClass} h-10 w-44`} value={l.label} onChange={(e) => set(l, { label: e.target.value })} />
                    <select aria-label="Wettbewerb" className={`${inputClass} h-10 w-48`} value={l.competition} onChange={(e) => set(l, { competition: e.target.value as StatCompetition })}>
                      {STAT_COMPETITIONS.map((c) => (
                        <option key={c.key} value={c.key}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Quelle der Zahlen"
                      className={`${inputClass} h-10 w-40`}
                      value={l.kind ?? ''}
                      onChange={(e) => {
                        const next: ScoutStatLine = { ...l }
                        if (e.target.value) next.kind = e.target.value as InfoKind
                        else delete next.kind
                        setAll(all.map((x) => (x.id === l.id ? next : x)))
                      }}
                    >
                      <option value="">Quelle …</option>
                      {INFO_KINDS.map((k) => (
                        <option key={k.key} value={k.key}>
                          {k.key} – {k.name}
                        </option>
                      ))}
                    </select>
                    <span className="flex-1 text-right text-xs text-slate-400">
                      Tore/Spiel {num(d.goalsPerGame)} · Tore/90 {num(d.goalsPer90)} · Min./Tor {num(d.minutesPerGoal, 0)}
                    </span>
                    <button type="button" className={dangerButtonClass} aria-label="Zeile löschen" onClick={() => setAll(all.filter((x) => x.id !== l.id))}>
                      🗑
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                    {STAT_FIELDS.map((f) => (
                      <label key={f.key} className="flex flex-col gap-0.5 text-[11px] text-slate-400" title={f.name}>
                        {f.name}
                        <input className={`${inputClass} h-9`} type="number" min={0} inputMode="numeric" value={l.values[f.key] ?? ''} onChange={(e) => setValue(l, f.key, e.target.value)} />
                      </label>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        )
      })}
    </section>
  )
}
