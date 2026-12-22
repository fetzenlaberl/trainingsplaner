import { FIGURE_POSE_NAMES, FIGURE_POSE_ORDER } from '../PlayerFigures'
import { PLAYER_COLORS, PLAYER_SHAPES } from '../../items/palette'
import { ColorSwatches } from '../controls'
import type { FigurePose, GlowStyle, PlayerShape, SymbolStyle } from '../../model/types'
import { toggleButtonClass, buttonClass } from '../ui'
import { SHAPE_LABELS, SYMBOL_STYLES } from './options'

// Look settings shared by the single selection and the multi selection ("Mehr").
// With several objects, `value` is undefined when they differ (then no button is pressed).

const choiceClass = (on: boolean, extra = '') =>
  `min-h-8 rounded-md text-sm ${extra} ${on ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-700'}`

export function ShapePicker({ value, onChange }: { value: PlayerShape | undefined; onChange: (shape: PlayerShape) => void }) {
  return (
    <div role="group" aria-label="Form" className="flex gap-1 rounded-lg bg-slate-800 p-1">
      {PLAYER_SHAPES.map((shape) => (
        <button
          key={shape}
          type="button"
          title={SHAPE_LABELS[shape].name}
          aria-label={SHAPE_LABELS[shape].name}
          aria-pressed={value === shape}
          onClick={() => onChange(shape)}
          className={choiceClass(value === shape, 'min-w-8')}
        >
          {SHAPE_LABELS[shape].icon}
        </button>
      ))}
    </div>
  )
}

export function SymbolPicker({
  value,
  onChange,
}: {
  value: SymbolStyle | null | undefined
  onChange: (symbol: SymbolStyle | null) => void
}) {
  return (
    <div role="group" aria-label="Darstellung" className="flex gap-1 rounded-lg bg-slate-800 p-1" title="Bleibt für die nächsten, bis du es änderst">
      {SYMBOL_STYLES.map((o) => (
        <button key={o.label} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)} className={choiceClass(value === o.value, 'px-2')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function PosePicker({ value, onChange }: { value: FigurePose | undefined; onChange: (pose: FigurePose) => void }) {
  return (
    <div role="group" aria-label="Haltung" className="flex flex-wrap gap-1 rounded-lg bg-slate-800 p-1">
      {FIGURE_POSE_ORDER.map((pose) => (
        <button key={pose} type="button" aria-pressed={value === pose} onClick={() => onChange(pose)} className={choiceClass(value === pose, 'px-2')}>
          {FIGURE_POSE_NAMES[pose]}
        </button>
      ))}
    </div>
  )
}

export function HighlightButton({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      title="Leuchtenden Rahmen um den Spieler anzeigen"
      onClick={() => onChange(!on)}
      className={`${buttonClass} ${on ? 'bg-yellow-500 text-slate-900 hover:bg-yellow-400' : ''}`}
    >
      ✦ Hervorheben
    </button>
  )
}

/** Dark soft spotlight on the grass under the player (phase AB2). */
export function SpotButton({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      title="Dunkler, weicher Kreis auf dem Rasen unter dem Spieler – zieht den Blick auf ihn, auch in 3D"
      onClick={() => onChange(!on)}
      className={toggleButtonClass(on)}
    >
      ◉ Spotlight
    </button>
  )
}

export function FacingButton({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      title="Pfeil für die Blickrichtung anzeigen oder ausblenden"
      onClick={() => onChange(!on)}
      className={toggleButtonClass(on)}
    >
      ➤ Richtungspfeil
    </button>
  )
}

/** Border colors: the usual border first, then the player colors (with neon). */
const RIM_COLORS = [
  { value: '', name: 'Standard', swatch: 'linear-gradient(135deg, #ffffff 50%, #1f2937 50%)' },
  ...PLAYER_COLORS,
]

/** Border color of players and number/letter markers (only shown "with border"). */
export function RimPicker({ value, onChange }: { value: string | undefined; onChange: (rim: string | null) => void }) {
  return <ColorSwatches label="Randfarbe" colors={RIM_COLORS} value={value ?? 'mixed'} onSelect={(rim) => onChange(rim || null)} />
}

/** Glow colors: the usual yellow first, then white and the player colors (with neon). */
const GLOW_COLORS = [
  { value: '', name: 'Gelb (Standard)', swatch: '#fde047' },
  { value: '#ffffff', name: 'Weiß' },
  ...PLAYER_COLORS.filter((c) => c.value !== '#ffffff' && c.value !== '#facc15'),
]

/** Color of the highlight glow; picking one also switches the highlight on. */
export function GlowColorPicker({ value, onChange }: { value: string | undefined; onChange: (color: string | null) => void }) {
  return <ColorSwatches label="Leuchtfarbe" colors={GLOW_COLORS} custom value={value ?? 'mixed'} onSelect={(color) => onChange(color || null)} />
}

const GLOW_FORMS: { value: GlowStyle; name: string; icon: string }[] = [
  { value: 'ring', name: 'Ring', icon: '◯' },
  { value: 'double', name: 'Doppelring', icon: '◎' },
  { value: 'dashed', name: 'Gestrichelt', icon: '◌' },
  { value: 'disc', name: 'Scheibe', icon: '●' },
  { value: 'halo', name: 'Weicher Schein', icon: '✺' },
]
const GLOW_SIZES = [0.6, 0.8, 1, 1.3, 1.6, 2, 2.5]
const GLOW_SHADES = [0, 0.25, 0.5, 0.75, 1]

/** Form, size and soft shadow (dark inside, lighter outwards) of the highlight; any change also switches the highlight on. */
export function GlowLookPicker({
  style,
  size,
  shade,
  onChange,
}: {
  style: GlowStyle | undefined
  size: number | undefined
  shade: number | undefined
  onChange: (look: { style?: GlowStyle; size?: number; shade?: number }) => void
}) {
  const select = 'min-h-8 rounded-md border border-slate-700 bg-slate-800 px-1 text-sm text-slate-200'
  return (
    <div className="flex flex-wrap items-center gap-1">
      <div role="group" aria-label="Form der Hervorhebung" className="flex gap-1 rounded-lg bg-slate-800 p-1">
        {GLOW_FORMS.map((f) => (
          <button key={f.value} type="button" title={f.name} aria-label={f.name} aria-pressed={style === f.value} onClick={() => onChange({ style: f.value })} className={choiceClass(style === f.value, 'min-w-8')}>
            {f.icon}
          </button>
        ))}
      </div>
      <select aria-label="Größe der Hervorhebung" title="Größe der Hervorhebung" className={select} value={size ?? 1} onChange={(e) => onChange({ size: Number(e.target.value) })}>
        {GLOW_SIZES.map((v) => (
          <option key={v} value={v}>
            Größe {Math.round(v * 100)} %
          </option>
        ))}
      </select>
      <select aria-label="Schatten der Hervorhebung" title="Weicher Schatten, innen dunkel und nach außen heller" className={select} value={shade ?? 0} onChange={(e) => onChange({ shade: Number(e.target.value) })}>
        {GLOW_SHADES.map((v) => (
          <option key={v} value={v}>
            {v === 0 ? 'Kein Schatten' : `Schatten ${Math.round(v * 100)} %`}
          </option>
        ))}
      </select>
    </div>
  )
}
