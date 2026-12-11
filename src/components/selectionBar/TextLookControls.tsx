import { useLiveStep } from './useLiveStep'
import { MAX_TEXT_SIZE, MIN_ITEM_SIZE, PLAYER_COLORS } from '../../items/palette'
import type { Item, TextAlign } from '../../model/types'
import { DEFAULT_BAND_ALPHA, MAX_LINE_HEIGHT, MIN_LINE_HEIGHT } from '../../items/textLook'
import { useDrillStore } from '../../store/drillStore'
import type { TextLook } from '../../store/textActions'
import { fontStack, TEXT_FAMILIES } from '../../items/fonts'
import { ColorSwatches } from '../controls'
import { Popover, PopoverSection } from '../Popover'
import { AlphaSlider } from './AlphaSlider'
import { LockButton } from './LockButton'

const GLOW_COLORS = [{ value: '#fde047', name: 'Gelb' }, { value: '#ffffff', name: 'Weiß' }, ...PLAYER_COLORS.filter((c) => c.value !== '#ffffff' && c.value !== '#facc15')]
const OUTLINE_COLORS = [{ value: '', name: 'Ohne', swatch: 'linear-gradient(135deg, transparent 45%, #f87171 45%, #f87171 55%, transparent 55%)' }, { value: '#000000', name: 'Schwarz' }, { value: '#ffffff', name: 'Weiß' }, ...PLAYER_COLORS.filter((c) => c.value !== '#ffffff')]

/** One-tap looks, as known from tactics apps. */
const QUICK_STYLES: { name: string; title: string; look: TextLook }[] = [
  {
    name: 'Rasen-Schriftzug',
    title: 'Riesig, weiß, halb durchsichtig, kräftig – flach auf den Rasen gemalt, unter allem anderen',
    look: { textFlat: true, textFamily: 'heavy', textCaps: true, color: '#ffffff', alpha: 0.25, size: 12, textGlow: null, textOutline: null, textSpacing: null, textThin: false, textItalic: false },
  },
  {
    name: 'Neon',
    title: 'Leuchtend im Vordergrund',
    look: { textFlat: false, textGlow: 0.9, glowColor: '#22d3ee', color: '#ffffff', alpha: null, textOutline: null, textThin: false },
  },
  {
    name: 'Hinweis',
    title: 'Klein, weiß, fett, Großbuchstaben',
    look: { textFlat: false, textFamily: null, textCaps: true, color: '#ffffff', alpha: null, size: 1, textGlow: null, textOutline: null, textSpacing: null, textThin: false, textItalic: false },
  },
  {
    name: 'Kopfzeile',
    title: 'Technische Schrift mit Abstand, hellblau',
    look: { textFlat: false, textFamily: 'mono', textCaps: true, textSpacing: 0.35, color: '#38bdf8', alpha: null, size: 1, textGlow: null, textOutline: null, textThin: false, textItalic: false },
  },
]

const ALIGNS: { value: TextAlign | null; name: string; icon: string }[] = [
  { value: 'left', name: 'Links', icon: '⇤' },
  { value: null, name: 'Mitte', icon: '↔' },
  { value: 'right', name: 'Rechts', icon: '⇥' },
]

const BAND_COLORS = [
  { value: '', name: 'Ohne', swatch: 'linear-gradient(135deg, transparent 45%, #f87171 45%, #f87171 55%, transparent 55%)' },
  { value: '#000000', name: 'Schwarz' },
  { value: '#ffffff', name: 'Weiß' },
  ...PLAYER_COLORS.filter((c) => c.value !== '#ffffff' && c.value !== '#111827'),
]

const chip = (on: boolean) => `min-h-8 rounded-md px-2.5 text-sm ${on ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-200 hover:bg-slate-600'}`

/** "Aa Schrift ▾": size up to a headline, opacity, glow, outline, weight and fixing of a text. */
export function TextLookControls({ item }: { item: Item }) {
  const setTextLook = useDrillStore((s) => s.setTextLook)
  const setItemSize = useDrillStore((s) => s.setItemSize)
  const size = useLiveStep()
  const glow = useLiveStep()
  const spacing = useLiveStep()
  const lineHeight = useLiveStep()
  const tilt = useLiveStep()
  const bandAlpha = useLiveStep()
  const ids = [item.id]
  return (
    <Popover label="Aa Schrift" title="Schnell-Stile, Schriftart, Größe, Deckkraft, Leuchten, Umriss, Ebene und Fixieren des Texts" width="w-96">
      <PopoverSection title="Schnell-Stile">
        <div className="flex flex-wrap gap-1">
          {QUICK_STYLES.map((q) => (
            <button key={q.name} type="button" title={q.title} onClick={() => setTextLook(ids, q.look)} className={chip(false)}>
              {q.name}
            </button>
          ))}
        </div>
      </PopoverSection>
      <PopoverSection title="Ebene">
        <div role="group" aria-label="Ebene" className="flex gap-1">
          <button type="button" aria-pressed={!item.textFlat} onClick={() => setTextLook(ids, { textFlat: false })} className={chip(!item.textFlat)} title="Über allem, steht in 3D aufrecht">
            Vordergrund
          </button>
          <button type="button" aria-pressed={item.textFlat === true} onClick={() => setTextLook(ids, { textFlat: true })} className={chip(item.textFlat === true)} title="Flach auf den Rasen gemalt: unter Zonen, Linien und Objekten, kippt in 3D mit dem Boden">
            Auf dem Rasen
          </button>
        </div>
        {!item.textFlat && (
          <label className="flex w-full items-center gap-2 text-sm text-slate-400" title="In der 3D-Ansicht lehnt der Text nach hinten – 0° steht aufrecht, 90° liegt flach">
            Neigung in 3D
            <input
              type="range"
              aria-label="Neigung in 3D"
              className="flex-1 accent-emerald-500"
              min={0}
              max={90}
              step={5}
              value={item.textTilt ?? 0}
              onPointerDown={tilt.begin}
              onKeyDown={tilt.begin}
              onChange={(e) => {
                tilt.begin()
                setTextLook(ids, { textTilt: Number(e.target.value) }, false)
              }}
              onPointerUp={tilt.finish}
              onKeyUp={tilt.finish}
              onBlur={tilt.finish}
            />
            <span className="w-16 text-right tabular-nums">{item.textTilt ? `${item.textTilt}°` : 'aufrecht'}</span>
          </label>
        )}
      </PopoverSection>
      <PopoverSection title="Schriftart">
        <div role="group" aria-label="Schriftart" className="flex flex-wrap gap-1">
          {TEXT_FAMILIES.map((f) => (
            <button
              key={f.name}
              type="button"
              aria-pressed={(item.textFamily ?? null) === f.value}
              onClick={() => setTextLook(ids, { textFamily: f.value })}
              className={chip((item.textFamily ?? null) === f.value)}
              style={{ fontFamily: fontStack(f.value ?? undefined), fontWeight: 700 }}
            >
              {f.name}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1">
          <button type="button" aria-pressed={!item.textThin} onClick={() => setTextLook(ids, { textThin: !item.textThin })} className={`${chip(!item.textThin)} font-bold`}>
            B Fett
          </button>
          <button type="button" aria-pressed={item.textItalic === true} onClick={() => setTextLook(ids, { textItalic: !item.textItalic })} className={`${chip(item.textItalic === true)} italic`}>
            I Kursiv
          </button>
          <button type="button" aria-pressed={item.textCaps === true} onClick={() => setTextLook(ids, { textCaps: !item.textCaps })} className={chip(item.textCaps === true)} title="Text in Großbuchstaben anzeigen">
            AA Groß
          </button>
        </div>
        <label className="flex w-full items-center gap-2 text-sm text-slate-400">
          Abstand
          <input
            type="range"
            aria-label="Buchstabenabstand"
            className="flex-1 accent-emerald-500"
            min={0}
            max={1}
            step={0.05}
            value={item.textSpacing ?? 0}
            onPointerDown={spacing.begin}
            onKeyDown={spacing.begin}
            onChange={(e) => {
              spacing.begin()
              setTextLook(ids, { textSpacing: Number(e.target.value) }, false)
            }}
            onPointerUp={spacing.finish}
            onKeyUp={spacing.finish}
            onBlur={spacing.finish}
          />
          <span className="w-10 text-right tabular-nums">{item.textSpacing ? `${Math.round(item.textSpacing * 100)} %` : 'aus'}</span>
        </label>
      </PopoverSection>
      <PopoverSection title="Absatz">
        <div role="group" aria-label="Ausrichtung" className="flex gap-1">
          {ALIGNS.map((a) => (
            <button
              key={a.name}
              type="button"
              aria-pressed={(item.textAlign ?? null) === a.value}
              onClick={() => setTextLook(ids, { textAlign: a.value })}
              className={chip((item.textAlign ?? null) === a.value)}
              title={`Zeilen ${a.name.toLowerCase()} ausrichten`}
            >
              {a.icon} {a.name}
            </button>
          ))}
        </div>
        <label className="flex w-full items-center gap-2 text-sm text-slate-400">
          Zeilenabstand
          <input
            type="range"
            aria-label="Zeilenabstand"
            className="flex-1 accent-emerald-500"
            min={MIN_LINE_HEIGHT}
            max={MAX_LINE_HEIGHT}
            step={0.05}
            value={item.textLineHeight ?? 1}
            onPointerDown={lineHeight.begin}
            onKeyDown={lineHeight.begin}
            onChange={(e) => {
              lineHeight.begin()
              setTextLook(ids, { textLineHeight: Number(e.target.value) }, false)
            }}
            onPointerUp={lineHeight.finish}
            onKeyUp={lineHeight.finish}
            onBlur={lineHeight.finish}
          />
          <span className="w-10 text-right tabular-nums">{Math.round((item.textLineHeight ?? 1) * 100)} %</span>
        </label>
        <p className="text-xs text-slate-500">Neue Zeile beim Schreiben mit der Eingabetaste.</p>
      </PopoverSection>
      <PopoverSection title="Hinterlegung">
        <ColorSwatches
          label="Farbe"
          colors={BAND_COLORS}
          value={item.textBand ?? ''}
          onSelect={(color) => setTextLook(ids, { textBand: color || null })}
          custom
        />
        {item.textBand && (
          <label className="flex w-full items-center gap-2 text-sm text-slate-400">
            Deckkraft
            <input
              type="range"
              aria-label="Deckkraft der Hinterlegung"
              className="flex-1 accent-emerald-500"
              min={0.1}
              max={1}
              step={0.05}
              value={item.textBandAlpha ?? DEFAULT_BAND_ALPHA}
              onPointerDown={bandAlpha.begin}
              onKeyDown={bandAlpha.begin}
              onChange={(e) => {
                bandAlpha.begin()
                setTextLook(ids, { textBandAlpha: Number(e.target.value) }, false)
              }}
              onPointerUp={bandAlpha.finish}
              onKeyUp={bandAlpha.finish}
              onBlur={bandAlpha.finish}
            />
            <span className="w-10 text-right tabular-nums">{Math.round((item.textBandAlpha ?? DEFAULT_BAND_ALPHA) * 100)} %</span>
          </label>
        )}
      </PopoverSection>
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
      <PopoverSection title="Deckkraft">
        <AlphaSlider ids={ids} value={item.alpha ?? 1} />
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
          custom
        />
      </PopoverSection>
      <PopoverSection title="Umriss">
        <ColorSwatches label="Farbe" colors={OUTLINE_COLORS} value={item.textOutline ?? ''} onSelect={(color) => setTextLook(ids, { textOutline: color || null })} custom />
      </PopoverSection>
      <PopoverSection title="Fixieren">
        <LockButton ids={ids} locked={item.locked === true} />
      </PopoverSection>
    </Popover>
  )
}
