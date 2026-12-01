import { LINE_END_LABELS, LINE_ENDS } from '../lines/styles'
import type { LineEnd } from '../model/types'

const OPTION_CLASS = 'flex min-h-8 items-center justify-center rounded-md px-1.5'

function optionClass(active: boolean): string {
  return `${OPTION_CLASS} ${active ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-700'}`
}

/** Small sample of a line with the end shape on the right (end) or on the left (start). */
function EndIcon({ kind, side }: { kind: LineEnd; side: 'start' | 'end' }) {
  // Drawn pointing right, mirrored for the start of the line.
  const tipX = 26
  const shape = (() => {
    switch (kind) {
      case 'arrow':
        return <polygon points={`${tipX},7 ${tipX - 7},3 ${tipX - 7},11`} fill="currentColor" />
      case 'slim':
        return <polygon points={`${tipX},7 ${tipX - 10},4.6 ${tipX - 10},9.4`} fill="currentColor" />
      case 'open':
        return (
          <polyline
            points={`${tipX - 6},2.5 ${tipX},7 ${tipX - 6},11.5`}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )
      case 'dot':
        return <circle cx={tipX - 2} cy={7} r={3} fill="currentColor" />
      case 'bar':
        return <line x1={tipX - 1} y1={2} x2={tipX - 1} y2={12} stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" />
      case 'none':
        return null
    }
  })()
  const lineEnd = kind === 'arrow' ? tipX - 6 : kind === 'slim' ? tipX - 9 : kind === 'dot' ? tipX - 2 : tipX - 1
  return (
    <svg width={30} height={14} viewBox="0 0 30 14" aria-hidden>
      <g transform={side === 'start' ? 'translate(30 0) scale(-1 1)' : undefined}>
        <line x1={3} y1={7} x2={lineEnd} y2={7} stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />
        {shape}
      </g>
    </svg>
  )
}

interface LineEndPickerProps {
  /** End at the last point; 'auto' = usual end of the line type (only offered when allowAuto is set) */
  head: LineEnd | 'auto'
  /** End at the first point */
  tail: LineEnd
  allowAuto?: boolean
  onHead: (head: LineEnd | 'auto') => void
  onTail: (tail: LineEnd) => void
}

/** Choice of the shapes at both ends of a line: arrowheads, dot, bar or none. */
export function LineEndPicker({ head, tail, allowAuto, onHead, onTail }: LineEndPickerProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <div role="group" aria-label="Linienende" className="flex flex-wrap items-center gap-0.5 rounded-lg bg-slate-800 p-1">
        <span className="w-14 px-1 text-xs text-slate-400">Ende</span>
        {allowAuto && (
          <button
            type="button"
            title="Wie üblich für den Linientyp (Pfeil, bei Linie und Freihand ohne)"
            aria-pressed={head === 'auto'}
            onClick={() => onHead('auto')}
            className={`${optionClass(head === 'auto')} text-xs`}
          >
            Auto
          </button>
        )}
        {LINE_ENDS.map((kind) => (
          <button
            key={kind}
            type="button"
            title={`Ende: ${LINE_END_LABELS[kind]}`}
            aria-label={`Ende: ${LINE_END_LABELS[kind]}`}
            aria-pressed={head === kind}
            onClick={() => onHead(kind)}
            className={optionClass(head === kind)}
          >
            <EndIcon kind={kind} side="end" />
          </button>
        ))}
      </div>
      <div role="group" aria-label="Linienanfang" className="flex flex-wrap items-center gap-0.5 rounded-lg bg-slate-800 p-1">
        <span className="w-14 px-1 text-xs text-slate-400">Anfang</span>
        {LINE_ENDS.map((kind) => (
          <button
            key={kind}
            type="button"
            title={`Anfang: ${LINE_END_LABELS[kind]}${kind === 'arrow' || kind === 'open' || kind === 'slim' ? ' (Doppelpfeil mit Spitze am Ende)' : ''}`}
            aria-label={`Anfang: ${LINE_END_LABELS[kind]}`}
            aria-pressed={tail === kind}
            onClick={() => onTail(kind)}
            className={optionClass(tail === kind)}
          >
            <EndIcon kind={kind} side="start" />
          </button>
        ))}
      </div>
    </div>
  )
}
