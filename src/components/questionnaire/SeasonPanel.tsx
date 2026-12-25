import { useState } from 'react'
import { createId } from '../../teams/match'
import type { FormData } from '../../questionnaire/questionnaire'
import { archiveSeason, compareSeasons, currentSeason, nextSeason } from '../../questionnaire/seasons'
import { buttonClass, dangerButtonClass, inputClass } from '../ui'

const sign = (n: number) => (n > 0 ? `+${n}` : String(n))
const box = 'rounded-lg border border-slate-700 bg-slate-900 p-3'

/** Closed seasons and the comparison of this year with an earlier one (only for the trainer team). */
export function SeasonPanel({ form, onChange }: { form: FormData; onChange: (f: FormData) => void }) {
  const [pick, setPick] = useState('')
  const older = form.archive.find((s) => s.id === pick) ?? form.archive[0]
  const cmp = older ? compareSeasons(older, currentSeason(form)) : null

  function close() {
    const next = nextSeason(form.header.season)
    if (!window.confirm(`Saison ${form.header.season} abschließen? Die ${form.answers.length} Bögen kommen ins Archiv, der Bogen startet leer für ${next} (Vorlage, Kader und Vereinsteil bleiben).`)) return
    onChange(archiveSeason(form, createId('saison'), Date.now()))
    setPick('')
  }

  return (
    <div className="flex flex-col gap-3">
      <section className={`${box} flex flex-col gap-2`}>
        <h3 className="font-semibold text-white">Saison {form.header.season}</h3>
        <p className="text-sm text-slate-300">{form.answers.length} Bögen in dieser Saison. Beim Abschließen kommen sie ins Archiv, damit du nächstes Jahr vergleichen kannst.</p>
        <button type="button" className={`${buttonClass} self-start`} disabled={form.answers.length === 0} onClick={close}>
          📚 Saison abschließen und archivieren
        </button>
      </section>

      <section className={`${box} flex flex-col gap-2`}>
        <h3 className="font-semibold text-white">Archiv</h3>
        {form.archive.length === 0 && <p className="text-sm text-slate-400">Noch keine abgeschlossene Saison.</p>}
        {form.archive.map((s) => (
          <div key={s.id} className="flex items-center gap-2 text-sm text-slate-200">
            <span className="flex-1">
              Saison {s.season}
              {s.club ? ` · ${s.club}` : ''} · {s.answers.length} Bögen
            </span>
            <button
              type="button"
              className={dangerButtonClass}
              aria-label={`Saison ${s.season} aus dem Archiv löschen`}
              onClick={() => {
                if (window.confirm(`Saison ${s.season} mit ${s.answers.length} Bögen endgültig löschen?`)) onChange({ ...form, archive: form.archive.filter((x) => x.id !== s.id) })
              }}
            >
              🗑
            </button>
          </div>
        ))}
      </section>

      {cmp && older && (
        <section className={`${box} flex flex-col gap-3`}>
          <h3 className="font-semibold text-white">Vergleich</h3>
          <label className="flex flex-col gap-1 text-sm text-slate-300">
            Diese Saison ({cmp.after.season}) im Vergleich zu
            <select className={inputClass} value={older.id} onChange={(e) => setPick(e.target.value)}>
              {form.archive.map((s) => (
                <option key={s.id} value={s.id}>
                  Saison {s.season}
                </option>
              ))}
            </select>
          </label>
          <table className="w-full text-sm text-slate-200">
            <thead className="text-left text-xs text-slate-400">
              <tr>
                <th></th>
                <th>{cmp.before.season}</th>
                <th>{cmp.after.season}</th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ['Bögen', cmp.before.players, cmp.after.players],
                  ['Wunschplatz (Mitte)', cmp.before.dream, cmp.after.dream],
                  ['Mindestplatz (Mitte)', cmp.before.minimum, cmp.after.minimum],
                  ['Tipp Endplatz (Mitte)', cmp.before.guess, cmp.after.guess],
                  ['Fitness Ø (1–10)', cmp.before.fitness, cmp.after.fitness],
                ] as const
              ).map(([name, x, y]) => (
                <tr key={name}>
                  <td>{name}</td>
                  <td>{x ?? '–'}</td>
                  <td>{y ?? '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Changes title="Werte: mehr oder weniger Stimmen" rows={cmp.values.map((v) => ({ name: v.name, text: `${v.before} → ${v.after} (${sign(v.delta)})`, delta: v.delta }))} />
          <Changes title="Rollen" rows={cmp.roles.map((v) => ({ name: v.name, text: `${v.before} → ${v.after} (${sign(v.delta)})`, delta: v.delta }))} />
          <Changes title="Prinzipien: Selbsteinschätzung (Ø 1–5)" rows={cmp.principles.map((p) => ({ name: `${p.code} ${p.text}`, text: `${p.before} → ${p.after} (${sign(p.delta)})`, delta: p.delta }))} />
          <Changes title="Fitness je Spieler (eigene Note)" rows={cmp.fitness.map((p) => ({ name: p.player, text: `${p.before} → ${p.after} (${sign(p.delta)})`, delta: p.delta }))} />
        </section>
      )}
      {!cmp && form.answers.length > 0 && <p className="text-xs text-slate-400">Sobald eine Saison im Archiv liegt, erscheint hier der Vergleich mit der laufenden.</p>}
    </div>
  )
}

function Changes({ title, rows }: { title: string; rows: { name: string; text: string; delta: number }[] }) {
  return (
    <div>
      <h4 className="mb-1 text-sm font-semibold text-slate-200">{title}</h4>
      {rows.length === 0 ? (
        <p className="text-sm text-slate-400">Keine Änderung oder nichts zum Vergleichen.</p>
      ) : (
        <ul className="text-sm text-slate-200">
          {rows.map((r) => (
            <li key={r.name} className="flex gap-2">
              <span className="min-w-0 flex-1 truncate">{r.name}</span>
              <span className={r.delta > 0 ? 'text-emerald-400' : 'text-amber-300'}>{r.text}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
