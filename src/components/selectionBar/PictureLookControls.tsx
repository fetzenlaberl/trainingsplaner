import { getViewport } from '../../field/dimensions'
import { CREST_SIZE, IMAGE_BASE_WIDTH, maxItemSize, MIN_ITEM_SIZE } from '../../items/palette'
import type { Item } from '../../model/types'
import { useDrillStore } from '../../store/drillStore'
import { Popover, PopoverSection } from '../Popover'
import { AlphaSlider } from './AlphaSlider'
import { LockButton } from './LockButton'
import { useLiveStep } from './useLiveStep'

const chip = (on: boolean) => `min-h-8 rounded-md px-2.5 text-sm ${on ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-200 hover:bg-slate-600'}`

/** Width of a picture or crest at size 1 (meters); a crest is CREST_SIZE high, about 0.8 of that wide. */
function baseWidth(type: 'image' | 'crest'): number {
  return type === 'image' ? IMAGE_BASE_WIDTH : CREST_SIZE * 0.8
}

/**
 * "🖼 Bild ▾" for pictures and crests (logos): size up to the width of the pitch, opacity,
 * layer (in front or painted on the grass, flat in 3D) and fixing.
 */
export function PictureLookControls({ item, type }: { item: Item; type: 'image' | 'crest' }) {
  const setItemSize = useDrillStore((s) => s.setItemSize)
  const setPictureFlat = useDrillStore((s) => s.setPictureFlat)
  const fieldWidth = useDrillStore((s) => getViewport(s.fieldType, s.pitch.area, s.pitch.surround).height)
  const size = useLiveStep()
  const ids = [item.id]
  const max = maxItemSize(type)
  // "Feldbreite": as wide as the pitch is (across), within the largest size.
  const pitchWide = Math.min(max, Math.round((fieldWidth / baseWidth(type)) * 100) / 100)
  const meters = Math.round(baseWidth(type) * item.size * 10) / 10
  return (
    <Popover label={type === 'crest' ? '🛡 Wappen' : '🖼 Bild'} title="Größe bis zur Feldbreite, Deckkraft, Ebene und Fixieren" width="w-96">
      <PopoverSection title="Ebene">
        <div role="group" aria-label="Ebene" className="flex gap-1">
          <button type="button" aria-pressed={!item.flat} onClick={() => setPictureFlat(ids, false)} className={chip(!item.flat)} title={type === 'crest' ? 'Über allem, steht in 3D aufrecht' : 'Über Zonen und Linien'}>
            Vordergrund
          </button>
          <button
            type="button"
            aria-pressed={item.flat === true}
            onClick={() => setPictureFlat(ids, true)}
            className={chip(item.flat === true)}
            title="Wie aufs Feld projiziert: unter Zonen, Linien und Spielern, liegt in 3D flach auf dem Rasen"
          >
            Auf dem Rasen
          </button>
        </div>
      </PopoverSection>
      <PopoverSection title="Größe">
        <label className="flex w-full items-center gap-2 text-sm text-slate-400">
          <input
            type="range"
            aria-label="Bildgröße"
            className="flex-1 accent-emerald-500"
            min={MIN_ITEM_SIZE}
            max={max}
            step={0.05}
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
          <span className="w-16 text-right tabular-nums">{String(meters).replace('.', ',')} m</span>
        </label>
        <div className="flex flex-wrap gap-1">
          <button type="button" onClick={() => setItemSize(item.id, 1)} className={chip(item.size === 1)}>
            Normal
          </button>
          <button type="button" onClick={() => setItemSize(item.id, Math.min(max, pitchWide / 2))} className={chip(item.size === Math.min(max, pitchWide / 2))}>
            Halbe Feldbreite
          </button>
          <button type="button" onClick={() => setItemSize(item.id, pitchWide)} className={chip(item.size === pitchWide)} title="So breit wie das Feld">
            Feldbreite
          </button>
        </div>
      </PopoverSection>
      <PopoverSection title="Deckkraft">
        <AlphaSlider ids={ids} value={item.alpha ?? 1} />
      </PopoverSection>
      <PopoverSection title="Fixieren">
        <LockButton ids={ids} locked={item.locked === true} />
      </PopoverSection>
    </Popover>
  )
}
