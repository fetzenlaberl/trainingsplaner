import { useEffect, useState } from 'react'
import { pageFromTemplate, templateFromPage, type BoardPage, type PageTemplate } from '../../board/board'
import { deletePageTemplate, listPageTemplates, putPageTemplates } from '../../board/boardDb'
import { pageThumbnail } from '../../board/boardExport'
import { useCloudRevision } from '../../cloud/cloudSync'
import { buttonClass } from '../ui'

/** "Meine Vorlagen": save the page as a template, add a page from a template, delete templates. */
export function PageTemplatesSection({ page, onInsert }: { page: BoardPage; onInsert: (page: BoardPage) => void }) {
  const [list, setList] = useState<PageTemplate[] | null>(null)
  const [busy, setBusy] = useState(false)
  const cloudRevision = useCloudRevision()
  const reload = () =>
    void listPageTemplates()
      .then(setList)
      .catch(() => setList([]))
  // Again after Google Drive brought changes.
  useEffect(reload, [cloudRevision])

  async function save() {
    const suggestion = page.background.kind === 'image' ? page.background.name : ''
    const name = window.prompt('Name der Vorlage:', suggestion)
    if (name === null) return
    setBusy(true)
    try {
      const thumbnail = await pageThumbnail(page).catch(() => page.thumbnail)
      const template = templateFromPage({ ...page, ...(thumbnail ? { thumbnail } : {}) }, name, Date.now())
      await putPageTemplates([template])
      reload()
    } catch (err) {
      console.error(err)
      window.alert('Die Vorlage konnte nicht gespeichert werden.')
    } finally {
      setBusy(false)
    }
  }

  async function remove(t: PageTemplate) {
    if (!window.confirm(`Vorlage „${t.name}“ löschen? Seiten, die schon daraus gemacht wurden, bleiben.`)) return
    await deletePageTemplate(t.id)
    reload()
  }

  return (
    <div className="flex w-full flex-col gap-2">
      <button type="button" className={buttonClass} disabled={busy} onClick={() => void save()} title="Hintergrund, Zeichnung, Texte und Symbole dieser Seite als eigene Vorlage merken">
        ☆ Diese Seite als Vorlage speichern …
      </button>
      {list && list.length === 0 && <p className="text-xs text-slate-500">Noch keine eigenen Vorlagen.</p>}
      {list && list.length > 0 && (
        <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto">
          {list.map((t) => (
            <li key={t.id} className="flex items-center gap-2 rounded-md bg-slate-800 p-1">
              <button
                type="button"
                className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded px-1 text-left text-sm text-slate-200 hover:bg-slate-700"
                title="Neue Seite aus dieser Vorlage nach der aktuellen Seite"
                onClick={() => onInsert(pageFromTemplate(t))}
              >
                {t.page.thumbnail ? (
                  <img src={t.page.thumbnail} alt="" className={`shrink-0 bg-white object-contain ${t.page.orientation === 'portrait' ? 'h-12 w-9' : 'h-9 w-12'}`} />
                ) : (
                  <span className="flex h-9 w-12 shrink-0 items-center justify-center bg-slate-700">☆</span>
                )}
                <span className="truncate">+ {t.name}</span>
              </button>
              <button type="button" className={buttonClass} aria-label={`Vorlage ${t.name} löschen`} title="Vorlage löschen" onClick={() => void remove(t)}>
                🗑
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
