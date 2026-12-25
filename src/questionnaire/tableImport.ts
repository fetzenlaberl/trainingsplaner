import type { TableRow } from './questionnaire'

const INT = /^[+\-−–]?\d+$/
const toInt = (t: string) => Number.parseInt(t.replace(/[−–]/g, '-').replace(/^\+/, ''), 10)

/**
 * Reads a league table from pasted text, CSV or a copied web table. Understands
 * "1. SC Lilienfeld 13 9 2 2 31:19 12 29" (S G U V Tore D P), the short form of some sites
 * "1 Barcelona 17 68:18 50 48" (Sp Tore Diff P) and plain "Seitenstetten 18" (name and points).
 */
export function readTable(text: string): TableRow[] {
  const rows: Omit<TableRow, 'rank'>[] = []
  const ranks: (number | null)[] = []
  for (const raw of text.split(/\r?\n/)) {
    let line = raw.trim()
    if (!line) continue
    line = line.replace(/[;\t]/g, ' ')
    if ((line.match(/,/g) ?? []).length >= 4) line = line.replace(/,/g, ' ')
    const tokens = line.split(/\s+/).filter(Boolean)
    let rank: number | null = null
    if (tokens.length > 1 && /^\d{1,2}\.?$/.test(tokens[0]) && !/^\d+:\d+$/.test(tokens[1])) rank = Number.parseInt(tokens.shift() as string, 10)
    const goalAt = tokens.findIndex((t) => /^\d+:\d+$/.test(t))
    let name: string[]
    let nums: string[]
    let goals = ''
    let before: string[] = []
    let after: string[] = []
    if (goalAt > 0) {
      goals = tokens[goalAt]
      after = tokens.slice(goalAt + 1)
      let i = goalAt
      while (i > 0 && INT.test(tokens[i - 1]) && goalAt - i < 4) i--
      before = tokens.slice(i, goalAt)
      name = tokens.slice(0, i)
      nums = []
    } else {
      let i = tokens.length
      while (i > 1 && INT.test(tokens[i - 1])) i--
      name = tokens.slice(0, i)
      nums = tokens.slice(i)
    }
    const teamName = name.join(' ').replace(/^[\W_]+/, '').trim()
    if (!teamName || /^(tabelle|team|mannschaft|verein|pl|platz|#)$/i.test(teamName)) continue
    if (goalAt > 0) {
      if (after.length === 0 || !after.every((t) => INT.test(t)) || after.length > 2) continue
      const points = toInt(after[after.length - 1])
      const diff = after.length === 2 ? toInt(after[0]) : null
      const b = before.map(toInt)
      const four = b.length === 4
      rows.push({ name: teamName, played: b.length ? b[0] : null, won: four ? b[1] : null, draw: four ? b[2] : null, lost: four ? b[3] : null, goals, diff, points })
    } else {
      if (nums.length === 0 || nums.length > 1) {
        // Only name and points are understood without a goals column.
        if (nums.length === 0) continue
        rows.push({ name: teamName, played: null, won: null, draw: null, lost: null, goals: '', diff: null, points: toInt(nums[nums.length - 1]) })
      } else rows.push({ name: teamName, played: null, won: null, draw: null, lost: null, goals: '', diff: null, points: toInt(nums[0]) })
    }
    ranks.push(rank)
  }
  const order = rows.map((r, i) => ({ r, rank: ranks[i], i }))
  if (order.every((o) => o.rank !== null)) order.sort((a, b) => (a.rank as number) - (b.rank as number) || a.i - b.i)
  return order.map((o, i) => ({ ...o.r, rank: i + 1 }))
}

/** Index of the own team in the table: exact name first, then a name that contains the club (or the reverse). */
export function ownRowIndex(table: TableRow[], own: string): number {
  const k = own.trim().toLowerCase()
  if (!k) return -1
  const exact = table.findIndex((r) => r.name.toLowerCase() === k)
  return exact >= 0 ? exact : table.findIndex((r) => r.name.toLowerCase().includes(k) || k.includes(r.name.toLowerCase()))
}
