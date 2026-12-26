import { getAll, putAll, removeOne } from '../storage/db'
import { listSessions } from '../sessions/sessionDb'
import { attendanceFromData, type Attendance } from './attendance'

/** All recorded attendances (broken records are skipped). */
export async function listAttendance(): Promise<Attendance[]> {
  const all = await getAll<unknown>('attendance')
  return all.map(attendanceFromData).filter((a): a is Attendance => a !== null)
}

/**
 * Attendances for the evaluation: those of sessions of kind `home` (individual home programme
 * units) are marked `solo`, so they are counted apart from the team trainings (not stored).
 */
export async function listAttendanceMarked(): Promise<Attendance[]> {
  const [all, sessions] = await Promise.all([listAttendance(), listSessions().catch(() => [])])
  const solo = new Set(sessions.filter((s) => s.kind === 'home').map((s) => s.id))
  return all.map((a) => (solo.has(a.id) ? { ...a, solo: true as const } : a))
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
