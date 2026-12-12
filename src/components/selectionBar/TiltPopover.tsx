import type { Item } from '../../model/types'
import { canLabelTilt, canTilt, TILT_PRESETS, tiltText } from '../../items/tilt'
import { useDrillStore } from '../../store/drillStore'
import { Popover, PopoverSection } from '../Popover'
import { useLiveStep } from './useLiveStep'

const chip = (on: boolean) =>
  `min-h-9 rounded-md border px-2.5 text-sm ${on ? 'border-emerald-500 bg-emerald-700 text-white' : 'border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700'}`

/** Quick choices and a slider for one lean (the item itself, or its name and number). */
function TiltRow({ items, which, label }: { items: Item[]; which: 'tilt' | 'labelTilt'; label: string }) {
  const setItemsTilt = useDrillStore((s) => s.setItemsTilt)
  const live = useLiveStep()
  const ids = items.map((i) => i.id)
  const value = items[0]?.[which] ?? 0
  const same = items.every((i) => (i[which] ?? 0) === value)
  return (
    <>
      <div role="group" aria-label={`${label} schnell wählen`} className="flex flex-wrap gap-1">
        {TILT_PRESETS.map((p) => (
          <button key={p.value} type="button" aria-pressed={same && value === p.value} className={chip(same && value === p.value)} onClick={() => setItemsTilt(ids, p.value, true, which)}>
            {p.name}
          </button>
        ))}
      </div>
      <label className="flex w-full items-center gap-2 text-sm text-slate-400">
        <input
          type="range"
          aria-label={label}
          className="flex-1 accent-emerald-500"
          min={0}
          max={90}
          step={5}
          value={value}
          onPointerDown={live.begin}
          onKeyDown={live.begin}
          onChange={(e) => {
            live.begin()
            setItemsTilt(ids, Number(e.target.value), false, which)
          }}
          onPointerUp={live.finish}
          onKeyUp={live.finish}
          onBlur={live.finish}
        />
        <span className="w-16 text-right tabular-nums">{same ? tiltText(value) : 'gemischt'}</span>
      </label>
    </>
  )
}

/** "⟋ Neigen": how far items lean back in the 3D view, up to lying flat; names and numbers on their own. */
export function TiltPopover({ items }: { items: Item[] }) {
  const own = items.filter(canTilt)
  const labelled = items.filter(canLabelTilt)
  const first = own.length ? (own[0].tilt ?? 0) : (labelled[0]?.labelTilt ?? 0)
  const shown = own.length ? own.every((i) => (i.tilt ?? 0) === first) : labelled.every((i) => (i.labelTilt ?? 0) === first)
  return (
    <Popover label={`⟋ Neigen${shown && first ? ` ${tiltText(first)}` : ''}`} title="In der 3D-Ansicht nach hinten neigen oder flach hinlegen" width="w-80">
      {own.length > 0 && (
        <PopoverSection title={labelled.length ? 'Objekt' : 'Neigung in 3D'}>
          <TiltRow items={own} which="tilt" label="Neigung in 3D" />
        </PopoverSection>
      )}
      {labelled.length > 0 && (
        <PopoverSection title="Name und Nummer">
          <TiltRow items={labelled} which="labelTilt" label="Neigung von Name und Nummer" />
        </PopoverSection>
      )}
      <p className="text-xs text-slate-400">
        Wirkt in der 3D-Ansicht (und in Bild, PDF und Video daraus); in der Draufsicht bleibt alles, wie es ist. 0° steht aufrecht, 90° liegt flach am Boden
        {labelled.length > 0 ? ' – das Namensschild dann wie auf den Rasen vor dem Spieler gelegt' : ''}.
      </p>
    </Popover>
  )
}
