import { describe, expect, it } from 'vitest'
import type { Team } from '../teams/team'
import { createScout, type ScoutPlayer } from './scout'
import { scoutsCsv } from './scoutExport'
import { bestMarks, cleanWeights, fitOf, mainFit, PROFILES, profileOf, squadPlan, toTeamPlayer, weightSum } from './scoutFit'

const p = (id: string, c: Partial<ScoutPlayer> = {}): ScoutPlayer => ({ ...createScout(id, 1), ...c })

describe('suitability and squad planning', () => {
  it('has default weights of 100 % per profile', () => {
    for (const pr of PROFILES) expect(weightSum(pr.weights)).toBe(100)
    expect(profileOf('MS9')).toBe('ST')
    expect(profileOf('ZOM8')).toBe('ZM')
    expect(profileOf('LV')).toBe('AV')
  })

  it('weights the judged criteria and tells the judged share', () => {
    const x = p('a', { positions: ['ST'], ratings: { finishing: 5, speed: 3 } })
    // finishing 25, speed 15 → (125 + 45) / 40 = 4.25
    expect(fitOf(x, { finishing: 25, speed: 15, heading: 10 })).toEqual({ score: 4.3, coverage: 80 })
    expect(fitOf(p('b'), { finishing: 25 })).toEqual({ score: null, coverage: 0 })
    expect(mainFit(x, {})?.profile).toBe('ST')
    expect(mainFit(x, { ST: { finishing: 100 } })?.fit).toEqual({ score: 5, coverage: 100 })
    expect(cleanWeights({ finishing: 30, bogus: 10, speed: -1, heading: 2.5 })).toEqual({ finishing: 30 })
  })

  it('lists own players and candidates per position', () => {
    const team: Team = {
      id: 't',
      name: 'KM',
      color: '#fff',
      createdAt: 0,
      updatedAt: 0,
      players: [
        { id: '1', name: 'Ivo', number: '4', position: 'RIV', starter: true },
        { id: '2', name: 'Sam', number: '9', position: 'MS9', starter: true },
      ],
    }
    const scouts = [
      p('a', { name: 'A', positions: ['IV'], ratings: { heading: 3 } }),
      p('b', { name: 'B', positions: ['IV', 'ZDM'], ratings: { heading: 5 } }),
      p('c', { name: 'C', positions: ['IV'], status: 'dropped' }),
    ]
    const rows = squadPlan(team, scouts, {})
    const iv = rows.find((r) => r.profile === 'IV')!
    expect(iv.own.map((x) => x.name)).toEqual(['Ivo'])
    expect(iv.candidates.map((c) => c.player.id)).toEqual(['b', 'a'])
    expect(rows.find((r) => r.profile === 'ZDM')!.candidates.map((c) => c.player.id)).toEqual(['b'])
    expect(rows.find((r) => r.profile === 'TW')!.own).toEqual([])
  })

  it('marks the best mark per criterion when the players differ', () => {
    expect(bestMarks([p('a', { ratings: { passing: 4, speed: 3 } }), p('b', { ratings: { passing: 2, speed: 3 } })])).toEqual({ passing: 4 })
  })

  it('takes a signed player into the squad with the next free number', () => {
    const team = { id: 't', name: 'KM', color: '#fff', createdAt: 0, updatedAt: 0, players: [{ id: '1', name: 'X', number: '1', position: null, starter: true }] } as Team
    expect(toTeamPlayer(team, p('a', { name: ' Felix ', positions: ['ZOM', 'ST'], strengths: ['Tempo'], weaknesses: ['Kopfball'] }), 'n')).toEqual({
      id: 'n',
      name: 'Felix',
      number: '2',
      position: 'ZOM',
      starter: false,
      profile: { strengths: 'Tempo', weaknesses: 'Kopfball', goals: [], ratings: [] },
    })
  })

  it('writes the list as CSV', () => {
    const csv = scoutsCsv([p('a', { name: 'Felix', born: '2008', positions: ['ST'], ratings: { finishing: 4 }, strengths: ['Tempo', 'Abschluss'] })], '2026-12-12', {})
    const [head, row] = csv.replace('﻿', '').split('\r\n')
    expect(head.split(';').slice(0, 3)).toEqual(['Name', 'Alter', 'Geboren'])
    expect(row.split(';').slice(0, 3)).toEqual(['Felix', '18', '2008'])
    expect(row).toContain('4 (Stürmer, 25 % bewertet)')
    expect(row).toContain('Tempo, Abschluss')
  })
})
