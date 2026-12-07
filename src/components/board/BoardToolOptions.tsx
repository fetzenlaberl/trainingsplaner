import { BOARD_COLORS } from '../../board/board'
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
