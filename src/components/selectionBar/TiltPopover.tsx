import type { Item } from '../../model/types'
import { TILT_PRESETS, tiltText } from '../../items/tilt'
import { useDrillStore } from '../../store/drillStore'
import { Popover, PopoverSection } from '../Popover'
import { useLiveStep } from './useLiveStep'

const chip = (on: boolean) =>
  `min-h-9 rounded-md border px-2.5 text-sm ${on ? 'border-emerald-500 bg-emerald-700 text-white' : 'border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700'}`

/** "⟋ Neigen": how far texts, text boxes, crests (and objects) lean back in the 3D view, up to lying flat. */
export function TiltPopover({ items }: { items: Item[] }) {
  const setItemsTilt = useDrillStore((s) => s.setItemsTilt)
  const live = useLiveStep()
  const ids = items.map((i) => i.id)
  const value = items[0]?.tilt ?? 0
  const same = items.every((i) => (i.tilt ?? 0) === value)
  return (
    <Popover label={`⟋ Neigen${same && value ? ` ${tiltText(value)}` : ''}`} title="In der 3D-Ansicht nach hinten neigen oder flach hinlegen" width="w-80">
      <PopoverSection title="Neigung in 3D">
        <div role="group" aria-label="Neigung schnell wählen" className="flex flex-wrap gap-1">
          {TILT_PRESETS.map((p) => (
            <button key={p.value} type="button" aria-pressed={same && value === p.value} className={chip(same && value === p.value)} onClick={() => setItemsTilt(ids, p.value)}>
              {p.name}
            </button>
          ))}
        </div>
        <label className="flex w-full items-center gap-2 text-sm text-slate-400">
          <input
            type="range"
            aria-label="Neigung in 3D"
            className="flex-1 accent-emerald-500"
            min={0}
            max={90}
            step={5}
            value={value}
            onPointerDown={live.begin}
            onKeyDown={live.begin}
            onChange={(e) => {
              live.begin()
              setItemsTilt(ids, Number(e.target.value), false)
            }}
            onPointerUp={live.finish}
            onKeyUp={live.finish}
            onBlur={live.finish}
          />
          <span className="w-16 text-right tabular-nums">{same ? tiltText(value) : 'gemischt'}</span>
        </label>
        <p className="text-xs text-slate-400">Wirkt in der 3D-Ansicht (und in Bild, PDF und Video daraus); in der Draufsicht bleibt alles, wie es ist. 0° steht aufrecht, 90° liegt flach am Boden.</p>
      </PopoverSection>
    </Popover>
  )
}
