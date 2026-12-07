import { useEffect, useRef, useState } from 'react'
import { boardId, type BoardPage } from '../../board/board'
import { useBoardStore } from '../../board/boardStore'
import { LINEUP_FORMATIONS, lineupElements, TEAM_SIZES, type TeamSize } from '../../board/lineup'
import { useFocusTrap } from '../../hooks/useFocusTrap'
import { buttonClass, inputClass, toggleButtonClass } from '../ui'

const SETTINGS_KEY = 'trainingsplaner.boardLineup'

interface Choice {
  size: TeamSize
  formation: string
  /** Formation of the opponent, '' = no opponent */
  opponent: string
  replace: boolean
}

function loadChoice(): Choice {
  const fallback: Choice = { size: 11, formation: '4-4-2', opponent: '', replace: true }
  try {
    const v = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null') as Partial<Choice> | null
    if (!v || !TEAM_SIZES.includes(v.size as TeamSize)) return fallback
    const list = LINEUP_FORMATIONS[v.size as TeamSize]
    return {
      size: v.size as TeamSize,
      formation: list.includes(v.formation ?? '') ? (v.formation as string) : list[0],
      opponent: list.includes(v.opponent ?? '') ? (v.opponent as string) : '',
      replace: v.replace !== false,
    }
  } catch {
    return fallback
  }
}

/** Puts one or two teams in a formation onto the page (players are normal symbols afterwards). */
export function LineupDialog({ page, onClose }: { page: BoardPage; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  const [choice, setChoice] = useState<Choice>(loadChoice)
  useEffect(() => ref.current?.focus(), [])
  const list = LINEUP_FORMATIONS[choice.size]

  function place() {
    const elements = lineupElements(page, { formation: choice.formation, opponent: choice.opponent || null }, () => boardId('element'))
    useBoardStore.getState().placeLineup(elements, choice.replace)
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(choice))
    } catch {
      // only the remembered choice is lost
    }
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose()
      }}
    >
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="lineup-title" className="flex w-full max-w-md flex-col gap-4 rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl outline-none">
        <h2 id="lineup-title" className="text-base font-semibold text-white">
          Aufstellung aufs Feld
        </h2>
        <div className="flex flex-col gap-1 text-sm text-slate-400">
          Spieler je Team
          <div className="flex gap-1">
            {TEAM_SIZES.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={choice.size === n}
                onClick={() => setChoice({ ...choice, size: n, formation: LINEUP_FORMATIONS[n][0], opponent: choice.opponent ? LINEUP_FORMATIONS[n][0] : '' })}
                className={toggleButtonClass(choice.size === n)}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
        <label className="flex flex-col gap-1 text-sm text-slate-400">
          Eigenes Team (Rot, spielt nach rechts)
          <select className={inputClass} value={choice.formation} onChange={(e) => setChoice({ ...choice, formation: e.target.value })}>
            {list.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm text-slate-400">
          Gegner (Blau)
          <select className={inputClass} value={choice.opponent} onChange={(e) => setChoice({ ...choice, opponent: e.target.value })}>
            <option value="">Ohne Gegner</option>
            {list.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" checked={choice.replace} onChange={(e) => setChoice({ ...choice, replace: e.target.checked })} />
          Spieler, die schon auf der Seite stehen, ersetzen
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" className={buttonClass} onClick={onClose}>
            Abbrechen
          </button>
          <button type="button" className="min-h-10 rounded-md bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-500" onClick={place}>
            Aufstellen
          </button>
        </div>
      </div>
    </div>
  )
}
