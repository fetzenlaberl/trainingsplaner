import { calendarFile, type CalendarEvent } from '../export/calendar'
import { downloadBlob } from '../export/download'
import { buttonClass } from './ui'

/** Saves a calendar file (.ics) that Google, Apple or Outlook calendars open. */
function downloadCalendar(events: CalendarEvent[], fileName: string): void {
  downloadBlob(new Blob([calendarFile(events)], { type: 'text/calendar;charset=utf-8' }), fileName)
}

/** "📅 In den Kalender": one or more events as a calendar file; disabled without a date. */
export function CalendarButton({
  events,
  fileName,
  label = '📅 In den Kalender',
  title = 'Als Kalender-Datei (.ics) speichern – öffnet sich in Google-, Apple- oder Outlook-Kalender',
}: {
  events: () => CalendarEvent[]
  fileName: string
  label?: string
  title?: string
}) {
  return (
    <button
      type="button"
      className={buttonClass}
      title={title}
      onClick={() => {
        const list = events().filter((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.date))
        if (list.length === 0) {
          window.alert('Kein Termin mit Datum – bitte zuerst ein Datum eintragen.')
          return
        }
        downloadCalendar(list, fileName)
      }}
    >
      {label}
    </button>
  )
}
