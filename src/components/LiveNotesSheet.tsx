import { useRef, useState, type ReactNode } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { appendSentence } from '../scouting/scoutVideo'
import { aboutText, addNote, editNote, MAX_NOTE_TEXT, noteTime, type LiveNote, type NotePlayers } from '../sessions/liveNotes'
import { playerLabel, type Team, type TeamPlayer } from '../teams/team'
import { DictateButton } from './scouting/DictateButton'

const nowMs = () => Date.now()

interface Props {
  notes: LiveNote[]
  /** Players a note can be about (null = no squad here, or still loading) */
  squad: { team: Team; players: TeamPlayer[] } | null
  /** Title of the running block or minute of the match, kept with a new note */
  block: string
  /** Line above a note, e.g. "18:24 · Spielform" */
  labelOf?: (note: LiveNote) => string
  placeholder: string
  /** Where the notes go afterwards */
  hint: string
  clock: ReactNode
  onChange: (notes: LiveNote[]) => void
  onClose: () => void
}

/** "📝 Notiz" during a training or match: write or dictate, below the notes so far (newest first). */
export function LiveNotesSheet({ notes, squad, block, labelOf = (n) => `${noteTime(n.at)} · ${n.block}`, placeholder, hint, clock, onChange, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  const [text, setText] = useState('')
  /** Note being changed; null = a new one */
  const [editing, setEditing] = useState<string | null>(null)
  /** Block or minute when the new note was begun */
  const [begun, setBegun] = useState<string | null>(null)

  /** Players the note in the field is about */
  const [about, setAbout] = useState<NotePlayers | null>(null)
  const [choosing, setChoosing] = useState(false)

  /** The notes with what stands in the field (nothing is lost by closing). */
  const withDraft = () => (editing ? editNote(notes, editing, text, about) : addNote(notes, text, begun ?? block, nowMs(), about))

  function save() {
    const next = withDraft()
    if (next !== notes) onChange(next)
    clear()
  }

  function clear() {
    setText('')
    setBegun(null)
    setEditing(null)
    setAbout(null)
    setChoosing(false)
  }

  function togglePlayer(p: { id: string; name: string }, teamId: string) {
    const chosen = about?.teamId === teamId ? about.players : []
    setAbout({ teamId, players: chosen.some((x) => x.id === p.id) ? chosen.filter((x) => x.id !== p.id) : [...chosen, p] })
  }

  function close() {
    save()
    onClose()
  }

  function remove(note: LiveNote) {
    if (!window.confirm(`Notiz „${note.text.slice(0, 60)}${note.text.length > 60 ? '…' : ''}“ löschen?`)) return
    onChange(notes.filter((n) => n.id !== note.id))
    if (editing === note.id) clear()
  }

  const edited = notes.find((n) => n.id === editing)
  const chosen = about?.players ?? []
  // Also the chosen ones who are not marked as present any more
  const choices = squad
    ? [
        ...squad.players.map((p) => ({ id: p.id, name: p.name.trim() || playerLabel(p) || 'Ohne Namen' })),
        ...(about?.teamId === squad.team.id ? chosen.filter((c) => !squad.players.some((p) => p.id === c.id)) : []),
      ]
    : []

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label="Notizen schreiben"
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
              {edited ? `Ändern: ${labelOf(edited)}` : `Neue Notiz · ${begun ?? block}`}
            </label>
            <DictateButton
              onText={(t) => {
                setBegun((b) => b ?? block)
                setText((x) => appendSentence(x, t).slice(0, MAX_NOTE_TEXT))
              }}
            />
          </div>
          <textarea
            id="live-note"
            className="min-h-24 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-base"
            placeholder={placeholder}
            maxLength={MAX_NOTE_TEXT}
            value={text}
            onChange={(e) => {
              const value = e.target.value
              setBegun((b) => (value ? (b ?? block) : null))
              setText(value)
            }}
          />
          {squad && choices.length > 0 && (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                aria-expanded={choosing}
                className={`min-h-11 rounded-lg px-3 text-left font-semibold ${chosen.length > 0 ? 'bg-emerald-800 text-white' : 'bg-slate-800 text-slate-200'}`}
                onClick={() => setChoosing(!choosing)}
              >
                {choosing ? '▾' : '▸'} 👤 {chosen.length > 0 ? `Zu ${chosen.map((p) => p.name).join(', ')}` : 'Zu Spieler …'}
              </button>
              {choosing && (
                <div role="group" aria-label={`Spieler aus ${squad.team.name}`} className="flex flex-wrap gap-1.5">
                  {choices.map((p) => {
                    const on = chosen.some((c) => c.id === p.id)
                    return (
                      <button key={p.id} type="button" aria-pressed={on} className={`min-h-11 rounded-lg px-3 ${on ? 'bg-emerald-700 font-semibold text-white' : 'bg-slate-800 text-slate-200'}`} onClick={() => togglePlayer(p, squad.team.id)}>
                        {p.name}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}
          <button type="button" className="min-h-12 rounded-xl bg-sky-700 px-4 text-lg font-semibold text-white disabled:opacity-40" disabled={!text.trim()} onClick={save}>
            {edited ? '✓ Änderung speichern' : '+ Notiz speichern'}
          </button>
          {notes.length > 0 && (
            <ul className="flex flex-col gap-2" aria-label="Notizen bisher">
              {[...notes].reverse().map((n) => (
                <li key={n.id} className={`flex items-start gap-1 rounded-lg bg-slate-900 p-2 ${editing === n.id ? 'ring-2 ring-emerald-400' : ''}`}>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs text-slate-400">
                      {labelOf(n)}
                    </div>
                    {n.about && <div className="text-sm font-semibold break-words text-emerald-300">👤 {aboutText(n)}</div>}
                    <p className="break-words whitespace-pre-wrap">{n.text}</p>
                  </div>
                  <button
                    type="button"
                    className="h-11 w-11 shrink-0 rounded-lg bg-slate-800"
                    aria-label={`Notiz ${labelOf(n)} ändern`}
                    onClick={() => {
                      const next = withDraft()
                      if (next !== notes) onChange(next)
                      setEditing(n.id)
                      setAbout(n.about ?? null)
                      setChoosing(false)
                      setText(next.find((x) => x.id === n.id)?.text ?? n.text)
                    }}
                  >
                    ✎
                  </button>
                  <button type="button" className="h-11 w-11 shrink-0 rounded-lg bg-slate-800" aria-label={`Notiz ${labelOf(n)} löschen`} onClick={() => remove(n)}>
                    🗑
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-slate-400">Bleibt auf diesem Gerät gespeichert. {hint}</p>
        </div>
      </div>
    </div>
  )
}
