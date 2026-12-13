import { SPOT_ZONE_FILL, SPOT_ZONE_MIN_OPACITY } from '../../items/spotlight'
import { useRef } from 'react'
import {
  canRoundZone,
  MAX_POLYGON_CORNERS,
  MAX_ZONE_FILL_OPACITY,
  MIN_POLYGON_CORNERS,
  regularPolygon,
  ZONE_COLORS,
  ZONE_GOAL_OPTIONS,
  zoneCorners,
  zoneExtent,
  zonePattern,
} from '../../items/zones'
import type { Zone } from '../../model/types'
import { useDrillStore, type DrillContent } from '../../store/drillStore'
import { useToolStore } from '../../store/toolStore'
import { LineStylePicker } from '../LineStylePicker'
import { LabelInput } from '../controls'
import { ColorPopover } from '../Popover'
import { toggleButtonClass, buttonClass } from '../ui'
import { formatMeters, type Part } from './options'

/** Opacity slider: moves live, one undo step per drag. */
function OpacitySlider({ zone }: { zone: Zone }) {
  const setZoneLive = useDrillStore((s) => s.setZoneLive)
  const snapshot = useDrillStore((s) => s.snapshot)
  const pushHistory = useDrillStore((s) => s.pushHistory)
  const beforeRef = useRef<DrillContent | null>(null)
  const begin = () => {
    beforeRef.current ??= snapshot()
  }
  const finish = () => {
    if (beforeRef.current) pushHistory(beforeRef.current)
    beforeRef.current = null
  }

  return (
    <label className="flex items-center gap-1.5 text-sm text-slate-400" title="Deckkraft nur der Füllung">
      Füllung
      <input
        type="range"
        aria-label="Deckkraft der Füllung"
        className="w-24 accent-emerald-500"
        min={0}
        max={MAX_ZONE_FILL_OPACITY}
        step={0.05}
        value={zone.fillOpacity}
        onPointerDown={begin}
        onKeyDown={begin}
        onChange={(e) => {
          begin()
          setZoneLive(zone.id, { fillOpacity: Number(e.target.value) })
        }}
        onPointerUp={finish}
        onKeyUp={finish}
        onBlur={finish}
      />
      <span className="w-9 text-right tabular-nums">{Math.round(zone.fillOpacity * 100)} %</span>
    </label>
  )
}

export function ZoneControls({ zone, part }: { zone: Zone; part: Part }) {
  const updateZone = useDrillStore((s) => s.updateZone)
  const setZoneLive = useDrillStore((s) => s.setZoneLive)
  const editingCornersId = useToolStore((s) => s.editingCornersId)
  const setEditingCornersId = useToolStore((s) => s.setEditingCornersId)
  const editingCorners = editingCornersId === zone.id
  const extent = zoneExtent(zone)
  const cornerCount = zoneCorners(zone).length
  // A regular polygon in the current size of the zone; free corners can be moved afterwards.
  const setPolygon = (n: number) => updateZone(zone.id, { corners: regularPolygon(n, extent.width, extent.height) })

  if (part === 'main') {
    return (
      <>
        <span className="text-sm text-slate-300 tabular-nums" title="Größe der Zone">
          {formatMeters(extent.width)} × {formatMeters(extent.height)} m
        </span>
        <ColorPopover label="Füllung" colors={ZONE_COLORS} value={zone.fillColor} onSelect={(fillColor) => updateZone(zone.id, { fillColor })} />
        <ColorPopover label="Rand" colors={ZONE_COLORS} value={zone.color} onSelect={(color) => updateZone(zone.id, { color })} />
        <LabelInput value={zone.label} placeholder="z. B. Zone A" onChange={(label) => setZoneLive(zone.id, { label })} />
        {zone.shape === 'ellipse' && !zone.corners && (
          <button
            type="button"
            aria-pressed={zone.spot === true}
            title="Als weicher Lichtkreis ohne harten Rand zeigen, die Beschriftung groß darin – z. B. „Pressing-Falle“"
            onClick={() =>
              updateZone(
                zone.id,
                zone.spot
                  ? { spot: false }
                  : { spot: true, ...(zone.fillOpacity < SPOT_ZONE_MIN_OPACITY ? { fillColor: SPOT_ZONE_FILL, fillOpacity: SPOT_ZONE_MIN_OPACITY } : {}) },
              )
            }
            className={toggleButtonClass(zone.spot === true)}
          >
            ◉ Spotlight
          </button>
        )}
      </>
    )
  }

  return (
    <>
      {zone.shape === 'ellipse' ? (
        <>
          <button
            type="button"
            aria-pressed={editingCorners}
            title="Punkte einzeln verschieben, z. B. für Ei- oder Bohnenform"
            onClick={() => setEditingCornersId(editingCorners ? null : zone.id)}
            className={toggleButtonClass(editingCorners)}
          >
            {editingCorners ? 'Form fertig' : 'Form bearbeiten'}
          </button>
          {zone.corners && (
            <button type="button" className={buttonClass} onClick={() => updateZone(zone.id, { corners: null })}>
              Form zurücksetzen
            </button>
          )}
        </>
      ) : (
        <>
          <button
            type="button"
            aria-pressed={editingCorners}
            title="Ecken ziehst du direkt an den weißen Punkten; hier kommen neue Ecken an den Seiten dazu (Doppeltipp auf eine Ecke entfernt sie)"
            onClick={() => setEditingCornersId(editingCorners ? null : zone.id)}
            className={toggleButtonClass(editingCorners)}
          >
            {editingCorners ? 'Ecken fertig' : 'Ecken hinzufügen'}
          </button>
          {zone.corners && (
            <button type="button" className={buttonClass} onClick={() => updateZone(zone.id, { corners: null })}>
              Ecken zurücksetzen
            </button>
          )}
          <div role="group" aria-label="Vieleck" className="flex items-center gap-1" title="Gleichmäßiges Vieleck mit dieser Eckenzahl">
            <span className="text-sm text-slate-400">Vieleck</span>
            <button
              type="button"
              className={buttonClass}
              aria-label="Eine Ecke weniger"
              disabled={cornerCount <= MIN_POLYGON_CORNERS}
              onClick={() => setPolygon(cornerCount - 1)}
            >
              −
            </button>
            <span className="w-14 text-center text-sm text-slate-300 tabular-nums">{cornerCount} Ecken</span>
            <button
              type="button"
              className={buttonClass}
              aria-label="Eine Ecke mehr"
              disabled={cornerCount >= MAX_POLYGON_CORNERS}
              onClick={() => setPolygon(cornerCount + 1)}
            >
              +
            </button>
          </div>
        </>
      )}
      <OpacitySlider zone={zone} />
      <LineStylePicker
        pattern={zonePattern(zone)}
        weight={zone.weight ?? 'medium'}
        onPattern={(pattern) => pattern !== 'auto' && updateZone(zone.id, { pattern, dashed: pattern !== 'solid' })}
        onWeight={(weight) => updateZone(zone.id, { weight })}
      />
      {canRoundZone(zone) && (
        <button
          type="button"
          aria-pressed={zone.rounded === true}
          title="Ecken der Zone abrunden"
          onClick={() => updateZone(zone.id, { rounded: !zone.rounded })}
          className={toggleButtonClass(zone.rounded === true)}
        >
          Abrunden
        </button>
      )}
      {zone.shape === 'rect' && (
        <div role="group" aria-label="Minitore" className="flex items-center gap-1">
          <span className="text-sm text-slate-400">Tore</span>
          {ZONE_GOAL_OPTIONS.map((goals) => (
            <button
              key={goals}
              type="button"
              aria-pressed={zone.goals === goals}
              onClick={() => updateZone(zone.id, { goals })}
              className={`min-h-8 min-w-8 rounded-md px-2 text-sm ${
                zone.goals === goals ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {goals}
            </button>
          ))}
          {zone.goals > 0 && zone.corners && zone.corners.length !== 4 && (
            <span className="text-xs text-amber-300">Tore nur bei 4 Ecken</span>
          )}
        </div>
      )}
    </>
  )
}
