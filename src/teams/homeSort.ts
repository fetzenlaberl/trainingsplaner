// Sorting of the player table in the home programme (click on a column header).

import type { TeamPlayer } from './team'
import { POSITIONS } from './team'
import { HOME_STATUSES, type HomeStatus } from './homeProgram'

export type HomeSortKey = 'number' | 'name' | 'position' | 'status' | 'share'
export type HomeSortDir = 'asc' | 'desc'

export interface HomeSortRow {
  player: TeamPlayer
  status: HomeStatus | undefined
  /** Share over all periods in percent (null = none yet) */
  pct: number | null
}

const number = (p: TeamPlayer) => {
  const v = Number.parseInt(p.number, 10)
  return Number.isNaN(v) ? Number.POSITIVE_INFINITY : v
}
const positionIndex = (p: TeamPlayer) => {
  const i = p.position ? POSITIONS.findIndex((x) => x.code === p.position) : -1
  return i < 0 ? Number.POSITIVE_INFINITY : i
}
/** Order of the statuses: open first, then the order of HOME_STATUSES */
const statusIndex = (s: HomeStatus | undefined) => (s ? HOME_STATUSES.findIndex((x) => x.key === s) + 1 : 0)

/** Rows sorted by the key; rows without a value always come last, ties by number then name. */
export function sortHomeRows(rows: HomeSortRow[], key: HomeSortKey, dir: HomeSortDir): HomeSortRow[] {
  const sign = dir === 'asc' ? 1 : -1
  const tie = (a: HomeSortRow, b: HomeSortRow) => number(a.player) - number(b.player) || a.player.name.localeCompare(b.player.name, 'de') || 0
  const cmp = (a: HomeSortRow, b: HomeSortRow): number => {
    switch (key) {
      case 'name':
        return sign * a.player.name.localeCompare(b.player.name, 'de') || tie(a, b)
      case 'position': {
        const x = positionIndex(a.player)
        const y = positionIndex(b.player)
        if (x === y) return tie(a, b)
        if (x === Number.POSITIVE_INFINITY) return 1
        if (y === Number.POSITIVE_INFINITY) return -1
        return sign * (x - y)
      }
      case 'status':
        return sign * (statusIndex(a.status) - statusIndex(b.status)) || tie(a, b)
      case 'share': {
        if (a.pct === b.pct) return tie(a, b)
        if (a.pct === null) return 1
        if (b.pct === null) return -1
        return sign * (a.pct - b.pct)
      }
      case 'number': {
        const x = number(a.player)
        const y = number(b.player)
        if (x === y) return tie(a, b)
        if (x === Number.POSITIVE_INFINITY) return 1
        if (y === Number.POSITIVE_INFINITY) return -1
        return sign * (x - y)
      }
    }
  }
  return [...rows].sort(cmp)
}
