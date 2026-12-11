import { TEXT_FAMILIES, type TextFamily } from '../../items/fonts'
import {
  TAIL_ARROWS,
  TAIL_PICKER,
  TEXTBOX_FONTS,
  TEXTBOX_SHAPES,
  TEXTBOX_WIDTHS,
  type TextBoxFont,
  type TextBoxShape,
  type TextBoxStyle,
  type TextBoxWidth,
} from '../../items/textBoxStyle'
import type { Item } from '../../model/types'
import { useDrillStore } from '../../store/drillStore'
import { LineStylePicker } from '../LineStylePicker'
import { ColorSwatches } from '../controls'
import { Popover, PopoverSection } from '../Popover'
import { buttonClass } from '../ui'
import { BORDER_OPTIONS, selectClass, TEXT_COLORS } from './options'

/** Frame of a text box: color, thickness (or none) and pattern. */
export function TextBoxFrame({ item }: { item: Item }) {
  const setTextBoxStyle = useDrillStore((s) => s.setTextBoxStyle)
  const box = item.box
  const change = (c: Partial<TextBoxStyle>) => setTextBoxStyle(item.id, c)
  const none = box?.borderWeight === 'none'
  const current = BORDER_OPTIONS.find((c) => c.value === (box?.border ?? ''))
  return (
    <Popover
      title={`Rand: ${none ? 'kein' : (current?.name ?? box?.border ?? '')}`}
      label={
        <>
          <span
            aria-hidden
            className="h-5 w-5 rounded-md border-[3px] bg-transparent"
            style={{
              borderColor: none ? 'transparent' : (box?.border ?? '#64748b'),
              borderStyle: box?.borderPattern && box.borderPattern !== 'solid' ? 'dashed' : 'solid',
              outline: none ? '1px dashed #64748b' : undefined,
            }}
          />
          <span className="hidden sm:inline">Rand</span>
        </>
      }
    >
      <PopoverSection title="Farbe">
        <ColorSwatches
          label="Randfarbe"
          colors={BORDER_OPTIONS}
          value={box?.border ?? ''}
          onSelect={(border) => change({ border: border || undefined, borderWeight: none ? undefined : box?.borderWeight })}
          custom
        />
      </PopoverSection>
      <PopoverSection title="Stärke und Muster">
        <button
          type="button"
          aria-pressed={none}
          className={none ? buttonClass.replace('bg-slate-800', 'bg-emerald-700') : buttonClass}
          onClick={() => change({ borderWeight: none ? undefined : 'none' })}
        >
          Kein Rand
        </button>
        <LineStylePicker
          pattern={box?.borderPattern ?? 'solid'}
          weight={box?.borderWeight && box.borderWeight !== 'none' ? box.borderWeight : box?.border || box?.noFill ? 'medium' : 'thin'}
          onPattern={(pattern) => pattern !== 'auto' && change({ borderPattern: pattern, borderWeight: none ? undefined : box?.borderWeight })}
          onWeight={(borderWeight) => change({ borderWeight })}
        />
      </PopoverSection>
    </Popover>
  )
}

/** Shape, width, font, border and tail of a text box or speech bubble. */
export function TextBoxControls({ item }: { item: Item }) {
  const setTextBoxStyle = useDrillStore((s) => s.setTextBoxStyle)
  const box = item.box
  const change = (c: Partial<TextBoxStyle>) => setTextBoxStyle(item.id, c)
  const toggle = (active: boolean) =>
    active ? buttonClass.replace('bg-slate-800', 'bg-emerald-700').replace('hover:bg-slate-700', 'hover:bg-emerald-600') : buttonClass
  return (
    <>
      <label className="flex items-center gap-1 text-sm text-slate-400">
        Form
        <select className={selectClass} value={box?.shape ?? 'rounded'} onChange={(e) => change({ shape: e.target.value as TextBoxShape })}>
          {TEXTBOX_SHAPES.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-1 text-sm text-slate-400">
        Breite
        <select
          className={selectClass}
          value={box?.w !== undefined ? 'own' : (box?.width ?? 'normal')}
          title="Oder die Ecke der Blase auf dem Feld ziehen"
          onChange={(e) => e.target.value !== 'own' && change({ width: e.target.value as TextBoxWidth, w: undefined, h: undefined })}
        >
          {TEXTBOX_WIDTHS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
          {box?.w !== undefined && <option value="own">Eigene ({Math.round(box.w)} m)</option>}
        </select>
      </label>
      <label className="flex items-center gap-1 text-sm text-slate-400">
        Schrift
        <select className={selectClass} value={box?.font ?? 'medium'} onChange={(e) => change({ font: e.target.value as TextBoxFont })}>
          {TEXTBOX_FONTS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <button type="button" aria-pressed={!!box?.bold} className={`${toggle(!!box?.bold)} font-bold`} title="Fett" onClick={() => change({ bold: !box?.bold })}>
        F
      </button>
      <button type="button" aria-pressed={!!box?.italic} className={`${toggle(!!box?.italic)} italic`} title="Kursiv" onClick={() => change({ italic: !box?.italic })}>
        K
      </button>
      <select
        aria-label="Schriftart"
        title="Schriftart"
        className="min-h-8 rounded-md bg-slate-800 px-2 text-sm text-slate-200"
        value={box?.family ?? ''}
        onChange={(e) => change({ family: (e.target.value || undefined) as TextFamily | undefined })}
      >
        {TEXT_FAMILIES.map((f) => (
          <option key={f.name} value={f.value ?? ''}>
            {f.name}
          </option>
        ))}
      </select>
      <ColorSwatches
        label="Schrift"
        colors={[{ value: '', name: 'Automatisch (schwarz oder weiß)', swatch: 'linear-gradient(135deg, #111827 50%, #ffffff 50%)' }, ...TEXT_COLORS]}
        value={box?.textColor ?? ''}
        onSelect={(textColor) => change({ textColor: textColor || undefined })}
        custom
      />
      <div role="group" aria-label="Zipfel" className="flex items-center gap-1">
        <span className="text-sm text-slate-400" title="Sprechblase: Richtung des Zipfels; die orange Spitze auf dem Feld lässt sich frei ziehen">
          Zipfel
        </span>
        <div className="grid grid-cols-3 gap-0.5">
          {TAIL_PICKER.map((dir) => {
            const active = (box?.tail ?? null) === dir && (dir === null || !box?.tailTip)
            return (
              <button
                key={dir ?? 'none'}
                type="button"
                aria-pressed={active}
                aria-label={dir ? `Zipfel ${TAIL_ARROWS[dir]}` : 'Kein Zipfel'}
                title={dir ? `Zipfel ${TAIL_ARROWS[dir]}` : 'Kein Zipfel'}
                className={`h-5 w-6 rounded text-xs leading-none ${active ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
                onClick={() => change({ tail: dir ?? undefined, tailTip: undefined })}
              >
                {dir ? TAIL_ARROWS[dir] : '·'}
              </button>
            )
          })}
        </div>
        {box?.tail && (
          <>
            <button
              type="button"
              aria-pressed={box.tailKind !== 'thought'}
              className={toggle(box.tailKind !== 'thought')}
              onClick={() => change({ tailKind: 'speech' })}
            >
              Sprechen
            </button>
            <button
              type="button"
              aria-pressed={box.tailKind === 'thought'}
              className={toggle(box.tailKind === 'thought')}
              onClick={() => change({ tailKind: 'thought' })}
            >
              Denken
            </button>
          </>
        )}
      </div>
    </>
  )
}
