import { useState } from 'react'
import { fieldSize, type FieldType } from '../field/dimensions'
import {
  LIGHTING_OPTIONS,
  PAINT_GRIDS,
  paintFrom,
  PITCH_COLORS,
  resizePaint,
  TURF_KINDS,
  TURF_LIMITS,
  TURF_PRESETS,
  turfFromPitch,
  type OwnTurf,
  type PitchColor,
  type PitchStyle,
  type TurfKind,
  type TurfNumber,
} from '../field/pitchStyle'
import { isLightAt, turfLook } from '../field/turfImage'
import { useDrillStore } from '../store/drillStore'
import { useFigures3dStore } from '../store/figures3dStore'
import { useTurfEditor } from '../store/turfEditorStore'
import { LightingDialog } from './LightingDialog'
import { turfBackground } from './pitchSwatch'
import { SavedTurfSection } from './SavedTurfSection'
import { TurfPictureSection } from './TurfPictureSection'
import { buttonClass } from './ui'
import { useLiveTurf } from './useLiveTurf'

const chip = (active: boolean) =>
  `min-h-9 rounded-md px-2.5 text-sm ${active ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`
const heading = 'text-sm font-semibold text-slate-100'
const group = 'flex flex-col gap-2 border-b border-slate-800 px-3 py-3'

const percent = (v: number) => `${Math.round(v * 100)} %`
const meters = (digits: number) => (v: number) => `${v.toFixed(digits).replace('.', ',')} m`

const SLIDERS: Record<TurfNumber, { label: string; show: (v: number) => string }> = {
  band: { label: 'Bahnbreite', show: meters(1) },
  angle: { label: 'Winkel', show: (v) => `${v}°` },
  soft: { label: 'Übergang (hart bis weich)', show: meters(2) },
  contrast: { label: 'Kontrast', show: percent },
  blades: { label: 'Halme', show: percent },
  patches: { label: 'Natürliche Flecken', show: percent },
  wear: { label: 'Abnutzung', show: percent },
}

/** Designs whose two colors can be taken over with one tap */
const COLOR_PAIRS: PitchColor[] = ['grassPro', 'grassProLight', 'grassProDark', 'grassProEmerald', 'grassProOlive', 'grassKaro', 'grassLightStripes', 'lightGreen', 'blue', 'navy', 'purple', 'anthracite', 'black', 'sand']

/** Starts painting with the pattern that is on the pitch now. */
function startPaint(turf: OwnTurf, pitch: PitchStyle, fieldType: FieldType): OwnTurf {
  const size = fieldSize(fieldType, pitch.area)
  const { columns, rows } = PAINT_GRIDS[1]
  const look = turf.pattern === 'none' ? null : turfLook({ ...pitch, turf }, size)
  return { ...turf, pattern: 'painted', paint: turf.paint ?? paintFrom(columns, rows, look ? isLightAt(look, size) : () => false) }
}

/** Turf editor in the "Feld" panel, next to the pitch: every change shows at once. */
export function TurfEditor({ onBack, compact }: { onBack: () => void; compact: boolean }) {
  const pitch = useDrillStore((s) => s.pitch)
  const fieldType = useDrillStore((s) => s.fieldType)
  const setTurf = useDrillStore((s) => s.setTurf)
  const setPitchLines = useDrillStore((s) => s.setPitchLines)
  const flat = useDrillStore((s) => (s.scenes[s.sceneIndex]?.camera ?? s.camera).on !== true)
  const figures = useFigures3dStore((s) => s.open)
  const { hand, mirror, setHand, setMirror } = useTurfEditor()
  const painting = hand === 'paint'
  const { change, finish } = useLiveTurf()
  const [lightingOpen, setLightingOpen] = useState(false)
  // Until the first change the editor only shows what the current design looks like.
  const turf = turfFromPitch(pitch)
  const { pattern, paint } = turf

  const choose = (kind: TurfKind) => {
    if (kind === 'painted') {
      setTurf(startPaint(turf, pitch, fieldType))
      setHand('paint')
      return
    }
    setHand(null)
    const { paint: _paint, uefa: _uefa, ...rest } = turf
    setTurf({ ...rest, pattern: kind, ...(kind === 'across' || kind === 'boxCheck' ? { uefa: true as const } : {}) })
  }

  const slider = (key: TurfNumber) => {
    const { label, show } = SLIDERS[key]
    return (
      <label key={key} className="flex flex-col gap-1 text-sm text-slate-300">
        <span className="flex justify-between gap-2">
          {label}
          <span className="tabular-nums text-slate-400">{show(turf[key])}</span>
        </span>
        <input
          type="range"
          aria-label={label}
          className="h-8 w-full accent-emerald-500"
          {...TURF_LIMITS[key]}
          value={turf[key]}
          onChange={(e) => {
            const next = { ...turf, [key]: Number(e.target.value) }
            // Moving the width means own bands instead of the UEFA ones.
            if (key === 'band') delete next.uefa
            change(next)
          }}
          onKeyUp={finish}
          // Otherwise the slider keeps the keyboard and Ctrl+Z does nothing.
          onPointerUp={(e) => e.currentTarget.blur()}
        />
      </label>
    )
  }

  const color = (key: 'light' | 'dark', label: string) => (
    <label className="flex flex-1 items-center gap-2 text-sm text-slate-300">
      <input
        type="color"
        aria-label={label}
        className="h-11 w-14 rounded-md border border-slate-700 bg-slate-800 p-1"
        value={turf[key]}
        onChange={(e) => change({ ...turf, [key]: e.target.value })}
        onBlur={finish}
      />
      {label}
    </label>
  )

  return (
    <div className={`flex min-h-0 flex-1 flex-col overflow-y-auto ${compact ? 'max-lg:hidden' : ''}`}>
      <SavedTurfSection />

      <div className={group}>
        <h3 className={heading}>Vorlagen</h3>
        <div className="grid grid-cols-3 gap-1.5">
          {TURF_PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => {
                setHand(null)
                setTurf({ ...p.turf, ...(turf.picture ? { picture: turf.picture } : {}) })
              }}
              className="flex flex-col gap-1 text-center text-xs text-slate-200"
            >
              <span className="block h-9 w-full rounded-md border-2 border-slate-600" style={{ background: turfBackground(p.turf, pitch.orientation) }} />
              {p.name}
            </button>
          ))}
        </div>
      </div>

      <div className={group}>
        <h3 className={heading}>Muster</h3>
        <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Muster">
          {TURF_KINDS.map(({ value }) => {
            // "Senkrecht" and "Waagrecht" mean what is seen on the screen.
            const turned = pitch.orientation === 'portrait' && (value === 'across' || value === 'along')
            const kind = turned ? (value === 'across' ? 'along' : 'across') : value
            const active = pattern === kind
            return (
              <button key={value} type="button" aria-pressed={active} onClick={() => !active && choose(kind)} className="flex flex-col gap-1 text-center text-[11px] leading-tight text-slate-200">
                <span
                  className={`block h-9 w-full rounded-md border-2 ${active ? 'border-emerald-400 ring-2 ring-emerald-400/50' : 'border-slate-600'}`}
                  style={{ background: turfBackground({ ...turf, pattern: kind }, pitch.orientation) }}
                />
                {TURF_KINDS.find((k) => k.value === value)!.label}
              </button>
            )
          })}
        </div>

        {pattern === 'painted' && paint && (
          <div className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-950/40 p-2">
            <button type="button" aria-pressed={painting} className={`${buttonClass} justify-center ${painting ? 'bg-emerald-700 hover:bg-emerald-600' : ''}`} onClick={() => setHand(painting ? null : 'paint')}>
              {painting ? '✓ Malen beenden' : '✏️ Auf dem Feld malen'}
            </button>
            <p className="text-xs text-slate-400">
              {!flat || figures
                ? 'Zum Malen die 3D-Ansicht in der Zeitleiste ausschalten.'
                : painting
                  ? 'Auf dem Feld tippen oder ziehen: Kästchen wechseln zwischen hell und dunkel.'
                  : 'Spieler und Linien lassen sich gerade normal bearbeiten.'}
            </p>
            <div className="flex flex-wrap items-center gap-1">
              <span className="mr-1 text-xs text-slate-400">Kästchen</span>
              {PAINT_GRIDS.map((g) => {
                const active = g.columns === paint.columns && g.rows === paint.rows
                return (
                  <button key={g.label} type="button" aria-pressed={active} className={chip(active)} onClick={() => !active && setTurf({ ...turf, paint: resizePaint(paint, g.columns, g.rows) })}>
                    {g.label}
                  </button>
                )
              })}
            </div>
            <label className="flex min-h-9 items-center gap-2 text-sm text-slate-200">
              <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={mirror} onChange={(e) => setMirror(e.target.checked)} />
              Beide Spielfeldhälften gleich
            </label>
            <div className="flex flex-wrap gap-1">
              <button type="button" className={chip(false)} onClick={() => setTurf({ ...turf, paint: { ...paint, cells: '0'.repeat(paint.cells.length) } })}>
                Leeren
              </button>
              <button type="button" className={chip(false)} onClick={() => setTurf({ ...turf, paint: { ...paint, cells: [...paint.cells].map((c) => (c === '1' ? '0' : '1')).join('') } })}>
                Hell und dunkel tauschen
              </button>
            </div>
          </div>
        )}

        {(pattern === 'across' || pattern === 'boxCheck') && (
          <button
            type="button"
            aria-pressed={turf.uefa === true}
            title="Auf dem Ganzfeld 18 Bahnen, die genau an Torraum, Strafraum und Mittellinie enden"
            className={`${chip(turf.uefa === true)} self-start`}
            onClick={() => {
              const { uefa, ...rest } = turf
              setTurf(uefa ? rest : { ...rest, uefa: true })
            }}
          >
            Bahnen wie bei der UEFA
          </button>
        )}
        {pattern !== 'none' && pattern !== 'painted' && slider('band')}
        {(pattern === 'diagonal' || pattern === 'diamond') && slider('angle')}
        {pattern !== 'none' && slider('soft')}
        {pattern !== 'none' && slider('contrast')}
      </div>

      <div className={group}>
        <h3 className={heading}>Farben</h3>
        <div className="flex gap-2">
          {color('light', 'Helle Bahn')}
          {color('dark', 'Dunkle Bahn')}
        </div>
        <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Fertige Farbpaare">
          {COLOR_PAIRS.map((c) => {
            const { base, stripe, label } = PITCH_COLORS[c]
            const light = stripe ?? base
            const active = turf.light === light && turf.dark === base
            return (
              <button
                key={c}
                type="button"
                title={label}
                aria-label={`Farben: ${label}`}
                aria-pressed={active}
                onClick={() => setTurf({ ...turf, light, dark: base })}
                className={`aspect-square rounded-md border-2 ${active ? 'border-emerald-400 ring-2 ring-emerald-400/50' : 'border-slate-600'}`}
                style={{ background: `linear-gradient(135deg, ${light} 50%, ${base} 50%)` }}
              />
            )
          })}
        </div>
      </div>

      <div className={group}>
        <h3 className={heading}>Rasen</h3>
        {slider('blades')}
        {slider('patches')}
        {slider('wear')}
      </div>

      <TurfPictureSection turf={turf} change={change} finish={finish} />

      <div className={group}>
        <h3 className={heading}>Licht</h3>
        <div className="flex flex-wrap gap-1">
          {LIGHTING_OPTIONS.filter((o) => o.value !== null).map((o) => {
            const active = pitch.lighting === o.value
            return (
              <button key={o.value} type="button" aria-pressed={active} className={chip(active)} onClick={() => setPitchLines({ lighting: o.value ?? undefined })}>
                {o.value === 'none' ? 'Aus' : o.label}
              </button>
            )
          })}
          <button type="button" className={chip(false)} onClick={() => setLightingOpen(true)}>
            Richtung …
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 p-3">
        <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} onClick={onBack}>
          Fertig
        </button>
        {pitch.turf && (
          <button
            type="button"
            className={buttonClass}
            title="Zurück zum ähnlichsten fertigen Rasen"
            onClick={() => {
              setHand(null)
              setTurf(undefined)
            }}
          >
            Eigenen Rasen entfernen
          </button>
        )}
      </div>
      {lightingOpen && <LightingDialog onClose={() => setLightingOpen(false)} />}
    </div>
  )
}
