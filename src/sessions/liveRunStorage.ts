// The running session clock, remembered on this device (one session at a time).
import { runFromData, type LiveRun } from './liveTraining'
import type { TrainingSession } from './session'

const STORAGE_KEY = 'trainingsplaner.liveTraining'

export function storedRun(session: TrainingSession): LiveRun | null {
  try {
    return runFromData(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'), session.id, session.blocks.length)
  } catch {
    return null
  }
}

/** True if a session was started and not ended yet (to label the button "Weiter"). */
export function hasLiveRun(session: TrainingSession): boolean {
  return storedRun(session) !== null
}

export function saveLiveRun(run: LiveRun): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(run))
  } catch {
    // storage full or blocked – the clock still runs on screen
  }
}

export function clearLiveRun(): void {
  localStorage.removeItem(STORAGE_KEY)
}
