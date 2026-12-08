import { useState } from 'react'
import {
  CARD_BACKGROUNDS,
  CARD_TEXT_COLORS,
  DEFAULT_TITLE_CARD,
  MAX_BODY_LENGTH,
  MAX_CARD_SCALE,
  MAX_HEADING_LENGTH,
  MAX_INFO_CARDS,
  MAX_KICKER_LENGTH,
  MIN_CARD_SCALE,
  newInfoCard,
  TITLE_CARD_ACCENTS,
  withCardLook,
} from '../animation/titleCard'
import type { CardLook, InfoCard, TitleCard } from '../model/types'
import { useDrillStore } from '../store/drillStore'
import { useToolStore } from '../store/toolStore'
import { ColorSwatches } from './controls'
import { Section } from './FieldPanel'
import { buttonClass } from './ui'
import { useLiveStep } from './selectionBar/useLiveStep'

type LiveStep = ReturnType<typeof useLiveStep>

const selectClass = 'min-h-9 w-full rounded-md border border-slate-700 bg-slate-800 px-2 text-sm text-slate-200'
const label = 'text-xs font-medium text-slate-400'
const chip = (on: boolean) => `min-h-8 min-w-8 rounded-md px-2 text-sm ${on ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`

let nextCardId = 0
const cardId = () => `card-${Date.now().toString(36)}-${nextCardId++}`

/** Title card and info cards: texts, colors, place, size, turn, visibility and scenes. */
export function TitleCardSection({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const card = useDrillStore((s) => s.titleCard)
  const setTitleCard = useDrillStore((s) => s.setTitleCard)
  const sceneCount = useDrillStore((s) => s.scenes.length)
  const editCards = useToolStore((s) => s.editCards)
  const setEditCards = useToolStore((s) => s.setEditCards)
  // Typing and sliders change the card live; focus/press starts and leaving/release ends one undo step.
  const step = useLiveStep()
  const put = (next: TitleCard, live: boolean) => {
    if (live) step.begin()
    setTitleCard(next, live)
  }
  const change = (c: Partial<TitleCard>, live = false) => put({ ...(card ?? DEFAULT_TITLE_CARD), ...c }, live)
  const cards = card?.cards ?? []
  const setCards = (next: InfoCard[], live = false) => change({ cards: next.length > 0 ? next : undefined }, live)
  const typing = { onFocus: step.begin, onBlur: step.finish }
  const summary = card ? `${card.kicker || 'an'}${cards.length ? ` + ${cards.length}` : ''}` : 'aus'
  return (
    <Section title="Titelkarte" summary={summary} open={open} onToggle={onToggle}>
      <label className="flex items-center gap-2 text-sm text-slate-200">
        <input
          type="checkbox"
          className="h-5 w-5 accent-emerald-500"
          checked={card !== null}
          onChange={(e) => {
            setTitleCard(e.target.checked ? (card ?? DEFAULT_TITLE_CARD) : null)
            if (!e.target.checked) setEditCards(false)
          }}
        />
        Titelkarte und Unterkarten verwenden
      </label>
      {card && (
        <>
          <button
            type="button"
            aria-pressed={editCards}
            onClick={() => setEditCards(!editCards)}
            className={`min-h-10 rounded-md px-3 text-sm font-medium ${editCards ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'}`}
            title="Karten auf dem Bild mit Maus oder Finger verschieben, mit ↻ drehen, mit ⤡ oder zwei Fingern zoomen"
          >
            ✥ {editCards ? 'Karten bearbeiten beenden' : 'Karten auf dem Bild verschieben, drehen, zoomen'}
          </button>
          <CardBlock
            title="Titelkarte"
            look={card}
            sceneCount={sceneCount}
            onLook={(c, live) => put(withCardLook(card, 'title', c), !!live)}
            step={step}
            home={{ x: undefined, y: undefined }}
          >
            <label className="flex flex-col gap-1">
              <span className={label}>Kopfzeile (klein, über dem Titel)</span>
              <input
                className={selectClass}
                maxLength={MAX_KICKER_LENGTH}
                placeholder="z. B. Einheit 12 · Funktion"
                value={card.kicker}
                {...typing}
                onChange={(e) => change({ kicker: e.target.value }, true)}
              />
            </label>
            <ColorSwatches label="Akzent" colors={TITLE_CARD_ACCENTS} value={card.accent} onSelect={(accent) => change({ accent })} />
            <p className="text-xs text-slate-400">Großer Titel = Titel der Übung, Untertitel = Bildunterschrift der Szene.</p>
          </CardBlock>
          {cards.map((info, i) => (
            <CardBlock
              key={info.id}
              title={`Unterkarte ${i + 1}${info.heading ? ` · ${info.heading}` : ''}`}
              look={info}
              sceneCount={sceneCount}
              onLook={(c, live) => put(withCardLook(card, info.id, c), !!live)}
              step={step}
              onRemove={() => setCards(cards.filter((c) => c.id !== info.id))}
            >
              <label className="flex flex-col gap-1">
                <span className={label}>Überschrift</span>
                <input
                  className={selectClass}
                  maxLength={MAX_HEADING_LENGTH}
                  placeholder="z. B. Ziel, Regeln, Coaching"
                  value={info.heading}
                  {...typing}
                  onChange={(e) => setCards(cards.map((c) => (c.id === info.id ? { ...c, heading: e.target.value } : c)), true)}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className={label}>Text</span>
                <textarea
                  className={`${selectClass} min-h-20 py-1`}
                  maxLength={MAX_BODY_LENGTH}
                  placeholder="Stichpunkte, je Zeile einer"
                  value={info.body}
                  {...typing}
                  onChange={(e) => setCards(cards.map((c) => (c.id === info.id ? { ...c, body: e.target.value } : c)), true)}
                />
              </label>
              <ColorSwatches
                label="Akzent"
                colors={TITLE_CARD_ACCENTS}
                value={info.accent}
                onSelect={(accent) => setCards(cards.map((c) => (c.id === info.id ? { ...c, accent } : c)))}
              />
            </CardBlock>
          ))}
          {cards.length < MAX_INFO_CARDS && (
            <button type="button" className={buttonClass} onClick={() => setCards([...cards, newInfoCard(cardId(), cards, card.accent)])}>
              + Unterkarte
            </button>
          )}
          <p className="text-xs text-slate-400">Alle Karten erscheinen gleich in Editor, PNG, PDF und Video.</p>
        </>
      )}
    </Section>
  )
}

/** One card: its own texts (children) and the shared look settings, folded away until opened. */
function CardBlock({
  title,
  look,
  sceneCount,
  onLook,
  step,
  onRemove,
  home = {},
  children,
}: {
  title: string
  /** Place restored by "Aussehen zurücksetzen" (the title card goes back to the top left) */
  home?: Partial<CardLook>
  look: CardLook
  sceneCount: number
  onLook: (change: Partial<CardLook>, live?: boolean) => void
  step: LiveStep
  onRemove?: () => void
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(true)
  const [lookOpen, setLookOpen] = useState(false)
  const allScenes = !look.scenes
  const toggleScene = (n: number) => {
    const current = look.scenes ?? []
    onLook({ scenes: current.includes(n) ? current.filter((s) => s !== n) : [...current, n].sort((a, b) => a - b) })
  }
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-slate-700 p-2">
      <div className="flex items-center gap-2">
        <button type="button" className="flex-1 truncate text-left text-sm font-semibold text-slate-200" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? '▾' : '▸'} {title}
        </button>
        <label className="flex items-center gap-1 text-xs text-slate-300" title="Ausgeblendete Karten bleiben gespeichert">
          <input type="checkbox" className="h-4 w-4 accent-emerald-500" checked={!look.hidden} onChange={(e) => onLook({ hidden: e.target.checked ? undefined : true })} />
          sichtbar
        </label>
        {onRemove && (
          <button type="button" className="rounded px-1.5 text-slate-400 hover:bg-slate-700 hover:text-white" title="Unterkarte entfernen" aria-label="Unterkarte entfernen" onClick={onRemove}>
            ✕
          </button>
        )}
      </div>
      {open && (
        <>
          {children}
          <button type="button" className="self-start text-sm text-emerald-300 hover:underline" aria-expanded={lookOpen} onClick={() => setLookOpen(!lookOpen)}>
            {lookOpen ? '▾' : '▸'} Aussehen, Lage und Szenen
          </button>
          {lookOpen && (
            <div className="flex flex-col gap-2">
              <ColorSwatches label="Hintergrund" colors={CARD_BACKGROUNDS} value={look.background ?? CARD_BACKGROUNDS[0].value} onSelect={(background) => onLook({ background })} />
              <ColorSwatches label="Schrift" colors={CARD_TEXT_COLORS} value={look.text ?? CARD_TEXT_COLORS[0].value} onSelect={(text) => onLook({ text })} />
              <Slider label="Deckkraft" min={0} max={1} step={0.05} value={look.opacity ?? 0.82} shown={`${Math.round((look.opacity ?? 0.82) * 100)} %`} live={step} onChange={(opacity) => onLook({ opacity }, true)} />
              <Slider label="Größe" min={MIN_CARD_SCALE} max={MAX_CARD_SCALE} step={0.05} value={look.scale ?? 1} shown={`${Math.round((look.scale ?? 1) * 100)} %`} live={step} onChange={(scale) => onLook({ scale }, true)} />
              <Slider label="Drehung" min={-180} max={180} step={1} value={look.rotation ?? 0} shown={`${Math.round(look.rotation ?? 0)}°`} live={step} onChange={(rotation) => onLook({ rotation }, true)} />
              <Slider label="Links ↔ rechts" min={-0.3} max={0.98} step={0.01} value={look.x ?? 0} shown={`${Math.round((look.x ?? 0) * 100)} %`} live={step} onChange={(x) => onLook({ x }, true)} />
              <Slider label="Oben ↕ unten" min={-0.3} max={0.98} step={0.01} value={look.y ?? 0} shown={`${Math.round((look.y ?? 0) * 100)} %`} live={step} onChange={(y) => onLook({ y }, true)} />
              <div className="flex flex-col gap-1">
                <span className={label}>Zeigen in</span>
                <div className="flex flex-wrap gap-1">
                  <button type="button" className={chip(allScenes)} aria-pressed={allScenes} onClick={() => onLook({ scenes: allScenes ? [1] : undefined })}>
                    Allen Szenen
                  </button>
                  {Array.from({ length: sceneCount }, (_, i) => i + 1).map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={chip(!allScenes && (look.scenes ?? []).includes(n))}
                      aria-pressed={!allScenes && (look.scenes ?? []).includes(n)}
                      title={`In Szene ${n} zeigen`}
                      onClick={() => toggleScene(n)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                className={buttonClass}
                title="Zurück zum ursprünglichen Aussehen (gerade, normale Größe, dunkel; die Titelkarte auch wieder oben links)"
                onClick={() => onLook({ ...home, rotation: undefined, scale: undefined, background: undefined, opacity: undefined, text: undefined })}
              >
                Aussehen zurücksetzen
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function Slider({
  label: text,
  min,
  max,
  step,
  value,
  shown,
  live,
  onChange,
}: {
  label: string
  min: number
  max: number
  step: number
  value: number
  shown: string
  /** One undo step per slider move */
  live: LiveStep
  onChange: (v: number) => void
}) {
  return (
    <label className="flex items-center gap-2 text-sm text-slate-300">
      <span className="w-28 shrink-0">{text}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onPointerDown={live.begin}
        onKeyDown={live.begin}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerUp={live.finish}
        onKeyUp={live.finish}
        onBlur={live.finish}
        className="min-w-0 flex-1 accent-emerald-500"
      />
      <span className="w-12 text-right tabular-nums">{shown}</span>
    </label>
  )
}
