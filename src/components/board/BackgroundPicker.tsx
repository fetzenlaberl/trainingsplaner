import { FIELD_TYPE_LABELS } from '../../field/dimensions'
import { PITCH_COLOR_ORDER, PITCH_COLORS } from '../../field/pitchColors'
import { GRID_LABELS } from '../../field/pitchGrid'
import type { PitchColor } from '../../field/pitchStyle'
import { BOARD_FIELD_TYPES, BOARD_GRIDS, type BoardBackground, type BoardGrid } from '../../board/board'
import { PopoverSection } from '../Popover'
import { inputClass, toggleButtonClass } from '../ui'

type PitchBackground = Extract<BoardBackground, { kind: 'pitch' }>

/** Page background: a pitch (field, color, grid like in the editor) or paper. */
export function BackgroundPicker({ current, onPick }: { current: BoardBackground; onPick: (bg: BoardBackground) => void }) {
  const pitch: PitchBackground | null = current.kind === 'pitch' ? current : null
  // Choosing a color or grid on paper turns the page into a full pitch.
  const base: PitchBackground = pitch ?? { kind: 'pitch', fieldType: 'full', color: 'grass' }
  const withGrid = (bg: PitchBackground, grid: BoardGrid | 'none'): PitchBackground => {
    const { grid: _old, ...rest } = bg
    void _old
    return grid === 'none' ? rest : { ...rest, grid }
  }
  return (
    <>
      <PopoverSection title="Spielfeld">
        <div className="flex flex-wrap gap-1">
          {BOARD_FIELD_TYPES.map((f) => (
            <button key={f} type="button" aria-pressed={pitch?.fieldType === f} onClick={() => onPick({ ...base, fieldType: f })} className={toggleButtonClass(pitch?.fieldType === f)}>
              {FIELD_TYPE_LABELS[f]}
            </button>
          ))}
        </div>
        <div className="grid w-full grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            Feldfarbe
            <select className={inputClass} value={base.color} onChange={(e) => onPick({ ...base, color: e.target.value as PitchColor })}>
              {PITCH_COLOR_ORDER.map((c) => (
                <option key={c} value={c}>
                  {PITCH_COLORS[c].label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            Raster
            <select className={inputClass} value={base.grid ?? 'none'} onChange={(e) => onPick(withGrid(base, e.target.value as BoardGrid | 'none'))}>
              <option value="none">{GRID_LABELS.none}</option>
              {BOARD_GRIDS.map((g) => (
                <option key={g} value={g}>
                  {GRID_LABELS[g]}
                </option>
              ))}
            </select>
          </label>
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
