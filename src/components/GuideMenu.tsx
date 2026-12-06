import { useDrillStore } from '../store/drillStore'
import { useGuideView, type GuideView } from '../store/guideViewStore'
import { Popover, PopoverSection } from './Popover'

const SWITCHES: { key: keyof GuideView; label: string; title: string }[] = [
  { key: 'rulers', label: 'Lineale anzeigen', title: 'Lineale mit Metern an allen vier Seiten; aus den Linealen ziehst du Hilfslinien ins Feld' },
  { key: 'guides', label: 'Hilfslinien anzeigen', title: 'Hilfslinien ein- oder ausblenden (sie kommen nie ins Bild oder Video)' },
  { key: 'snap', label: 'An Hilfslinien ausrichten', title: 'Objekte rasten beim Ziehen an Hilfslinien ein (Alt beim Ziehen: kurz aus)' },
]

/** "📏 Lineal ▾": rulers, guide lines and snapping. */
export function GuideMenu() {
  const view = useGuideView()
  const count = useDrillStore((s) => s.guides.length)
  return (
    <Popover
      title="Lineale und Hilfslinien"
      label={
        <>
          📏 <span className="hidden xl:inline">Lineal</span>
          {count > 0 && <span className="rounded bg-cyan-700/60 px-1 text-xs text-cyan-100 tabular-nums">{count}</span>}
        </>
      }
    >
      <PopoverSection title="Anzeige">
        <div className="flex flex-col gap-1">
          {SWITCHES.map((s) => (
            <label key={s.key} className="flex min-h-10 cursor-pointer items-center gap-2 text-sm text-slate-200" title={s.title}>
              <input type="checkbox" className="h-4 w-4 accent-emerald-500" checked={view[s.key]} onChange={(e) => view.set({ [s.key]: e.target.checked })} />
              {s.label}
            </label>
          ))}
        </div>
      </PopoverSection>
      <PopoverSection title="Hilfslinien">
        <p className="text-xs text-slate-400">
          Aus einem Lineal ins Feld ziehen = neue Hilfslinie. Hilfslinie ziehen = verschieben, zurück aufs Lineal = entfernen. Gilt in allen Szenen und wird mit der Übung gespeichert.
        </p>
        <button
          type="button"
          disabled={count === 0}
          onClick={() => useDrillStore.getState().removeGuide(null)}
          className="flex min-h-10 items-center rounded-md bg-slate-700 px-3 text-sm text-slate-200 hover:bg-slate-600 disabled:opacity-50"
        >
          Alle Hilfslinien löschen ({count})
        </button>
      </PopoverSection>
    </Popover>
  )
}
