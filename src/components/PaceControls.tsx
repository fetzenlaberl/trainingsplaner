import { useState } from 'react'
import { DEFAULT_PACE, isPace, pacedTimes, PACES } from '../animation/pace'
import type { Pace } from '../model/types'
import { currentScene, useDrillStore } from '../store/drillStore'
import { buttonClass, inputClass } from './ui'

const DURATION_OPTIONS_S = [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10]
const OWN = 'own'

const formatNumber = (value: number) => String(value).replace('.', ',')

/** "🏃 Echtes Tempo": in every scene everybody runs at a believable speed and arrives in his own time. */
export function PaceButton() {
  // The last scene has no way to a next one; alone it decides for the scenes to come.
  const on = useDrillStore((s) => s.scenes.slice(0, Math.max(1, s.scenes.length - 1)).every((scene) => scene.pace !== undefined))
  const setPace = useDrillStore((s) => s.setPace)
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label="Echtes Tempo"
      title="Alle Spieler laufen mit glaubwürdigem Tempo: Wer den kürzeren Weg hat, ist früher da und wartet. Die Dauer jeder Szene ergibt sich aus dem längsten Weg. Aus = feste Dauer je Szene. Gilt für die ganze Übung, auch im Video."
      onClick={() => setPace(on ? undefined : DEFAULT_PACE, true)}
      className={on ? buttonClass.replace('bg-slate-800', 'bg-emerald-600 text-white').replace('hover:bg-slate-700', 'hover:bg-emerald-500') : buttonClass}
    >
      🏃<span className="hidden lg:inline">Echtes Tempo</span>
    </button>
  )
}

/** Pace of the selected scene, or its fixed length to choose or type in. */
export function SceneTiming() {
  const scene = useDrillStore((s) => currentScene(s))
  const moving = useDrillStore((s) => pacedTimes(currentScene(s), s.scenes[s.sceneIndex + 1], s.stepTiming) !== null)
  const isLast = useDrillStore((s) => s.sceneIndex === s.scenes.length - 1)
  const setPace = useDrillStore((s) => s.setPace)
  const lastHint = 'Die letzte Szene hat keinen Übergang'
  return (
    <span className="flex items-center gap-1.5 text-sm text-slate-400">
      ⏱
      <select
        aria-label="Tempo dieser Szene"
        className={inputClass}
        value={scene.pace ?? ''}
        disabled={isLast}
        title={isLast ? lastHint : 'Wie schnell die Spieler auf dem Weg zur nächsten Szene laufen; „Feste Dauer“ = alle brauchen gleich lang'}
        onChange={(e) => setPace(isPace(e.target.value) ? e.target.value : undefined)}
      >
        <option value="">Feste Dauer</option>
        {(Object.keys(PACES) as Pace[]).map((pace) => (
          <option key={pace} value={pace}>
            {PACES[pace].name}
          </option>
        ))}
      </select>
      {moving ? (
        <span className="tabular-nums" title="Dauer dieser Szene, berechnet aus dem längsten Weg">
          {(scene.durationMs / 1000).toFixed(1).replace('.', ',')} s
        </span>
      ) : (
        <DurationInput disabled={isLast} title={isLast ? lastHint : 'Dauer bis zur nächsten Szene'} />
      )}
    </span>
  )
}

function DurationInput({ disabled, title }: { disabled: boolean; title: string }) {
  const seconds = useDrillStore((s) => currentScene(s).durationMs / 1000)
  const setDuration = useDrillStore((s) => s.setSceneDuration)
  const [text, setText] = useState<string | null>(null)
  const finish = (value: string) => {
    const typed = Number(value.trim().replace(',', '.'))
    if (value.trim() && Number.isFinite(typed) && typed > 0) setDuration(Math.round(typed * 10) * 100)
    setText(null)
  }
  if (text !== null)
    return (
      <span className="flex items-center gap-1">
        <input
          autoFocus
          type="text"
          inputMode="decimal"
          aria-label="Eigene Dauer in Sekunden"
          className={`${inputClass} w-16`}
          value={text}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setText(e.target.value)}
          onBlur={(e) => finish(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') setText(null)
            e.stopPropagation()
          }}
        />
        s
      </span>
    )
  return (
    <select
      aria-label="Dauer bis zur nächsten Szene"
      className={inputClass}
      value={seconds}
      disabled={disabled}
      title={title}
      onChange={(e) => (e.target.value === OWN ? setText(formatNumber(seconds)) : setDuration(Number(e.target.value) * 1000))}
    >
      {!DURATION_OPTIONS_S.includes(seconds) && <option value={seconds}>{formatNumber(seconds)} s</option>}
      {DURATION_OPTIONS_S.map((s) => (
        <option key={s} value={s}>
          {formatNumber(s)} s
        </option>
      ))}
      <option value={OWN}>Eigene …</option>
    </select>
  )
}
