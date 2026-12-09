import { useState } from 'react'
import { SECTION_FIELDS, splitDescription } from '../model/drillSections'
import { useDrillStore } from '../store/drillStore'
import { buttonClass } from './ui'

const short = (text: string) => (text.length > 90 ? `${text.slice(0, 90)} …` : text)

/** "Aus Beschreibung aufteilen": shows where the parts of an old description would go, then moves them (one undo step). */
export function SplitDescription() {
  const description = useDrillStore((s) => s.description)
  const sections = useDrillStore((s) => s.sections)
  const replaceSections = useDrillStore((s) => s.replaceSections)
  const [preview, setPreview] = useState<ReturnType<typeof splitDescription> | null>(null)
  if (!description.trim()) return null

  if (!preview) {
    return (
      <button
        type="button"
        className={`${buttonClass} self-start text-xs`}
        title="Erkennt Zeilen wie „Ablauf:“, „Coaching:“, „Varianten:“, „Leichter:“ oder „Schwerer:“ und verteilt den Text darunter in die Abschnitte"
        onClick={() => setPreview(splitDescription(description, sections))}
      >
        ↧ Aus Beschreibung aufteilen
      </button>
    )
  }
  if (preview.moved.length === 0) {
    return (
      <div role="status" className="flex flex-wrap items-center gap-2 rounded-md bg-slate-800 p-2 text-xs text-slate-300">
        Keine Überschriften wie „Ablauf:“, „Coaching:“ oder „Varianten:“ gefunden – bitte die Abschnitte von Hand füllen.
        <button type="button" className={`${buttonClass} text-xs`} onClick={() => setPreview(null)}>
          OK
        </button>
      </div>
    )
  }
  return (
    <div role="group" aria-label="Vorschau Aufteilen" className="flex flex-col gap-2 rounded-md border border-emerald-700 bg-slate-800 p-2 text-xs text-slate-300">
      <p className="font-semibold text-slate-100">So wird aufgeteilt:</p>
      <ul className="flex flex-col gap-1">
        {SECTION_FIELDS.filter((f) => preview.moved.includes(f.key)).map((f) => (
          <li key={f.key}>
            <span className="font-semibold text-emerald-300">{f.label}:</span> {short(preview.sections[f.key] ?? '')}
          </li>
        ))}
        <li>
          <span className="font-semibold text-slate-200">Beschreibung bleibt:</span> {preview.description ? short(preview.description) : '(leer)'}
        </li>
      </ul>
      <div className="flex gap-2">
        <button
          type="button"
          className={`${buttonClass.replace('bg-slate-800', 'bg-emerald-700').replace('hover:bg-slate-700', 'hover:bg-emerald-600')} text-xs text-white`}
          onClick={() => {
            replaceSections(preview.sections, preview.description)
            setPreview(null)
          }}
        >
          Übernehmen
        </button>
        <button type="button" className={`${buttonClass.replace('bg-slate-800', 'bg-slate-700').replace('hover:bg-slate-700', 'hover:bg-slate-600')} text-xs`} onClick={() => setPreview(null)}>
          Abbrechen
        </button>
      </div>
    </div>
  )
}
