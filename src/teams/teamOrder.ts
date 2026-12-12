// Own order of the teams and groups such as leagues ("Liga ABC" with its teams). Every change renumbers
// `order` of all teams in the shown sequence, so the order is the same everywhere teams are listed.

import type { Team } from './team'

export const MAX_GROUP_LENGTH = 60

export interface TeamSection {
  /** Group name; '' = teams without a group */
  group: string
  teams: Team[]
}

const groupOf = (t: Team) => t.group ?? ''

/** Own order first (teams without one at the end), then by name. */
export function compareTeams(a: Team, b: Team): number {
  const oa = a.order ?? Number.POSITIVE_INFINITY
  const ob = b.order ?? Number.POSITIVE_INFINITY
  if (oa !== ob) return oa < ob ? -1 : 1
  return a.name.localeCompare(b.name, 'de')
}

/**
 * Teams in sections: each group where its first team stands, teams of a group kept together;
 * teams without a group come last (under "Ohne Gruppe" when there are groups at all).
 */
export function teamSections(teams: Team[]): TeamSection[] {
  const sorted = [...teams].sort(compareTeams)
  const sections: TeamSection[] = []
  for (const t of sorted) {
    const g = groupOf(t)
    const s = sections.find((x) => x.group === g)
    if (s) s.teams.push(t)
    else sections.push({ group: g, teams: [t] })
  }
  const loose = sections.findIndex((s) => s.group === '')
  if (loose >= 0 && sections.length > 1) sections.push(...sections.splice(loose, 1))
  return sections
}

/** The flat list in the shown order (what `sortTeams` returns). */
export const orderedTeams = (teams: Team[]): Team[] => teamSections(teams).flatMap((s) => s.teams)

export const groupNames = (teams: Team[]): string[] => teamSections(teams).flatMap((s) => (s.group ? [s.group] : []))

/** Writes order 0, 1, 2 … in section order; returns all teams whose order or group changed (to save). */
function renumber(sections: TeamSection[], now: number, before: Team[]): Team[] {
  const old = new Map(before.map((t) => [t.id, t]))
  const out: Team[] = []
  let i = 0
  for (const s of sections)
    for (const t of s.teams) {
      const next: Team = { ...t, order: i++ }
      if (s.group) next.group = s.group
      else delete next.group
      const prev = old.get(t.id)
      out.push(prev && prev.order === next.order && groupOf(prev) === groupOf(next) ? prev : { ...next, updatedAt: now })
    }
  return out
}

/** Moves a team one place up (-1) or down (+1) inside its group. Returns the new full list. */
export function moveTeam(teams: Team[], id: string, dir: -1 | 1, now: number): Team[] {
  const sections = teamSections(teams).map((s) => ({ ...s, teams: [...s.teams] }))
  const s = sections.find((x) => x.teams.some((t) => t.id === id))
  if (!s) return teams
  const i = s.teams.findIndex((t) => t.id === id)
  const j = i + dir
  if (j < 0 || j >= s.teams.length) return renumber(sections, now, teams)
  ;[s.teams[i], s.teams[j]] = [s.teams[j], s.teams[i]]
  return renumber(sections, now, teams)
}

/** Moves a whole group one place up or down (teams without a group always stay last). */
export function moveGroup(teams: Team[], group: string, dir: -1 | 1, now: number): Team[] {
  const sections = teamSections(teams)
  const named = sections.filter((s) => s.group)
  const i = named.findIndex((s) => s.group === group)
  const j = i + dir
  if (i < 0 || j < 0 || j >= named.length) return renumber(sections, now, teams)
  ;[named[i], named[j]] = [named[j], named[i]]
  return renumber([...named, ...sections.filter((s) => !s.group)], now, teams)
}

export const cleanGroup = (name: string) => name.replace(/\s+/g, ' ').trim().slice(0, MAX_GROUP_LENGTH)

/** Puts a team into a group (new or existing; '' = no group); it goes to the end of that group. */
export function setTeamGroup(teams: Team[], id: string, group: string, now: number): Team[] {
  const g = cleanGroup(group)
  const team = teams.find((t) => t.id === id)
  if (!team || groupOf(team) === g) return teams
  const sections = teamSections(teams.filter((t) => t.id !== id)).map((s) => ({ ...s, teams: [...s.teams] }))
  const moved: Team = { ...team }
  const target = sections.find((s) => s.group === g)
  if (target) target.teams.push(moved)
  else if (g) {
    const loose = sections.findIndex((s) => !s.group)
    sections.splice(loose < 0 ? sections.length : loose, 0, { group: g, teams: [moved] })
  } else sections.push({ group: '', teams: [moved] })
  return renumber(sections, now, teams)
}

/** Renames a group for all its teams (to an existing name = the two groups merge). */
export function renameGroup(teams: Team[], from: string, to: string, now: number): Team[] {
  const g = cleanGroup(to)
  if (!from || g === from) return teams
  const sections = teamSections(teams).map((s) => ({ ...s, teams: [...s.teams] }))
  const source = sections.find((s) => s.group === from)
  if (!source) return teams
  const target = g ? sections.find((s) => s.group === g) : undefined
  if (target) {
    target.teams.push(...source.teams)
    sections.splice(sections.indexOf(source), 1)
  } else if (!g) {
    sections.splice(sections.indexOf(source), 1)
    const loose = sections.find((s) => !s.group)
    if (loose) loose.teams.push(...source.teams)
    else sections.push({ group: '', teams: source.teams })
  } else source.group = g
  return renumber(sections, now, teams)
}
