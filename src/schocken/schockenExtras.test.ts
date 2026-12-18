import { describe, expect, it } from 'vitest'
import { balance, closeEvening, emptyData, type SchockData } from './bank'
import { bookRound, changeEntry, createEvening, type Evening } from './evening'
import { debtsMessage, eveningMessage, openByName, records, schockenCsv } from './schockenExport'
import { applyOldImport, planOldImport, readOldBackup } from './schockenImport'

let n = 0
const id = (p: string) => `${p}${++n}`
const pid = (e: Evening, name: string) => e.players.find((p) => p.name === name)!.id
const round = (e: Evening, best: string, worst: string, roll: string) => bookRound(e, { bestId: pid(e, best), worstId: pid(e, worst), roll, extras: [] }, 2, id)

function played(): SchockData {
  let e = createEvening('e1', ['Anna', 'Ben', 'Cem'], 0, id, 1, undefined, '2026-12-12')
  e = round(e, 'Anna', 'Ben', '111')
  e = round({ ...e, ended: false, half: 2, middle: 13, players: e.players.map((p) => ({ ...p, discs: 0 })) }, 'Cem', 'Ben', '555')
  return { ...emptyData(), evening: e }
}

describe('schocken messages and CSV', () => {
  it('lists results and open amounts', () => {
    const d = played()
    expect(openByName(d)).toEqual([
      { name: 'Anna', cents: 100 },
      { name: 'Cem', cents: 100 },
    ])
    const msg = eveningMessage(d, d.evening!)
    expect(msg).toContain('🎲 Schocken am 12.12.2026 – 2 Runden')
    expect(msg).toContain('Hälften verloren: Ben 1×')
    expect(msg).toContain('Schock aus: Anna')
    expect(msg).toMatch(/• Anna: €\s1,00/)
    const paid = { ...d, evening: changeEntry(changeEntry(d.evening!, d.evening!.ledger[0].id, { paid: true }, 3), d.evening!.ledger[1].id, { paid: true }, 3) }
    expect(debtsMessage(paid)).toContain('alles bezahlt')
    const csv = schockenCsv(d)
    expect(csv.startsWith('﻿Abend 12.12.2026')).toBe(true)
    expect(csv).toContain('Ben;2;1;0;0;0,00;0,00')
    expect(csv).toContain('12.12.2026;Anna;Schock aus;Sau;1,00;nein;;')
  })

  it('finds records over evenings', () => {
    const d = closeEvening(played(), 4)
    const rec = records(d)
    expect(rec.map((r) => r.title)).toEqual(['Meiste Schock aus', 'Schwärzester Abend'])
    expect(rec[1]).toEqual({ title: 'Schwärzester Abend', name: 'Ben', value: '1 Hälfte am 12.12.2026' })
  })
})

describe('old backup import', () => {
  const old = {
    version: 2,
    evening: {
      players: [
        { name: 'Toni', chips: 4, rounds: 5, halves: 1, shocks: 1, drinks: 0 },
        { name: 'Rudi', chips: 9, rounds: 2, halves: 0, shocks: 0, drinks: 0 },
      ],
      middle: 0,
      ledger: [{ id: 'l1', person: 1, reason: 'Schock aus', cents: 200, paid: false, fund: 'sau', date: '2026-11-30' }],
    },
    bank: {
      entries: [{ id: 'a1', person: 0, personName: 'Toni', reason: 'Heimweh', cents: 400, paid: true, fund: 'sau', date: '2026-11-01', paidDate: '2026-11-02' }],
      movements: [
        { id: 'm1', token: 't', kind: 'deposit', cents: 1000, date: '2026-10-01', reason: 'Start', createdAt: '2026-10-01T10:00:00Z' },
        { id: 'm2', token: 'u', kind: 'empty-transfer', cents: 500, date: '2026-11-03', reason: 'Transfer', createdAt: '2026-11-03T10:00:00Z', reversedAt: '2026-11-04T10:00:00Z' },
      ],
    },
  }
  it('takes cash, movements and the evening results, once', () => {
    const read = readOldBackup(JSON.stringify(old), '2026-12-18')
    expect(read.entries.map((e) => [e.id, e.name, e.cents, e.paid])).toEqual([
      ['alt-a1', 'Toni', 400, true],
      ['alt-l1', 'Rudi', 200, false],
    ])
    expect(read.movements.map((m) => [m.kind, m.reversed ?? false])).toEqual([
      ['deposit', false],
      ['transfer', true],
    ])
    expect(read.past[0]).toMatchObject({ date: '2026-11-30', rows: [{ name: 'Toni', rounds: 5, halves: 1, shocks: 1 }, { name: 'Rudi', rounds: 2 }] })
    const d = applyOldImport(emptyData(), planOldImport(emptyData(), read), 5)
    expect([balance(d, 'sau'), balance(d, 'players')]).toEqual([1400, 0])
    expect(planOldImport(d, read)).toMatchObject({ entries: [], movements: [], past: [], skipped: 5 })
  })
  it('refuses other files', () => {
    expect(() => readOldBackup('nix', '2026-12-18')).toThrow(/JSON/)
    expect(() => readOldBackup('{"a":1}', '2026-12-18')).toThrow(/Abend/)
  })
})
