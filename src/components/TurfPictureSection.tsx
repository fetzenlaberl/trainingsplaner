import { useRef, useState } from 'react'
import { fieldSize } from '../field/dimensions'
import { PICTURE_LIMITS, type OwnTurf, type TurfPicture } from '../field/pitchStyle'
import { photoColors, photoSquare } from '../field/turfInk'
import { importTurfPicture, ImportError } from '../import/fileImport'
import { loadImage, useLoadedImage } from '../import/imageCache'
import { useDrillStore } from '../store/drillStore'
import { useTurfEditor } from '../store/turfEditorStore'
import { buttonClass } from './ui'

const chip = (active: boolean) =>
  `min-h-9 rounded-md px-2.5 text-sm ${active ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`

const MODES: { value: TurfPicture['mode']; label: string; hint: string }[] = [
  { value: 'mow', label: 'Einmähen', hint: 'Dunkle Teile des Bildes werden gegen die Mährichtung gemäht. Passt für Logos und Schrift.' },
  { value: 'paint', label: 'Aufmalen', hint: 'Das Bild liegt wie Farbe auf dem Rasen, die Halme scheinen durch.' },
  { value: 'grass', label: 'Rasenfoto', hint: 'Ein Foto von echtem Rasen gibt dem ganzen Feld seine Struktur. „Größe“ ist die Breite, die das Foto in Wirklichkeit zeigt.' },
]

const PHOTO_SIZE = 4

/** Part "Bild" of the turf editor: a logo in the grass or a photo of real grass. */
export function TurfPictureSection({ turf, change, finish }: { turf: OwnTurf; change: (turf: OwnTurf) => void; finish: () => void }) {
  const pitch = useDrillStore((s) => s.pitch)
  const fieldType = useDrillStore((s) => s.fieldType)
  const images = useDrillStore((s) => s.images)
  const setTurf = useDrillStore((s) => s.setTurf)
  const addImage = useDrillStore((s) => s.addImage)
  const { hand, setHand } = useTurfEditor()
  const inputRef = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const { picture } = turf
  const img = useLoadedImage(picture ? images[picture.image] : undefined)
  const field = fieldSize(fieldType, pitch.area)
  const logoSize = Math.min(30, Math.round(field.length * 0.3))

  const load = async (file: File) => {
    setProblem(null)
    try {
      const loaded = await importTurfPicture(file)
      await loadImage(loaded.src)
      const image = addImage(loaded.src)
      // The editor may have changed the turf while the file was read.
      const now = useDrillStore.getState().pitch.turf ?? turf
      const placed: Omit<TurfPicture, 'image'> = now.picture ?? {
        mode: 'mow',
        x: field.length / 2,
        y: field.width / 2,
        size: logoSize,
        strength: 0.85,
        // In portrait the pitch lies turned; the picture stands upright on the screen.
        ...(pitch.orientation === 'portrait' ? { turn: 90 } : {}),
      }
      const { cut: _cut, ...kept } = placed
      setTurf({ ...now, picture: { ...kept, image, ...(loaded.whiteGround ? { cut: true as const } : {}) } })
    } catch (err) {
      console.error(err)
      setProblem(err instanceof ImportError ? err.message : 'Das Bild konnte nicht geöffnet werden.')
    }
  }

  const update = (part: Partial<TurfPicture>) => picture && setTurf({ ...turf, picture: { ...picture, ...part } })
  const slide = (key: 'size' | 'strength', value: number) => picture && change({ ...turf, picture: { ...picture, [key]: value } })

  const chooseMode = (mode: TurfPicture['mode']) => {
    if (!picture || picture.mode === mode) return
    const photo = mode === 'grass'
    if (photo) setHand(null)
    // A logo is many meters wide, a photo of grass only a few.
    update({ mode, ...(photo !== (picture.mode === 'grass') ? { size: photo ? PHOTO_SIZE : logoSize, strength: photo ? 0.7 : 0.85 } : {}) })
  }

  const turn = () => {
    if (!picture) return
    const { turn: now = 0, ...rest } = picture
    const next = (now + 90) % 360
    setTurf({ ...turf, picture: { ...rest, ...(next === 90 || next === 180 || next === 270 ? { turn: next } : {}) } })
  }

  const flag = (key: 'invert' | 'cut', on: boolean) => {
    if (!picture) return
    const next = { ...picture }
    if (on) next[key] = true
    else delete next[key]
    setTurf({ ...turf, picture: next })
  }

  const takeColors = () => {
    const pixels = img && photoSquare(img, 64)
    const colors = pixels && photoColors(pixels)
    if (colors) setTurf({ ...turf, ...colors })
    else setProblem('Aus diesem Bild lassen sich keine Farben nehmen.')
  }

  const remove = () => {
    setHand(null)
    const { picture: _picture, ...rest } = turf
    setTurf(rest)
  }

  const limits = picture?.mode === 'grass' ? PICTURE_LIMITS.photo : PICTURE_LIMITS.size
  const slider = (key: 'size' | 'strength', label: string, range: { min: number; max: number; step: number }, shown: string) => (
    <label className="flex flex-col gap-1 text-sm text-slate-300">
      <span className="flex justify-between gap-2">
        {label}
        <span className="tabular-nums text-slate-400">{shown}</span>
      </span>
      <input
        type="range"
        aria-label={`${label} des Bildes`}
        className="h-8 w-full accent-emerald-500"
        {...range}
        value={picture![key]}
        onChange={(e) => slide(key, Number(e.target.value))}
        onKeyUp={finish}
        onPointerUp={(e) => e.currentTarget.blur()}
      />
    </label>
  )

  return (
    <div className="flex flex-col gap-2 border-b border-slate-800 px-3 py-3">
      <h3 className="text-sm font-semibold text-slate-100">Bild</h3>
      <div className="flex flex-wrap gap-1">
        <button type="button" className={buttonClass} onClick={() => inputRef.current?.click()}>
          {picture ? 'Anderes Bild …' : '🖼 Logo oder Foto laden …'}
        </button>
        {picture && (
          <button type="button" className={buttonClass} onClick={remove}>
            Bild entfernen
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        aria-label="Bild für den Rasen"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void load(file)
        }}
      />
      {problem && <p className="text-sm text-red-300">{problem}</p>}
      {picture && (
        <>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Bild verwenden">
            {MODES.map((m) => (
              <button key={m.value} type="button" aria-pressed={picture.mode === m.value} className={chip(picture.mode === m.value)} onClick={() => chooseMode(m.value)}>
                {m.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-400">{MODES.find((m) => m.value === picture.mode)!.hint}</p>
          {picture.mode !== 'grass' && (
            <div className="flex flex-wrap gap-1">
              <button type="button" aria-pressed={hand === 'move'} className={`${buttonClass} ${hand === 'move' ? 'bg-emerald-700 hover:bg-emerald-600' : ''}`} onClick={() => setHand(hand === 'move' ? null : 'move')}>
                {hand === 'move' ? '✓ Verschieben beenden' : '✋ Auf dem Feld verschieben'}
              </button>
              <button type="button" className={buttonClass} onClick={turn}>
                ↻ Drehen
              </button>
            </div>
          )}
          {slider('size', 'Größe', limits, `${picture.size.toFixed(1).replace('.', ',')} m`)}
          {slider('strength', 'Stärke', PICTURE_LIMITS.strength, `${Math.round(picture.strength * 100)} %`)}
          {picture.mode !== 'grass' && (
            <label className="flex min-h-9 items-center gap-2 text-sm text-slate-200">
              <input
                type="checkbox"
                className="h-5 w-5 accent-emerald-500"
                checked={picture.mode === 'mow' ? picture.invert === true : picture.cut === true}
                onChange={(e) => flag(picture.mode === 'mow' ? 'invert' : 'cut', e.target.checked)}
              />
              {picture.mode === 'mow' ? 'Helle statt dunkle Teile einmähen' : 'Weißen Hintergrund weglassen'}
            </label>
          )}
          <button type="button" className={`${buttonClass} self-start`} onClick={takeColors}>
            Rasenfarben aus dem Bild nehmen
          </button>
          <p className="text-xs text-slate-400">Das Bild wird mit der Übung gespeichert. In „3D-Figuren“, in Designs und beim Teilen per Link ist es nicht dabei.</p>
        </>
      )}
    </div>
  )
}
