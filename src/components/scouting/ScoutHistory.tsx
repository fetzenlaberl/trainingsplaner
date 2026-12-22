import { useState } from 'react'
import type { ScoutPlayer } from '../../scouting/scout'

const SHOWN = 20

const timeText = (at: number) => {
  const d = new Date(at)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`
}

/** "Änderungen": what was changed when (status, priority, club, marks …); stays on this device. */
export function ScoutHistory({ player, onChange }: { player: ScoutPlayer; onChange: (p: ScoutPlayer) => void }) {
  const all = player.history ?? []
  const [more, setMore] = useState(false)
  if (!all.length) return null
  const list = more ? all : all.slice(0, SHOWN)
  return (
    <details className="rounded-xl border border-slate-700 bg-slate-900 p-3">
      <summary className="cursor-pointer text-sm font-semibold text-white">🕓 Änderungen ({all.length})</summary>
      <ul className="mt-2 flex flex-col gap-1 text-xs text-slate-300">
        {list.map((h, i) => (
          <li key={`${h.at}-${h.field}-${i}`} className="flex flex-wrap gap-x-2">
            <span className="text-slate-500 tabular-nums">{timeText(h.at)}</span>
            <span className="font-semibold">{h.field}</span>
            <span>{h.from ? `${h.from} → ${h.to}` : h.to}</span>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex gap-3 text-xs">
        {all.length > SHOWN && (
          <button type="button" className="text-emerald-300 underline" onClick={() => setMore(!more)}>
            {more ? 'Weniger zeigen' : `Alle ${all.length} zeigen`}
          </button>
        )}
        <button
          type="button"
          className="text-slate-400 underline"
          onClick={() => {
            if (!window.confirm('Änderungsverlauf dieses Spielers löschen?')) return
            const p: ScoutPlayer = { ...player }
            delete p.history
            onChange(p)
          }}
        >
          Verlauf löschen
        </button>
      </div>
    </details>
  )
}
