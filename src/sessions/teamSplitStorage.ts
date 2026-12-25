// The teams of the latest sessions, remembered on this device.
import { splitFromData, type TeamSplit } from './teamSplit'

const STORAGE_KEY = 'trainingsplaner.teamSplits'
const KEEP = 20

/** Newest first */
function storedSplits(): { sessionId: string; split: unknown }[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(list) ? list.filter((x) => typeof x?.sessionId === 'string') : []
  } catch {
    return []
  }
}

export function storedSplit(sessionId: string): TeamSplit | null {
  return splitFromData(storedSplits().find((s) => s.sessionId === sessionId)?.split)
}

export function saveSplit(sessionId: string, split: TeamSplit): void {
  const list = [{ sessionId, split }, ...storedSplits().filter((s) => s.sessionId !== sessionId)].slice(0, KEEP)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  } catch {
    // storage full or blocked – the teams still show on screen
  }
}
