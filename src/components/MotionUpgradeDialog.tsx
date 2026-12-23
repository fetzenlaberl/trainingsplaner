import { useEffect, useRef, useState } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import type { LibraryEntry } from '../library/library'
import { hasOwnTimes, runMotionUpgrade, undoMotionUpgrade, upgradeDrill, useMotionUpgrade } from '../library/motionUpgrade'
import { buttonClass } from './ui'

const drills = (n: number) => `${n} ${n === 1 ? 'Übung' : 'Übungen'}`

interface Props {
  all: LibraryEntry[]
  /** Drills shown with the current search and filters */
  visible: LibraryEntry[]
  onChanged: () => Promise<void>
  onClose: () => void
}

/** "🏃 Bewegung umstellen": real pace and automatic poses for many saved drills at once. */
export function MotionUpgradeDialog({ all, visible, onChanged, onClose }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null)
  useFocusTrap(dialogRef)
  const [pace, setPace] = useState(true)
  const [pose, setPose] = useState(true)
  const [keepOwnTimes, setKeepOwnTimes] = useState(true)
  const filtered = visible.length < all.length
  const [onlyVisible, setOnlyVisible] = useState(filtered)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const last = useMotionUpgrade((s) => s.last)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [busy, onClose])

  const chosen = onlyVisible ? visible : all
  const options = { pace, pose, keepOwnTimes }
  const count = chosen.filter((e) => upgradeDrill(e.drill, options) !== e.drill).length
  const ownTimes = chosen.filter((e) => hasOwnTimes(e.drill)).length

  async function run(action: () => Promise<string>) {
    setBusy(true)
    try {
      setMessage(await action())
    } catch (err) {
      console.error(err)
      setMessage('Das hat nicht geklappt. Bitte versuche es noch einmal.')
    }
    await onChanged()
    setBusy(false)
  }

  const change = () =>
    run(async () => {
      const { changed, skipped } = await runMotionUpgrade(chosen.map((e) => e.id), options)
      return `${drills(changed)} umgestellt.${skipped > 0 ? ' Die Übung im Editor hat ungespeicherte Änderungen und wurde ausgelassen.' : ''}`
    })
  const undo = () =>
    run(async () => {
      const { restored, kept } = await undoMotionUpgrade()
      return `${drills(restored)} wieder wie vorher.${kept > 0 ? ` ${drills(kept)} seither geändert oder gelöscht und daher nicht zurückgestellt.` : ''}`
    })

  const row = 'flex min-h-10 items-start gap-2 py-1.5 text-sm text-slate-200'
  const box = 'mt-0.5 h-5 w-5 shrink-0 accent-emerald-500'
  const hint = 'block text-xs text-slate-400'
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose()
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="motion-upgrade-title"
        // Another choice: show the number of drills again.
        onChange={() => setMessage(null)}
        className="flex max-h-full w-full max-w-lg flex-col gap-3 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none"
      >
        <h2 id="motion-upgrade-title" className="text-base font-semibold text-white">🏃 Bewegung umstellen</h2>
        <p className="text-sm text-slate-300">Schaltet die neue Bewegung in gespeicherten Übungen mit mindestens zwei Szenen ein. Positionen und Texte bleiben.</p>
        <div>
          <label className={row}>
            <input type="checkbox" className={box} checked={pace} onChange={(e) => setPace(e.target.checked)} />
            <span>Echtes Tempo<span className={hint}>Alle laufen glaubwürdig schnell, die Szenendauer wird berechnet.</span></span>
          </label>
          {pace && ownTimes > 0 && (
            <label className={`${row} ml-7`}>
              <input type="checkbox" className={box} checked={keepOwnTimes} onChange={(e) => setKeepOwnTimes(e.target.checked)} />
              <span>Übungen mit eigenen Zeiten auslassen<span className={hint}>{drills(ownTimes)} mit selbst eingestellter Szenendauer. Ohne Haken wird sie ersetzt.</span></span>
            </label>
          )}
          <label className={row}>
            <input type="checkbox" className={box} checked={pose} onChange={(e) => setPose(e.target.checked)} />
            <span>Haltung automatisch<span className={hint}>Nur Übungen mit realistischen Spielern oder Torwart.</span></span>
          </label>
        </div>
        {filtered && (
          <div role="radiogroup" aria-label="Welche Übungen" className="border-t border-slate-700 pt-2">
            <label className={row}>
              <input type="radio" className={box} checked={onlyVisible} onChange={() => setOnlyVisible(true)} />
              Nur die gerade gefilterten ({visible.length})
            </label>
            <label className={row}>
              <input type="radio" className={box} checked={!onlyVisible} onChange={() => setOnlyVisible(false)} />
              Alle in der Bibliothek ({all.length})
            </label>
          </div>
        )}
        <p role="status" className="text-sm font-semibold text-white">
          {message ?? (count === 0 ? 'Keine Übung ändert sich.' : `${drills(count)} ${count === 1 ? 'ändert' : 'ändern'} sich.`)}
        </p>
        <div className="flex flex-wrap justify-end gap-2">
          {last && (
            <button type="button" className={buttonClass} disabled={busy} onClick={() => void undo()} title="Stellt die letzte Umstellung zurück, solange die Seite offen ist">
              ↶ Rückgängig ({last.length})
            </button>
          )}
          <button type="button" className={buttonClass} disabled={busy} onClick={onClose}>Schließen</button>
          <button
            type="button"
            className="min-h-10 rounded-md bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
            disabled={busy || count === 0}
            onClick={() => void change()}
          >
            {drills(count)} umstellen
          </button>
        </div>
      </div>
    </div>
  )
}
