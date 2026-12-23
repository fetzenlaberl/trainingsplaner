import { useRef, useState, type ChangeEvent } from 'react'
import { BOARD_TEXT_COLORS, DEFAULT_BOARD_TEXT, DEFAULT_BOARD_TEXT_COLOR, MAX_SURROUND_TEXT, SURROUND_OPTIONS } from '../field/surround'
import { DEFAULT_LANES, DEFAULT_STAND_COLORS, STADIUM_LANE_OPTIONS, STAND_COLOR_PRESETS } from '../field/stadium'
import { ARENA_COLOR_PRESETS, DEFAULT_ARENA_COLORS, DEFAULT_ARENA_RIM } from '../field/arena'
import { importPictureFile, ImportError } from '../import/fileImport'
import { useDrillStore } from '../store/drillStore'

type Variant = 'all' | 'track' | 'board' | 'custom'
const ALL_PARTS = { track: undefined, stand: undefined, board: undefined }
const STADIUM_VARIANTS: { key: Variant; label: string; set: typeof ALL_PARTS | { track?: false; stand: false; board: false } | { track: false; stand: false; board?: false } }[] = [
  { key: 'track', label: 'Nur Laufbahn', set: { track: undefined, stand: false, board: false } },
  { key: 'board', label: 'Nur hohe Bande', set: { track: false, stand: false, board: undefined } },
]

/** Which of the three ready-made stadium variants the surround is (or custom). */
function variantOf(s: { track?: false; stand?: false; board?: false } | undefined): Variant {
  if (!s) return 'custom'
  const t = s.track !== false
  const st = s.stand !== false
  const b = s.board !== false
  if (t && st && b) return 'all'
  if (t && !st && !b) return 'track'
  if (!t && !st && b) return 'board'
  return 'custom'
}

const chip = (active: boolean) =>
  `min-h-9 rounded-md px-2.5 text-xs font-medium ${
    active ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
  }`

/** Field window, section "Umgebung": none, running track, or boards with own text and crest. */
export function SurroundControls() {
  const surround = useDrillStore((s) => s.pitch.surround)
  const images = useDrillStore((s) => s.images)
  const setSurround = useDrillStore((s) => s.setPitchSurround)
  const pitchColor = useDrillStore((s) => s.pitch.color)
  const setPitchColor = useDrillStore((s) => s.setPitchColor)
  const fileRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const crestSrc = surround?.crest ? images[surround.crest] : undefined

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !surround) return
    setError(null)
    try {
      const picture = await importPictureFile(file)
      const store = useDrillStore.getState()
      const before = store.snapshot()
      const id = store.addImage(picture.src)
      store.setPitchSurround({ ...surround, crest: id })
      store.pushHistory(before)
    } catch (err) {
      console.error(err)
      setError(err instanceof ImportError ? err.message : 'Das Bild konnte nicht geöffnet werden.')
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-1">
        {SURROUND_OPTIONS.map((o) => {
          const stadium = o.value === 'stadium'
          const active = (surround?.kind ?? null) === o.value && !(stadium && variantOf(surround) !== 'all')
          return (
            <button
              key={o.label}
              type="button"
              className={chip(active)}
              onClick={() =>
                setSurround(
                  o.value
                    ? { ...surround, kind: o.value, ...(stadium ? ALL_PARTS : {}), ...(o.value !== 'track' && !surround?.text ? { text: DEFAULT_BOARD_TEXT } : {}) }
                    : null,
                )
              }
            >
              {o.label}
            </button>
          )
        })}
        {STADIUM_VARIANTS.map((v) => (
          <button key={v.label} type="button" className={chip(surround?.kind === 'stadium' && variantOf(surround) === v.key)} onClick={() => setSurround({ ...surround, kind: 'stadium', ...v.set, ...(v.key === 'board' && !surround?.text ? { text: DEFAULT_BOARD_TEXT } : {}) })}>
            {v.label}
          </button>
        ))}
      </div>
      {surround?.kind === 'arena' && (
        <>
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-1 text-xs font-medium text-slate-400">Sitze</span>
            {[0, 1].map((i) => (
              <label key={i} className="flex items-center gap-1 text-xs text-slate-400">
                {i === 0 ? 'Farbe 1' : 'Farbe 2'}
                <input
                  type="color"
                  className="h-8 w-8 cursor-pointer rounded border border-slate-700 bg-slate-800"
                  value={(surround.colors ?? DEFAULT_ARENA_COLORS)[i]}
                  onChange={(e) => {
                    const colors: [string, string] = [...(surround.colors ?? DEFAULT_ARENA_COLORS)]
                    colors[i] = e.target.value
                    setSurround({ ...surround, colors })
                  }}
                />
              </label>
            ))}
            <label className="flex items-center gap-1 text-xs text-slate-400">
              Rand
              <input
                type="color"
                className="h-8 w-8 cursor-pointer rounded border border-slate-700 bg-slate-800"
                value={surround.rim ?? DEFAULT_ARENA_RIM}
                onChange={(e) => setSurround({ ...surround, rim: e.target.value })}
              />
            </label>
            {(surround.colors || surround.rim) && (
              <button type="button" className={chip(false)} onClick={() => setSurround({ ...surround, colors: undefined, rim: undefined })}>
                Zurücksetzen
              </button>
            )}
          </div>
          <div className="flex w-full flex-wrap items-center gap-1">
            <span className="mr-1 text-xs font-medium text-slate-400">Tribünenfarbe</span>
            {ARENA_COLOR_PRESETS.map((p) => {
              const current = surround.colors ?? DEFAULT_ARENA_COLORS
              const on = current[0] === p.colors[0] && current[1] === p.colors[1]
              return (
                <button
                  key={p.name}
                  type="button"
                  title={p.name}
                  aria-label={p.name}
                  className={`flex h-9 items-center gap-0.5 rounded-md border px-1.5 ${on ? 'border-emerald-400 bg-slate-700' : 'border-slate-700 bg-slate-800 hover:bg-slate-700'}`}
                  onClick={() => setSurround({ ...surround, colors: [p.colors[0], p.colors[1]] })}
                >
                  <span className="h-5 w-5 rounded-full border border-white/30" style={{ background: p.colors[0] }} />
                  <span className="h-5 w-5 rounded-full border border-white/30" style={{ background: p.colors[1] }} />
                </button>
              )
            })}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-1 text-xs font-medium text-slate-400">Rasen</span>
            {([
              ['darkKaro', 'Dunkles Karo'],
              ['grassKaro', 'Karo hell'],
              ['grassPro', 'Stadion-Rasen'],
              ['grassDarkStripes', 'Dunkel gestreift'],
              ['grassProDark', 'Dunkelgrün'],
            ] as const).map(([value, label]) => (
              <button key={value} type="button" className={chip(pitchColor === value)} onClick={() => setPitchColor(value)}>
                {label}
              </button>
            ))}
            <span className="w-full text-xs text-slate-500">Weitere Farben und eigene Rasenfarbe: Abschnitt „Farbe“ im Feld-Fenster.</span>
          </div>
        </>
      )}
      {surround?.kind === 'stadium' && (
        <>
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-1 text-xs font-medium text-slate-400">Laufbahn</span>
            <button type="button" className={chip(surround.track !== false)} onClick={() => setSurround({ ...surround, track: surround.track === false ? undefined : false })}>
              {surround.track === false ? 'Aus' : 'Rote Sandbahn'}
            </button>
            {surround.track !== false &&
              STADIUM_LANE_OPTIONS.map((n) => (
                <button key={n} type="button" className={chip((surround.lanes ?? DEFAULT_LANES) === n)} onClick={() => setSurround({ ...surround, lanes: n })}>
                  {n} Spuren
                </button>
              ))}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-1 text-xs font-medium text-slate-400">Hohe Bande</span>
            <button type="button" className={chip(surround.board !== false)} onClick={() => setSurround({ ...surround, board: surround.board === false ? undefined : false })}>
              {surround.board === false ? 'Aus' : 'Ein'}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-1 text-xs font-medium text-slate-400">Tribüne</span>
            <button type="button" className={chip(surround.stand !== false)} onClick={() => setSurround({ ...surround, stand: surround.stand === false ? undefined : false })}>
              {surround.stand === false ? 'Aus' : 'Ein'}
            </button>
            {surround.stand !== false &&
              [0, 1].map((i) => (
                <label key={i} className="flex items-center gap-1 text-xs text-slate-400">
                  {i === 0 ? 'Farbe 1' : 'Farbe 2'}
                  <input
                    type="color"
                    className="h-8 w-8 cursor-pointer rounded border border-slate-700 bg-slate-800"
                    value={(surround.colors ?? DEFAULT_STAND_COLORS)[i]}
                    onChange={(e) => {
                      const colors: [string, string] = [...(surround.colors ?? DEFAULT_STAND_COLORS)]
                      colors[i] = e.target.value
                      setSurround({ ...surround, colors })
                    }}
                  />
                </label>
              ))}
            {surround.stand !== false && (
              <div className="flex w-full flex-wrap items-center gap-1">
                <span className="mr-1 text-xs font-medium text-slate-400">Vereinsfarben</span>
                {STAND_COLOR_PRESETS.map((p) => {
                  const current = surround.colors ?? DEFAULT_STAND_COLORS
                  const on = current[0] === p.colors[0] && current[1] === p.colors[1]
                  return (
                    <button
                      key={p.name}
                      type="button"
                      title={p.name}
                      aria-label={p.name}
                      className={`flex h-9 items-center gap-0.5 rounded-md border px-1.5 ${on ? 'border-emerald-400 bg-slate-700' : 'border-slate-700 bg-slate-800 hover:bg-slate-700'}`}
                      onClick={() => setSurround({ ...surround, colors: [p.colors[0], p.colors[1]] })}
                    >
                      <span className="h-5 w-5 rounded-full border border-white/30" style={{ background: p.colors[0] }} />
                      <span className="h-5 w-5 rounded-full border border-white/30" style={{ background: p.colors[1] }} />
                    </button>
                  )
                })}
              </div>
            )}
            {surround.colors && (
              <button type="button" className={chip(false)} onClick={() => setSurround({ ...surround, colors: undefined })}>
                Blau-Gelb
              </button>
            )}
          </div>
        </>
      )}
      {(surround?.kind === 'boards' || (surround?.kind === 'stadium' && surround.board !== false)) && (
        <>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-400">Text auf der Bande</span>
            <input
              type="text"
              className="min-h-9 w-full rounded-md border border-slate-700 bg-slate-800 px-2 text-sm text-slate-200"
              maxLength={MAX_SURROUND_TEXT}
              placeholder="z. B. Vereinsname"
              value={surround.text ?? ''}
              onChange={(e) => setSurround({ ...surround, text: e.target.value })}
            />
          </label>
          <div className="flex flex-wrap items-center gap-1">
            <button type="button" className={chip(surround.text === DEFAULT_BOARD_TEXT)} onClick={() => setSurround({ ...surround, text: DEFAULT_BOARD_TEXT })}>
              {DEFAULT_BOARD_TEXT}
            </button>
            <button type="button" className={chip(false)} onClick={() => setSurround({ ...surround, text: undefined })}>
              Ohne Text
            </button>
            <span className="ml-2 mr-1 text-xs font-medium text-slate-400">Schriftfarbe</span>
            {BOARD_TEXT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Schriftfarbe ${c}`}
                className={`h-8 w-8 rounded-full border-2 ${(surround.textColor ?? DEFAULT_BOARD_TEXT_COLOR) === c ? 'border-emerald-400' : 'border-slate-700'}`}
                style={{ background: c }}
                onClick={() => setSurround({ ...surround, textColor: c })}
              />
            ))}
          </div>
          {surround.kind === 'boards' && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="mr-1 text-xs font-medium text-slate-400">Ecken</span>
              <button type="button" className={chip(!surround.rounded)} onClick={() => setSurround({ ...surround, rounded: undefined })}>
                Eckig
              </button>
              <button type="button" className={chip(!!surround.rounded)} onClick={() => setSurround({ ...surround, rounded: true })}>
                Rund
              </button>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-1 text-xs font-medium text-slate-400">Wappen</span>
            {crestSrc && <img src={crestSrc} alt="" className="h-8 w-8 rounded bg-slate-700 object-contain" />}
            <button type="button" className={chip(false)} onClick={() => fileRef.current?.click()}>
              {crestSrc ? 'Ändern …' : 'Bild wählen …'}
            </button>
            {crestSrc && (
              <button type="button" className={chip(false)} onClick={() => setSurround({ ...surround, crest: undefined })}>
                Entfernen
              </button>
            )}
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
          </div>
          {error && <p className="text-xs text-rose-400">{error}</p>}
        </>
      )}
      <p className="text-xs text-slate-500">
        {surround?.kind === 'arena'
          ? 'Arena zeigt sich im Ganzfeld, Futsal, Halle und Leerfeld; sie liegt flach um das Feld und kippt in der 3D-Ansicht mit.'
          : surround?.kind === 'stadium'
          ? 'Stadion zeigt sich im Ganzfeld, Futsal, Halle und Leerfeld. Hohe Bande und Tribüne stehen in der 3D-Ansicht auf; von oben sieht man sie flach.'
          : 'Liegt flach im Rand ums Feld und geht in der 3D-Ansicht mit.'}
      </p>
    </div>
  )
}
