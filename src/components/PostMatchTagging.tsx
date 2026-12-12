import { useCallback, useEffect, useRef, useState } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { matchScore, type Match } from '../teams/match'
import { addTag, removeTag, tagToastText, type TagStamp } from '../teams/matchTags'
import type { TagHalf } from '../teams/matchTagData'
import type { TagActionSet } from '../teams/tagActionSet'
import { Toast, type ToastData } from './tagging/Sheet'
import { TaggingView } from './tagging/TaggingView'

/**
 * "Analyse nachtragen": the tagging screen without the live clock, e.g. while watching the video.
 * Half and minute are set at the top and go with every action; all players of the report can be
 * tagged. A shot that was a goal is stored as a tag only (the goal itself belongs in the report).
 */
export function PostMatchTagging({
  match,
  teamName,
  onChange,
  onClose,
  keeperIds,
  actionSet,
  onActionSetChange,
}: {
  match: Match
  teamName: string
  onChange: (change: Partial<Match>) => void
  onClose: () => void
  keeperIds?: string[]
  actionSet?: TagActionSet
  onActionSetChange?: (set: TagActionSet | null) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  const halfLength = Math.round((match.durationMin ?? 90) / 2)
  const [half, setHalf] = useState<TagHalf>(1)
  const [minute, setMinute] = useState(1)
  const [toast, setToast] = useState<ToastData | null>(null)
  const latest = useRef(match)
  useEffect(() => {
    latest.current = match
  }, [match])
  const notify = useCallback((t: Omit<ToastData, 'id'>) => setToast({ ...t, id: Date.now() + Math.random() }), [])
  const hideToast = useCallback(() => setToast(null), [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  const first = half === 1 ? 1 : halfLength + 1
  const last = half === 1 ? halfLength : halfLength * 2
  // Stoppage time: beyond the end of the half the minute reads "45+2".
  const minuteText = minute > last ? `${last}+${minute - last}` : String(minute)
  const stamp: TagStamp = { minute: minuteText, half }
  const setClamped = (n: number) => setMinute(Math.max(first, Math.min(last + 15, n)))

  function undoTag(id: string) {
    const current = latest.current
    const tag = current.tags?.find((t) => t.id === id)
    if (!tag) return
    onChange(removeTag(current, id, false))
    notify({ text: `↶ Zurückgenommen: ${tagToastText(current, tag).slice(2)}` })
  }

  const score = matchScore(match)
  const step = (n: number, label: string) => (
    <button type="button" className="min-h-11 min-w-11 rounded-lg bg-slate-800 px-2 text-sm font-bold active:bg-slate-700" onClick={() => setClamped(minute + n)}>
      {label}
    </button>
  )

  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Analyse nachtragen"
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-slate-950 text-white outline-none"
    >
      <header className="flex shrink-0 items-center gap-2 border-b border-slate-800 px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
        <button type="button" className="min-h-11 rounded-lg bg-slate-800 px-3 text-sm font-semibold" onClick={onClose}>
          ← Fertig
        </button>
        <div className="min-w-0 flex-1 text-center">
          <div className="truncate text-sm font-semibold">
            {teamName} – {match.opponent.trim() || 'Gegner'} {score.for}:{score.against}
          </div>
          <div className="text-xs text-slate-400">Analyse nachtragen · {(match.tags ?? []).length} Aktionen</div>
        </div>
      </header>
      <section className="flex shrink-0 flex-wrap items-center justify-center gap-2 border-b border-slate-800 px-3 py-2" aria-label="Zeitpunkt">
        <span role="group" aria-label="Halbzeit" className="flex rounded-lg bg-slate-800 p-0.5">
          {([1, 2] as const).map((h) => (
            <button
              key={h}
              type="button"
              aria-pressed={half === h}
              onClick={() => {
                setHalf(h)
                setMinute(h === 1 ? 1 : halfLength + 1)
              }}
              className={`min-h-10 rounded-md px-3 text-sm font-semibold ${half === h ? 'bg-emerald-600' : 'text-slate-300'}`}
            >
              {h}. HZ
            </button>
          ))}
        </span>
        {step(-5, '−5')}
        {step(-1, '−1')}
        <label className="flex items-center gap-1">
          <input
            type="number"
            inputMode="numeric"
            className="h-11 w-16 rounded-lg border border-slate-600 bg-slate-900 text-center font-mono text-xl font-bold tabular-nums"
            aria-label="Minute"
            min={first}
            max={last + 15}
            value={minute}
            onChange={(e) => setClamped(Math.round(Number(e.target.value) || first))}
          />
          <span className="text-lg">′</span>
        </label>
        {step(1, '+1')}
        {step(5, '+5')}
        <span className="text-xs text-slate-400">gilt für die nächsten Aktionen{minute > last ? ` (Nachspielzeit ${minuteText})` : ''}</span>
      </section>
      <div className="relative">{toast && <Toast toast={toast} onDone={hideToast} />}</div>
      <TaggingView
        match={match}
        onChange={onChange}
        manualStamp={stamp}
        onGoalTag={(tag) => {
          onChange(addTag(latest.current, tag))
          notify({ text: `${tagToastText(match, tag)} – das Tor selbst im Spielverlauf eintragen, falls es fehlt`, undo: () => undoTag(tag.id) })
        }}
        undoTag={undoTag}
        notify={notify}
        onLeave={onClose}
        keeperIds={keeperIds}
        actionSet={actionSet}
        onActionSetChange={onActionSetChange}
        teamName={teamName}
      />
    </div>
  )
}
