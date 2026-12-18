import { useEffect, useRef, useState } from 'react'
import { downloadBlob } from '../../export/download'
import { canShareFiles, shareFile } from '../../export/share'
import { useFocusTrap } from '../../hooks/useFocusTrap'
import { dayImageBlob, dayImageModel, dayImageName, drawDayImage } from '../../tipgame/dayImage'
import type { TipGame } from '../../tipgame/tipGame'
import { buttonClass, inputClass } from '../ui'

/** "🖼 Bild": a match day as a picture with preview, to share (WhatsApp & Co.) or save as PNG. */
export function TipDayImage({ game, dayId, onClose }: { game: TipGame; dayId: string; onClose: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null)
  useFocusTrap(dialogRef)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [chosen, setChosen] = useState(dayId)
  const [status, setStatus] = useState('')
  const day = game.days.find((d) => d.id === chosen) ?? game.days[0]
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCloseRef.current()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => {
    if (canvasRef.current && day) drawDayImage(canvasRef.current, dayImageModel(game, day))
  }, [game, day])

  if (!day) return null

  async function share() {
    setStatus('')
    try {
      const blob = await dayImageBlob(dayImageModel(game, day))
      const file = new File([blob], dayImageName(game, day), { type: 'image/png' })
      const r = await shareFile(file, `${game.name} – ${day.name}`)
      if (r === 'unsupported') {
        downloadBlob(blob, file.name)
        setStatus('Teilen geht hier nicht – das Bild wurde gespeichert.')
      } else if (r === 'blocked') setStatus('Bitte noch einmal auf „Teilen“ tippen.')
    } catch {
      setStatus('Das Bild konnte nicht erstellt werden.')
    }
  }

  async function save() {
    setStatus('')
    try {
      downloadBlob(await dayImageBlob(dayImageModel(game, day)), dayImageName(game, day))
      setStatus('✓ Gespeichert')
    } catch {
      setStatus('Das Bild konnte nicht erstellt werden.')
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="day-image-title"
        className="flex max-h-full w-full max-w-lg flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-4 shadow-2xl outline-none"
      >
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="day-image-title" className="text-base font-semibold text-white">
            🖼 Spieltag als Bild
          </h2>
          <select className={`${inputClass} ml-auto`} aria-label="Spieltag" value={day.id} onChange={(e) => setChosen(e.target.value)}>
            {game.days.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
        <div className="min-h-0 overflow-y-auto rounded-lg border border-slate-700">
          <canvas ref={canvasRef} className="block h-auto w-full" role="img" aria-label={`Bild: ${game.name}, ${day.name}`} />
        </div>
        <p className="text-xs text-slate-400">Offener Spieltag: Spiele mit Anstoß zum Tippen. Mit Ergebnissen: Spieltagssieger und Gesamtwertung.</p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} onClick={() => void share()}>
            {canShareFiles() ? '📤 Teilen' : '📤 Teilen / Speichern'}
          </button>
          <button type="button" className={buttonClass} onClick={() => void save()}>
            ⬇ Als PNG speichern
          </button>
          {status && <span className="text-sm text-slate-300">{status}</span>}
          <button type="button" className={`${buttonClass} ml-auto`} onClick={onClose}>
            Schließen
          </button>
        </div>
      </div>
    </div>
  )
}
