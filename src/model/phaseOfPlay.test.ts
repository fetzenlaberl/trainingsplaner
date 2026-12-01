import { describe, expect, it } from 'vitest'
import { getViewport } from '../field/dimensions'
import { TEAM_COLORS } from '../items/palette'
import type { Team } from '../teams/team'
import {
  ATTACK_TARGETS,
  BALL_STARTS,
  BLOCK_HEIGHTS,
  COUNTER_TARGETS,
  defaultPhaseOptions,
  PHASE_AREAS,
  phaseOfPlayDrill,
  type PhaseOptions,
} from './phaseOfPlay'
import { parseDrill, serializeDrill } from './serialize'
import type { Drill, Item } from './types'

const FORMATION_KEYS = ['4-2-3-1', '4-4-2', '3-5-2', '4-3-3', '5-3-2', '3-2-4-1', '2-3-5']

/** Many combinations of all choices (not every one, to keep the test fast). */
function variants(): { options: PhaseOptions; drill: Drill }[] {
  const result: { options: PhaseOptions; drill: Drill }[] = []
  let n = 0
  for (const area of PHASE_AREAS)
    for (const block of BLOCK_HEIGHTS)
      for (const ballStart of BALL_STARTS)
        for (const target of ATTACK_TARGETS) {
          const counter = COUNTER_TARGETS[n % COUNTER_TARGETS.length]
          const options: PhaseOptions = {
            ...defaultPhaseOptions(area.value),
            block: block.value,
            ballStart: ballStart.value,
            target: target.value,
            targetCount: 2 + (n % 3),
            counter: counter.value,
            counterCount: 2 + ((n + 1) % 3),
            attack: { formation: FORMATION_KEYS[n % FORMATION_KEYS.length], color: TEAM_COLORS.red },
            defence: { formation: FORMATION_KEYS[(n * 3 + 1) % FORMATION_KEYS.length], color: TEAM_COLORS.blue },
          }
          result.push({ options, drill: phaseOfPlayDrill(options) })
          n++
        }
  return result
}

const all = variants()
const players = (drill: Drill): Item[] => drill.scenes[0].items.filter((i) => i.type === 'player')

describe('Phase-of-Play builder', () => {
  it('makes valid drills that survive saving and loading', () => {
    for (const { drill } of all) expect(parseDrill(serializeDrill(drill))).toEqual(drill)
  })

  it('keeps everything inside the visible area', () => {
    for (const { drill } of all) {
      const view = getViewport(drill.fieldType, drill.pitch.area)
      const scene = drill.scenes[0]
      for (const p of [...scene.items, ...scene.lines.flatMap((l) => l.points)]) {
        expect(p.x).toBeGreaterThanOrEqual(view.x)
        expect(p.x).toBeLessThanOrEqual(view.x + view.width)
        expect(p.y).toBeGreaterThanOrEqual(view.y)
        expect(p.y).toBeLessThanOrEqual(view.y + view.height)
      }
    }
  })

  it('uses unique ids', () => {
    for (const { drill } of all) {
      const scene = drill.scenes[0]
      const ids = [...scene.items, ...scene.lines, ...scene.zones].map((e) => e.id)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })

  it('never puts players on top of each other, of goals or of cones', () => {
    for (const { drill } of all) {
      const list = players(drill)
      const fixed = drill.scenes[0].items.filter((i) => i.type === 'goal' || i.type === 'minigoal' || i.type === 'cone')
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          expect(Math.hypot(list[i].x - list[j].x, list[i].y - list[j].y)).toBeGreaterThanOrEqual(2.3)
        }
        for (const f of fixed) expect(Math.hypot(list[i].x - f.x, list[i].y - f.y)).toBeGreaterThanOrEqual(1.8)
      }
    }
  })

  it('has one ball, at the feet of a player of the team in possession and free of the others', () => {
    for (const { drill, options } of all) {
      const balls = drill.scenes[0].items.filter((i) => i.type === 'ball')
      expect(balls).toHaveLength(1)
      const distances = players(drill)
        .map((p) => ({ p, d: Math.hypot(p.x - balls[0].x, p.y - balls[0].y) }))
        .sort((a, b) => a.d - b.d)
      expect(distances[0].d).toBeLessThan(1.5)
      expect([options.attack.color, TEAM_COLORS.keeper]).toContain(distances[0].p.color)
      expect(distances[1].d).toBeGreaterThanOrEqual(1.55)
    }
  })

  it('fixes the set-up but not the players', () => {
    for (const { drill } of all) {
      const scene = drill.scenes[0]
      for (const item of scene.items) {
        if (item.type === 'player' || item.type === 'ball') expect(item.locked).toBeFalsy()
        else expect(item.locked).toBe(true)
      }
      for (const zone of scene.zones) expect(zone.locked).toBe(true)
    }
  })

  it('puts a keeper only in a big goal', () => {
    const withGoal = phaseOfPlayDrill({ ...defaultPhaseOptions('finalThird'), target: 'goal' })
    const without = phaseOfPlayDrill({ ...defaultPhaseOptions('finalThird'), target: 'miniGoals' })
    const keepers = (d: Drill) => players(d).filter((p) => p.color === TEAM_COLORS.keeper)
    expect(keepers(withGoal)).toHaveLength(1)
    expect(keepers(without)).toHaveLength(0)
  })

  it('shows the own half and the attacking half on the half-pitch view', () => {
    expect(phaseOfPlayDrill(defaultPhaseOptions('ownHalf')).fieldType).toBe('half')
    expect(phaseOfPlayDrill(defaultPhaseOptions('finalThird')).fieldType).toBe('half')
    expect(phaseOfPlayDrill(defaultPhaseOptions('twoThirds')).fieldType).toBe('full')
  })

  it('pushes a high block back when the ball is deep in its half (no offside positions)', () => {
    const drill = phaseOfPlayDrill({ ...defaultPhaseOptions('finalThird'), block: 'high', target: 'miniGoals' })
    // Mirrored view: the defending team's goal is at x = 0.
    const attackers = players(drill).filter((p) => p.color === TEAM_COLORS.red)
    const defenders = players(drill).filter((p) => p.color === TEAM_COLORS.blue)
    expect(attackers.length).toBeGreaterThan(3)
    const lastDefender = Math.min(...defenders.map((p) => p.x))
    for (const a of attackers) expect(a.x).toBeGreaterThanOrEqual(lastDefender - 0.5)
  })

  it('takes names and numbers from the squad', () => {
    const team: Team = {
      id: 't',
      name: 'SC',
      color: '#16a34a',
      createdAt: 0,
      updatedAt: 0,
      players: [
        { id: 'p1', name: 'Max Muster', number: '1', position: 'TW', starter: true },
        { id: 'p2', name: 'Leo Lang', number: '6', position: 'ZDM', starter: true },
      ],
    }
    const drill = phaseOfPlayDrill({
      ...defaultPhaseOptions('twoThirds'),
      attack: { formation: '4-2-3-1', color: team.color, team },
      labels: 'numbers',
      nameStyle: 'full',
    })
    const six = players(drill).find((p) => p.name === 'Leo Lang')
    expect(six?.label).toBe('6')
    expect(six?.color).toBe('#16a34a')
    expect(players(drill).find((p) => p.name === 'Max Muster')?.color).toBe(TEAM_COLORS.keeper)
  })

  it('writes a description with organisation, points and coaching points', () => {
    const drill = phaseOfPlayDrill(defaultPhaseOptions('twoThirds'))
    expect(drill.description).toContain('Organisation')
    expect(drill.description).toContain('Punkte')
    expect(drill.description).toContain('Coaching')
    expect(drill.category).toBe('tactics')
  })
})
