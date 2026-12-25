import { FORMATIONS } from '../teams/formations'

/** Place (0–1 of width, 0–1 of length; own goal at the bottom) of the 11 slots of a formation, for the two sheets. */
export function formationPoints(key: string, possession: 'own' | 'opp'): { x: number; y: number; label: string }[] {
  const f = FORMATIONS.find((x) => x.key === key)
  if (!f) return []
  // With the ball the team spreads over the whole pitch, without the ball it stays compact in its own half.
  const reach = possession === 'own' ? 0.9 : 0.55
  return f.slots.map((s) => ({ x: s.width, y: 1 - (0.04 + s.depth * reach), label: s.position }))
}
