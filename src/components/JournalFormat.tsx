import type { RefObject } from 'react'
import { applyFormat, parseJournalText, toggleCheck, type FormatKind, type Span } from '../journal/journalFormat'

const BUTTONS: { kind: FormatKind; label: string; title: string; className?: string }[] = [
  { kind: 'bold', label: 'F', title: 'Fett (**Text**)', className: 'font-bold' },
  { kind: 'italic', label: 'K', title: 'Kursiv (*Text*)', className: 'italic' },
  { kind: 'heading', label: 'Ü', title: 'Überschrift (# am Zeilenanfang)', className: 'font-semibold' },
  { kind: 'bullet', label: '• Liste', title: 'Aufzählung (- am Zeilenanfang)' },
  { kind: 'number', label: '1. Liste', title: 'Nummerierte Liste (1. am Zeilenanfang)' },
  { kind: 'check', label: '☐ Häkchen', title: 'Checkliste (- [ ] am Zeilenanfang); in der Ansicht darunter abhaken' },
]

interface BarProps {
  textareaRef: RefObject<HTMLTextAreaElement | null>
  text: string
  onChange: (text: string) => void
}

/** Buttons above the journal text: put marks around the selection or at the start of its lines. */
export function JournalFormatBar({ textareaRef, text, onChange }: BarProps) {
  const apply = (kind: FormatKind) => {
    const area = textareaRef.current
    const start = area?.selectionStart ?? text.length
    const end = area?.selectionEnd ?? text.length
    const next = applyFormat(text, start, end, kind)
    onChange(next.text)
    // Keep the selection on the changed text, so a second tap takes the mark off again.
    requestAnimationFrame(() => {
      if (!area) return
      area.focus()
      area.setSelectionRange(next.start, next.end)
    })
  }
  return (
    <div role="toolbar" aria-label="Textformat" className="flex flex-wrap gap-1">
      {BUTTONS.map((b) => (
        <button
          key={b.kind}
          type="button"
          title={b.title}
          aria-label={b.title}
          // Keeps the selection in the text field when tapped.
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => apply(b.kind)}
          className={`min-h-9 min-w-9 rounded-md border border-slate-600 bg-slate-800 px-2 text-sm text-slate-100 hover:bg-slate-700 ${b.className ?? ''}`}
        >
          {b.label}
        </button>
      ))}
    </div>
  )
}

function Spans({ spans }: { spans: Span[] }) {
  return (
    <>
      {spans.map((s, i) => {
        const cls = `${s.bold ? 'font-semibold text-white' : ''} ${s.italic ? 'italic' : ''}`.trim()
        return cls ? (
          <span key={i} className={cls}>
            {s.text}
          </span>
        ) : (
          <span key={i}>{s.text}</span>
        )
      })}
    </>
  )
}

/** The entry formatted (headings, lists, ticks); checklist items can be ticked here. */
export function JournalFormatted({ text, onChange }: { text: string; onChange: (text: string) => void }) {
  const blocks = parseJournalText(text)
  return (
    <div className="flex flex-col gap-1 rounded-md border border-slate-700 bg-slate-900/60 p-3 text-sm leading-relaxed text-slate-200">
      {blocks.map((b, i) => {
        switch (b.kind) {
          case 'blank':
            return <div key={i} className="h-2" />
          case 'heading':
            return (
              <p key={i} className={`${b.level === 1 ? 'text-lg' : 'text-base'} mt-1 font-bold text-white`}>
                <Spans spans={b.spans} />
              </p>
            )
          case 'bullet':
            return (
              <p key={i} className="flex gap-2 pl-1">
                <span className="text-emerald-400">•</span>
                <span>
                  <Spans spans={b.spans} />
                </span>
              </p>
            )
          case 'number':
            return (
              <p key={i} className="flex gap-2 pl-1">
                <span className="min-w-5 text-right text-emerald-400">{b.number}.</span>
                <span>
                  <Spans spans={b.spans} />
                </span>
              </p>
            )
          case 'check':
            return (
              <label key={i} className="flex min-h-8 cursor-pointer items-start gap-2 pl-1">
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 accent-emerald-500"
                  checked={b.checked}
                  onChange={() => onChange(toggleCheck(text, b.line))}
                />
                <span className={b.checked ? 'text-slate-500 line-through' : ''}>
                  <Spans spans={b.spans} />
                </span>
              </label>
            )
          default:
            return (
              <p key={i}>
                <Spans spans={b.spans} />
              </p>
            )
        }
      })}
    </div>
  )
}
