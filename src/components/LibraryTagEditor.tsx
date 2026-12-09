import { useId, useState } from 'react'
import { MAX_TAG_LENGTH, MAX_TAGS, normalizeTags } from '../library/library'
import { buttonClass, inputClass } from './ui'

interface Props {
  tags: string[]
  /** All tags of the library, offered while typing */
  suggestions: string[]
  onChange: (tags: string[]) => void
  onClose: () => void
}

/** Inline editor for the tags of one library drill: type and press Enter, × removes. */
export function LibraryTagEditor({ tags, suggestions, onChange, onClose }: Props) {
  const [text, setText] = useState('')
  const listId = useId()
  const full = tags.length >= MAX_TAGS

  function add() {
    const next = normalizeTags([...tags, ...text.split(',')])
    setText('')
    if (next.length !== tags.length) onChange(next)
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-slate-600 bg-slate-800 p-2">
      {tags.length > 0 && (
        <ul className="flex flex-wrap gap-1">
          {tags.map((tag) => (
            <li key={tag}>
              <button
                type="button"
                className="min-h-8 rounded-full bg-sky-800 px-2.5 text-xs text-sky-100 hover:bg-red-800"
                title={`„${tag}“ entfernen`}
                onClick={() => onChange(tags.filter((t) => t !== tag))}
              >
                {tag} ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex gap-1.5"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <input
          className={`${inputClass} min-w-0 flex-1`}
          placeholder={full ? `Höchstens ${MAX_TAGS} Schlagwörter` : 'Neues Schlagwort …'}
          aria-label="Neues Schlagwort"
          list={listId}
          maxLength={MAX_TAG_LENGTH * 3}
          disabled={full}
          value={text}
          // Escape closes the editor without closing anything behind it.
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation()
              onClose()
            }
          }}
          onChange={(e) => setText(e.target.value)}
        />
        <datalist id={listId}>
          {suggestions
            .filter((s) => !tags.some((t) => t.toLocaleLowerCase('de') === s.toLocaleLowerCase('de')))
            .map((s) => (
              <option key={s} value={s} />
            ))}
        </datalist>
        <button type="submit" className={buttonClass} disabled={full || text.trim() === ''}>
          +
        </button>
        <button type="button" className={buttonClass} onClick={onClose}>
          Fertig
        </button>
      </form>
    </div>
  )
}
