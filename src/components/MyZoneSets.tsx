import { useState } from 'react'
import { useDrillStore, currentScene } from '../store/drillStore'
import { cleanName, loadMyZoneSets, MAX_NAME, saveMyZoneSets, withMyZoneSet, withoutMyZoneSet, type MyZoneSet } from '../settings/myZoneSets'

const btn = 'min-h-9 rounded-md bg-slate-800 px-2.5 text-sm text-slate-200 hover:bg-slate-700 disabled:opacity-40'

/** Zones of the scene saved under an own name ("Meine Trainer-Zonen") and placed again from there. */
export function MyZoneSets() {
  const [sets, setSets] = useState<MyZoneSet[]>(loadMyZoneSets)
  const [name, setName] = useState('')
  const selectedIds = useDrillStore((s) => s.selectedIds)
  const zones = useDrillStore((s) => currentScene(s).zones)
  const insertPlacedCopies = useDrillStore((s) => s.insertPlacedCopies)
  // Selected zones; without a selection all zones of the scene.
  const picked = zones.filter((z) => selectedIds.includes(z.id))
  const source = picked.length > 0 ? picked : zones
  const update = (next: MyZoneSet[]) => {
    setSets(next)
    saveMyZoneSets(next)
  }
  const clean = cleanName(name)
  const replaces = sets.some((s) => s.name === clean)
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-medium uppercase tracking-wide text-slate-400">Meine Trainer-Zonen</span>
      <div className="flex flex-wrap items-center gap-1">
        <input
          aria-label="Name der eigenen Zonen"
          className="min-h-9 min-w-0 flex-1 basis-32 rounded-md border border-slate-700 bg-slate-800 px-2 text-sm text-slate-200"
          maxLength={MAX_NAME}
          placeholder="Name, z. B. xxxx"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button
          type="button"
          className={btn}
          disabled={!clean || source.length === 0}
          title={replaces ? 'Überschreibt die gespeicherten Zonen mit diesem Namen' : 'Speichert die ausgewählten Zonen (ohne Auswahl alle Zonen der Szene) unter diesem Namen'}
          onClick={() => {
            update(withMyZoneSet(sets, clean, source))
            setName('')
          }}
        >
          💾 {replaces ? 'Überschreiben' : 'Speichern'} ({source.length})
        </button>
      </div>
      {sets.length === 0 ? (
        <p className="text-xs text-slate-400">Zonen auswählen (oder die Kreise der Trainer ändern), Namen eintippen und speichern. Sie liegen danach hier und lassen sich in jede Übung einfügen. Nur auf diesem Gerät.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {sets.map((s) => (
            <li key={s.name} className="flex items-center gap-1">
              <button type="button" className={`${btn} flex-1 text-left`} title="In die aktuelle Szene einfügen" onClick={() => insertPlacedCopies({ items: [], lines: [], zones: s.zones })}>
                {s.name} <span className="text-xs text-slate-400">({s.zones.length})</span>
              </button>
              <button type="button" className={btn} aria-label={`${s.name} löschen`} title="Löschen" onClick={() => update(withoutMyZoneSet(sets, s.name))}>
                🗑
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
