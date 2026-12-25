import { MAX_GOALS, MAX_OBSERVATION_TEXT, MAX_OBSERVATIONS, emptyProfile, type PlayerProfile } from '../teams/playerProfile'
import type { Team } from '../teams/team'
import { setPlayerProfile } from '../teams/team'
import type { Answer } from './questionnaire'
import { matchName } from './sociogram'

// Takes over what a player wrote about himself (goals, self-image, fitness, how he helps) into his development
// profile in the squad. Nothing about other children (captain, room mates, command) is copied. Taking over the
// same sheet again updates the entries instead of adding them twice.

const goalIds = (a: Answer) => ({ aims: `tpex-${a.id}-aims`, improve: `tpex-${a.id}-improve` })

/** The text that goes into the profile, or empty strings where the player wrote nothing. */
export function transferTexts(a: Answer, season: string): { aims: string; improve: string; note: string } {
  const clean = (s: string) => s.trim().replace(/\s+/g, ' ')
  const aims = clean(a.aims) ? `Saisonziel ${season}: ${clean(a.aims)}` : ''
  const improve = [a.develop, a.improve].map(clean).filter(Boolean).join(' · ')
  const parts = [
    clean(a.selfView) && `Stärken und Schwächen aus eigener Sicht: ${clean(a.selfView)}`,
    a.fitness && `Fitness (eigene Note): ${a.fitness}/10`,
    clean(a.help) && `So hilft er der Mannschaft: ${clean(a.help)}`,
    clean(a.needFromCoach) && `Braucht vom Trainer: ${clean(a.needFromCoach)}`,
    clean(a.idea) && `Idee zur Teamentwicklung: ${clean(a.idea)}`,
  ].filter(Boolean)
  return { aims, improve: improve ? `Verbessern: ${improve}` : '', note: parts.length ? `Selbstbild (TPEX ${season}): ${parts.join(' | ')}` : '' }
}

export function hasTransferContent(a: Answer, season: string): boolean {
  const t = transferTexts(a, season)
  return !!(t.aims || t.improve || t.note)
}

/** The profile with the answer taken over (goals and one note, found again by their ids). */
export function profileWithAnswer(profile: PlayerProfile | undefined, a: Answer, season: string, today: string): PlayerProfile {
  const t = transferTexts(a, season)
  const ids = goalIds(a)
  let p: PlayerProfile = profile ?? emptyProfile()
  const goal = (id: string, text: string) => {
    if (!text) return
    const i = p.goals.findIndex((g) => g.id === id)
    if (i >= 0) p = { ...p, goals: p.goals.map((g, j) => (j === i ? { ...g, text } : g)) }
    else if (p.goals.length < MAX_GOALS) p = { ...p, goals: [...p.goals, { id, text, due: '', doneAt: '' }] }
  }
  goal(ids.aims, t.aims)
  goal(ids.improve, t.improve)
  if (t.note) {
    const id = `tpex-${a.id}`
    const list = p.observations ?? []
    const text = t.note.slice(0, MAX_OBSERVATION_TEXT)
    if (list.some((o) => o.id === id)) p = { ...p, observations: list.map((o) => (o.id === id ? { ...o, text } : o)) }
    else if (list.length < MAX_OBSERVATIONS) p = { ...p, observations: [...list, { id, date: a.date || today, text }] }
  }
  return p
}

export interface TransferRow {
  answer: Answer
  /** Player of the squad the sheet belongs to, null = not found */
  playerId: string | null
}

/** Assigns every sheet to a player of the team by name. */
export function planTransfer(answers: Answer[], team: Team): TransferRow[] {
  const names = team.players.map((p) => p.name.trim()).filter(Boolean)
  return answers.map((answer) => {
    const name = matchName(answer.player, names)
    return { answer, playerId: name ? (team.players.find((p) => p.name.trim() === name)?.id ?? null) : null }
  })
}

/** The team with all rows that have a player taken over. */
export function applyTransfer(team: Team, rows: TransferRow[], season: string, today: string, now: number): Team {
  let players = team.players
  for (const r of rows) {
    if (!r.playerId) continue
    const player = players.find((p) => p.id === r.playerId)
    if (!player) continue
    players = setPlayerProfile(players, r.playerId, profileWithAnswer(player.profile, r.answer, season, today))
  }
  return { ...team, players, updatedAt: now }
}
