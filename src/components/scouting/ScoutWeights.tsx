import { useState } from 'react'
import { AREAS } from '../../scouting/scout'
import { PROFILES, weightsFor, weightSum, type ProfileKey, type Weights } from '../../scouting/scoutFit'
import { buttonClass, inputClass } from '../ui'

/** Weights per position profile (shares that together make 100 %). */
export function ScoutWeights({ own, onChange, onClose }: { own: Partial<Record<ProfileKey, Weights>>; onChange: (all: Partial<Record<ProfileKey, Weights>>) => void; onClose: () => void }) {
  const [key, setKey] = useState<ProfileKey>('IV')
  const weights = weightsFor(key, own)
  const sum = weightSum(weights)

  function set(criterion: string, value: number) {
    const next: Weights = { ...weights }
    if (value > 0) next[criterion] = Math.min(100, Math.round(value))
    else delete next[criterion]
    onChange({ ...own, [key]: next })
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Gewichtung" className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-3 sm:p-6">
      <div className="flex w-full max-w-2xl flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-4">
        <div className="flex items-center gap-2">
          <h2 className="flex-1 text-lg font-semibold text-white">⚖ Gewichtung für die Eignung</h2>
          <button type="button" className={buttonClass} onClick={onClose}>
            Schließen
          </button>
        </div>
        <p className="text-sm text-slate-300">
          Je Positionsprofil bekommt jedes Merkmal einen Anteil in Prozent. Die Eignung ist der gewichtete Schnitt der Noten; Merkmale ohne Note werden weggelassen und die übrigen hochgerechnet.
        </p>
        <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Positionsprofil">
          {PROFILES.map((p) => (
            <button key={p.key} type="button" role="radio" aria-checked={key === p.key} onClick={() => setKey(p.key)} className={`min-h-9 rounded-md px-2.5 text-sm ${key === p.key ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}>
              {p.name}
              {own[p.key] ? ' •' : ''}
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {AREAS.map((a) => (
            <div key={a.key} className="flex flex-col gap-1 rounded-lg bg-slate-950/50 p-2">
              <p className="text-sm font-semibold text-slate-200">{a.name}</p>
              {a.criteria.map((c) => (
                <label key={c.key} className="grid grid-cols-[1fr_5rem] items-center gap-2 text-sm text-slate-300">
                  {c.name}
                  <span className="flex items-center gap-1">
                    <input className={`${inputClass} w-16 text-right`} type="number" min={0} max={100} step={5} inputMode="numeric" value={weights[c.key] ?? ''} placeholder="0" onChange={(e) => set(c.key, Number(e.target.value) || 0)} />%
                  </span>
                </label>
              ))}
            </div>
          ))}
        </div>
        <p role="status" className={`text-sm ${sum === 100 ? 'text-emerald-300' : 'text-amber-300'}`}>
          Gesamt {sum} %{sum === 100 ? ' ✓' : ' – wird für die Eignung auf 100 % umgerechnet'}
        </p>
        <div>
          <button
            type="button"
            className={buttonClass}
            disabled={!own[key]}
            onClick={() => {
              const next = { ...own }
              delete next[key]
              onChange(next)
            }}
          >
            ↺ Standard für {PROFILES.find((p) => p.key === key)!.name}
          </button>
        </div>
      </div>
    </div>
  )
}
