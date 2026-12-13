import { describe, expect, it } from 'vitest'
import { buildBall } from './ballGeometry'

describe('ball geometry', () => {
  it('shows the visible pentagons and seams on the unit circle', () => {
    const ball = buildBall(0, 0)
    // Straight on: the front pentagon and its 5 neighbours are fully visible, at most 12 in all.
    expect(ball.pentagons.length).toBeGreaterThanOrEqual(6)
    expect(ball.pentagons.length).toBeLessThanOrEqual(12)
    const front = ball.pentagons.find((p) => p.facing > 0.99)
    expect(front).toBeDefined()
    // Front pentagon: corners about 0.34 from the middle.
    const r = Math.hypot(front!.points[0], front!.points[1])
    expect(r).toBeGreaterThan(0.3)
    expect(r).toBeLessThan(0.4)
    for (const panel of ball.pentagons) {
      for (let i = 0; i < panel.points.length; i += 2) expect(Math.hypot(panel.points[i], panel.points[i + 1])).toBeLessThanOrEqual(1 + 1e-9)
    }
    expect(ball.seams.length).toBeGreaterThan(10)
  })
})
