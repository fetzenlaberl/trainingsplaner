import { useEffect, useRef, useState } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { buttonClass, inputClass } from './ui'
import { whatsappUrl } from '../export/messages'

const canShareText = () => typeof navigator.share === 'function'

/**
 * A ready-made message for the team group: can be changed, then copied or handed to WhatsApp & Co.
 * through the share sheet (where the device has one).
 */
export function MessageDialog({
  title,
  initial,
  onClose,
  toggle,
}: {
  title: string
  initial: string
  onClose: () => void
  /** Optional check box that rewrites the text, e.g. "🏆 Man of the Match nennen" (off at first) */
  toggle?: { label: string; text: (on: boolean) => string }
}) {
  const dialogRef = useRef<HTMLDivElement>(null)
  useFocusTrap(dialogRef)
  const [text, setText] = useState(initial)
  const [toggled, setToggled] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const onCloseRef = useRef(onClose)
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
      await navigator.clipboard.writeText(text)
      setStatus('✓ Kopiert – jetzt in der Gruppe einfügen.')
    } catch {
      setStatus('Kopieren ging nicht – bitte den Text markieren und selbst kopieren.')
    }
  }

  async function share() {
    try {
      await navigator.share({ text })
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) setStatus('Teilen ging nicht – bitte „Kopieren“ nehmen.')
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
        aria-labelledby="message-title"
        className="flex max-h-full w-full max-w-lg flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none"
      >
        <h2 id="message-title" className="text-base font-semibold text-white">
          {title}
        </h2>
        <p className="text-sm text-slate-400">Text bei Bedarf ändern, dann kopieren, teilen oder in WhatsApp öffnen (dort die Gruppe wählen).</p>
        {toggle && (
          <label className="flex min-h-10 items-center gap-2 text-sm text-slate-200">
            <input
              type="checkbox"
              className="h-5 w-5 accent-emerald-500"
              checked={toggled}
              onChange={(e) => {
                setToggled(e.target.checked)
                setText(toggle.text(e.target.checked))
                setStatus(null)
              }}
            />
            {toggle.label}
          </label>
        )}
        <textarea
          className={`${inputClass} min-h-48 font-sans`}
          aria-label="Nachricht"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setStatus(null)
          }}
        />
        {status && (
          <p role="status" className="text-sm text-emerald-300">
            {status}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={buttonClass} onClick={() => setText(initial)} disabled={text === initial}>
            Zurücksetzen
          </button>
          <button type="button" className={buttonClass} onClick={() => void copy()}>
            📋 Kopieren
          </button>
          <a
            href={whatsappUrl(text)}
            target="_blank"
            rel="noopener noreferrer"
            className={`${buttonClass} inline-flex items-center`}
            title="Öffnet WhatsApp mit dem Text – dort die Gruppe wählen und senden"
          >
            💬 In WhatsApp öffnen
          </a>
          {canShareText() && (
            <button type="button" className={buttonClass} onClick={() => void share()}>
              ↗ Teilen
            </button>
          )}
          <button type="button" className={buttonClass} onClick={onClose}>
            Fertig
          </button>
        </div>
      </div>
    </div>
  )
}
