import { useState } from 'react'
import type { GazeTarget } from '../../items/gaze'
import type { Item } from '../../model/types'
import { useDrillStore } from '../../store/drillStore'
import { Popover } from '../Popover'
import { buttonClass } from '../ui'

/** Stays as chosen for the next players. */
let lastAll = true

/** "👁 Blick": the selected players look at the ball or a goal. */
export function GazePopover({ items }: { items: Item[] }) {
  const gaze = useDrillStore((s) => s.setItemsGaze)
  const many = useDrillStore((s) => s.scenes.length > 1)
  const hasBall = useDrillStore((s) => s.scenes.some((scene) => scene.items.some((i) => i.type === 'ball')))
  const portrait = useDrillStore((s) => s.pitch.orientation === 'portrait')
  const [all, setAll] = useState(lastAll)
  const choices: { target: GazeTarget; label: string }[] = [
    { target: 'ball', label: '⚽ Zum Ball' },
    { target: 'left', label: portrait ? '↓ Zum unteren Tor' : '← Zum linken Tor' },
    { target: 'right', label: portrait ? '↑ Zum oberen Tor' : '→ Zum rechten Tor' },
  ]
  return (
    <Popover label={<>👁 Blick</>} title="Blickrichtung: zum Ball oder zu einem Tor" width="w-64">
      <div className="flex flex-col gap-1.5">
        {choices.map(({ target, label }) => (
          <button
            key={target}
            type="button"
            className={buttonClass}
            disabled={target === 'ball' && !hasBall}
            title={target === 'ball' && !hasBall ? 'In dieser Übung gibt es keinen Ball' : undefined}
            onClick={() => gaze(items.map((i) => i.id), target, many && all)}
          >
            {label}
          </button>
        ))}
        {many && (
          <label className="flex items-center gap-2 text-sm text-slate-200">
            <input
              type="checkbox"
              className="h-4 w-4 accent-emerald-500"
              checked={all}
              onChange={(e) => {
                lastAll = e.target.checked
                setAll(e.target.checked)
              }}
            />
            in allen Szenen
          </label>
        )}
        <p className="text-xs text-slate-400">Stehende Spieler schauen auch in „3D-Figuren“ in diese Richtung, laufende in Laufrichtung.</p>
      </div>
    </Popover>
  )
}
