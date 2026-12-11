import { useState, type PointerEvent as ReactPointerEvent } from 'react'
import { ITEM_TEMPLATES } from '../items/palette'
import {
  cleanGroupSettings,
  groupTemplate,
  loadGroupSettings,
  saveGroupSettings,
  GROUP_OBJECTS,
  GROUP_SHAPES,
  GROUP_FORMATIONS,
  FIXED_COUNT,
  groupCount,
  groupOffsets,
  MAX_GROUP_COUNT,
  MAX_GROUP_SIZE,
  MIN_GROUP_COUNT,
  MIN_GROUP_SIZE,
  type GroupSettings,
  type GroupShape,
} from '../items/groupShapes'

const fieldClass =
  'min-h-9 w-full rounded-md border border-slate-700 bg-slate-800 px-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none'

/** Small drawing of the group's places (dots), also used while dragging it onto the field. */
export function GroupDots({ settings, scale, color }: { settings: GroupSettings; scale: number; color: string }) {
  const offsets = groupOffsets(settings)
  const r = Math.max(3, Math.min(8, scale * 0.45))
  const xs = offsets.map((o) => o.x * scale)
  const ys = offsets.map((o) => o.y * scale)
  const pad = r + 2
  const minX = Math.min(...xs) - pad
  const minY = Math.min(...ys) - pad
  const w = Math.max(...xs) - minX + pad
  const h = Math.max(...ys) - minY + pad
  return (
    <svg width={w} height={h} viewBox={`${minX} ${minY} ${w} ${h}`} aria-hidden>
      {offsets.map((o, i) => (
        <circle key={i} cx={o.x * scale} cy={o.y * scale} r={r} fill={color} stroke="#0f172a" strokeWidth={1.5} />
      ))}
    </svg>
  )
}

interface Props {
  /** Starts carrying the group to the field (same as dragging an object from the list) */
  onStartDrag: (e: ReactPointerEvent, settings: GroupSettings) => void
}

/** Switching to or from a formation also sets a fitting size (width of the team vs. spacing of cones). */
function shapeChange(settings: GroupSettings, shape: GroupShape): Partial<GroupSettings> {
  if (shape === 'formation' && settings.shape !== 'formation') return { shape, size: Math.max(settings.size, 40), object: settings.object.startsWith('player') ? settings.object : 'player-red' }
  if (shape !== 'formation' && settings.shape === 'formation') return { shape, size: 2 }
  return { shape }
}

/** "Gruppe": choose object, shape, count and spacing, then drag the whole group onto the field. */
export function GroupPanel({ onStartDrag }: Props) {
  const [settings, setSettings] = useState(loadGroupSettings)
  const change = (next: Partial<GroupSettings>) => {
    const merged = cleanGroupSettings({ ...settings, ...next })
    setSettings(merged)
    saveGroupSettings(merged)
  }
  const shapeInfo = GROUP_SHAPES.find((s) => s.key === settings.shape)!
  const template = groupTemplate(settings)
  const count = groupCount(settings)
  // Preview fits into the narrow sidebar.
  const offsets = groupOffsets(settings)
  const extent = Math.max(1, ...offsets.map((o) => Math.abs(o.x) * 2), ...offsets.map((o) => Math.abs(o.y) * 2))
  const previewScale = Math.min(14, 150 / extent)

  return (
    <div className="flex flex-col gap-2 p-2 text-xs text-slate-300">
      <label className="flex flex-col gap-1">
        Objekt
        <select className={fieldClass} value={settings.object} onChange={(e) => change({ object: e.target.value })}>
          {GROUP_OBJECTS.map((key) => {
            const t = ITEM_TEMPLATES.find((x) => x.key === key)
            return t ? (
              <option key={key} value={key}>
                {t.name}
              </option>
            ) : null
          })}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        Form
        <select className={fieldClass} value={settings.shape} onChange={(e) => change(shapeChange(settings, e.target.value as GroupShape))}>
          {GROUP_SHAPES.map((s) => (
            <option key={s.key} value={s.key}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      {settings.shape === 'formation' && (
        <label className="flex flex-col gap-1">
          Formation
          <select className={fieldClass} value={settings.formation} onChange={(e) => change({ formation: e.target.value })}>
            {GROUP_FORMATIONS.map((f) => (
              <option key={f.key} value={f.key}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="flex gap-2">
        {FIXED_COUNT[settings.shape] === undefined && (
          <label className="flex flex-1 flex-col gap-1">
            Anzahl
            <input
              type="number"
              inputMode="numeric"
              className={fieldClass}
              min={MIN_GROUP_COUNT}
              max={MAX_GROUP_COUNT}
              value={settings.count}
              onChange={(e) => e.target.value !== '' && change({ count: Number(e.target.value) })}
            />
          </label>
        )}
        <label className="flex flex-1 flex-col gap-1">
          {shapeInfo.size} (m)
          <input
            type="number"
            inputMode="decimal"
            className={fieldClass}
            min={MIN_GROUP_SIZE}
            max={MAX_GROUP_SIZE}
            step={0.5}
            value={settings.size}
            onChange={(e) => e.target.value !== '' && change({ size: Number(e.target.value) })}
          />
        </label>
      </div>
      {settings.shape === 'grid' && (
        <label className="flex flex-col gap-1">
          Spalten
          <input
            type="number"
            inputMode="numeric"
            className={fieldClass}
            min={1}
            max={MAX_GROUP_COUNT}
            value={settings.columns}
            onChange={(e) => e.target.value !== '' && change({ columns: Number(e.target.value) })}
          />
        </label>
      )}
      <button
        type="button"
        onPointerDown={(e) => onStartDrag(e, settings)}
        className="flex touch-none flex-col items-center gap-2 rounded-lg border-2 border-dashed border-emerald-600 bg-slate-800 p-3 text-center text-sm font-semibold text-emerald-200 hover:bg-slate-700"
        title="Auf das Feld ziehen – alle Objekte werden auf einmal gesetzt"
      >
        <span className="flex min-h-16 items-center justify-center">
          <GroupDots settings={settings} scale={previewScale} color={template.item.color} />
        </span>
        <span>
          ⠿ {count} × {template.name}
          <br />
          <span className="font-normal text-slate-400">aufs Feld ziehen</span>
        </span>
      </button>
      <p className="text-slate-500">Ein Schritt – „Rückgängig“ nimmt die ganze Gruppe zurück. Danach sind alle ausgewählt (z. B. für „⊞ Anordnen“).</p>
    </div>
  )
}
