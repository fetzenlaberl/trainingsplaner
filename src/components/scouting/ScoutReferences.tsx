import { createId } from '../../teams/match'
import { AREAS, dateText, type ScoutPlayer } from '../../scouting/scout'
import { INFO_KINDS, MAX_REFERENCES, createReference, referenceConflicts, sortedReferences, type InfoKind, type ScoutReference } from '../../scouting/scoutRefs'
import { buttonClass, dangerButtonClass, inputClass } from '../ui'
import { MarkButtons } from './ScoutParts'

const CRITERIA = AREAS.flatMap((a) => a.criteria.map((c) => ({ ...c, area: a.name })))
const criterionName = (key: string) => CRITERIA.find((c) => c.key === key)?.name ?? key

/** "Referenzen": any number of statements about the player, each with source, period, original
 *  wording, the abilities concerned and how reliable it is; contradictions are pointed out. */
export function ScoutReferences({ player, today, onChange }: { player: ScoutPlayer; today: string; onChange: (p: ScoutPlayer) => void }) {
  const all = player.references ?? []
  const list = sortedReferences(all)
  const conflicts = referenceConflicts(all)
  const setAll = (next: ScoutReference[]) => {
    const p: ScoutPlayer = { ...player, references: next, updatedAt: Date.now() }
    if (!next.length) delete p.references
    onChange(p)
  }
  const set = (r: ScoutReference, c: Partial<ScoutReference>) => setAll(all.map((x) => (x.id === r.id ? { ...x, ...c } : x)))
  return (
    <section aria-label="Referenzen" className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3">
      <div className="flex items-center gap-2">
        <h3 className="flex-1 text-sm font-semibold text-white">🗣 Referenzen ({all.length})</h3>
        <button type="button" className={buttonClass} disabled={all.length >= MAX_REFERENCES} onClick={() => setAll([...all, createReference(createId('sf'), today)])}>
          + Referenz
        </button>
      </div>
      {all.length === 0 && <p className="text-sm text-slate-400">Noch keine Referenz. Jede Rückmeldung (Trainer, Sektionsleiter, Bekannte …) mit Quelle und Wortlaut festhalten, auch wenn sie sich widerspricht.</p>}
      {conflicts.length > 0 && (
        <p className="rounded-lg border border-amber-700/60 bg-amber-950/40 p-2 text-sm text-amber-200">
          ⚠ Widersprüchliche Einschätzung: {conflicts.map((c) => `${criterionName(c.criterion)} (${c.low} bis ${c.high})`).join(', ')}
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {list.map((r, i) => {
          const free = CRITERIA.filter((c) => !(c.key in r.criteria))
          return (
            <li key={r.id} className="flex flex-col gap-2 rounded-lg border border-slate-800 p-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-400">Referenz {String(list.length - i).padStart(2, '0')}</span>
                <input type="date" aria-label="Datum" className={`${inputClass} h-10 w-40`} value={r.date} onChange={(e) => set(r, { date: e.target.value })} />
                <input aria-label="Quelle" placeholder="Quelle (z. B. Sektionsleiter Eggenburg)" maxLength={120} className={`${inputClass} h-10 min-w-48 flex-1`} value={r.source} onChange={(e) => set(r, { source: e.target.value })} />
                <input aria-label="Funktion" placeholder="Funktion" maxLength={80} className={`${inputClass} h-10 w-40`} value={r.role} onChange={(e) => set(r, { role: e.target.value })} />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input aria-label="Beobachtungszeitraum" placeholder="Zeitraum (z. B. Saison 2021/22)" maxLength={80} className={`${inputClass} h-10 min-w-48 flex-1`} value={r.period} onChange={(e) => set(r, { period: e.target.value })} />
                <select aria-label="Informationsart" className={`${inputClass} h-10 w-64`} value={r.kind} onChange={(e) => set(r, { kind: e.target.value as InfoKind })}>
                  {INFO_KINDS.map((k) => (
                    <option key={k.key} value={k.key}>
                      {k.key} – {k.name}
                    </option>
                  ))}
                </select>
              </div>
              <textarea aria-label="Originalaussage" placeholder="Originalaussage in Anführungszeichen" maxLength={2000} className={`${inputClass} min-h-16 py-2 text-sm`} value={r.quote} onChange={(e) => set(r, { quote: e.target.value })} />
              <div className="flex flex-col gap-1.5">
                <p className="text-xs text-slate-400">Betroffene Fähigkeiten (Note nur, wenn die Aussage eine hergibt)</p>
                {Object.entries(r.criteria).map(([k, m]) => (
                  <div key={k} className="grid grid-cols-[1fr_auto_auto] items-center gap-2">
                    <span className="text-sm text-slate-300">{criterionName(k)}</span>
                    <MarkButtons label={criterionName(k)} value={m} onChange={(mark) => set(r, { criteria: { ...r.criteria, [k]: mark } })} />
                    <button
                      type="button"
                      className={dangerButtonClass}
                      aria-label={`${criterionName(k)} entfernen`}
                      onClick={() => {
                        const criteria = { ...r.criteria }
                        delete criteria[k]
                        set(r, { criteria })
                      }}
                    >
                      ✕
                    </button>
                  </div>
                ))}
                <select
                  aria-label="Fähigkeit hinzufügen"
                  className={`${inputClass} h-10 w-64`}
                  value=""
                  onChange={(e) => e.target.value && set(r, { criteria: { ...r.criteria, [e.target.value]: 0 } })}
                >
                  <option value="">+ Fähigkeit …</option>
                  {AREAS.map((a) => (
                    <optgroup key={a.key} label={a.name}>
                      {free.filter((c) => c.area === a.name).map((c) => (
                        <option key={c.key} value={c.key}>
                          {c.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-400">Verlässlichkeit</span>
                <MarkButtons label="Verlässlichkeit" value={r.reliability} onChange={(reliability) => set(r, { reliability })} />
                <span className="flex-1" />
                {r.date && <span className="text-xs text-slate-500">{dateText(r.date)}</span>}
                <button type="button" className={dangerButtonClass} aria-label="Referenz löschen" onClick={() => setAll(all.filter((x) => x.id !== r.id))}>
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
