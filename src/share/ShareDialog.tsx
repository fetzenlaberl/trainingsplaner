import { useEffect, useMemo, useRef, useState } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { buttonClass, inputClass } from '../components/ui'
import { currentDrill, useDrillStore } from '../store/drillStore'
import { OnlineShareSection } from './OnlineShareSection'
import { publishDrill, updateDrill } from './onlineShare'
import { QrCode } from './QrCode'
import { ShareFiles } from './ShareFiles'
import { prepareForSharing, QR_MAX_LENGTH, shareUrl } from './shareLink'

const PRIMARY = `${buttonClass} bg-emerald-700 hover:bg-emerald-600`

/** The app's own address (without an old shared drill in it). */
function appAddress(): string {
  return window.location.href.replace(/#.*$/, '')
}

/**
 * Shares the current drill as a link: QR code, the system share sheet (Web Share) or copying.
 * The drill travels inside the link after "#"; nothing is uploaded. `withFiles` (phone, which has no
 * export menu) adds the drill as PDF or picture.
 */
export function ShareDialog({ onClose, withFiles = false }: { onClose: () => void; withFiles?: boolean }) {
  const dialogRef = useRef<HTMLDivElement>(null)
  useFocusTrap(dialogRef)
  const onCloseRef = useRef(onClose)
  const [withoutNames, setWithoutNames] = useState(true)
  const [message, setMessage] = useState<string | null>(null)
  // The drill is read once when the window opens; it does not change while the window is open.
  const [drill] = useState(() => currentDrill(useDrillStore.getState()))
  const hasNames = useMemo(() => drill.scenes.some((scene) => scene.items.some((item) => item.name)), [drill])
  const { url, droppedPictures } = useMemo(() => {
    const prepared = prepareForSharing(drill, { withoutNames })
    return { url: shareUrl(prepared.drill, appAddress()), droppedPictures: prepared.droppedPictures }
  }, [drill, withoutNames])
  const fitsQr = url.length <= QR_MAX_LENGTH
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
  const title = drill.title || 'Übung'

  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setMessage('✓ Link kopiert – jetzt z. B. in WhatsApp oder eine E-Mail einfügen.')
    } catch {
      // Without clipboard access the link is selected, so it can be copied by hand.
      const field = dialogRef.current?.querySelector<HTMLTextAreaElement>('textarea')
      field?.focus()
      field?.select()
      setMessage('Kopieren war nicht möglich. Der Link ist markiert – bitte mit Strg+C bzw. „Kopieren“ übernehmen.')
    }
  }

  async function share() {
    try {
      await navigator.share({ title, text: `Übung „${title}“ aus dem Trainingsplaner`, url })
    } catch (err) {
      // Closing the share sheet is not an error; anything else falls back to copying.
      if (err instanceof DOMException && err.name === 'AbortError') return
      await copy()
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
        aria-labelledby="share-title"
        className="flex max-h-full w-full max-w-md flex-col gap-3 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none"
      >
        <h2 id="share-title" className="text-base font-semibold text-white">
          {withFiles ? 'Übung teilen' : 'Übung als Link teilen'}
        </h2>
        <p className="text-sm text-slate-400">
          Die ganze Übung steckt im Link selbst. Sie wird nirgends hochgeladen – wer den Link öffnet, kann sie in seinen
          Trainingsplaner übernehmen. Wer lieber einen kurzen, widerrufbaren Link will, nimmt unten den Kurzlink.
        </p>
        <div className="flex justify-center">
          {fitsQr ? (
            <QrCode text={url} label={`QR-Code für die Übung „${title}“`} />
          ) : (
            <p className="rounded-md bg-slate-800 p-3 text-sm text-amber-300">
              Für einen QR-Code ist diese Übung zu groß ({url.length.toLocaleString('de-DE')} Zeichen, höchstens{' '}
              {QR_MAX_LENGTH.toLocaleString('de-DE')}). Der Link funktioniert trotzdem.
            </p>
          )}
        </div>
        {fitsQr && <p className="text-center text-xs text-slate-500">Mit der Handy-Kamera scannen</p>}
        <textarea
          readOnly
          value={url}
          rows={2}
          aria-label="Link zur Übung"
          className={`${inputClass} resize-none py-1.5 font-mono text-xs text-slate-300`}
          onFocus={(e) => e.currentTarget.select()}
        />
        {hasNames && (
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={withoutNames}
              onChange={(e) => setWithoutNames(e.target.checked)}
              className="h-4 w-4 accent-emerald-500"
            />
            Spielernamen weglassen (Namensschilder)
          </label>
        )}
        {droppedPictures && (
          <p className="text-xs text-slate-400">
            Importierte Bilder, Wappen und das Hintergrundbild kommen nicht mit, weil der Link sonst viel zu lang würde.
          </p>
        )}
        <OnlineShareSection
          subject={{
            kind: 'drill',
            title,
            intro: `Kurzer Link statt des langen. Die Übung geht ohne Bilder${withoutNames ? ' und Spielernamen' : ''} online.`,
            isSame: (s) => s.title === title,
            upload: (days, share) => (share ? updateDrill(share, drill, days, { withoutNames }) : publishDrill(drill, days, { withoutNames })),
          }}
        />
        {message && (
          <p role="status" className="text-sm text-emerald-300">
            {message}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          {!withFiles && (
            <button type="button" className={buttonClass} onClick={onClose}>
              Schließen
            </button>
          )}
          {canShare && (
            <button type="button" className={buttonClass} onClick={() => void copy()}>
              Link kopieren
            </button>
          )}
          <button type="button" className={PRIMARY} onClick={() => void (canShare ? share() : copy())}>
            {canShare ? (withFiles ? 'Link teilen …' : 'Teilen …') : 'Link kopieren'}
          </button>
        </div>
        {withFiles && (
          <>
            <ShareFiles title={title} hasNames={hasNames} />
            <button type="button" className={buttonClass} onClick={onClose}>
              Schließen
            </button>
          </>
        )}
      </div>
    </div>
  )
}
