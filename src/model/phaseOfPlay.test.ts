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
import { fullText } from './phaseOfPlayTestText'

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
            attack: { formation: FORMATION_KEYS[n % FORMATION_KEYS.length], color: TEAM_COLORS.red, players: [null, 8, 6, 4][n % 4] },
            defence: { formation: FORMATION_KEYS[(n * 3 + 1) % FORMATION_KEYS.length], color: TEAM_COLORS.blue, players: [null, 6, 7, 3][(n * 3) % 4] },
            jokers: n % 3,
            jokerPlace: n % 2 ? 'wide' : 'centre',
            ballSide: (['left', 'centre', 'right'] as const)[Math.floor(n / 3) % 3],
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
      expect(distances[0].d).toBeLessThan(1.7)
      // ball and holder do not overlap (player radius 1 m, ball radius 0.55 m)
      expect(distances[0].d).toBeGreaterThanOrEqual(1.55)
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

  it('keeps the chosen number of field players and adds jokers', () => {
    const drill = phaseOfPlayDrill({
      ...defaultPhaseOptions('twoThirds'),
      attack: { formation: '4-3-3', color: TEAM_COLORS.red, players: 8 },
      defence: { formation: '4-4-2', color: TEAM_COLORS.blue, players: 6 },
      jokers: 2,
    })
    const count = (color: string) => players(drill).filter((p) => p.color === color).length
    expect(count(TEAM_COLORS.red)).toBe(8)
    expect(count(TEAM_COLORS.blue)).toBe(6)
    expect(count(TEAM_COLORS.neutral)).toBe(2)
    expect(count(TEAM_COLORS.keeper)).toBe(1)
    expect(fullText(drill)).toContain('8 + TW gegen 6 plus 2 Joker')
  })

  it('fills up from outside when the area is too small for the chosen number', () => {
    const drill = phaseOfPlayDrill({
      ...defaultPhaseOptions('ownThird'),
      attack: { formation: '4-2-3-1', color: TEAM_COLORS.red, players: 6 },
      defence: { formation: '4-4-2', color: TEAM_COLORS.blue, players: 4 },
    })
    expect(players(drill).filter((p) => p.color === TEAM_COLORS.blue)).toHaveLength(4)
    for (const p of players(drill)) expect(p.x).toBeLessThanOrEqual(35)
  })

  it('never removes the player with the ball', () => {
    for (const ballStart of BALL_STARTS) {
      const drill = phaseOfPlayDrill({
        ...defaultPhaseOptions('twoThirds'),
        ballStart: ballStart.value,
        attack: { formation: '4-2-3-1', color: TEAM_COLORS.red, players: 3 },
      })
      const ball = drill.scenes[0].items.find((i) => i.type === 'ball')!
      const nearest = players(drill).sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y))[0]
      expect([TEAM_COLORS.red, TEAM_COLORS.keeper]).toContain(nearest.color)
    }
  })

  it('puts wide jokers on the touchlines', () => {
    const drill = phaseOfPlayDrill({ ...defaultPhaseOptions('middleThird'), jokers: 2, jokerPlace: 'wide' })
    const jokers = players(drill).filter((p) => p.color === TEAM_COLORS.neutral)
    expect(jokers).toHaveLength(2)
    for (const j of jokers) expect(Math.min(j.y, 68 - j.y)).toBeLessThan(4)
  })

  it('moves the opponent block over to the ball side', () => {
    const centreOf = (side: 'left' | 'centre' | 'right') => {
      const drill = phaseOfPlayDrill({ ...defaultPhaseOptions('twoThirds'), ballSide: side, ballStart: 'centreBack' })
      const blue = players(drill).filter((p) => p.color === TEAM_COLORS.blue)
      return blue.reduce((sum, p) => sum + p.y, 0) / blue.length
    }
    expect(centreOf('left')).toBeLessThan(centreOf('centre') - 6)
    expect(centreOf('right')).toBeGreaterThan(centreOf('centre') + 6)
  })

  it('gives the ball to the player on the ball side', () => {
    for (const ballStart of ['centreBack', 'fullback'] as const) {
      const ballY = (side: 'left' | 'right') =>
        phaseOfPlayDrill({ ...defaultPhaseOptions('twoThirds'), ballSide: side, ballStart }).scenes[0].items.find((i) => i.type === 'ball')!.y
      expect(ballY('left')).toBeLessThan(34)
      expect(ballY('right')).toBeGreaterThan(34)
    }
  })

  it('explains the ball side in the description', () => {
    expect(fullText(phaseOfPlayDrill({ ...defaultPhaseOptions('twoThirds'), ballSide: 'left' }))).toContain('linken Seite')
    expect(fullText(phaseOfPlayDrill(defaultPhaseOptions('twoThirds')))).not.toContain('Ballseite')
  })

  it('writes a description with organisation, points and coaching points', () => {
    const drill = phaseOfPlayDrill(defaultPhaseOptions('twoThirds'))
    expect(fullText(drill)).toContain('Organisation')
    expect(fullText(drill)).toContain('Punkte')
    expect(fullText(drill)).toContain('Coaching')
    expect(drill.category).toBe('tactics')
  })
})

describe('Phase-of-Play scene sequence', () => {
  const sequence = (extra: Partial<PhaseOptions> = {}) =>
    phaseOfPlayDrill({ ...defaultPhaseOptions('ownThird'), sequence: true, target: 'goal', counter: 'goal', ...extra })

  it('makes three scenes on the full pitch with captions', () => {
    const drill = sequence()
    expect(drill.fieldType).toBe('full')
    expect(drill.scenes).toHaveLength(3)
    expect(drill.scenes.map((s) => s.caption?.slice(0, 1))).toEqual(['1', '2', '3'])
    expect(parseDrill(serializeDrill(drill))).toEqual(drill)
  })

  it('keeps the same items in every scene (so the animation moves them) and the set-up in place', () => {
    const drill = sequence({ jokers: 2 })
    const ids = drill.scenes.map((s) => s.items.map((i) => i.id))
    expect(ids[1]).toEqual(ids[0])
    expect(ids[2]).toEqual(ids[0])
    for (const scene of drill.scenes) {
      for (const item of scene.items.filter((i) => i.locked)) {
        const start = drill.scenes[0].items.find((i) => i.id === item.id)!
        expect([item.x, item.y]).toEqual([start.x, start.y])
      }
    }
  })

  it('moves the ball forward and the opponent back from scene to scene', () => {
    for (const formation of ['4-2-3-1', '3-5-2', '4-4-2']) {
      const drill = sequence({ attack: { formation, color: TEAM_COLORS.red, players: 7 }, defence: { formation: '4-4-2', color: TEAM_COLORS.blue, players: 6 } })
      const ballX = drill.scenes.map((s) => s.items.find((i) => i.type === 'ball')!.x)
      expect(ballX[1]).toBeGreaterThan(ballX[0])
      expect(ballX[2]).toBeGreaterThan(ballX[1])
      const lastDefender = drill.scenes.map((s) => Math.max(...s.items.filter((i) => i.type === 'player' && i.color === TEAM_COLORS.blue).map((p) => p.x)))
      expect(lastDefender[1]).toBeGreaterThanOrEqual(lastDefender[0])
      expect(lastDefender[2]).toBeGreaterThanOrEqual(lastDefender[1])
    }
  })

  it('has no overlaps and the ball at a player in possession in every scene', () => {
    const drill = sequence({ attack: { formation: '4-3-3', color: TEAM_COLORS.red, players: 8 }, jokers: 1, buildUp: 'sixDrops' })
    for (const scene of drill.scenes) {
      const list = scene.items.filter((i) => i.type === 'player')
      for (let i = 0; i < list.length; i++)
        for (let j = i + 1; j < list.length; j++) expect(Math.hypot(list[i].x - list[j].x, list[i].y - list[j].y)).toBeGreaterThanOrEqual(2.3)
      const ball = scene.items.find((i) => i.type === 'ball')!
      const nearest = [...list].sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y))[0]
      expect([TEAM_COLORS.red, TEAM_COLORS.keeper]).toContain(nearest.color)
    }
  })

  it('describes the three phases', () => {
    expect(fullText(sequence())).toContain('Ablauf in 3 Szenen')
  })

  it('makes 4 to 6 phases with numbered captions, same items and the ball moving on', () => {
    for (const phases of [4, 5, 6]) {
      const drill = sequence({ phases, jokers: 1 })
      expect(drill.scenes).toHaveLength(phases)
      expect(drill.scenes.map((s) => s.caption?.split(' · ')[0])).toEqual(Array.from({ length: phases }, (_, i) => String(i + 1)))
      expect(drill.scenes[1].caption).toContain('Spieleröffnung')
      expect(drill.info?.fieldSize).toBe(`ganzes Feld, ${phases} Phasen`)
      expect(fullText(drill)).toContain(`Ablauf in ${phases} Szenen`)
      const ids = drill.scenes[0].items.map((i) => i.id)
      for (const scene of drill.scenes) expect(scene.items.map((i) => i.id)).toEqual(ids)
      expect(parseDrill(serializeDrill(drill))).toEqual(drill)
      // In possession (all but a transition scene) the ball goes forward from scene to scene.
      const ballX = drill.scenes.slice(0, Math.min(phases, 5)).map((s) => s.items.find((i) => i.type === 'ball')!.x)
      for (let i = 1; i < ballX.length; i++) expect(ballX[i]).toBeGreaterThan(ballX[i - 1])
    }
  })

  it('ends with the finish at a winger (5) and counter-pressing after losing the ball (6)', () => {
    for (const formation of ['4-3-3', '4-4-2', '3-5-2']) {
      const drill = sequence({ phases: 6, attack: { formation, color: TEAM_COLORS.red, players: null } })
      const nearest = (scene: (typeof drill.scenes)[number], count: number) => {
        const ball = scene.items.find((i) => i.type === 'ball')!
        return scene.items
          .filter((i) => i.type === 'player')
          .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y))
          .slice(0, count)
      }
      expect(drill.scenes[4].caption).toContain('Abschluss')
      expect(['LA', 'RA', 'LM', 'RM']).toContain(nearest(drill.scenes[4], 1)[0].label)
      expect(drill.scenes[5].caption).toContain('Gegenpressing')
      const [holder, ...pressers] = nearest(drill.scenes[5], 4)
      expect(holder.color).toBe(TEAM_COLORS.blue)
      // Three players of the team that lost the ball are close to the ball.
      for (const p of pressers) expect(p.color).toBe(TEAM_COLORS.red)
      for (const p of pressers) expect(Math.hypot(p.x - holder.x, p.y - holder.y)).toBeLessThan(7)
      const players = drill.scenes[5].items.filter((i) => i.type === 'player')
      for (let i = 0; i < players.length; i++)
        for (let j = i + 1; j < players.length; j++) expect(Math.hypot(players[i].x - players[j].x, players[i].y - players[j].y)).toBeGreaterThanOrEqual(2.3)
    }
  })

  it('keeps the number of phases between 3 and 6', () => {
    expect(sequence({ phases: 9 }).scenes).toHaveLength(6)
    expect(sequence({ phases: 1 }).scenes).toHaveLength(3)
  })
})
