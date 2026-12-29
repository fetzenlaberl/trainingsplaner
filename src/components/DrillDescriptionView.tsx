import { descriptionBlocks, type DescriptionBlock } from '../model/descriptionBlocks'
import { drillInfoLine } from '../model/drillInfo'
import { useDrillStore } from '../store/drillStore'

export function DescriptionBlockList({ blocks }: { blocks: DescriptionBlock[] }) {
  return blocks.map((block, i) => (
    <div key={i} className="mb-3">
      {block.heading && <h3 className="mb-0.5 font-semibold text-emerald-300">{block.heading}</h3>}
      {block.text && <p className="whitespace-pre-line">{block.text}</p>}
      {block.bullets && (
        <ul className="list-disc space-y-0.5 pl-5">
          {block.bullets.map((point, k) => (
            <li key={k}>{point}</li>
          ))}
        </ul>
      )}
    </div>
  ))
}

/** Read-only description of the open drill (introduction and fixed sections), e.g. on the phone at the pitch. */
export function DrillDescriptionView({ onClose }: { onClose: () => void }) {
  const description = useDrillStore((s) => s.description)
  const sections = useDrillStore((s) => s.sections)
  const info = useDrillStore((s) => s.info)
  const blocks = descriptionBlocks(description, sections, drillInfoLine(info))
  return (
    <section aria-label="Ablauf und Coaching" className="flex h-[60dvh] shrink-0 flex-col border-t border-slate-700 bg-slate-900">
      <div className="flex items-center gap-2 border-b border-slate-800 px-3 py-2">
        <h2 className="flex-1 text-sm font-semibold text-white">📋 Ablauf & Coaching</h2>
        <button type="button" onClick={onClose} aria-label="Schließen" className="rounded-md px-2 py-1 text-slate-300 hover:bg-slate-800">
          ✕
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-2 text-sm text-slate-200">
        {blocks.length === 0 ? (
          <p className="text-slate-400">Für diese Übung ist noch keine Beschreibung eingetragen (am Tablet/PC unter „Datei → Details …“).</p>
        ) : (
          <DescriptionBlockList blocks={blocks} />
        )}
      </div>
    </section>
  )
}
