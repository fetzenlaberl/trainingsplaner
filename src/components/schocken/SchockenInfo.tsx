import { useState } from 'react'
import { allTime, closeEvening, type SchockData } from '../../schocken/bank'
import { eveningTable } from '../../schocken/evening'
import { DEFAULT_DICE_RULES, type DiceRules } from '../../schocken/dice'
import { euro, ruleTable, type Penalties } from '../../schocken/rules'
import { buttonClass, inputClass } from '../ui'
import { Dice } from './SchockenParts'
import { SchockenOldImport, SchockenRecords, SchockenShare } from './SchockenData'

const th = 'px-1 py-1 text-left font-semibold text-slate-400 sm:px-2'
const td = 'px-1 py-1 sm:px-2'

/** Results of the running evening and of all evenings so far; ends the evening. */
export function SchockenStats({ data, onChange }: { data: SchockData; onChange: (change: (d: SchockData) => SchockData) => boolean }) {
  const [sure, setSure] = useState(false)
  const e = data.evening
  const rows = e ? eveningTable(e) : []
  const all = allTime(data)
  return (
    <div className="flex flex-col gap-3">
      <SchockenShare data={data} />
      {e && (
        <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
          <b className="text-slate-100">Dieser Abend · {e.roundCount} Runde{e.roundCount === 1 ? '' : 'n'}</b>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-slate-200 sm:text-sm">
              <thead>
                <tr>
                  <th className={th}>Name</th>
                  <th className={th} title="Verlorene Runden">Runden</th>
                  <th className={th} title="Verlorene Hälften">Hälften</th>
                  <th className={th} title="Verlorene Partien">Partien</th>
                  <th className={th} title="Eigene Schock aus">Schock</th>
                  <th className={th}>Offen</th>
                  <th className={th}>Bezahlt</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-slate-800">
                    <td className={`${td} font-semibold`}>{r.name}</td>
                    <td className={td}>{r.rounds}</td>
                    <td className={td}>{r.halves}</td>
                    <td className={td}>{r.games}</td>
                    <td className={td}>{r.shocks}</td>
                    <td className={td}>{r.open ? euro(r.open) : '–'}</td>
                    <td className={td}>{r.paid ? euro(r.paid) : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {sure ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-amber-200">Abend beenden? Die Buchungen bleiben in der Kasse, das Ergebnis in der Gesamtwertung.</span>
              <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} onClick={() => onChange((d) => closeEvening(d, Date.now())) && setSure(false)}>
                Ja, beenden
              </button>
              <button type="button" className={buttonClass} onClick={() => setSure(false)}>
                Nein
              </button>
            </div>
          ) : (
            <button type="button" className={`${buttonClass} self-start`} onClick={() => setSure(true)}>
              Abend beenden
            </button>
          )}
        </section>
      )}
      <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
        <b className="text-slate-100">Gesamtwertung</b>
        {all.length === 0 ? (
          <p className="text-sm text-slate-400">Noch kein Abend gespielt.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-slate-200 sm:text-sm">
              <thead>
                <tr>
                  <th className={th}>Name</th>
                  <th className={th}>Abende</th>
                  <th className={th}>Partien</th>
                  <th className={th}>Hälften</th>
                  <th className={th}>Runden</th>
                  <th className={th}>Schock</th>
                </tr>
              </thead>
              <tbody>
                {all.map((r) => (
                  <tr key={r.name} className="border-t border-slate-800">
                    <td className={`${td} font-semibold`}>{r.name}</td>
                    <td className={td}>{r.evenings}</td>
                    <td className={td}>{r.games}</td>
                    <td className={td}>{r.halves}</td>
                    <td className={td}>{r.rounds}</td>
                    <td className={td}>{r.shocks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data.past.length > 0 && (
          <details>
            <summary className="cursor-pointer text-sm text-slate-300">Frühere Abende ({data.past.length})</summary>
            <ul className="mt-1 flex flex-col gap-1 text-xs text-slate-400">
              {data.past.map((p) => (
                <li key={p.id}>
                  {p.date.split('-').reverse().join('.')}: {p.rows.map((r) => `${r.name} ${r.rounds}/${r.halves}/${r.games}`).join(', ')}
                </li>
              ))}
            </ul>
            <p className="mt-1 text-xs text-slate-500">Zahlen: verlorene Runden / Hälften / Partien.</p>
          </details>
        )}
      </section>
      <SchockenRecords data={data} />
      <SchockenOldImport data={data} onChange={onChange} />
    </div>
  )
}

const PENALTY_FIELDS: { key: keyof Penalties; name: string }[] = [
  { key: 'schockAus', name: 'Schock aus' },
  { key: 'schockAusServed', name: 'Schock aus aus der Hand' },
  { key: 'fiveGeneral', name: '5-5-5' },
  { key: 'oneTwoTwo', name: '1-2-2' },
]

/** Rule overview and the penalties of the table. */
export function SchockenRules({ data, onChange }: { data: SchockData; onChange: (change: (d: SchockData) => SchockData) => boolean }) {
  const p = data.evening?.penalties ?? data.penalties
  function setPenalty(key: keyof Penalties, text: string) {
    const c = Math.round(Number(text.replace(',', '.')) * 100)
    if (!Number.isFinite(c) || c < 0 || c > 100_000) return
    onChange((d) => ({ ...d, penalties: { ...d.penalties, [key]: c }, evening: d.evening ? { ...d.evening, penalties: { ...d.evening.penalties, [key]: c } } : null }))
  }
  return (
    <div className="flex flex-col gap-3 text-sm text-slate-300">
      <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
        <b className="text-slate-100">So geht's</b>
        <ul className="list-disc space-y-1 pl-5">
          <li>13 Scheiben liegen in der Mitte. Wer beginnt, legt mit bis zu drei Würfen vor; die anderen dürfen höchstens so oft würfeln.</li>
          <li>Wer den schlechtesten Wurf hat, bekommt so viele Scheiben, wie der beste Wurf wert ist – erst aus der Mitte, dann vom Besten. Er beginnt die nächste Runde.</li>
          <li>Wer keine Scheiben hat, ist raus, sobald die Mitte leer ist (kann aber freiwillig mitwürfeln).</li>
          <li>Wer alle 13 Scheiben hat – oder bei „Schock aus“ den schlechtesten Wurf –, verliert die Hälfte.</li>
          <li>Verlieren zwei verschiedene die beiden Hälften, spielen sie das Finale. Verliert einer beide Hälften, hat er die Partie sofort verloren.</li>
          <li>Gleiche Würfe: wer zuerst aufgedeckt hat, ist besser. Bauchstich: jeder genau ein Wurf, alles zählt als „aus der Hand“.</li>
          <li>Einser dürfen stehen bleiben; zwei Sechser aus einer Hand dürfen in einen Einser getauscht werden, drei Sechser in zwei Einser.</li>
        </ul>
      </section>
      <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
        <b className="text-slate-100">Würfe von hoch nach niedrig</b>
        <table className="w-full">
          <tbody>
            {ruleTable().map((v) => (
              <tr key={v.key} className="border-t border-slate-800">
                <td className="py-1">
                  <Dice roll={v.key.split('').reverse().join('')} size={16} />
                </td>
                <td className="px-2">{v.name}</td>
                <td className="text-right">{v.discs === 13 ? 'alle' : v.discs} Scheibe{v.discs === 1 ? '' : 'n'}</td>
              </tr>
            ))}
            <tr className="border-t border-slate-800">
              <td className="py-1 text-xs text-slate-500">sonst</td>
              <td className="px-2" colSpan={2}>
                Hausnummer – höchste Augen zuerst (6-5-3 vor 6-5-2), 1 Scheibe. 1-2-2 ist der schlechteste Wurf.
              </td>
            </tr>
          </tbody>
        </table>
      </section>
      <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
        <b className="text-slate-100">Strafen in die Sau</b>
        <div className="grid gap-2 sm:grid-cols-2">
          {PENALTY_FIELDS.map((f) => (
            <label key={f.key} className="flex items-center justify-between gap-2">
              {f.name}
              <span className="flex items-center gap-1">
                <input key={p[f.key]} className={`${inputClass} w-20`} inputMode="decimal" defaultValue={(p[f.key] / 100).toLocaleString('de-AT')} onBlur={(ev) => setPenalty(f.key, ev.target.value)} />€
              </span>
            </label>
          ))}
        </div>
        <p className="text-xs text-slate-500">0 € = keine Strafe. Gilt ab der nächsten gebuchten Runde.</p>
      </section>
      <DiceRulesSection rules={data.diceRules ?? DEFAULT_DICE_RULES} onChange={(r) => onChange((d) => ({ ...d, diceRules: r }))} />
    </div>
  )
}

/** House rules for throwing in the app (phase O1). */
function DiceRulesSection({ rules, onChange }: { rules: DiceRules; onChange: (r: DiceRules) => void }) {
  const check = (key: 'starterSetsLimit' | 'turnSixes' | 'hidden', label: string) => (
    <label className="flex items-center gap-2">
      <input type="checkbox" checked={rules[key]} onChange={(ev) => onChange({ ...rules, [key]: ev.target.checked })} />
      {label}
    </label>
  )
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
      <b className="text-slate-100">Würfeln in der App</b>
      <p className="text-xs text-slate-500">Gilt, wenn unter „Spiel“ „🎲 In der App würfeln“ gewählt ist – ab der nächsten Runde.</p>
      <label className="flex items-center justify-between gap-2">
        Würfe je Spieler
        <select className={`${inputClass} w-20`} value={rules.maxThrows} onChange={(ev) => onChange({ ...rules, maxThrows: Number(ev.target.value) })}>
          {[1, 2, 3].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      {check('starterSetsLimit', 'Wer beginnt, legt die Anzahl der Würfe für alle vor')}
      <label className="flex items-center justify-between gap-2">
        Beiseitelegen
        <select className={`${inputClass} w-44`} value={rules.keep} onChange={(ev) => onChange({ ...rules, keep: ev.target.value === 'ones' ? 'ones' : 'any' })}>
          <option value="any">beliebige Würfel</option>
          <option value="ones">nur Einser</option>
        </select>
      </label>
      {check('turnSixes', 'Sechser tauschen (zwei → ein Einser, drei → zwei Einser)')}
      {check('hidden', 'Verdeckt würfeln: aufgedeckt wird erst, wenn alle fertig sind')}
      <p className="text-xs text-slate-500">Die App würfelt mit Zufallszahlen des Browsers. Ein Wurf wird sofort gespeichert, Neuladen würfelt also nicht neu.</p>
    </section>
  )
}
