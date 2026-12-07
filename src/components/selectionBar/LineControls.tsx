import { useRef, useState } from 'react'
import { arcRadius } from '../../lines/arc'
import { LINE_COLORS, lineHead, lineTail } from '../../lines/styles'
import { isFreehand } from '../../lines/freehand'
import type { Line } from '../../model/types'
import { currentScene, useDrillStore } from '../../store/drillStore'
import { nextStep } from '../../lines/steps'
import { LineStylePicker } from '../LineStylePicker'
import { LineEndPicker } from '../LineEndPicker'
import { BallHeightPicker } from '../BallHeightPicker'
import { hasBallHeight } from '../../lines/ballHeight'
import { ColorPopover, PopoverSection } from '../Popover'
import { buttonClass, toggleButtonClass } from '../ui'
import type { Part } from './options'
import { canChangeType } from '../../lines/lineType'
import { LineTypeSelect } from './LineTypeSelect'
import { StepLookPopover } from './StepLookPopover'

export function LineControls({ line, part }: { line: Line; part: Part }) {
  const setLineSmooth = useDrillStore((s) => s.setLineSmooth)
  const clearLineBends = useDrillStore((s) => s.clearLineBends)
  const setLineStyle = useDrillStore((s) => s.setLineStyle)
  const setLineStep = useDrillStore((s) => s.setLineStep)
  const setElementsColor = useDrillStore((s) => s.setElementsColor)
  const sceneLines = useDrillStore((s) => currentScene(s).lines)

  if (part === 'more') {
    const ends = (
      <>
        {hasBallHeight(line.type) && (
          <PopoverSection title="Ballhöhe">
            <BallHeightPicker value={line.height ?? 'flat'} onChange={(height) => useDrillStore.getState().setLinesHeight([line.id], height)} />
          </PopoverSection>
        )}
        <PopoverSection title="Pfeilspitzen und Enden">
          <LineEndPicker
            head={lineHead(line)}
            tail={lineTail(line)}
            onHead={(head) => head !== 'auto' && setLineStyle(line.id, { head })}
            onTail={(tail) => setLineStyle(line.id, { tail })}
          />
        </PopoverSection>
      </>
    )
    return line.points.length > 2 && !isFreehand(line.type) && !line.arc ? (
      <>
        {ends}
        <button
          type="button"
          className={buttonClass}
          title={line.smooth ? 'Biegungen als Ecken zeigen' : 'Biegungen als weiche Kurve zeigen'}
          onClick={() => setLineSmooth(line.id, !line.smooth)}
        >
          {line.smooth ? 'Biegungen eckig' : 'Biegungen rund'}
        </button>
        <button type="button" className={buttonClass} onClick={() => clearLineBends(line.id)}>
          Alle Biegungen entfernen
        </button>
      </>
    ) : (
      ends
    )
  }

  return (
    <>
      {canChangeType(line) && <LineTypeSelect lines={[line]} />}
      {!isFreehand(line.type) && <ArcControls line={line} />}
      <div role="group" aria-label="Schritt-Nummer" className="flex items-center gap-1">
        <span className="text-sm text-slate-400">Schritt</span>
        {line.step === null ? (
          <button type="button" className={buttonClass} onClick={() => setLineStep(line.id, nextStep(sceneLines))}>
            + Nummer
          </button>
        ) : (
          <>
            <button
              type="button"
              className={buttonClass}
              aria-label="Kleinere Nummer"
              disabled={line.step <= 1}
              onClick={() => setLineStep(line.id, line.step! - 1)}
            >
              −
            </button>
            <span className="w-6 text-center text-sm font-semibold text-white tabular-nums">{line.step}</span>
            <button type="button" className={buttonClass} aria-label="Größere Nummer" onClick={() => setLineStep(line.id, line.step! + 1)}>
              +
            </button>
            <button type="button" className={buttonClass} title="Nummer entfernen" onClick={() => setLineStep(line.id, null)}>
              ohne
            </button>
            <StepLookPopover lines={[line]} />
          </>
        )}
      </div>
      <LineStylePicker
        pattern={line.pattern}
        weight={line.weight}
        onPattern={(pattern) => {
          if (pattern !== 'auto') setLineStyle(line.id, { pattern })
        }}
        onWeight={(weight) => setLineStyle(line.id, { weight })}
      />
      <ColorPopover
        label="Farbe"
        colors={LINE_COLORS}
        value={line.color}
        onSelect={(color) => setElementsColor([line.id], color)}
      />
    </>
  )
}

/** "◠ Bogen": the line as a circular arc, with its radius in meters. */
function ArcControls({ line }: { line: Line }) {
  const setLineArc = useDrillStore((s) => s.setLineArc)
  const setLineArcRadius = useDrillStore((s) => s.setLineArcRadius)
  const radius = line.arc ? arcRadius(line.points) : null
  const shown = radius === null ? '' : String(Math.round(radius * 10) / 10).replace('.', ',')
  const [draft, setDraft] = useState<string | null>(null)
  const cancelled = useRef(false)
  const commit = () => {
    if (cancelled.current) {
      cancelled.current = false
      setDraft(null)
      return
    }
    if (draft === null) return
    const value = Number(draft.replace(',', '.'))
    if (draft.trim() !== '' && Number.isFinite(value) && value > 0) setLineArcRadius(line.id, value)
    setDraft(null)
  }
  return (
    <div role="group" aria-label="Bogen" className="flex items-center gap-1">
      <button
        type="button"
        aria-pressed={line.arc === true}
        title={line.arc ? 'Wieder eine normale Linie' : 'Als gleichmäßigen Kreisbogen zeichnen – mit dem Griff in der Mitte biegen'}
        onClick={() => setLineArc(line.id, !line.arc)}
        className={toggleButtonClass(line.arc === true)}
      >
        ◠ Bogen
      </button>
      {line.arc && (
        <label className="flex items-center gap-1 text-sm text-slate-400" title="Radius des Bogens in Metern (mindestens die halbe Länge = Halbkreis)">
          Radius
          <input
            type="text"
            inputMode="decimal"
            aria-label="Radius in Metern"
            className="min-h-8 w-16 rounded-md bg-slate-800 px-2 text-right text-sm text-white tabular-nums"
            value={draft ?? (radius === null ? 'gerade' : shown)}
            onFocus={(e) => {
              setDraft(shown)
              e.target.select()
            }}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                commit()
                e.currentTarget.blur()
              } else if (e.key === 'Escape') {
                cancelled.current = true
                e.currentTarget.blur()
              }
            }}
          />
          m
        </label>
      )}
    </div>
  )
}
