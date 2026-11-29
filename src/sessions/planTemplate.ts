// Excel calendar sheet to fill in: one column per month, one row per day. The plan import
// reads it back (month headers, "Sa 20." at the start, or simply the row of the day).

import { MONTH_TITLES, WEEKDAY_SHORT } from './planImport'
import { writeXlsx, type WriteCell } from './xlsx'

export interface TemplateOptions {
  /** First month as YYYY-MM */
  start: string
  /** Number of months (columns), 1–12 */
  months: number
  /** Training weekdays, Monday = 0 … Sunday = 6 */
  trainingDays: number[]
  /** HH:MM or empty */
  trainingTime: string
  /** Extra text per date (YYYY-MM-DD), e.g. a known first round */
  extra?: Record<string, string>
}

const pad = (n: number) => String(n).padStart(2, '0')

function monthsOf(start: string, count: number): { year: number; month: number }[] {
  const [year, month] = start.split('-').map(Number)
  return Array.from({ length: count }, (_, i) => {
    const index = month - 1 + i
    return { year: year + Math.floor(index / 12), month: (index % 12) + 1 }
  })
}

const monthName = (month: number) => MONTH_TITLES[month - 1].charAt(0) + MONTH_TITLES[month - 1].slice(1).toLowerCase()

/** Rows of the calendar sheet (title, hint, month headers, 31 day rows). */
export function templateRows(options: TemplateOptions): (WriteCell | null)[][] {
  const months = monthsOf(options.start, Math.min(Math.max(options.months, 1), 12))
  const first = months[0]
  const last = months[months.length - 1]
  const rows: (WriteCell | null)[][] = [
    [
      {
        text: `Terminplan ${monthName(first.month)}${first.year !== last.year ? ` ${first.year}` : ''} – ${monthName(last.month)} ${last.year}`,
        style: 'title',
      },
    ],
    [
      {
        text: 'Termin hinter das Datum schreiben, z. B. „Sa 20. 15:00 Heim – Gast“ oder „Di 23. Training“. Leere Tage und „–“ werden nicht übernommen.',
        style: 'hint',
      },
    ],
    months.map(({ year, month }) => ({ text: `${MONTH_TITLES[month - 1]} ${year}`, style: 'header' })),
  ]
  for (let day = 1; day <= 31; day++) {
    rows.push(
      months.map(({ year, month }) => {
        if (day > new Date(year, month, 0).getDate()) return null
        const weekday = (new Date(year, month - 1, day).getDay() + 6) % 7
        const date = `${year}-${pad(month)}-${pad(day)}`
        const training = options.trainingDays.includes(weekday)
          ? `Training${options.trainingTime ? ` ${options.trainingTime}` : ''}`
          : ''
        const text = [`${WEEKDAY_SHORT[weekday]} ${pad(day)}.`, options.extra?.[date] ?? training].filter(Boolean).join(' ')
        return { text, style: weekday >= 5 ? 'weekend' : 'normal' }
      }),
    )
  }
  return rows
}

/** The calendar sheet as .xlsx file. */
export function templateXlsx(options: TemplateOptions): Uint8Array {
  const rows = templateRows(options)
  return writeXlsx('Terminplan', rows, rows[2].map(() => 36))
}
