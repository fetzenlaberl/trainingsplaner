import { useEffect, useRef, useState } from 'react'
import { blockEndSignal, unlockSound } from '../hooks/beep'
import { matchPlayerLabel, type Match } from '../teams/match'
import { liveMinute, livePhase } from '../teams/liveMatch'
import { doChange, dueText, markHandled, nextChange, playedMinutes } from '../teams/rotationLive'

/** Minutes before a change when the signal sounds and the card turns amber */
const WARN_MIN = 1
const SNOOZE_MIN = 2

/**
 * Next change of the substitution plan in the live match: who comes on and off, when; a signal a
 * minute before; "Wechsel ausführen" enters the substitutions with the minute of the clock.
 */
export function LiveRotationCard({ match, now, onChange }: { match: Match; now: number; onChange: (change: Partial<Match>) => void }) {
  /** Snoozed changes: planned minute → minute it is due again */
  const [snoozed, setSnoozed] = useState<Record<number, number>>({})
  const signalled = useRef(new Set<string>())
  const next = nextChange(match, now, snoozed)
  const phase = livePhase(match)
  const warn = next !== null && phase !== 'before' && phase !== 'ended' && next.inMinutes <= WARN_MIN
  const key = next ? `${next.change.minute}:${snoozed[next.change.minute] ?? ''}` : ''

  // One signal per change (again after "später").
  useEffect(() => {
    if (!warn || signalled.current.has(key)) return
    signalled.current.add(key)
    blockEndSignal()
  }, [warn, key])

  if (!next || phase === 'ended') return null
  const names = (list: typeof next.on) => list.map((p) => matchPlayerLabel(p)).join(', ')
  const nothing = next.on.length === 0 && next.off.length === 0

  return (
    <section
      aria-label="Nächster Wechsel laut Plan"
      className={`mx-auto mb-3 flex w-full max-w-lg flex-col gap-2 rounded-xl border p-3 ${
        warn ? 'border-amber-400 bg-amber-900/40' : 'border-slate-700 bg-slate-900'
      }`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-slate-200">
          Wechselplan · {next.change.minute}′{next.atHalfTime ? ' (Halbzeit)' : ''}
        </span>
        <span className={`text-sm font-bold ${warn ? 'text-amber-300' : 'text-slate-400'}`}>{dueText(next)}</span>
      </div>
      {nothing ? (
        <p className="text-sm text-slate-400">Auf dem Feld steht schon, was der Plan vorsieht.</p>
      ) : (
        <div className="flex flex-col gap-0.5 text-sm">
          {next.on.length > 0 && (
            <span>
              <span className="font-semibold text-emerald-300">rein:</span> {names(next.on)}
            </span>
          )}
          {next.off.length > 0 && (
            <span>
              <span className="font-semibold text-red-300">raus:</span> {names(next.off)}
            </span>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="min-h-11 flex-1 rounded-lg bg-sky-700 px-3 text-sm font-bold hover:bg-sky-600"
          onClick={() => {
            unlockSound()
            onChange(nothing ? markHandled(match, next.change.minute) : doChange(match, next, liveMinute(match, Date.now()) || String(next.change.minute)))
          }}
        >
          {nothing ? '✓ Erledigt' : '🔁 Wechsel ausführen'}
        </button>
        {warn && (
          <button
            type="button"
            className="min-h-11 rounded-lg bg-slate-700 px-3 text-sm font-semibold hover:bg-slate-600"
            title={`Erinnerung in ${SNOOZE_MIN} Minuten`}
            onClick={() => {
              unlockSound()
              setSnoozed((s) => ({ ...s, [next.change.minute]: Math.max(playedMinutes(match, Date.now()), next.change.minute) + SNOOZE_MIN }))
            }}
          >
            +{SNOOZE_MIN}′ später
          </button>
        )}
        <button
          type="button"
          className="min-h-11 rounded-lg bg-slate-800 px-3 text-sm font-semibold text-slate-300 hover:bg-slate-700"
          onClick={() => onChange(markHandled(match, next.change.minute))}
        >
          Überspringen
        </button>
      </div>
    </section>
  )
}
