import type { Orientation } from '../field/orientation'
import { MOW_PATTERNS, resolveMowing, type Mowing, type MowKind, type MowPattern, type PitchStyle } from '../field/pitchStyle'
import { swatchBackground, type MowingChoice } from './pitchSwatch'

const usual = (mowing: Mowing): MowingChoice => ({ mowing, mowPattern: undefined })
const special = (pattern: MowPattern): MowingChoice => ({ mowing: MOW_PATTERNS.find((p) => p.value === pattern)!.mowing, mowPattern: pattern })

/** Patterns that come in several sizes */
const SIZES: Partial<Record<MowKind, { label: string; choice: MowingChoice }[]>> = {
  across: [
    { label: 'Schmal', choice: usual('acrossNarrow') },
    { label: 'Normal', choice: usual('across') },
    { label: 'Breit', choice: usual('acrossWide') },
  ],
  along: [
    { label: 'Schmal', choice: usual('alongNarrow') },
    { label: 'Normal', choice: usual('along') },
    { label: 'Breit', choice: usual('alongWide') },
  ],
  check: [
    { label: 'Fein', choice: special('checkFine') },
    { label: 'Groß', choice: usual('check') },
  ],
}

/**
 * Mowing pattern as picture buttons in the colors of the chosen design. "Senkrecht" and "Waagrecht"
 * mean what is seen on the screen, so in portrait they stand for the other mowing direction.
 */
export function MowingPicker({
  pitch,
  orientation,
  disabled = false,
  onChange,
}: {
  pitch: Pick<PitchStyle, 'color' | 'mowing' | 'mowPattern'>
  orientation: Orientation
  disabled?: boolean
  onChange: (choice: MowingChoice) => void
}) {
  const { color } = pitch
  const now = resolveMowing(pitch)
  const own = pitch.mowing !== undefined || pitch.mowPattern !== undefined
  const upright = orientation === 'portrait'
  const patterns: { label: string; kind: MowKind; choice: MowingChoice }[] = [
    { label: 'Senkrecht', kind: upright ? 'along' : 'across', choice: usual(upright ? 'along' : 'across') },
    { label: 'Waagrecht', kind: upright ? 'across' : 'along', choice: usual(upright ? 'across' : 'along') },
    { label: 'Diagonal', kind: 'diagonal', choice: special('diagonal') },
    { label: 'Karo', kind: 'check', choice: usual('check') },
    { label: 'Rauten', kind: 'diamond', choice: special('diamond') },
    { label: 'Kreise', kind: 'circles', choice: special('circles') },
    { label: 'Karo + Kreis', kind: 'checkCircle', choice: special('checkCircle') },
    { label: 'Strafraum', kind: 'boxCheck', choice: special('boxCheck') },
    { label: 'Ohne', kind: 'none', choice: usual('none') },
  ]
  const sizes = SIZES[now.kind]
  const isNow = (choice: MowingChoice) => {
    const r = resolveMowing({ color, ...choice })
    return r.kind === now.kind && r.count === now.count
  }
  const choose = (kind: MowKind, choice: MowingChoice) => {
    if (now.kind !== kind) onChange(choice)
    // Already shown by the design: keep its size, but hold on to it when another color is chosen later.
    else if (!own) onChange(sizes?.find((s) => isNow(s.choice))?.choice ?? choice)
  }
  return (
    <div className="flex flex-col gap-1.5" role="group" aria-label="Mähmuster">
      <div className="grid grid-cols-3 gap-1.5">
        {patterns.map(({ label, kind, choice }) => {
          const active = now.kind === kind
          return (
            <button
              key={label}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => choose(kind, choice)}
              className="flex min-h-11 flex-col gap-1 text-center text-xs text-slate-200 disabled:cursor-not-allowed"
            >
              <span
                className={`block h-8 w-full rounded-md border-2 ${active ? 'border-emerald-400 ring-2 ring-emerald-400/50' : 'border-slate-600'}`}
                style={{ background: swatchBackground(color, choice, orientation) }}
              />
              {label}
            </button>
          )
        })}
      </div>
      <div className="flex flex-wrap items-center gap-1">
        {sizes?.map(({ label, choice }) => {
          const active = isNow(choice)
          return (
            <button
              key={label}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              aria-label={`Muster ${label.toLowerCase()}`}
              onClick={() => onChange(choice)}
              className={`min-h-9 rounded-md px-2.5 text-xs ${active ? 'bg-emerald-700 text-white' : 'bg-slate-700 text-slate-200 hover:bg-slate-600'}`}
            >
              {label}
            </button>
          )
        })}
        {own && (
          <button
            type="button"
            disabled={disabled}
            title="Das Muster nehmen, das zur gewählten Farbe gehört"
            onClick={() => onChange({ mowing: undefined, mowPattern: undefined })}
            className="min-h-9 rounded-md bg-slate-700 px-2.5 text-xs text-slate-200 hover:bg-slate-600"
          >
            ↺ Wie Design
          </button>
        )}
      </div>
    </div>
  )
}
