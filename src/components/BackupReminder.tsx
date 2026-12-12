import { useEffect, useState } from 'react'
import { useBackupDialog } from '../library/backupDialogStore'
import { collectBackup, newestChange } from '../library/backupIO'
import { backupReminderText, needsBackup } from '../settings/backupReminder'
import { buttonClass } from './ui'

const clock = () => Date.now()

/** Yellow hint to back up, when never done or older than a week with changes since; opens "Datensicherung". */
export function BackupReminder({ what }: { what: string }) {
  const lastBackup = useBackupDialog((s) => s.lastBackup)
  const show = useBackupDialog((s) => s.show)
  const [newest, setNewest] = useState<number | null>(null)
  useEffect(() => {
    let cancelled = false
    collectBackup().then((b) => !cancelled && setNewest(newestChange(b)), console.error)
    return () => {
      cancelled = true
    }
  }, [lastBackup])
  const [now] = useState(clock)
  if (newest === null || !needsBackup(lastBackup, newest, now)) return null
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-500/60 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
      <span className="min-w-0 flex-1">
        {backupReminderText(lastBackup, now) ?? 'Seit der letzten Sicherung hat sich etwas geändert.'} {what}
      </span>
      <button type="button" className={buttonClass} onClick={show}>
        💾 Jetzt sichern
      </button>
    </div>
  )
}
