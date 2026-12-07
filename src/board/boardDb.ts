import { getAll, putAll, removeOne } from '../storage/db'
import { notebookFromData, sortNotebooks, type Notebook } from './board'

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
