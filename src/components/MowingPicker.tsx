import type { Orientation } from '../field/orientation'
import { resolveMowing, type Mowing, type PitchStyle } from '../field/pitchStyle'
import { swatchBackground } from './pitchSwatch'

type Kind = 'across' | 'along' | 'check' | 'none'

const WIDTHS: Record<'across' | 'along', { value: Mowing; label: string }[]> = {
  across: [
    { value: 'acrossNarrow', label: 'Schmal' },
    { value: 'across', label: 'Normal' },
    { value: 'acrossWide', label: 'Breit' },
  ],
  along: [
    { value: 'alongNarrow', label: 'Schmal' },
    { value: 'along', label: 'Normal' },
    { value: 'alongWide', label: 'Breit' },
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
  pitch: Pick<PitchStyle, 'color' | 'mowing'>
  orientation: Orientation
  disabled?: boolean
  onChange: (mowing: Mowing | undefined) => void
}) {
  const now = resolveMowing({ color: pitch.color, mowing: pitch.mowing, grid: 'none', orientation })
  const upright = orientation === 'portrait'
  const kinds: { kind: Kind; label: string }[] = [
    { kind: upright ? 'along' : 'across', label: 'Senkrecht' },
    { kind: upright ? 'across' : 'along', label: 'Waagrecht' },
    { kind: 'check', label: 'Karo' },
    { kind: 'none', label: 'Ohne' },
  ]
  const countOf = (mowing: Mowing) => resolveMowing({ color: pitch.color, mowing, grid: 'none', orientation }).count
  const choose = (kind: Kind) => {
    if (now.kind !== kind) return onChange(kind)
    // Already shown: keep its stripe width, but hold on to it when another color is chosen later.
    if (pitch.mowing === undefined) onChange((kind === 'across' || kind === 'along' ? WIDTHS[kind].find((w) => countOf(w.value) === now.count)?.value : undefined) ?? kind)
  }
  const border = (active: boolean) => (active ? 'border-emerald-400 ring-2 ring-emerald-400/50' : 'border-slate-600')
  return (
    <div className="flex flex-col gap-1.5" role="group" aria-label="Mähmuster">
      <div className="grid grid-cols-4 gap-1.5">
        {kinds.map(({ kind, label }) => {
          const active = now.kind === kind
          return (
            <button
              key={kind}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => choose(kind)}
              className="flex min-h-11 flex-col gap-1 text-center text-xs text-slate-200 disabled:cursor-not-allowed"
            >
              <span className={`block h-8 w-full rounded-md border-2 ${border(active)}`} style={{ background: swatchBackground(pitch.color, kind, orientation) }} />
              {label}
            </button>
          )
        })}
      </div>
      <div className="flex flex-wrap items-center gap-1">
        {(now.kind === 'across' || now.kind === 'along') &&
          WIDTHS[now.kind].map((w) => {
            const active = now.count === countOf(w.value)
            return (
              <button
                key={w.value}
                type="button"
                disabled={disabled}
                aria-pressed={active}
                aria-label={`Streifen ${w.label.toLowerCase()}`}
                onClick={() => onChange(w.value)}
                className={`min-h-9 rounded-md px-2.5 text-xs ${active ? 'bg-emerald-700 text-white' : 'bg-slate-700 text-slate-200 hover:bg-slate-600'}`}
              >
                {w.label}
              </button>
            )
          })}
        {pitch.mowing !== undefined && (
          <button
            type="button"
            disabled={disabled}
            title="Das Muster nehmen, das zur gewählten Farbe gehört"
            onClick={() => onChange(undefined)}
            className="min-h-9 rounded-md bg-slate-700 px-2.5 text-xs text-slate-200 hover:bg-slate-600"
          >
            ↺ Wie Design
          </button>
        )}
      </div>
    </div>
  )
}
