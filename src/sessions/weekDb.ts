import { getAll, putAll, removeOne } from '../storage/db'
import { isEmptyFocus, weekFocusFromData, type WeekFocus } from './season'

/** Week foci of the season planning (broken records are skipped). */
export async function listWeekFoci(): Promise<WeekFocus[]> {
  const all = await getAll<unknown>('weeks')
  return all.map(weekFocusFromData).filter((w): w is WeekFocus => w !== null)
}

export function putWeekFoci(list: WeekFocus[]): Promise<void> {
  return putAll('weeks', list)
}

/** Stores the focus of a week, or removes it when it is empty. */
export function saveWeekFocus(focus: WeekFocus): Promise<void> {
  return isEmptyFocus(focus) ? removeOne('weeks', focus.id) : putAll('weeks', [focus])
}
