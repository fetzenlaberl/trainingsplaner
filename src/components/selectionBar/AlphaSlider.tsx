import { useRef } from 'react'
import { MIN_ALPHA, useDrillStore, type DrillContent } from '../../store/drillStore'

/** Own opacity of objects and lines (one undo step per slider move). */
export function AlphaSlider({ ids, value }: { ids: string[]; value: number }) {
  const setAlphaLive = useDrillStore((s) => s.setAlphaLive)
  const snapshot = useDrillStore((s) => s.snapshot)
  const pushHistory = useDrillStore((s) => s.pushHistory)
  const beforeRef = useRef<DrillContent | null>(null)
  const begin = () => {
    beforeRef.current ??= snapshot()
  }
  const finish = () => {
    if (beforeRef.current) pushHistory(beforeRef.current)
    beforeRef.current = null
  }
  return (
    <label className="flex items-center gap-1.5 text-sm text-slate-400" title="Deckkraft: wie durchsichtig Objekt, Linie oder Zone sind">
      Deckkraft
      <input
        type="range"
        aria-label="Deckkraft"
        className="w-24 accent-emerald-500"
        min={MIN_ALPHA}
        max={1}
        step={0.05}
        value={value}
        onPointerDown={begin}
        onKeyDown={begin}
        onChange={(e) => {
          begin()
          setAlphaLive(ids, Number(e.target.value))
        }}
        onPointerUp={finish}
        onKeyUp={finish}
        onBlur={finish}
      />
      <span className="w-10 whitespace-nowrap text-right tabular-nums">{Math.round(value * 100)} %</span>
    </label>
  )
}
