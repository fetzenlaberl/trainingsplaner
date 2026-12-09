import { useState } from 'react'
import { MAX_REPEATS, mirrorSelection, repeatSelection, selectionExtent, type Direction, type Selection } from '../../items/arrange'
import { getViewport } from '../../field/dimensions'
import type { Item, Line, Zone } from '../../model/types'
import { currentScene, findElement, isLine, isZone, useDrillStore } from '../../store/drillStore'
import { Popover, PopoverSection } from '../Popover'
import { buttonClass, inputClass } from '../ui'

const DIRECTIONS: { key: Direction; label: string; title: string }[] = [
  { key: 'right', label: '→', title: 'nach rechts' },
  { key: 'down', label: '↓', title: 'nach unten' },
  { key: 'left', label: '←', title: 'nach links' },
  { key: 'up', label: '↑', title: 'nach oben' },
]

/** Gap added to the size of the selection for the suggested distance (meters). */
const GAP = 5

/** "⧉ Wiederholen": copies of the selected station side by side, or mirrored on the other half of the field. */
export function RepeatPopover() {
  const selectedIds = useDrillStore((s) => s.selectedIds)
  const scene = useDrillStore((s) => currentScene(s))
  const orientation = useDrillStore((s) => s.pitch.orientation)
  const fieldType = useDrillStore((s) => s.fieldType)
  const area = useDrillStore((s) => s.pitch.area)
  const insert = useDrillStore((s) => s.insertPlacedCopies)
  const [copies, setCopies] = useState(1)
  const [direction, setDirection] = useState<Direction>('right')
  /** Own distance typed in; null = suggested from the size of the selection */
  const [distance, setDistance] = useState<number | null>(null)

  const elements = selectedIds.map((id) => findElement(scene, id)).filter((el): el is Item | Line | Zone => el !== undefined)
  if (elements.length < 2) return null
  const sel: Selection = {
    items: elements.filter((el): el is Item => !isLine(el) && !isZone(el)),
    lines: elements.filter((el): el is Line => isLine(el)),
    zones: elements.filter((el): el is Zone => isZone(el)),
  }
  const suggested = Math.round(selectionExtent(sel, direction, orientation) + GAP)
  const step = distance ?? suggested
  const view = getViewport(fieldType, area)
  const middle = { x: view.x + view.width / 2, y: view.y + view.height / 2 }

  function repeat() {
    const all = repeatSelection(sel, copies, direction, step, orientation)
    insert({ items: all.flatMap((s) => s.items), lines: all.flatMap((s) => s.lines), zones: all.flatMap((s) => s.zones) })
  }

  return (
    <Popover label="⧉ Wiederholen" title="Station mehrfach kopieren oder gegengleich auf die andere Seite" align="right" width="w-80">
      <PopoverSection title="Mehrfach kopieren">
        <div className="flex w-full flex-col gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <label className="flex items-center gap-1 text-xs text-slate-300">
              Kopien
              <input
                type="number"
                inputMode="numeric"
                className={`${inputClass} w-14 text-right`}
                min={1}
                max={MAX_REPEATS}
                value={copies}
                onChange={(e) => {
                  const v = Math.round(Number(e.target.value))
                  if (v >= 1 && v <= MAX_REPEATS) setCopies(v)
                }}
              />
            </label>
            <div role="group" aria-label="Richtung" className="flex gap-1">
              {DIRECTIONS.map((d) => (
                <button
                  key={d.key}
                  type="button"
                  aria-pressed={direction === d.key}
                  aria-label={d.title}
                  title={d.title}
                  onClick={() => {
                    setDirection(d.key)
                    setDistance(null)
                  }}
                  className={`h-9 w-9 rounded-md text-base font-bold ${direction === d.key ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-200 hover:bg-slate-600'}`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <label className="flex items-center gap-1 text-xs text-slate-300">
              Versatz
              <input
                type="number"
                inputMode="decimal"
                className={`${inputClass} w-16 text-right`}
                min={0.5}
                max={200}
                step={0.5}
                value={step}
                onChange={(e) => {
                  const v = Number(e.target.value)
                  if (Number.isFinite(v) && v > 0) setDistance(v)
                }}
              />
              m
            </label>
            <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} onClick={repeat}>
              ⧉ {copies} {copies === 1 ? 'Kopie' : 'Kopien'}
            </button>
          </div>
          <p className="text-xs text-slate-400">Vorschlag: Breite der Auswahl + {GAP} m. Spieler bekommen neue Nummern.</p>
        </div>
      </PopoverSection>
      <PopoverSection title="Gegengleich (an der Feldmitte gespiegelt)">
        <button
          type="button"
          className={buttonClass}
          title="Gespiegelte Kopie auf der anderen Seite (links ↔ rechts)"
          onClick={() => insert(mirrorSelection(sel, 'horizontal', orientation, middle))}
        >
          ⇋ Links ↔ rechts
        </button>
        <button
          type="button"
          className={buttonClass}
          title="Gespiegelte Kopie auf der anderen Seite (oben ↔ unten)"
          onClick={() => insert(mirrorSelection(sel, 'vertical', orientation, middle))}
        >
          ⇅ Oben ↔ unten
        </button>
      </PopoverSection>
    </Popover>
  )
}
