import { useEffect, useMemo, useRef, useState } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { HELP_FAQ } from '../help/helpFaq'
import { searchHelp, type HelpHit } from '../help/helpSearch'
import { HELP_SECTIONS } from '../help/helpSections'
import { useHelpStore } from '../help/helpStore'
import type { HelpTopic } from '../help/helpTypes'
import { inputClass } from './ui'

/** "❓ Hilfe": documentation by area plus FAQ, searchable. */
export function HelpDialog() {
  const open = useHelpStore((s) => s.open)
  return open ? <HelpWindow /> : null
}

function HelpWindow() {
  const hide = useHelpStore((s) => s.hide)
  const target = useHelpStore((s) => s.target)
  const ref = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState<string>(target && (target === 'faq' || HELP_SECTIONS.some((s) => s.id === target)) ? target : HELP_SECTIONS[0].id)
  const hits = useMemo(() => searchHelp(query), [query])
  const searching = query.trim() !== ''
  const section = HELP_SECTIONS.find((s) => s.id === page)

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 })
  }, [page, searching])

  function openHit(hit: HelpHit) {
    setQuery('')
    setPage(hit.kind === 'faq' ? 'faq' : (hit.sectionId ?? HELP_SECTIONS[0].id))
    // Scroll to the entry once the page is on screen
    setTimeout(() => document.getElementById(`help-${hit.kind}-${hit.id}`)?.scrollIntoView({ block: 'start' }), 0)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-0 sm:p-6" onPointerDown={(e) => e.target === e.currentTarget && hide()}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Hilfe"
        className="flex h-full max-h-full w-full max-w-4xl flex-col gap-2 border border-slate-700 bg-slate-900 p-3 shadow-2xl outline-none sm:h-auto sm:max-h-[92vh] sm:min-h-[70vh] sm:rounded-2xl"
        onKeyDown={(e) => e.key === 'Escape' && hide()}
      >
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-white">❓ Hilfe</h2>
          <input
            className={`${inputClass} min-w-0 flex-1 text-base`}
            type="search"
            // eslint-disable-next-line jsx-a11y/no-autofocus
            autoFocus
            placeholder="In der Hilfe suchen …"
            aria-label="In der Hilfe suchen"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="button" className="min-h-10 rounded-lg px-3 text-sm text-slate-300 hover:bg-slate-800" onClick={hide}>
            Schließen
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-2 md:flex-row">
          <nav aria-label="Hilfe-Bereiche" className="flex shrink-0 gap-1 overflow-x-auto md:w-56 md:flex-col md:overflow-y-auto">
            {[...HELP_SECTIONS.map((s) => ({ id: s.id, label: `${s.icon} ${s.title}` })), { id: 'faq', label: '❓ Häufige Fragen (FAQ)' }].map((n) => (
              <button
                key={n.id}
                type="button"
                aria-current={!searching && page === n.id ? 'page' : undefined}
                onClick={() => {
                  setQuery('')
                  setPage(n.id)
                }}
                className={`min-h-9 shrink-0 rounded-md px-2.5 text-left text-sm md:whitespace-normal ${
                  !searching && page === n.id ? 'bg-emerald-700 text-white' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {n.label}
              </button>
            ))}
          </nav>
          <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto rounded-lg bg-slate-950/40 p-3">
            {searching ? (
              <SearchResults hits={hits} onOpen={openHit} />
            ) : page === 'faq' ? (
              <Faq />
            ) : (
              section && <Section section={section} />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function SearchResults({ hits, onOpen }: { hits: HelpHit[]; onOpen: (hit: HelpHit) => void }) {
  if (hits.length === 0) return <p className="text-sm text-slate-400">Nichts gefunden. Probier ein anderes Wort oder schau in die Bereiche links.</p>
  return (
    <ul className="flex flex-col gap-1">
      {hits.map((h) => (
        <li key={`${h.kind}-${h.id}`}>
          <button type="button" className="w-full rounded-lg px-2 py-1.5 text-left hover:bg-slate-800" onClick={() => onOpen(h)}>
            <span className="block text-sm font-medium text-white">{h.title}</span>
            <span className="block text-xs text-slate-400">{h.snippet}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

function Section({ section }: { section: (typeof HELP_SECTIONS)[number] }) {
  return (
    <div className="flex flex-col gap-4">
      <header>
        <h3 className="text-lg font-semibold text-emerald-300">
          {section.icon} {section.title}
        </h3>
        <p className="mt-1 text-sm text-slate-200">{section.intro}</p>
      </header>
      {section.topics.map((t) => (
        <Topic key={t.id} topic={t} />
      ))}
    </div>
  )
}

function Topic({ topic }: { topic: HelpTopic }) {
  return (
    <section id={`help-topic-${topic.id}`} className="flex flex-col gap-1.5 scroll-mt-2">
      <h4 className="text-sm font-semibold text-white">{topic.title}</h4>
      {topic.text?.map((p) => (
        <p key={p} className="text-sm text-slate-200">
          {p}
        </p>
      ))}
      {topic.steps && (
        <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm text-slate-200">
          {topic.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      )}
    </section>
  )
}

function Faq() {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-lg font-semibold text-emerald-300">❓ Häufige Fragen</h3>
      {HELP_FAQ.map((f) => (
        <details key={f.id} id={`help-faq-${f.id}`} className="rounded-lg border border-slate-700 px-3 py-2 scroll-mt-2">
          <summary className="cursor-pointer text-sm font-medium text-white">{f.question}</summary>
          <div className="mt-1.5 flex flex-col gap-1.5">
            {f.answer.map((a) => (
              <p key={a} className="text-sm text-slate-200">
                {a}
              </p>
            ))}
          </div>
        </details>
      ))}
    </div>
  )
}
