import { getAll, putAll, removeOne } from '../storage/db'
import { notebookFromData, pageTemplateFromData, sortNotebooks, type Notebook, type PageTemplate } from './board'

/** All notebooks of the drawing board (broken records are skipped), newest change first. */
export async function listNotebooks(): Promise<Notebook[]> {
  const all = await getAll<unknown>('notebooks')
  return sortNotebooks(all.map(notebookFromData).filter((n): n is Notebook => n !== null))
}

export function putNotebooks(list: Notebook[]): Promise<void> {
  return putAll('notebooks', list)
}

export function putNotebook(notebook: Notebook): Promise<void> {
  return putNotebooks([notebook])
}

export function deleteNotebook(id: string): Promise<void> {
  return removeOne('notebooks', id)
}

/** Own page templates, by name. */
export async function listPageTemplates(): Promise<PageTemplate[]> {
  const all = await getAll<unknown>('pageTemplates')
  return all
    .map(pageTemplateFromData)
    .filter((t): t is PageTemplate => t !== null)
    .sort((a, b) => a.name.localeCompare(b.name, 'de'))
}

export function putPageTemplates(list: PageTemplate[]): Promise<void> {
  return putAll('pageTemplates', list)
}

export function deletePageTemplate(id: string): Promise<void> {
  return removeOne('pageTemplates', id)
}
