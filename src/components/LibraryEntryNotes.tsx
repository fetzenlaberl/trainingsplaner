import { useRef, useState } from 'react'
import { MAX_NOTES_LENGTH } from '../library/library'
import { AutoTextarea } from './AutoTextarea'
import { buttonClass } from './ui'

/** 1–5 stars; tapping the current rating again clears it. */
export function RatingStars({
  rating,
  onChange,
  label = 'Bewertung',
}: {
  rating: number | undefined
  onChange: (rating: number | null) => void
  label?: string
}) {
  return (
    <div role="group" aria-label={label} className="flex items-center">
      {[1, 2, 3, 4, 5].map((n) => {
        const on = rating !== undefined && n <= rating
        return (
          <button
            key={n}
            type="button"
            aria-pressed={rating === n}
            aria-label={`${n} von 5 Sternen${rating === n ? ' (antippen = Bewertung löschen)' : ''}`}
            title={rating === n ? 'Bewertung löschen' : `${n} von 5 Sternen`}
            onClick={() => onChange(rating === n ? null : n)}
            className={`flex h-8 w-8 items-center justify-center text-lg leading-none ${
              on ? 'text-amber-400' : 'text-slate-600 hover:text-slate-400'
            }`}
          >
            ★
          </button>
        )
      })}
    </div>
  )
}

interface NotesProps {
  notes: string
  onSave: (notes: string) => void
  onClose: () => void
}

/** Text field for experiences with a drill; saves when leaving the field and with "Fertig". */
export function LibraryNotesEditor({ notes, onSave, onClose }: NotesProps) {
  const [text, setText] = useState(notes)
  /** Last saved text, so leaving the field and "Fertig" do not save twice */
  const saved = useRef(notes)

  function save() {
    if (text === saved.current) return
    saved.current = text
    onSave(text)
  }

  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-slate-600 bg-slate-800 p-2">
      <AutoTextarea
        label="Erfahrungen mit der Übung"
        placeholder="Wie lief die Übung? Z. B. „Feld war zu klein für 14 Spieler“"
        minLines={3}
        maxLength={MAX_NOTES_LENGTH}
        maxHeightClass="max-h-60"
        value={text}
        onChange={setText}
        onBlur={save}
      />
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-slate-500">
          {text.length}/{MAX_NOTES_LENGTH}
        </span>
        <button
          type="button"
          className={buttonClass}
          onClick={() => {
            save()
            onClose()
          }}
        >
          Fertig
        </button>
      </div>
    </div>
  )
}
