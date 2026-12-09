import { getAll, putAll, removeOne } from '../storage/db'
import { attendanceFromData, type Attendance } from './attendance'

/** All recorded attendances (broken records are skipped). */
export async function listAttendance(): Promise<Attendance[]> {
  const all = await getAll<unknown>('attendance')
  return all.map(attendanceFromData).filter((a): a is Attendance => a !== null)
}

export function putAttendances(list: Attendance[]): Promise<void> {
  return putAll('attendance', list)
}

/** Window event after an attendance was saved (e.g. to update the "Heute" card). */
export const ATTENDANCE_CHANGED = 'trainingsplaner:attendance-changed'

/** Stores the attendance of a session, or removes it when nobody has a status. */
export async function saveAttendance(a: Attendance): Promise<void> {
  await (Object.keys(a.statuses).length === 0 ? removeOne('attendance', a.id) : putAll('attendance', [a]))
  window.dispatchEvent(new Event(ATTENDANCE_CHANGED))
}

export function deleteAttendance(sessionId: string): Promise<void> {
  return removeOne('attendance', sessionId)
}
