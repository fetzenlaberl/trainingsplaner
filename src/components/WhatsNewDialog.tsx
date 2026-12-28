import { useEffect, useRef, useState } from 'react'
import { checkForAppUpdate } from '../pwa/AppBanners'
import { LATEST_NOTE_ID } from '../whatsNew/releaseNotes'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { useWhatsNew } from '../whatsNew/whatsNewStore'
import { buttonClass } from './ui'

/** "Was ist neu?": opens once after an update with the new release notes (all notes from the menu). */
export function WhatsNewDialog() {
  const notes = useWhatsNew((s) => s.notes)
  const checkOnStart = useWhatsNew((s) => s.checkOnStart)
  useEffect(() => checkOnStart(), [checkOnStart])
  return notes ? <WhatsNewWindow /> : null
}

function WhatsNewWindow() {
  const notes = useWhatsNew((s) => s.notes) ?? []
  const hide = useWhatsNew((s) => s.hide)
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  const [checkMsg, setCheckMsg] = useState('')
  const check = async () => {
    setCheckMsg('Suche …')
    const ok = await checkForAppUpdate()
    // A newer version shows the "Neue Version verfügbar" notice at the bottom by itself.
    setCheckMsg(ok ? 'Geprüft. Gibt es eine neuere Version, erscheint unten „Neu laden“.' : 'Prüfen nicht möglich (offline?).')
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onPointerDown={(e) => e.target === e.currentTarget && hide()}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="whats-new-title"
        className="flex max-h-full w-full max-w-lg flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none"
        onKeyDown={(e) => e.key === 'Escape' && hide()}
      >
        <h2 id="whats-new-title" className="text-base font-semibold text-white">
          ✨ Was ist neu?
        </h2>
        <div className="-mx-2 flex min-h-0 flex-col gap-4 overflow-y-auto px-2">
          {notes.map((n) => (
            <section key={n.id} className="flex flex-col gap-1.5">
              <h3 className="text-sm font-semibold text-emerald-300">{n.title}</h3>
              <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-slate-200">
                {n.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <p className="text-xs text-slate-400">
          Stand dieser App: {LATEST_NOTE_ID}.{' '}
          <button type="button" className="underline" onClick={() => void check()}>
            Nach Update suchen
          </button>{' '}
          {checkMsg}
        </p>
        <p className="text-xs text-slate-500">Alle Neuerungen findest du jederzeit wieder unter „⋯ → Was ist neu?“.</p>
        <div className="flex justify-end">
          <button type="button" className={`${buttonClass} bg-emerald-700 hover:bg-emerald-600`} onClick={hide}>
            Alles klar
          </button>
        </div>
      </div>
    </div>
  )
}
