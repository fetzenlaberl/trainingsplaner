import { useRef } from 'react'
import { MAX_TEXT_SIZE, MIN_ITEM_SIZE, PLAYER_COLORS } from '../../items/palette'
import type { Item } from '../../model/types'
import { useDrillStore, type DrillContent } from '../../store/drillStore'
import { ColorSwatches } from '../controls'
import { Popover, PopoverSection } from '../Popover'
import { AlphaSlider } from './AlphaSlider'
import { LockButton } from './LockButton'

const GLOW_COLORS = [{ value: '#fde047', name: 'Gelb' }, { value: '#ffffff', name: 'Weiß' }, ...PLAYER_COLORS.filter((c) => c.value !== '#ffffff' && c.value !== '#facc15')]
const OUTLINE_COLORS = [{ value: '', name: 'Ohne', swatch: 'linear-gradient(135deg, transparent 45%, #f87171 45%, #f87171 55%, transparent 55%)' }, { value: '#000000', name: 'Schwarz' }, { value: '#ffffff', name: 'Weiß' }, ...PLAYER_COLORS.filter((c) => c.value !== '#ffffff')]

/** Slider that records one undo step per move (live changes in between). */
function useLiveStep() {
  const snapshot = useDrillStore((s) => s.snapshot)
  const pushHistory = useDrillStore((s) => s.pushHistory)
  const beforeRef = useRef<DrillContent | null>(null)
  return {
    begin: () => {
      beforeRef.current ??= snapshot()
    },
    finish: () => {
      if (beforeRef.current) pushHistory(beforeRef.current)
      beforeRef.current = null
    },
  }
}

/** "Aa Schrift ▾": size up to a headline, opacity, glow, outline, weight and fixing of a text. */
export function TextLookControls({ item }: { item: Item }) {
  const setTextLook = useDrillStore((s) => s.setTextLook)
  const setItemSize = useDrillStore((s) => s.setItemSize)
  const size = useLiveStep()
  const glow = useLiveStep()
  const ids = [item.id]
  return (
    <Popover label="Aa Schrift" title="Größe, Deckkraft, Leuchten, Umriss und Fixieren des Texts" width="w-96">
      <PopoverSection title="Größe">
        <label className="flex w-full items-center gap-2 text-sm text-slate-400">
          <input
            type="range"
            aria-label="Schriftgröße"
            className="flex-1 accent-emerald-500"
            min={MIN_ITEM_SIZE}
            max={MAX_TEXT_SIZE}
            step={0.25}
            value={item.size}
            onPointerDown={size.begin}
            onKeyDown={size.begin}
            onChange={(e) => {
              size.begin()
              useDrillStore.getState().setItemSizeLive(item.id, Number(e.target.value))
            }}
            onPointerUp={size.finish}
            onKeyUp={size.finish}
            onBlur={size.finish}
          />
          <span className="w-14 text-right tabular-nums">{Math.round(item.size * 100)} %</span>
        </label>
        <div className="flex gap-1">
          {[1, 3, 6, 12, 25].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setItemSize(item.id, value)}
              className={`min-h-8 rounded-md px-2 text-sm ${item.size === value ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-200 hover:bg-slate-600'}`}
            >
              {value === 1 ? 'Normal' : value === 25 ? 'Riesig' : `${value * 100} %`}
            </button>
          ))}
        </div>
      </PopoverSection>
      <PopoverSection title="Deckkraft und Schrift">
        <AlphaSlider ids={ids} value={item.alpha ?? 1} />
        <button
          type="button"
          aria-pressed={!item.textThin}
          onClick={() => setTextLook(ids, { textThin: !item.textThin })}
          className={`min-h-8 rounded-md px-3 text-sm font-bold ${item.textThin ? 'bg-slate-700 text-slate-200 hover:bg-slate-600' : 'bg-emerald-600 text-white'}`}
        >
          B Fett
        </button>
      </PopoverSection>
      <PopoverSection title="Leuchten">
        <label className="flex w-full items-center gap-2 text-sm text-slate-400">
          Stärke
          <input
            type="range"
            aria-label="Leuchtstärke"
            className="flex-1 accent-emerald-500"
            min={0}
            max={1}
            step={0.05}
            value={item.textGlow ?? 0}
            onPointerDown={glow.begin}
            onKeyDown={glow.begin}
            onChange={(e) => {
              glow.begin()
              setTextLook(ids, { textGlow: Number(e.target.value) }, false)
            }}
            onPointerUp={glow.finish}
            onKeyUp={glow.finish}
            onBlur={glow.finish}
          />
          <span className="w-10 text-right tabular-nums">{item.textGlow ? `${Math.round(item.textGlow * 100)} %` : 'aus'}</span>
        </label>
        <ColorSwatches
          label="Farbe"
          colors={GLOW_COLORS}
          value={item.glowColor ?? '#fde047'}
          // Picking a color switches the glow on when it is off.
          onSelect={(color) => setTextLook(ids, { glowColor: color === '#fde047' ? null : color, ...(item.textGlow ? {} : { textGlow: 0.6 }) })}
        />
      </PopoverSection>
      <PopoverSection title="Umriss">
        <ColorSwatches label="Farbe" colors={OUTLINE_COLORS} value={item.textOutline ?? ''} onSelect={(color) => setTextLook(ids, { textOutline: color || null })} />
      </PopoverSection>
      <PopoverSection title="Fixieren">
        <LockButton ids={ids} locked={item.locked === true} />
      </PopoverSection>
    </Popover>
  )
}
