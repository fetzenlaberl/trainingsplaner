import { useMemo, useRef, useState } from 'react'
import { buttonClass } from '../components/ui'
import { useCloseOnEscape } from '../hooks/useCloseOnEscape'
import { useFocusTrap } from '../hooks/useFocusTrap'
import type { LibraryEntry } from '../library/library'
import type { TrainingSession } from '../sessions/session'
import { OnlineShareSection } from './OnlineShareSection'
import { publishSession } from './onlineShare'

/** "🔗 Link" in a session: the whole session with its drills as a short link. */
export function SessionShareDialog({ session, entries, onClose }: { session: TrainingSession; entries: LibraryEntry[]; onClose: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null)
  useFocusTrap(dialogRef)
  useCloseOnEscape(true, onClose)
  const [withNotes, setWithNotes] = useState(false)
  const [withNames, setWithNames] = useState(false)
  const drills = useMemo(() => {
    const used = new Set(session.blocks.map((b) => b.drillId))
    return entries.filter((e) => used.has(e.id)).map((e) => e.drill)
  }, [session, entries])
  const hasNotes = session.notes.trim() !== '' || session.blocks.some((b) => b.notes.trim() !== '')
  const hasNames = drills.some((d) => d.scenes.some((scene) => scene.items.some((item) => item.name)))
  const hasBoard = session.blocks.some((b) => b.board)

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
        aria-labelledby="session-share-title"
        className="flex max-h-full w-full max-w-md flex-col gap-3 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none"
      >
        <h2 id="session-share-title" className="text-base font-semibold text-white">
          Einheit als Link teilen
        </h2>
        <p className="text-sm text-slate-300">
          „{session.title || 'Trainingseinheit'}“ mit Ablauf und {drills.length === 1 ? 'einer Übung' : `${drills.length} Übungen`}. Wer den Link öffnet, sieht alles im Browser und kann es in die
          eigene App übernehmen.
        </p>
        {hasNotes && (
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input type="checkbox" checked={withNotes} onChange={(e) => setWithNotes(e.target.checked)} />
            Notizen mitschicken
          </label>
        )}
        {hasNames && (
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input type="checkbox" checked={withNames} onChange={(e) => setWithNames(e.target.checked)} />
            Spielernamen auf dem Feld mitschicken
          </label>
        )}
        {hasBoard && <p className="text-xs text-slate-400">Zeichenbrett-Seiten erscheinen nur mit ihrem Titel.</p>}
        {/* Other choices = other content: the link made before is not shown as if it had them. */}
        <OnlineShareSection
          key={`${withNotes}-${withNames}`}
          subject={{
            kind: 'session',
            title: session.title || 'Trainingseinheit',
            intro: 'Anwesenheit, Noten, Kader und Mannschaft gehen nie mit, importierte Bilder und Wappen auch nicht.',
            isSame: (s) => s.sourceId === session.id,
            upload: (days, share) => publishSession(session, entries, days, { withNotes, withNames }, share),
          }}
        />
        <div className="flex justify-end">
          <button type="button" className={buttonClass} onClick={onClose}>
            Schließen
          </button>
        </div>
      </div>
    </div>
  )
}
