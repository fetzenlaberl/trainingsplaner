import { useState } from 'react'
import { FIELD_TYPE_LABELS } from '../../field/dimensions'
import { PITCH_COLOR_ORDER, PITCH_COLORS } from '../../field/pitchColors'
import { GRID_LABELS } from '../../field/pitchGrid'
import type { PitchColor } from '../../field/pitchStyle'
import {
  BOARD_FIELD_TYPES,
  BOARD_GRIDS,
  BOARD_LINE_COLORS,
  backgroundPitches,
  PITCH_LAYOUTS,
  withLayout,
  withPitch,
  type BoardBackground,
  type BoardGrid,
  type BoardPitch,
  type PitchLayout,
} from '../../board/board'
import { PopoverSection } from '../Popover'
import { buttonClass, inputClass, toggleButtonClass } from '../ui'

const DEFAULT_PITCH: BoardPitch = { fieldType: 'full', color: 'grass' }

/** Page background: one or more pitches (field, color, grid, line color each) or paper. */
export function BackgroundPicker({ current, onPick }: { current: BoardBackground; onPick: (bg: BoardBackground) => void }) {
  const pitches = backgroundPitches(current)
  const layout: PitchLayout | 'single' | null = current.kind === 'pitches' ? current.layout : current.kind === 'pitch' ? 'single' : null
  const [chosen, setChosen] = useState(0)
  const index = Math.min(chosen, Math.max(0, pitches.length - 1))
  // Choosing a field or color on paper turns the page into one full pitch.
  const pitch = pitches[index] ?? DEFAULT_PITCH
  const base: BoardBackground = pitches.length > 0 ? current : { kind: 'pitch', ...DEFAULT_PITCH }
  const change = (next: BoardPitch) => onPick(withPitch(base, index, next))
  const set = <K extends keyof BoardPitch>(key: K, value: BoardPitch[K] | undefined) => {
    const next = { ...pitch }
    if (value === undefined) delete next[key]
    else next[key] = value as BoardPitch[K]
    change(next)
  }

  return (
    <>
      <PopoverSection title="Aufteilung">
        <div className="flex flex-wrap gap-1">
          <button type="button" aria-pressed={layout === 'single'} onClick={() => onPick(withLayout(base, 'single'))} className={toggleButtonClass(layout === 'single')}>
            1 Feld
          </button>
          {PITCH_LAYOUTS.map((l) => (
            <button
              key={l.value}
              type="button"
              aria-pressed={layout === l.value}
              title={l.value === 'notes' ? 'Taktikblatt: Thema, Datum, Gegner, Notizen und ein Feld' : undefined}
              onClick={() => onPick(withLayout(base, l.value))}
              className={toggleButtonClass(layout === l.value)}
            >
              {l.label}
            </button>
          ))}
        </div>
      </PopoverSection>
      <PopoverSection title="Spielfeld">
        {pitches.length > 1 && (
          <div className="flex w-full flex-wrap items-center gap-1">
            {pitches.map((_, i) => (
              <button key={i} type="button" aria-pressed={i === index} onClick={() => setChosen(i)} className={toggleButtonClass(i === index)}>
                Feld {i + 1}
              </button>
            ))}
            <button
              type="button"
              className={`${buttonClass} ml-auto`}
              title="Feldart, Farbe, Raster und Linienfarbe dieses Felds für alle Felder der Seite übernehmen"
              onClick={() => onPick(pitches.reduce<BoardBackground>((bg, _, i) => withPitch(bg, i, pitch), base))}
            >
              Für alle übernehmen
            </button>
          </div>
        )}
        <div className="flex flex-wrap gap-1">
          {BOARD_FIELD_TYPES.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={pitches.length > 0 && pitch.fieldType === f}
              onClick={() => set('fieldType', f)}
              className={toggleButtonClass(pitches.length > 0 && pitch.fieldType === f)}
            >
              {FIELD_TYPE_LABELS[f]}
            </button>
          ))}
        </div>
        <div className="grid w-full grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            Feldfarbe
            <select className={inputClass} value={pitch.color} onChange={(e) => set('color', e.target.value as PitchColor)}>
              {PITCH_COLOR_ORDER.map((c) => (
                <option key={c} value={c}>
                  {PITCH_COLORS[c].label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            Linienfarbe
            <select className={inputClass} value={pitch.lineColor ?? ''} onChange={(e) => set('lineColor', e.target.value || undefined)}>
              <option value="">Passend zur Feldfarbe</option>
              {BOARD_LINE_COLORS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            Raster
            <select className={inputClass} value={pitch.grid ?? 'none'} onChange={(e) => set('grid', e.target.value === 'none' ? undefined : (e.target.value as BoardGrid))}>
              <option value="none">{GRID_LABELS.none}</option>
              {BOARD_GRIDS.map((g) => (
                <option key={g} value={g}>
                  {GRID_LABELS[g]}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={`${buttonClass} self-end`}
            title="Weißes Feld mit schwarzen Linien (gut zum Ausdrucken)"
            onClick={() => change({ ...pitch, color: 'white', lineColor: '#111827' })}
          >
            Weiß / schwarze Linien
          </button>
        </div>
      </PopoverSection>
      <PopoverSection title="Papier">
        <div className="flex flex-wrap gap-1">
          {(
            [
              ['grid', 'Kariert'],
              ['lined', 'Liniert'],
              ['blank', 'Leer'],
            ] as const
          ).map(([kind, label]) => (
            <button key={kind} type="button" aria-pressed={current.kind === kind} onClick={() => onPick({ kind })} className={toggleButtonClass(current.kind === kind)}>
              {label}
            </button>
          ))}
        </div>
      </PopoverSection>
    </>
  )
}
