import { ARROW_STYLES, ARROW_WIDTHS, BOARD_COLORS } from '../../board/board'
import { useBoardStore } from '../../board/boardStore'
import { BOARD_SYMBOLS, TEXT_SIZES } from '../../board/elements'
import { ITEM_EXTENT, type NewItem } from '../../items/palette'
import { ItemPreview } from '../ItemPreview'
import { buttonClass, toggleButtonClass } from '../ui'

// Option bars of the drawing-board tools (lasso selection, text, symbols), shared by the
// normal toolbar and the fullscreen tactics board.

/** Actions for the strokes chosen with the lasso. */
export function SelectionActions() {
  const selection = useBoardStore((st) => st.selection)
  const page = useBoardStore((st) => st.notebook?.pages[st.pageIndex])
  const { duplicateMarks, eraseMarks, recolorMarks, resizeMarks, setSelection } = useBoardStore.getState()
  if (selection.length === 0) return <span className="text-sm text-slate-400">Striche, Texte oder Symbole einkreisen, um sie auszuwählen</span>
  const sizable = page?.elements.some((e) => selection.includes(e.id)) ?? false
  return (
    <div role="group" aria-label="Auswahl" className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-800 p-1">
      <span className="px-1 text-sm text-slate-300">{selection.length} ausgewählt</span>
      {BOARD_COLORS.map((c) => (
        <button
          key={c.value}
          type="button"
          title={`Umfärben: ${c.name}`}
          aria-label={`Auswahl ${c.name} färben`}
          onClick={() => recolorMarks(selection, c.value)}
          className="h-6 w-6 rounded-full border-2 border-slate-600"
          style={{ backgroundColor: c.value }}
        />
      ))}
      {sizable && (
        <>
          <button type="button" className={buttonClass} onClick={() => resizeMarks(selection, 1 / 1.25)} title="Texte und Symbole der Auswahl kleiner" aria-label="Kleiner">
            A−
          </button>
          <button type="button" className={buttonClass} onClick={() => resizeMarks(selection, 1.25)} title="Texte und Symbole der Auswahl größer" aria-label="Größer">
            A+
          </button>
        </>
      )}
      <button type="button" className={buttonClass} onClick={() => duplicateMarks(selection)} title="Auswahl kopieren (die Kopie wird ausgewählt)">
        ⧉ Kopieren
      </button>
      <button type="button" className={buttonClass} onClick={() => eraseMarks(selection)} title="Auswahl löschen (Entf)">
        🗑 Löschen
      </button>
      <button type="button" className={buttonClass} onClick={() => setSelection([])}>
        Fertig
      </button>
    </div>
  )
}

/** Color, size and weight of new texts. */
export function TextOptions() {
  const { textColor, textSize, textBold, setSettings } = useBoardStore()
  return (
    <>
      <div role="group" aria-label="Textfarbe" className="flex items-center gap-1 rounded-lg bg-slate-800 p-1">
        {BOARD_COLORS.map((c) => (
          <button
            key={c.value}
            type="button"
            title={c.name}
            aria-label={`Textfarbe ${c.name}`}
            aria-pressed={c.value === textColor}
            onClick={() => setSettings({ textColor: c.value })}
            className={`h-7 w-7 rounded-full border-2 ${c.value === textColor ? 'border-emerald-400 ring-2 ring-emerald-400/50' : 'border-slate-600'}`}
            style={{ backgroundColor: c.value }}
          />
        ))}
      </div>
      <div role="group" aria-label="Textgröße" className="flex items-center gap-1 rounded-lg bg-slate-800 p-1">
        {TEXT_SIZES.map((t) => (
          <button key={t.value} type="button" aria-pressed={t.value === textSize} onClick={() => setSettings({ textSize: t.value })} className={toggleButtonClass(t.value === textSize)}>
            {t.name}
          </button>
        ))}
        <button type="button" aria-pressed={textBold} onClick={() => setSettings({ textBold: !textBold })} className={toggleButtonClass(textBold)} title="Fett">
          <span className="font-bold">F</span>
        </button>
      </div>
    </>
  )
}

/** Kind, straightness, color and width of new arrows; `compact` leaves the colors out (fullscreen has its own). */
export function ArrowOptions({ compact = false }: { compact?: boolean }) {
  const { arrowStyle, arrowStraight, arrowColor, arrowWidth, setSettings } = useBoardStore()
  return (
    <>
      <div role="group" aria-label="Pfeilart" className="flex items-center gap-1 rounded-lg bg-slate-800 p-1">
        {ARROW_STYLES.map((a) => (
          <button key={a.value} type="button" title={a.title} aria-pressed={a.value === arrowStyle} onClick={() => setSettings({ arrowStyle: a.value })} className={toggleButtonClass(a.value === arrowStyle)}>
            <ArrowIcon style={a.value} /> {a.label}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={arrowStraight}
          onClick={() => setSettings({ arrowStraight: !arrowStraight })}
          className={toggleButtonClass(arrowStraight)}
          title="An: Pfeile werden immer gerade. Aus: sie folgen der Hand und werden geglättet."
        >
          ⟋ gerade
        </button>
      </div>
      {!compact && (
        <div role="group" aria-label="Pfeilfarbe" className="flex items-center gap-1 rounded-lg bg-slate-800 p-1">
          {BOARD_COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              title={c.name}
              aria-label={`Pfeilfarbe ${c.name}`}
              aria-pressed={c.value === arrowColor}
              onClick={() => setSettings({ arrowColor: c.value })}
              className={`h-7 w-7 rounded-full border-2 ${c.value === arrowColor ? 'border-emerald-400 ring-2 ring-emerald-400/50' : 'border-slate-600'}`}
              style={{ backgroundColor: c.value }}
            />
          ))}
        </div>
      )}
      <div role="group" aria-label="Pfeilstärke" className="flex items-center gap-1 rounded-lg bg-slate-800 p-1">
        {ARROW_WIDTHS.map((w) => (
          <button
            key={w}
            type="button"
            aria-label={`Stärke ${w}`}
            aria-pressed={w === arrowWidth}
            onClick={() => setSettings({ arrowWidth: w })}
            className={`flex h-8 w-8 items-center justify-center rounded-md ${w === arrowWidth ? 'bg-emerald-600' : 'hover:bg-slate-700'}`}
          >
            <span className="block rounded-full bg-slate-100" style={{ width: 20, height: Math.max(2, w * 0.8) }} />
          </button>
        ))}
      </div>
    </>
  )
}

/** Small picture of an arrow kind. */
function ArrowIcon({ style }: { style: (typeof ARROW_STYLES)[number]['value'] }) {
  const d = style === 'dribble' ? 'M2 8 q2 -4 4 0 t4 0 t4 0' : 'M2 8 H15'
  return (
    <svg width="22" height="16" viewBox="0 0 22 16" aria-hidden="true" className="inline-block align-middle">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray={style === 'run' ? '3 2' : undefined} />
      {style !== 'line' && <path d="M14 3 L21 8 L14 13 Z" fill="currentColor" />}
    </svg>
  )
}

/** The symbol the next tap places. */
export function SymbolOptions() {
  const symbol = useBoardStore((st) => st.symbol)
  const setSettings = useBoardStore((st) => st.setSettings)
  return (
    <div role="group" aria-label="Symbol" className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-800 p-1">
      {BOARD_SYMBOLS.map((sym) => (
        <button
          key={sym.key}
          type="button"
          title={sym.name}
          aria-label={sym.name}
          aria-pressed={sym.key === symbol}
          onClick={() => setSettings({ symbol: sym.key })}
          className={`flex h-9 w-9 items-center justify-center overflow-hidden rounded-md ${sym.key === symbol ? 'bg-emerald-600' : 'bg-emerald-900/60 hover:bg-emerald-800'}`}
        >
          <ItemPreview item={{ ...sym.item, size: symbolPreviewSize(sym.item) }} scale={1} />
        </button>
      ))}
    </div>
  )
}

/** Size factor that makes a symbol fit its 36 px button. */
function symbolPreviewSize(item: NewItem): number {
  return 26 / ITEM_EXTENT[item.type]
}
