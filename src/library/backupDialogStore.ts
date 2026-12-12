import { create } from 'zustand'
import { loadLastBackup } from '../settings/backupReminder'

/** The "Datensicherung" window (opened from the menu, the library, the team and reminders) and the time of the last backup. */
export const useBackupDialog = create<{ open: boolean; lastBackup: number | null; show: () => void; hide: () => void; backedUp: (at: number) => void }>((set) => ({
  open: false,
  lastBackup: loadLastBackup(),
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
  backedUp: (at) => set({ lastBackup: at }),
}))
