import { createId } from '../../teams/match'
import { dateText, type ScoutPlayer } from '../../scouting/scout'
import { createDoc, docKindOf, docsExpiring, DOC_KINDS, MAX_DOCS, sortedDocs, type DocKind, type ScoutDoc } from '../../scouting/scoutDocs'
import { buttonClass, dangerButtonClass, inputClass } from '../ui'

/** "Dokumente": filing list per player (title, kind, date, link or place, validity). */
export function ScoutDocs({ player, today, onChange }: { player: ScoutPlayer; today: string; onChange: (p: ScoutPlayer) => void }) {
  const all = player.docs ?? []
  const list = sortedDocs(all)
  const due = docsExpiring(all, today)
  const setAll = (next: ScoutDoc[]) => {
    const p: ScoutPlayer = { ...player, docs: next, updatedAt: Date.now() }
    if (!next.length) delete p.docs
    onChange(p)
  }
  const set = (d: ScoutDoc, c: Partial<ScoutDoc>) => setAll(all.map((x) => (x.id === d.id ? { ...x, ...c } : x)))
  return (
    <section aria-label="Dokumente" className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3">
      <div className="flex items-center gap-2">
        <h3 className="flex-1 text-sm font-semibold text-white">🗂 Dokumente ({all.length})</h3>
        <button type="button" className={buttonClass} disabled={all.length >= MAX_DOCS} onClick={() => setAll([...all, createDoc(createId('sd'), today)])}>
          + Dokument
        </button>
      </div>
      {all.length === 0 && <p className="text-sm text-slate-400">Noch nichts abgelegt. Hier steht, was es zum Spieler gibt und wo es liegt (Link oder Ablageort) – die Dateien selbst bleiben dort, wo sie sind.</p>}
      {due.length > 0 && (
        <p className="rounded-lg border border-amber-700/60 bg-amber-950/40 p-2 text-sm text-amber-200">
          ⏰ {due.map(({ doc, days }) => `${doc.title || docKindOf(doc.kind).name} ${days < 0 ? `seit ${-days} Tagen abgelaufen` : days === 0 ? 'läuft heute ab' : `läuft in ${days} Tagen ab`}`).join(' · ')}
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {list.map((d) => (
          <li key={d.id} className="flex flex-col gap-2 rounded-lg border border-slate-800 p-2">
            <div className="flex flex-wrap items-center gap-2">
              <select aria-label="Art" className={`${inputClass} h-10 w-56`} value={d.kind} onChange={(e) => set(d, { kind: e.target.value as DocKind })}>
                {DOC_KINDS.map((k) => (
                  <option key={k.key} value={k.key}>
                    {k.icon} {k.name}
                  </option>
                ))}
              </select>
              <input aria-label="Titel" placeholder="Titel (z. B. Spielerpass-Auszug)" maxLength={120} className={`${inputClass} h-10 min-w-48 flex-1`} value={d.title} onChange={(e) => set(d, { title: e.target.value })} />
              <input type="date" aria-label="Datum" className={`${inputClass} h-10 w-40`} value={d.date} onChange={(e) => set(d, { date: e.target.value })} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input aria-label="Link" placeholder="Link (https://…)" maxLength={500} className={`${inputClass} h-10 min-w-48 flex-1`} value={d.url} onChange={(e) => set(d, { url: e.target.value.trim() })} />
              <input aria-label="Ablageort" placeholder="Ablageort (z. B. Ordner Büro)" maxLength={120} className={`${inputClass} h-10 min-w-48 flex-1`} value={d.place} onChange={(e) => set(d, { place: e.target.value })} />
              <label className="flex items-center gap-1 text-xs text-slate-400">
                gültig bis
                <input type="date" aria-label="Gültig bis" className={`${inputClass} h-10 w-40`} value={d.until} onChange={(e) => set(d, { until: e.target.value })} />
              </label>
            </div>
            <textarea aria-label="Notiz" placeholder="Notiz" maxLength={1000} className={`${inputClass} min-h-12 py-2 text-sm`} value={d.note} onChange={(e) => set(d, { note: e.target.value })} />
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              {d.date && <span>{dateText(d.date)}</span>}
              {d.url && (
                <a href={d.url} target="_blank" rel="noopener noreferrer" className="text-emerald-300 underline">
                  🔗 Öffnen
                </a>
              )}
              <button type="button" className={`${dangerButtonClass} ml-auto`} onClick={() => setAll(all.filter((x) => x.id !== d.id))}>
                Löschen
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
