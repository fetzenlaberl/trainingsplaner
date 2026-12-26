import { MarkLabelEditor } from './MarkLabelEditor'
import { TitleCardSection } from './TitleCardSection'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { FIELD_TYPE_LABELS, FIELD_TYPES } from '../field/dimensions'
import type { Orientation } from '../field/orientation'
import {
  GRID_LABEL_KINDS,
  GRID_LABEL_POSITIONS,
  GRID_LABEL_SIZES,
  GRID_LABELS,
  GRID_GROUPS,
  LIGHT_SOURCES,
  LIGHTING_OPTIONS,
  ORIENTATION_LABELS,
  PITCH_COLOR_ORDER,
  PITCH_COLORS,
  PITCH_LINE_COLORS,
  PITCH_LINE_WIDTHS,
  FUNCTIONAL_ZONES,
  FUNNEL_ALPHAS,
  FUNNEL_COLORS,
  FUNNEL_LIMITS,
  funnelLook,
  FUNNEL_PRESETS,
  funnelSizes,
  marksAlpha,
  MARKS_ALPHAS,
  marksRange,
  resolveLighting,
  type FunnelKind,
  type GridLabelStyle,
  type GridType,
} from '../field/pitchStyle'
import { useDrillStore } from '../store/drillStore'
import { clampFootnoteTilt, cornerPlace, FOOTNOTE_POSITIONS, FOOTNOTE_SIZES, footnoteText, MAX_FOOTNOTE_TILT, MIN_FOOTNOTE_OPACITY, useFootnoteStore, type FootnotePosition, type FootnoteSize } from '../settings/footnote'
import { useLayoutStore } from '../store/layoutStore'
import { CustomGridDialog } from './CustomGridDialog'
import { SurroundControls } from './SurroundControls'
import { SURROUND_OPTIONS } from '../field/surround'
import { AreaInputs } from './EmptyFieldControls'
import { GradientDialog } from './GradientDialog'
import { LightingDialog } from './LightingDialog'
import { MowingPicker } from './MowingPicker'
import { swatchBackground, turfBackground } from './pitchSwatch'
import { TurfEditor } from './TurfEditor'
import { useTurfEditor } from '../store/turfEditorStore'
import { buttonClass } from './ui'
import { TRAINER_ZONE_SETS, TRAINER_ZONE_SHAPES, trainerZones, type TrainerZoneShape } from '../model/extraTemplates/trainerZones'
import { ColorSwatches } from './controls'
import { MyZoneSets } from './MyZoneSets'

const SECTIONS_KEY = 'trainingsplaner.fieldPanelSections'
type SectionKey = 'type' | 'look' | 'surround' | 'lines' | 'press' | 'grid' | 'extras' | 'footnote' | 'titleCard'
const DEFAULT_OPEN: Record<SectionKey, boolean> = { type: true, look: true, surround: false, lines: false, press: false, grid: false, extras: false, footnote: false, titleCard: false }

function loadOpen(): Record<SectionKey, boolean> {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(SECTIONS_KEY) ?? 'null')
    if (typeof data !== 'object' || data === null) return DEFAULT_OPEN
    const r = data as Record<string, unknown>
    return Object.fromEntries(
      (Object.keys(DEFAULT_OPEN) as SectionKey[]).map((k) => [k, typeof r[k] === 'boolean' ? r[k] : DEFAULT_OPEN[k]]),
    ) as Record<SectionKey, boolean>
  } catch {
    return DEFAULT_OPEN
  }
}

const FUNNEL_OPTIONS: { value: FunnelKind | undefined; label: string }[] = [
  { value: undefined, label: 'Aus' },
  { value: 'center', label: 'Ins Zentrum' },
  { value: 'wide', label: 'Nach außen' },
]

/** Number field in meters; the value counts on leaving the field or pressing Enter, so typing is not interrupted. */
function MeterField({ label: text, value, min, max, onCommit }: { label: string; value: number; min: number; max: number; onCommit: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    const n = Number((draft ?? '').replace(',', '.'))
    if (draft !== null && draft.trim() !== '' && Number.isFinite(n)) onCommit(Math.min(max, Math.max(min, n)))
    setDraft(null)
  }
  return (
    <label className="flex flex-col gap-1 text-xs text-slate-400">
      {text}
      <input
        className="min-h-9 w-full rounded-md border border-slate-700 bg-slate-800 px-2 text-sm text-slate-200"
        inputMode="decimal"
        value={draft ?? String(Math.round(value * 100) / 100).replace('.', ',')}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && commit()}
      />
    </label>
  )
}

const BALL_SIDE_OPTIONS: { value: 'top' | 'bottom' | undefined; label: string }[] = [
  { value: undefined, label: 'Aus' },
  { value: 'top', label: 'Ballnah oben' },
  { value: 'bottom', label: 'Ballnah unten' },
]

const ORIENTATIONS: Orientation[] = ['landscape', 'portrait']
const BACKGROUND_OPACITIES = [
  { value: 1, label: 'Deckend' },
  { value: 0.7, label: '70 %' },
  { value: 0.4, label: '40 %' },
]

const chip = (active: boolean) =>
  `min-h-9 rounded-md px-2.5 text-sm font-medium transition-colors ${
    active ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
  }`
const selectClass = 'min-h-9 w-full rounded-md border border-slate-700 bg-slate-800 px-2 text-sm text-slate-200'
const label = 'text-xs font-medium text-slate-400'

/**
 * Everything about the pitch in one place, next to the pitch (so changes stay visible):
 * field type and own size, colour and surface, lines, grid and notes. Sections fold away
 * and stay as they were on this device.
 */
export function FieldPanel({ fullWidth = false }: { fullWidth?: boolean } = {}) {
  const pitch = useDrillStore((s) => s.pitch)
  const fieldType = useDrillStore((s) => s.fieldType)
  const setFieldType = useDrillStore((s) => s.setFieldType)
  const setPitchColor = useDrillStore((s) => s.setPitchColor)
  const setGrid = useDrillStore((s) => s.setGrid)
  const setOrientation = useDrillStore((s) => s.setOrientation)
  const setPitchLines = useDrillStore((s) => s.setPitchLines)
  const setPitchMarks = useDrillStore((s) => s.setPitchMarks)
  const [zoneShape, setZoneShape] = useState<TrainerZoneShape>('ellipse')
  const insertPlacedCopies = useDrillStore((s) => s.insertPlacedCopies)
  const setPitchBackground = useDrillStore((s) => s.setPitchBackground)
  const close = () => useLayoutStore.getState().setFieldPanel(false)
  // The turf editor needs the pitch next to it; the phone only shows own turfs.
  const editingTurf = useTurfEditor((s) => s.open) && !fullWidth
  // A finger on the pitch paints the pattern or moves the picture right now.
  const hand = useTurfEditor((s) => s.hand)
  const handOnTurf = editingTurf && pitch.turf !== undefined && hand !== null
  const setTurf = useDrillStore((s) => s.setTurf)
  // Closing the panel also ends painting on the pitch.
  useEffect(() => () => useTurfEditor.getState().setOpen(false), [])
  const [open, setOpenState] = useState(loadOpen)
  const [customOpen, setCustomOpen] = useState(false)
  const [gradientOpen, setGradientOpen] = useState(false)
  const [lightingOpen, setLightingOpen] = useState(false)

  const toggle = (key: SectionKey) =>
    setOpenState((o) => {
      const next = { ...o, [key]: !o[key] }
      try {
        localStorage.setItem(SECTIONS_KEY, JSON.stringify(next))
      } catch {
        // Only a convenience.
      }
      return next
    })

  const funnel = funnelSizes(pitch.marks ?? {})
  const funnelLookNow = funnelLook(pitch.marks ?? {})
  const marksPossible = marksRange(fieldType) !== null
  // "Zonen wählen" in the 3D figure view: unfold pressing and grid and scroll there
  const scrollRef = useRef<HTMLDivElement>(null)
  const pressRef = useRef<HTMLDivElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const zonesWanted = useLayoutStore((s) => s.fieldPanelZones)
  useEffect(() => {
    if (!zonesWanted) return
    let id = requestAnimationFrame(() => {
      setOpenState((o) => ({ ...o, press: true, grid: true }))
      id = requestAnimationFrame(scroll)
    })
    const scroll = () => {
      const scroller = scrollRef.current
      const target = (marksPossible ? pressRef : gridRef).current
      if (scroller && target) scroller.scrollTop += target.getBoundingClientRect().top - scroller.getBoundingClientRect().top
      useLayoutStore.getState().fieldZonesShown()
    }
    return () => cancelAnimationFrame(id)
  }, [zonesWanted, marksPossible])
  const marksSummary =
    [pitch.marks?.pressLines && 'Pressinglinien', pitch.marks?.pressZones && 'Zonen', pitch.marks?.funnel && 'Trichter', pitch.marks?.halfSpaces && 'Halbräume', pitch.marks?.ballSide && 'Ballnah/ballfern', (pitch.marks?.functional?.length ?? 0) > 0 && 'Funktionszonen'].filter(Boolean).join(', ') || undefined
  const lighting = resolveLighting(pitch)
  const lightingSummary =
    lighting === 'none'
      ? 'aus'
      : `${LIGHTING_OPTIONS.find((o) => o.value === lighting)?.label ?? ''}, ${
          LIGHT_SOURCES.find((o) => o.value === (pitch.lightSource ?? 'center'))?.label ?? ''
        }`
  const usualKind = pitch.grid.startsWith('letters') ? 'letters' : 'numbers'
  const labelStyle: GridLabelStyle = pitch.gridLabelStyle ?? {
    kind: usualKind,
    position: pitch.grid.startsWith('letters') ? 'outside' : 'corner',
    size: 'medium',
  }
  const setLabels = (change: Partial<GridLabelStyle>) =>
    setPitchLines({ gridLabelStyle: { ...labelStyle, ...change, ...(labelStyle.kind === 'none' && !change.kind ? { kind: usualKind } : {}) } })
  const colorName = pitch.turf ? 'Eigener Rasen' : pitch.gradient ? 'Eigener Farbverlauf' : PITCH_COLORS[pitch.color].label

  return (
    <aside
      aria-label="Feld einstellen"
      // Below 1024 px (iPad upright) it lies over the pitch; wider it sits next to it.
      // On the phone it is a sheet at the bottom; the pitch above shrinks so it stays fully visible.
      className={
        fullWidth
          ? 'flex h-[60%] shrink-0 flex-col rounded-t-2xl border-t border-slate-600 bg-slate-900 shadow-2xl'
          : `absolute inset-y-0 right-0 z-30 flex w-80 max-w-[90%] shrink-0 flex-col border-l border-slate-700 bg-slate-900 shadow-2xl lg:static lg:z-auto lg:w-96 lg:max-w-none lg:shadow-none ${
              // Painting and moving need the whole pitch: where the panel lies over it, only one button stays.
              handOnTurf ? 'max-lg:inset-y-auto max-lg:top-2 max-lg:right-2 max-lg:w-auto max-lg:rounded-xl max-lg:border max-lg:p-2' : ''
            }`
      }
    >
      {handOnTurf && (
        <button type="button" className={`${buttonClass} justify-center bg-emerald-700 hover:bg-emerald-600 lg:hidden`} onClick={() => useTurfEditor.getState().setHand(null)}>
          {hand === 'move' ? '✓ Verschieben beenden' : '✓ Malen beenden'}
        </button>
      )}
      <div className={`flex items-center justify-between border-b border-slate-700 px-3 py-2 ${handOnTurf ? 'max-lg:hidden' : ''}`}>
        {editingTurf ? (
          <button type="button" className={`${buttonClass} gap-1`} aria-label="Zurück zu den Feld-Einstellungen" onClick={() => useTurfEditor.getState().setOpen(false)}>
            ‹ Feld
          </button>
        ) : null}
        <h2 className="text-sm font-semibold text-white">{editingTurf ? 'Raseneditor' : 'Feld'}</h2>
        <button type="button" className={`${buttonClass} w-10 justify-center px-0`} aria-label="Feld-Fenster schließen" title="Schließen" onClick={close}>
          ✕
        </button>
      </div>
      {editingTurf && <TurfEditor compact={handOnTurf} onBack={() => useTurfEditor.getState().setOpen(false)} />}
      <div ref={scrollRef} className={editingTurf ? 'hidden' : 'min-h-0 flex-1 overflow-y-auto'}>
        <Section title="Feldart" summary={FIELD_TYPE_LABELS[fieldType]} open={open.type} onToggle={() => toggle('type')}>
          <div className="grid grid-cols-2 gap-1">
            {FIELD_TYPES.map((type) => (
              <button key={type} type="button" aria-pressed={type === fieldType} className={chip(type === fieldType)} onClick={() => setFieldType(type)}>
                {FIELD_TYPE_LABELS[type]}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <span className={`${label} mr-1`}>Ausrichtung</span>
            {ORIENTATIONS.map((o) => (
              <button key={o} type="button" aria-pressed={pitch.orientation === o} className={chip(pitch.orientation === o)} onClick={() => setOrientation(o)}>
                {ORIENTATION_LABELS[o]}
              </button>
            ))}
          </div>
          {fieldType === 'empty' && (
            <div className="rounded-lg border border-slate-700 bg-slate-950/40 p-2">
              <AreaInputs />
            </div>
          )}
        </Section>

        <Section title="Farbe und Belag" summary={colorName} open={open.look} onToggle={() => toggle('look')}>
          {pitch.turf ? (
            <div className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-950/40 p-2">
              <span className="block h-9 w-full rounded-md border-2 border-emerald-400" style={{ background: turfBackground(pitch.turf, pitch.orientation) }} />
              <p className="text-xs text-slate-300">Diese Übung hat einen eigenen Rasen. Eine Farbe unten ersetzt ihn wieder.</p>
              <div className="flex flex-wrap gap-1">
                {!fullWidth && (
                  <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} onClick={() => useTurfEditor.getState().setOpen(true)}>
                    🌱 Rasen bearbeiten …
                  </button>
                )}
                <button type="button" className={buttonClass} onClick={() => setTurf(undefined)}>
                  Entfernen
                </button>
              </div>
            </div>
          ) : (
            <>
              <span className={label}>Mähmuster</span>
              <MowingPicker pitch={pitch} orientation={pitch.orientation} onChange={setPitchLines} />
              {!fullWidth && (
                <button type="button" className={`${buttonClass} self-start`} title="Eigene Farben, Bahnbreite, Übergänge, Abnutzung oder ein selbst gemaltes Muster" onClick={() => useTurfEditor.getState().setOpen(true)}>
                  🌱 Raseneditor …
                </button>
              )}
            </>
          )}
          <span className={label}>Farbe</span>
          <div className="grid grid-cols-7 gap-1.5">
            {PITCH_COLOR_ORDER.map((c) => {
              const active = !pitch.gradient && !pitch.turf && pitch.color === c
              return (
                <button
                  key={c}
                  type="button"
                  title={PITCH_COLORS[c].label}
                  aria-label={`Feldfarbe: ${PITCH_COLORS[c].label}`}
                  aria-pressed={active}
                  onClick={() => setPitchColor(c)}
                  className={`aspect-square rounded-md border-2 ${active ? 'border-emerald-400 ring-2 ring-emerald-400/50' : 'border-slate-600'}`}
                  style={{ background: swatchBackground(c, pitch.turf ? {} : pitch, pitch.orientation) }}
                />
              )
            })}
          </div>
          <div className="flex flex-wrap gap-1">
            <button type="button" className={chip(Boolean(pitch.gradient))} onClick={() => setGradientOpen(true)}>
              {pitch.gradient ? 'Farbverlauf ändern …' : 'Farbverlauf …'}
            </button>
            <button type="button" className={chip(lighting !== 'none')} onClick={() => setLightingOpen(true)}>
              Licht: {lightingSummary} …
            </button>
          </div>
          {pitch.background && (
            <div className="flex flex-wrap items-center gap-1">
              <span className={`${label} mr-1`}>Hintergrundbild</span>
              {BACKGROUND_OPACITIES.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  className={chip((pitch.backgroundOpacity ?? 1) === o.value)}
                  onClick={() => setPitchBackground({ backgroundOpacity: o.value })}
                >
                  {o.label}
                </button>
              ))}
              <button type="button" className={chip(false)} onClick={() => setPitchBackground({ background: undefined })}>
                Entfernen
              </button>
            </div>
          )}
        </Section>

        <Section
          title="Umgebung"
          summary={pitch.surround?.kind === 'stadium' && (pitch.surround.track === false || pitch.surround.stand === false || pitch.surround.board === false) ? 'Stadion (Teile)' : SURROUND_OPTIONS.find((o) => o.value === (pitch.surround?.kind ?? null))?.label}
          open={open.surround}
          onToggle={() => toggle('surround')}
        >
          <SurroundControls />
        </Section>

        <Section
          title="Linien"
          summary={PITCH_LINE_WIDTHS.find((w) => w.value === (pitch.lineWidth ?? 'normal'))?.label}
          open={open.lines}
          onToggle={() => toggle('lines')}
        >
          <div className="flex flex-wrap gap-1">
            {PITCH_LINE_WIDTHS.map((w) => (
              <button
                key={w.value}
                type="button"
                className={chip((pitch.lineWidth ?? 'normal') === w.value)}
                onClick={() => setPitchLines({ lineWidth: w.value })}
              >
                {w.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`${label} mr-1`}>Farbe</span>
            {PITCH_LINE_COLORS.map((c) => {
              const active = (pitch.lineColor ?? null) === c.value
              return (
                <button
                  key={c.label}
                  type="button"
                  title={c.label}
                  aria-label={`Linienfarbe: ${c.label}`}
                  aria-pressed={active}
                  onClick={() => setPitchLines({ lineColor: c.value ?? undefined })}
                  className={`h-7 w-7 rounded-full border-2 ${active ? 'border-emerald-400 ring-2 ring-emerald-400/50' : 'border-slate-600'}`}
                  style={{ background: c.value ?? 'linear-gradient(135deg, #ffffff 50%, #1f2937 50%)' }}
                />
              )
            })}
          </div>
          <div className="flex flex-wrap gap-1">
            <button type="button" aria-pressed={pitch.roundedCorners === true} className={chip(pitch.roundedCorners === true)} onClick={() => setPitchLines({ roundedCorners: !pitch.roundedCorners })}>
              Ecken abgerundet
            </button>
            <button
              type="button"
              aria-pressed={pitch.retreatLines === true}
              title="Nur auf dem Großfeld (Ganzfeld, Halbfeld, Strafraum, Ecken)"
              className={chip(pitch.retreatLines === true)}
              onClick={() => setPitchLines({ retreatLines: !pitch.retreatLines })}
            >
              Rückzugslinien 22 m
            </button>
            <button
              type="button"
              aria-pressed={pitch.marks?.pressLines === true}
              title="Drei gestrichelte Linien: Angriff (rot), Mittelfeld (gelb), Abwehr (grün). Nur Ganzfeld und Halbfeld."
              className={chip(pitch.marks?.pressLines === true)}
              onClick={() => setPitchMarks({ pressLines: !pitch.marks?.pressLines })}
            >
              Pressinglinien
            </button>
          </div>
        </Section>

        <div ref={pressRef} />
        <Section title="Pressing und Räume" summary={marksSummary} open={open.press} onToggle={() => toggle('press')}>
          {!marksPossible && <p className="text-xs text-slate-400">Pressing-Markierungen gibt es nur auf Ganzfeld und Halbfeld.</p>}
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              aria-pressed={pitch.marks?.pressZones === true}
              title="Drei Flächen hintereinander: 1 Angriffsdrittel (rot, hoher Druck), 2 Mitte (gelb), 3 Abwehr (grün)"
              className={chip(pitch.marks?.pressZones === true)}
              onClick={() => setPitchMarks({ pressZones: !pitch.marks?.pressZones })}
            >
              Pressingzonen
            </button>
          </div>
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              aria-pressed={pitch.marks?.halfSpaces === true}
              title="Die beiden Halbräume zwischen Strafraum- und Torraumseite, über die ganze Länge"
              className={chip(pitch.marks?.halfSpaces === true)}
              onClick={() => setPitchMarks({ halfSpaces: !pitch.marks?.halfSpaces })}
            >
              Halbräume
            </button>
          </div>
          <span className={label}>Ballnah / ballfern</span>
          <div className="flex flex-wrap gap-1">
            {BALL_SIDE_OPTIONS.map((o) => (
              <button
                key={o.label}
                type="button"
                aria-pressed={pitch.marks?.ballSide === o.value}
                className={chip(pitch.marks?.ballSide === o.value)}
                onClick={() => setPitchMarks({ ballSide: o.value })}
              >
                {o.label}
              </button>
            ))}
          </div>
          <span className={label}>Funktionszonen</span>
          <div className="flex flex-wrap gap-1">
            {FUNCTIONAL_ZONES.map((z) => {
              const on = pitch.marks?.functional?.includes(z.value) === true
              return (
                <button
                  key={z.value}
                  type="button"
                  aria-pressed={on}
                  title={`${z.hint} (eigene Rekonstruktion)`}
                  className={chip(on)}
                  onClick={() =>
                    setPitchMarks({ functional: on ? (pitch.marks?.functional ?? []).filter((f) => f !== z.value) : [...(pitch.marks?.functional ?? []), z.value] })
                  }
                >
                  {z.label}
                </button>
              )
            })}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <span className={`${label} mr-1`}>Deckkraft der Flächen</span>
            {MARKS_ALPHAS.map((a) => (
              <button key={a} type="button" aria-pressed={Math.abs(marksAlpha(pitch.marks ?? {}) - a) < 1e-9} className={chip(Math.abs(marksAlpha(pitch.marks ?? {}) - a) < 1e-9)} onClick={() => setPitchMarks({ alpha: a })}>
                {Math.round(a * 100)} %
              </button>
            ))}
          </div>
          <span className={label}>Defensiver Trichter</span>
          <div className="flex flex-wrap gap-1">
            {FUNNEL_OPTIONS.map((o) => (
              <button
                key={o.label}
                type="button"
                aria-pressed={pitch.marks?.funnel === o.value}
                className={chip(pitch.marks?.funnel === o.value)}
                onClick={() => setPitchMarks({ funnel: o.value })}
              >
                {o.label}
              </button>
            ))}
          </div>
          {pitch.marks?.funnel && (
            <>
              <div className="flex flex-wrap gap-1">
                {FUNNEL_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    className={chip(funnel.depth === p.depth && funnel.end === p.end && funnel.width === p.width)}
                    onClick={() => setPitchMarks({ funnelDepth: p.depth, funnelEnd: p.end, funnelWidth: p.width })}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <MeterField label="Tiefe (breites Ende)" value={funnel.depth} min={FUNNEL_LIMITS.depth.min} max={FUNNEL_LIMITS.depth.max} onCommit={(v) => setPitchMarks({ funnelDepth: v })} />
                <MeterField label="Enges Ende ab Torlinie" value={funnel.end} min={FUNNEL_LIMITS.end.min} max={FUNNEL_LIMITS.end.max} onCommit={(v) => setPitchMarks({ funnelEnd: v })} />
                <MeterField label="Breite am engen Ende" value={funnel.width} min={FUNNEL_LIMITS.width.min} max={FUNNEL_LIMITS.width.max} onCommit={(v) => setPitchMarks({ funnelWidth: v })} />
              </div>
              <p className="text-xs text-slate-400">Alle Maße in Metern, vom eigenen Tor aus gemessen.</p>
              <ColorSwatches label="Farbe" colors={FUNNEL_COLORS} value={funnelLookNow.color} custom onSelect={(c) => setPitchMarks({ funnelColor: c })} />
              <div className="flex flex-wrap items-center gap-1">
                <span className={`${label} mr-1`}>Sichtbarkeit</span>
                {FUNNEL_ALPHAS.map((a) => (
                  <button
                    key={a}
                    type="button"
                    aria-pressed={Math.abs(funnelLookNow.alpha - a) < 1e-9}
                    className={chip(Math.abs(funnelLookNow.alpha - a) < 1e-9)}
                    onClick={() => setPitchMarks({ funnelAlpha: a })}
                  >
                    {Math.round(a * 100)} %
                  </button>
                ))}
              </div>
            </>
          )}
          <MarkLabelEditor />
          <span className={label}>Trainer-Zonen</span>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Form der Trainer-Zonen">
            {TRAINER_ZONE_SHAPES.map((o) => (
              <button key={o.key} type="button" aria-pressed={zoneShape === o.key} className={chip(zoneShape === o.key)} onClick={() => setZoneShape(o.key)}>
                {o.name}
              </button>
            ))}
          </div>
          <select
            className={selectClass}
            aria-label="Trainer-Zonen einfügen"
            title="Legt die Kreise als normale Zonen in die aktuelle Szene (verschiebbar, umfärbbar). Lage und Größe sind eine Rekonstruktion."
            value=""
            onChange={(e) => {
              const set = TRAINER_ZONE_SETS.find((t) => t.key === e.target.value)
              if (set) insertPlacedCopies({ items: [], lines: [], zones: trainerZones(set, pitch.marks?.dir === 'left', zoneShape) })
            }}
          >
            <option value="">Trainer-Zonen einfügen …</option>
            {TRAINER_ZONE_SETS.map((t) => (
              <option key={t.key} value={t.key}>
                {t.name} ({t.circles.length} Zonen)
              </option>
            ))}
          </select>
          <p className="text-xs text-slate-400">Die Zonen kommen in die aktuelle Szene (Form oben: Kreis, Rechteck oder Dreieck) und sind danach ausgewählt; ziehen, vergrößern und umfärben wie jede Zone. Lage und Größe sind eine Rekonstruktion.</p>
          <MyZoneSets />
          <span className={label}>Angriffsrichtung</span>
          <div className="flex flex-wrap gap-1">
            {(['right', 'left'] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                aria-pressed={(pitch.marks?.dir ?? 'right') === dir}
                className={chip((pitch.marks?.dir ?? 'right') === dir)}
                onClick={() => setPitchMarks({ dir })}
              >
                {dir === 'right' ? 'Nach rechts' : 'Nach links'}
              </button>
            ))}
          </div>
        </Section>

        <div ref={gridRef} />
        <Section title="Raster" summary={GRID_LABELS[pitch.grid]} open={open.grid} onToggle={() => toggle('grid')}>
          <select
            className={selectClass}
            aria-label="Raster"
            value={pitch.grid}
            onChange={(e) => {
              const grid = e.target.value as GridType
              // The own grid asks for its sizes first.
              if (grid === 'custom') setCustomOpen(true)
              else setGrid(grid)
            }}
          >
            {GRID_GROUPS.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.grids.map((g) => (
                  <option key={g} value={g}>
                    {GRID_LABELS[g]}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          {pitch.grid === 'custom' && (
            <button type="button" className={chip(false)} onClick={() => setCustomOpen(true)}>
              Eigenes Raster ändern …
            </button>
          )}
          {pitch.grid !== 'none' && (
            <div className="grid grid-cols-2 gap-1.5">
              <label className="flex flex-col gap-1">
                <span className={label}>Beschriftung</span>
                <select
                  className={selectClass}
                  value={pitch.gridLabelStyle?.kind ?? ''}
                  onChange={(e) =>
                    e.target.value === ''
                      ? setPitchLines({ gridLabelStyle: undefined })
                      : setLabels({ kind: e.target.value as GridLabelStyle['kind'] })
                  }
                >
                  {GRID_LABEL_KINDS.map((k) => (
                    <option key={k.value ?? ''} value={k.value ?? ''}>
                      {k.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="order-last col-span-2 flex flex-col gap-1">
                <span className={label}>Position</span>
                <select className={selectClass} value={labelStyle.position} onChange={(e) => setLabels({ position: e.target.value as GridLabelStyle['position'] })}>
                  {GRID_LABEL_POSITIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className={label}>Größe</span>
                <select className={selectClass} value={labelStyle.size} onChange={(e) => setLabels({ size: e.target.value as GridLabelStyle['size'] })}>
                  {GRID_LABEL_SIZES.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </Section>

        <Section title="Notizen" summary={pitch.showNotes ? 'an' : 'aus'} open={open.extras} onToggle={() => toggle('extras')}>
          <button
            type="button"
            aria-pressed={pitch.showNotes === true}
            className={chip(pitch.showNotes === true)}
            onClick={() => setPitchLines({ showNotes: !pitch.showNotes })}
          >
            📝 Notizen unter dem Feld
          </button>
          <p className="text-xs text-slate-400">Die Notizen kommen beim Export als PNG und PDF mit.</p>
        </Section>

        <FootnoteSection open={open.footnote} onToggle={() => toggle('footnote')} />
        <TitleCardSection open={open.titleCard} onToggle={() => toggle('titleCard')} />
      </div>
      {customOpen && <CustomGridDialog onClose={() => setCustomOpen(false)} />}
      {gradientOpen && <GradientDialog onClose={() => setGradientOpen(false)} />}
      {lightingOpen && <LightingDialog onClose={() => setLightingOpen(false)} />}
    </aside>
  )
}

/** A foldable part of a panel: title with a short summary of the current choice. */
export function Section({
  title,
  summary,
  open,
  onToggle,
  children,
}: {
  title: string
  summary?: string
  open: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <section className="border-b border-slate-800">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex min-h-11 w-full items-center gap-2 px-3 text-left hover:bg-slate-800/60"
      >
        <span aria-hidden className="w-3 text-xs text-slate-400">
          {open ? '▾' : '▸'}
        </span>
        <span className="text-sm font-semibold text-slate-100">{title}</span>
        {summary && <span className="ml-auto truncate text-xs text-slate-400">{summary}</span>}
      </button>
      {open && <div className="flex flex-col gap-2 px-3 pb-3">{children}</div>}
    </section>
  )
}

/** Footnote: text, date, opacity, size and corner for all graphics, hiding per drill. */
function FootnoteSection({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const settings = useFootnoteStore()
  const changedAt = useDrillStore((s) => s.changedAt)
  const hideFootnote = useDrillStore((s) => s.hideFootnote)
  const setHideFootnote = useDrillStore((s) => s.setHideFootnote)
  const preview = footnoteText(settings, { changedAt })
  const percent = Math.round(settings.opacity * 100)
  return (
    <Section
      title="Fußnote"
      summary={!settings.text.trim() ? 'aus' : hideFootnote ? 'hier ausgeblendet' : preview}
      open={open}
      onToggle={onToggle}
    >
      <label className="flex flex-col gap-1">
        <span className={label}>Text (für alle Grafiken, z. B. dein Kürzel)</span>
        <input
          className={selectClass}
          maxLength={80}
          placeholder="z. B. Kürzel des Trainers"
          value={settings.text}
          onChange={(e) => settings.change({ text: e.target.value })}
        />
      </label>
      <label className="flex items-center gap-2 text-sm text-slate-200">
        <input
          type="checkbox"
          className="h-5 w-5 accent-emerald-500"
          checked={settings.showDate}
          onChange={(e) => settings.change({ showDate: e.target.checked })}
        />
        Datum der letzten Änderung
      </label>
      <label className="flex flex-col gap-1">
        <span className={label}>Sichtbarkeit {percent} %</span>
        <input
          type="range"
          min={MIN_FOOTNOTE_OPACITY * 100}
          max={100}
          step={10}
          value={percent}
          onChange={(e) => settings.change({ opacity: Number(e.target.value) / 100 })}
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className={label}>Größe</span>
          <select className={selectClass} value={settings.size} onChange={(e) => settings.change({ size: e.target.value as FootnoteSize })}>
            {FOOTNOTE_SIZES.map((s) => (
              <option key={s.key} value={s.key}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className={label}>Lage</span>
          <select className={selectClass} value={settings.position} onChange={(e) => {
              const position = e.target.value as FootnotePosition
              settings.change(position === 'custom' && settings.position !== 'custom' ? { position, ...cornerPlace(settings.position) } : { position })
            }}>
            {FOOTNOTE_POSITIONS.map((p) => (
              <option key={p.key} value={p.key}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-200" title="Die Fußnote lehnt nach hinten, wie auf den Rasen gelegt – auch in PNG, PDF und Video">
        <span className={label}>⟋ Neigung</span>
        <input
          type="range"
          aria-label="Neigung der Fußnote"
          className="flex-1 accent-emerald-500"
          min={0}
          max={MAX_FOOTNOTE_TILT}
          step={5}
          value={settings.tilt}
          onChange={(e) => settings.change({ tilt: clampFootnoteTilt(Number(e.target.value)) })}
        />
        <span className="w-14 text-right tabular-nums text-slate-400">{settings.tilt ? `${settings.tilt}°` : 'aufrecht'}</span>
      </label>
      <label className="flex items-center gap-2 text-sm text-slate-200">
        <input
          type="checkbox"
          className="h-5 w-5 accent-emerald-500"
          checked={hideFootnote}
          onChange={(e) => setHideFootnote(e.target.checked)}
        />
        In dieser Übung ausblenden
      </label>
      <p className="text-xs text-slate-400">
        {settings.text.trim()
          ? `${settings.position === 'custom' ? 'Frei: die Fußnote auf dem Feld mit dem Finger oder der Maus ziehen' : (FOOTNOTE_POSITIONS.find((p) => p.key === settings.position)?.name ?? '')} auf dem Feld, auch in PNG, PDF und Video${settings.showDate && !changedAt ? ' – das Datum erscheint nach der ersten Änderung' : ''}.`
          : 'Ohne Text erscheint keine Fußnote.'}
      </p>
    </Section>
  )
}
