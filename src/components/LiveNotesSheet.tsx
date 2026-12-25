import { useRef, useState, type ReactNode } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { appendSentence } from '../scouting/scoutVideo'
import { addNote, editNote, MAX_NOTE_TEXT, noteTime, type LiveNote } from '../sessions/liveNotes'
import { DictateButton } from './scouting/DictateButton'

const nowMs = () => Date.now()

interface Props {
  notes: LiveNote[]
  /** Title of the running block, kept with a new note */
  block: string
  clock: ReactNode
  onChange: (notes: LiveNote[]) => void
  onClose: () => void
}

/** "📝 Notiz" during the training: write or dictate, below the notes so far (newest first). */
export function LiveNotesSheet({ notes, block, clock, onChange, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  const [text, setText] = useState('')
  /** Note being changed; null = a new one */
  const [editing, setEditing] = useState<string | null>(null)

  /** The notes with what stands in the field (nothing is lost by closing). */
  const withDraft = () => (editing ? editNote(notes, editing, text) : addNote(notes, text, block, nowMs()))

  function save() {
    const next = withDraft()
    if (next !== notes) onChange(next)
    setText('')
    setEditing(null)
  }

  function close() {
    save()
    onClose()
  }

  function remove(note: LiveNote) {
    if (!window.confirm(`Notiz „${note.text.slice(0, 60)}${note.text.length > 60 ? '…' : ''}“ löschen?`)) return
    onChange(notes.filter((n) => n.id !== note.id))
    if (editing === note.id) {
      setEditing(null)
      setText('')
    }
  }

  const edited = notes.find((n) => n.id === editing)

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label="Notizen zum Training"
      tabIndex={-1}
      className="fixed inset-0 z-[60] flex flex-col bg-slate-950 text-slate-100 outline-none"
      onKeyDown={(e) => e.key === 'Escape' && close()}
    >
      <header className="flex items-center gap-2 border-b border-slate-800 px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <h2 className="min-w-0 flex-1 truncate text-base font-semibold">📝 Notizen</h2>
        {clock}
        <button type="button" className="min-h-11 rounded-lg bg-emerald-600 px-4 font-semibold" onClick={close}>
          Fertig
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        <div className="mx-auto flex max-w-xl flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="live-note" className="text-sm text-slate-400">
              {edited ? `Notiz von ${noteTime(edited.at)} ändern` : `Neue Notiz · ${block}`}
            </label>
            <DictateButton onText={(t) => setText((x) => appendSentence(x, t).slice(0, MAX_NOTE_TEXT))} />
          </div>
          <textarea
            id="live-note"
            className="min-h-24 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-base"
            placeholder="z. B. Regel nochmal erklären, Feld nächstes Mal größer"
            maxLength={MAX_NOTE_TEXT}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button type="button" className="min-h-12 rounded-xl bg-sky-700 px-4 text-lg font-semibold text-white disabled:opacity-40" disabled={!text.trim()} onClick={save}>
            {edited ? '✓ Änderung speichern' : '+ Notiz speichern'}
          </button>
          {notes.length > 0 && (
            <ul className="flex flex-col gap-2" aria-label="Notizen bisher">
              {[...notes].reverse().map((n) => (
                <li key={n.id} className={`flex items-start gap-1 rounded-lg bg-slate-900 p-2 ${editing === n.id ? 'ring-2 ring-emerald-400' : ''}`}>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs text-slate-400">
                      {noteTime(n.at)} · {n.block}
                    </div>
                    <p className="break-words whitespace-pre-wrap">{n.text}</p>
                  </div>
                  <button
                    type="button"
                    className="h-11 w-11 shrink-0 rounded-lg bg-slate-800"
                    aria-label={`Notiz von ${noteTime(n.at)} ändern`}
                    onClick={() => {
                      const next = withDraft()
                      if (next !== notes) onChange(next)
                      setEditing(n.id)
                      setText(next.find((x) => x.id === n.id)?.text ?? n.text)
                    }}
                  >
                    ✎
                  </button>
                  <button type="button" className="h-11 w-11 shrink-0 rounded-lg bg-slate-800" aria-label={`Notiz von ${noteTime(n.at)} löschen`} onClick={() => remove(n)}>
                    🗑
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-slate-400">Bleibt auf diesem Gerät gespeichert. Nach „⏹ Beenden“ werden die Notizen auf Wunsch zu einem Eintrag im Journal.</p>
        </div>
      </div>
    </div>
  )
}
