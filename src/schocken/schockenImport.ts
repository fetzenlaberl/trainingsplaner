// Reads the backup file of the former stand-alone Schocken app (JSON with the running evening and
// the lasting cash) into our data. Only the data format is read; ids get the prefix "alt-", so
// opening the same file twice adds nothing twice.

import { SchockError } from './rules'
import type { Movement, PastEvening, SchockData } from './bank'
import type { CashEntry } from './evening'

export interface OldImport {
  entries: CashEntry[]
  movements: Movement[]
  past: PastEvening[]
  /** Already here (same ids) and therefore skipped */
  skipped: number
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const day = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : '')
const count = (v: unknown) => (typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : 0)

function entryFrom(v: unknown, names: string[]): CashEntry | null {
  if (!isRecord(v) || typeof v.id !== 'string') return null
  const cents = v.cents
  if (typeof cents !== 'number' || !Number.isSafeInteger(cents) || cents <= 0) return null
  const fund = v.fund === 'drinks' ? 'drinks' : 'sau'
  const name = text(v.personName, 40) || (typeof v.person === 'number' ? (names[v.person] ?? '') : '') || '?'
  const e: CashEntry = { id: `alt-${v.id}`, playerId: '', name, reason: text(v.reason, 160) || 'Strafe', cents, paid: v.paid === true, fund, date: day(v.date) }
  if (fund === 'drinks' && v.consumed === true) e.consumed = true
  if (day(v.paidDate)) e.paidDate = day(v.paidDate)
  return e
}

function movementFrom(v: unknown): Movement | null {
  if (!isRecord(v) || typeof v.id !== 'string') return null
  const cents = v.cents
  if (typeof cents !== 'number' || !Number.isSafeInteger(cents) || cents <= 0 || !day(v.date)) return null
  const kind = v.kind === 'deposit' ? 'deposit' : v.kind === 'transfer' || v.kind === 'empty-transfer' ? 'transfer' : v.kind === 'withdrawal' || v.kind === 'empty' ? 'withdrawal' : null
  if (!kind) return null
  return { id: `alt-${v.id}`, kind, cents, date: day(v.date), reason: text(v.reason, 160) || (kind === 'deposit' ? 'Einzahlung' : 'Entnahme'), ...(v.reversedAt ? { reversed: true } : {}) }
}

/** Reads the old backup (whole store or only an evening). Throws SchockError when it is not such a file. */
export function readOldBackup(raw: string, today: string): Omit<OldImport, 'skipped'> {
  let value: unknown
  try {
    value = JSON.parse(raw.replace(/^﻿/, ''))
  } catch {
    throw new SchockError('Das ist keine JSON-Datei.')
  }
  if (!isRecord(value)) throw new SchockError('Diese Datei kenne ich nicht.')
  const evening = value.version === 2 ? value.evening : 'players' in value && 'middle' in value ? value : null
  const bank = value.version === 2 && isRecord(value.bank) ? value.bank : null
  if (!bank && !isRecord(evening)) throw new SchockError('In der Datei steht kein Schocken-Abend und keine Kasse.')
  const entries: CashEntry[] = []
  const past: PastEvening[] = []
  if (bank && Array.isArray(bank.entries)) for (const x of bank.entries) entries.push(...[entryFrom(x, [])].filter((e): e is CashEntry => e !== null))
  if (isRecord(evening) && Array.isArray(evening.players)) {
    const players = evening.players.filter(isRecord)
    const names = players.map((p) => text(p.name, 40))
    const own = (Array.isArray(evening.ledger) ? evening.ledger : []).map((x) => entryFrom(x, names)).filter((e): e is CashEntry => e !== null)
    entries.push(...own)
    const rows = players.filter((p) => text(p.name, 40)).map((p) => ({ name: text(p.name, 40), rounds: count(p.rounds), halves: count(p.halves), games: 0, shocks: count(p.shocks) }))
    if (rows.some((r) => r.rounds > 0)) {
      const firstDate = own.map((e) => e.date).filter(Boolean).sort()[0]
      const ledgerIds = Array.isArray(evening.ledger) ? evening.ledger.filter(isRecord).map((x) => String(x.id)).join('') : ''
      past.push({ id: `alt-abend-${names.join('-').slice(0, 40)}-${ledgerIds.slice(0, 16)}`, date: firstDate || today, rows })
    }
  }
  const movements = (bank && Array.isArray(bank.movements) ? bank.movements : []).map(movementFrom).filter((m): m is Movement => m !== null)
  if (!entries.length && !movements.length && !past.length) throw new SchockError('In der Datei steht nichts, was ich übernehmen kann.')
  return { entries, movements, past }
}

/** What would be new here (skips ids that are already present). */
export function planOldImport(d: SchockData, read: Omit<OldImport, 'skipped'>): OldImport {
  const have = new Set([...d.entries.map((e) => e.id), ...(d.evening?.ledger.map((e) => e.id) ?? []), ...d.movements.map((m) => m.id), ...d.past.map((p) => p.id)])
  const entries = read.entries.filter((e) => !have.has(e.id))
  const movements = read.movements.filter((m) => !have.has(m.id))
  const past = read.past.filter((p) => !have.has(p.id))
  return { entries, movements, past, skipped: read.entries.length + read.movements.length + read.past.length - entries.length - movements.length - past.length }
}

export function applyOldImport(d: SchockData, plan: OldImport, now: number): SchockData {
  return { ...d, entries: [...plan.entries, ...d.entries], movements: [...plan.movements, ...d.movements], past: [...d.past, ...plan.past].slice(0, 200), updatedAt: now }
}
