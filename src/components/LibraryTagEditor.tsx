import { useId, useState } from 'react'
import { MAX_TAG_LENGTH, MAX_TAGS, normalizeTags } from '../library/library'
import { classOptions, type ClassKind } from '../library/libraryClasses'
import { buttonClass, inputClass } from './ui'

interface Props {
  tags: string[]
  /** All tags of the library, offered while typing */
  suggestions: string[]
  /** Chosen topics and game ideas (catalogue keys) */
  themes: string[]
  ideas: string[]
  /** Catalogue keys the title and description hint at, shown as a suggestion */
  suggested: { themes: string[]; ideas: string[] }
  onChange: (tags: string[]) => void
  onClassChange: (kind: ClassKind, keys: string[]) => void
  onClose: () => void
}

/** Inline editor for the tags of one library drill: type and press Enter, × removes. */
export function LibraryTagEditor({ tags, suggestions, themes, ideas, suggested, onChange, onClassChange, onClose }: Props) {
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
      {(['themes', 'ideas'] as const).map((kind) => {
        const chosen = kind === 'themes' ? themes : ideas
        const hint = suggested[kind].filter((k) => !chosen.includes(k))
        return (
          <div key={kind} role="group" aria-label={kind === 'themes' ? 'Thema' : 'Spielidee'} className="flex flex-wrap items-center gap-1">
            <span className="mr-1 text-xs text-slate-400">{kind === 'themes' ? 'Thema:' : 'Spielidee:'}</span>
            {classOptions(kind).map((o) => {
              const on = chosen.includes(o.key)
              return (
                <button
                  key={o.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onClassChange(kind, on ? chosen.filter((k) => k !== o.key) : [...chosen, o.key])}
                  className={`min-h-8 rounded-full px-2.5 text-xs ${
                    on ? 'bg-emerald-700 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}
                >
                  {o.name}
                </button>
              )
            })}
            {hint.length > 0 && (
              <button
                type="button"
                className="min-h-8 rounded-full px-2 text-xs text-amber-300 underline"
                title="Passend zu Titel und Beschreibung"
                onClick={() => onClassChange(kind, [...chosen, ...hint])}
              >
                Vorschlag übernehmen ({hint.length})
              </button>
            )}
          </div>
        )
      })}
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
