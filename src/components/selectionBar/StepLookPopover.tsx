import { DEFAULT_STEP_STYLE, MAX_STEP_SIZE, MIN_STEP_SIZE, STEP_POSITIONS, STEP_SHAPES, stepStyleOf } from '../../lines/steps'
import { LINE_COLORS } from '../../lines/styles'
import type { Line, StepStyle } from '../../model/types'
import { useDrillStore } from '../../store/drillStore'
import { Popover, PopoverSection } from '../Popover'
import { buttonClass } from '../ui'
import { useLiveStep } from './useLiveStep'

/** Badge colors: white, greys and black first, then the usual line colors. */
const STEP_COLORS: { value: string; name: string }[] = [
  { value: '#ffffff', name: 'Weiß' },
  { value: '#e5e7eb', name: 'Hellgrau' },
  { value: '#9ca3af', name: 'Grau' },
  { value: '#4b5563', name: 'Dunkelgrau' },
  { value: '#111827', name: 'Schwarz' },
  ...LINE_COLORS.filter((c) => c.value !== '#ffffff' && c.value !== '#111827'),
]

function Swatches({ label, value, onPick }: { label: string; value: string; onPick: (color: string) => void }) {
  return (
    <div role="group" aria-label={label} className="grid w-full grid-cols-8 gap-1.5">
      {STEP_COLORS.map((c) => (
        <button
          key={c.value}
          type="button"
          title={c.name}
          aria-label={`${label} ${c.name}`}
          aria-pressed={c.value === value}
          onClick={() => onPick(c.value)}
          className={`h-7 w-7 rounded-full border-2 ${c.value === value ? 'border-emerald-400 ring-2 ring-emerald-400/50' : 'border-slate-600'}`}
          style={{ backgroundColor: c.value }}
        />
      ))}
    </div>
  )
}

const chip = (on: boolean) => `min-h-9 flex-1 rounded-md px-2 text-sm ${on ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`

/**
 * "Nummer-Aussehen": colors, shape, size and place of the step numbers of the given lines
 * (in all scenes), or with "Auf alle Linien" of every line of the drill.
 */
export function StepLookPopover({ lines }: { lines: Line[] }) {
  const setLinesStepStyle = useDrillStore((s) => s.setLinesStepStyle)
  const slider = useLiveStep()
  if (lines.length === 0) return null
  const look = stepStyleOf(lines[0])
  const ids = lines.map((l) => l.id)
  const change = (patch: Partial<StepStyle>) => setLinesStepStyle(ids, patch)
  return (
    <Popover
      title="Farben, Form, Größe und Lage der Schritt-Nummern"
      label={
        <>
          <span
            aria-hidden
            className={`flex h-5 w-5 items-center justify-center text-[10px] font-bold ${look.shape === 'square' ? 'rounded' : 'rounded-full'}`}
            style={
              look.shape === 'outline'
                ? { border: `2px solid ${look.fill}`, background: '#fff', color: look.text }
                : { background: look.fill, color: look.text, border: '1px solid #fff' }
            }
          >
            1
          </span>
          Nummer-Aussehen
        </>
      }
    >
      <PopoverSection title={look.shape === 'outline' ? 'Ring' : 'Fläche'}>
        <Swatches label="Farbe" value={look.fill} onPick={(fill) => change({ fill })} />
      </PopoverSection>
      <PopoverSection title="Ziffern">
        <Swatches label="Ziffernfarbe" value={look.text} onPick={(text) => change({ text })} />
      </PopoverSection>
      <PopoverSection title="Form">
        <div className="flex w-full gap-1">
          {STEP_SHAPES.map((s) => (
            <button
              key={s.value}
              type="button"
              aria-pressed={look.shape === s.value}
              className={chip(look.shape === s.value)}
              // A ring has a light inside: white digits would vanish, so they take the ring color.
              onClick={() => change(s.value === 'outline' && look.text === '#ffffff' ? { shape: s.value, text: look.fill } : { shape: s.value })}
            >
              {s.label}
            </button>
          ))}
        </div>
      </PopoverSection>
      <PopoverSection title={`Größe ${Math.round(look.size * 100)} %`}>
        <input
          type="range"
          aria-label="Größe der Nummer"
          min={MIN_STEP_SIZE}
          max={MAX_STEP_SIZE}
          step={0.1}
          value={look.size}
          onPointerDown={slider.begin}
          onKeyDown={slider.begin}
          onChange={(e) => {
            slider.begin()
            setLinesStepStyle(ids, { size: Number(e.target.value) }, true)
          }}
          onPointerUp={slider.finish}
          onKeyUp={slider.finish}
          onBlur={slider.finish}
          className="w-full accent-emerald-500"
        />
      </PopoverSection>
      <PopoverSection title="Lage auf der Linie">
        <div className="flex w-full gap-1">
          {STEP_POSITIONS.map((p) => (
            <button key={p.value} type="button" aria-pressed={look.at === p.value} className={chip(look.at === p.value)} onClick={() => change({ at: p.value })}>
              {p.label}
            </button>
          ))}
        </div>
      </PopoverSection>
      <div className="flex w-full flex-wrap gap-1.5">
        <button
          type="button"
          className={buttonClass}
          title="Dieses Aussehen für die Nummern aller Linien der Übung (alle Szenen)"
          onClick={() => setLinesStepStyle('all', look)}
        >
          Auf alle Linien anwenden
        </button>
        <button type="button" className={buttonClass} title="Zurück zum schwarzen Kreis mit weißer Zahl" onClick={() => change(DEFAULT_STEP_STYLE)}>
          Standard
        </button>
      </div>
    </Popover>
  )
}
