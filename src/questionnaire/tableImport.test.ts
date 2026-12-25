import { describe, expect, it } from 'vitest'
import { ownRowIndex, readTable } from './tableImport'

describe('readTable', () => {
  it('reads a full table with S G U V Tore D P', () => {
    const t = readTable('1. SC Lilienfeld 13 9 2 2 31:19 12 29\n2.\tASK Ybbs\t13\t9\t1\t3\t36:16\t20\t28\n12. SK Eggenburg 13 3 1 9 20:29 -9 10')
    expect(t).toHaveLength(3)
    expect(t[0]).toMatchObject({ rank: 1, name: 'SC Lilienfeld', played: 13, won: 9, draw: 2, lost: 2, goals: '31:19', diff: 12, points: 29 })
    expect(t[1].name).toBe('ASK Ybbs')
    expect(t[2]).toMatchObject({ diff: -9, points: 10, rank: 3 })
  })

  it('reads the short form of web tables (Sp Tore Diff P)', () => {
    const t = readTable('# Team Sp Tore Diff P\n1 Barcelona (M) 17 68:18 50 48\n2 Real Madrid 16 39:14 25 37')
    expect(t.map((r) => [r.name, r.played, r.diff, r.points])).toEqual([
      ['Barcelona (M)', 17, 50, 48],
      ['Real Madrid', 16, 25, 37],
    ])
  })

  it('reads names with points only and CSV with semicolons', () => {
    expect(readTable('Seitenstetten 18\nRabenstein 17').map((r) => [r.name, r.points])).toEqual([
      ['Seitenstetten', 18],
      ['Rabenstein', 17],
    ])
    expect(readTable('1;SC Melk;13;8;1;4;39:23;16;25')[0]).toMatchObject({ name: 'SC Melk', points: 25, won: 8 })
  })

  it('skips lines it does not understand', () => {
    expect(readTable('TABELLE S G U V Tore D P\nirgendein Text')).toEqual([])
  })

  it('finds the own team by name', () => {
    const t = readTable('1 SC Melk 10\n2 SK Eggenburg 8')
    expect(ownRowIndex(t, 'Eggenburg')).toBe(1)
    expect(ownRowIndex(t, '')).toBe(-1)
  })
})
