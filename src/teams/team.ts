// Squads (teams with players) and their validation for backups.
import { absencesFromData, type Absence } from './absence'
import { cleanGroup, orderedTeams } from './teamOrder'
import { criteriaFromData, type RatingCriterion } from './performance'
import { profileFromData, type PlayerProfile } from './playerProfile'
import { tagActionSetFromData, withActionSet, type TagActionSet } from './tagActionSet'
import { CATEGORIES } from '../model/serialize'
import type { Category } from '../model/types'

export type Position =
  | 'TW'
  | 'ET'
  | 'TSP'
  | 'IV'
  | 'RIV'
  | 'LIV'
  | 'ZIV'
  | 'LV'
  | 'LOV'
  | 'RV'
  | 'ROV'
  | 'ZDM'
  | 'ZDM6'
  | 'ZDM6A'
  | 'ZDM6S'
  | 'ZM'
  | 'ZOM8'
  | 'LM'
  | 'RM'
  | 'ZOM'
  | 'ZOM10'
  | 'ZOM10S'
  | 'LA'
  | 'RA'
  | 'ST'
  | 'MS9'
  | 'MSF9'
  // Since the position icons: more German short codes and the usual English ones
  | 'TM'
  | 'RB'
  | 'LB'
  | 'CB'
  | 'DM'
  | 'CM'
  | 'ZM6'
  | 'ZM8'
  | 'ZM10'
  | 'AM'
  | 'RW'
  | 'LW'
  | 'RF'
  | 'LF'
  | 'F9'
  | 'MS'

export interface PositionInfo {
  /** Stored value (unique) */
  code: Position
  /** Short code shown to the user (several roles can share one, e.g. ZDM) */
  label: string
  name: string
  /** Basic position used by the formations (e.g. a "6er" plays as ZDM) */
  base: Position
}

const pos = (code: Position, name: string, label: string = code, base: Position = code): PositionInfo => ({
  code,
  label,
  name,
  base,
})

export const POSITIONS: PositionInfo[] = [
  pos('TW', 'Torwart'),
  pos('ET', 'Ersatztorwart', 'ET', 'TW'),
  pos('TSP', 'Torwart als Torspieler', 'TSP', 'TW'),
  pos('TM', 'Tormann', 'TM', 'TW'),
  pos('IV', 'Innenverteidiger'),
  pos('RIV', 'Rechter Innenverteidiger', 'RIV', 'IV'),
  pos('LIV', 'Linker Innenverteidiger', 'LIV', 'IV'),
  pos('ZIV', 'Zentraler Innenverteidiger', 'ZIV', 'IV'),
  pos('CB', 'Innenverteidiger (Center Back)', 'CB', 'IV'),
  pos('LV', 'Linker Verteidiger'),
  pos('LOV', 'Linker offensiver Verteidiger', 'LOV', 'LV'),
  pos('LB', 'Linker Verteidiger (Left Back)', 'LB', 'LV'),
  pos('RV', 'Rechter Verteidiger'),
  pos('ROV', 'Rechter offensiver Verteidiger', 'ROV', 'RV'),
  pos('RB', 'Rechter Verteidiger (Right Back)', 'RB', 'RV'),
  pos('ZDM', 'Defensives Mittelfeld'),
  pos('ZDM6', '6er', 'ZDM', 'ZDM'),
  pos('ZDM6A', '6er abkippend', 'ZDM', 'ZDM'),
  pos('ZDM6S', '6er defensiver Schwimmer', 'ZDM', 'ZDM'),
  pos('ZM6', 'Sechser', 'ZM6', 'ZDM'),
  pos('DM', 'Defensives Mittelfeld (Defensive Midfielder)', 'DM', 'ZDM'),
  pos('ZM', 'Zentrales Mittelfeld'),
  pos('ZOM8', '8er', 'ZOM', 'ZM'),
  pos('ZM8', 'Achter', 'ZM8', 'ZM'),
  pos('CM', 'Zentrales Mittelfeld (Central Midfielder)', 'CM', 'ZM'),
  pos('LM', 'Linkes Mittelfeld'),
  pos('RM', 'Rechtes Mittelfeld'),
  pos('ZOM', 'Offensives Mittelfeld'),
  pos('ZOM10', '10er', 'ZOM', 'ZOM'),
  pos('ZOM10S', '10er offensiver Schwimmer', 'ZOM', 'ZOM'),
  pos('ZM10', 'Zehner', 'ZM10', 'ZOM'),
  pos('AM', 'Offensives Mittelfeld (Attacking Midfielder)', 'AM', 'ZOM'),
  pos('LA', 'Linksaußen'),
  pos('RA', 'Rechtsaußen'),
  pos('LW', 'Linker Flügel (Left Winger)', 'LW', 'LA'),
  pos('RW', 'Rechter Flügel (Right Winger)', 'RW', 'RA'),
  pos('LF', 'Linker Stürmer (Left Forward)', 'LF', 'LA'),
  pos('RF', 'Rechter Stürmer (Right Forward)', 'RF', 'RA'),
  pos('ST', 'Stürmer'),
  pos('MS9', '9er', 'MS', 'ST'),
  pos('MSF9', 'falscher 9er', 'MS', 'ST'),
  pos('MS', 'Mittelstürmer', 'MS', 'ST'),
  pos('F9', 'Falsche Neun', 'F9', 'ST'),
]

export type PositionGroup = 'Tor' | 'Abwehr' | 'Mittelfeld' | 'Angriff'
export const POSITION_GROUPS: PositionGroup[] = ['Tor', 'Abwehr', 'Mittelfeld', 'Angriff']

const GROUP_OF_BASE: Partial<Record<Position, PositionGroup>> = {
  TW: 'Tor',
  IV: 'Abwehr',
  LV: 'Abwehr',
  RV: 'Abwehr',
  ZDM: 'Mittelfeld',
  ZM: 'Mittelfeld',
  ZOM: 'Mittelfeld',
  LM: 'Mittelfeld',
  RM: 'Mittelfeld',
  LA: 'Angriff',
  RA: 'Angriff',
  ST: 'Angriff',
}

/** Part of the team a position belongs to (for grouped menus). */
export function positionGroup(info: PositionInfo): PositionGroup {
  return GROUP_OF_BASE[info.base] ?? 'Mittelfeld'
}

/** The positions of each group, in list order (for menus with <optgroup>). */
export function groupedPositions(): { group: PositionGroup; positions: PositionInfo[] }[] {
  return POSITION_GROUPS.map((group) => ({ group, positions: POSITIONS.filter((p) => positionGroup(p) === group) }))
}

/** Basic position of a role (the formations know only these). */
export function basePosition(position: Position | null): Position | null {
  if (position === null) return null
  return POSITIONS.find((p) => p.code === position)?.base ?? position
}

/** Goalkeeper, substitute keeper or keeper playing as an extra field player. */
export function isKeeper(position: Position | null): boolean {
  return basePosition(position) === 'TW'
}

/** Text for menus: "ZDM · 6er". */
export function positionText(info: PositionInfo): string {
  return `${info.label} · ${info.name}`
}

export interface TeamPlayer {
  id: string
  name: string
  /** Shirt number as text (e.g. "7"); empty = none */
  number: string
  position: Position | null
  /** Further positions the player can play besides the main position; missing = none */
  altPositions?: Position[]
  /** Part of the starting eleven used by "Aufstellen" */
  starter: boolean
  /** Strengths, areas to work on and goals (only when something is written) */
  profile?: PlayerProfile
  /** Periods the player is out (injured, sick, holiday …); missing = none */
  absences?: Absence[]
}

/** Main position first, then the further ones (no duplicates). */
export function allPositions(player: Pick<TeamPlayer, 'position' | 'altPositions'>): Position[] {
  const list: Position[] = player.position ? [player.position] : []
  for (const p of player.altPositions ?? []) if (!list.includes(p)) list.push(p)
  return list
}

/** Valid further positions (known codes, no duplicates, without the main position), or undefined when none. */
export function altPositionsFromData(value: unknown, main: Position | null): Position[] | undefined {
  if (!Array.isArray(value)) return undefined
  const list: Position[] = []
  for (const v of value) {
    if (POSITION_CODES.includes(v as Position) && v !== main && !list.includes(v as Position)) list.push(v as Position)
  }
  return list.length > 0 ? list : undefined
}

/** Wanted share per drill category in percent (whole numbers 0–100; categories without a value are left out). */
export type ContentTargets = Partial<Record<Category, number>>

/** Valid targets (whole percent 1–100 per known category), or null when none are left. */
export function contentTargetsFromData(value: unknown): ContentTargets | null {
  if (!isRecord(value)) return null
  const result: ContentTargets = {}
  for (const c of CATEGORIES) {
    const v = value[c]
    if (typeof v === 'number' && Number.isInteger(v) && v > 0 && v <= 100) result[c] = v
  }
  return Object.keys(result).length > 0 ? result : null
}

/** Spread helper: the field only when there are targets. */
export function withTargets(targets: ContentTargets | null): { contentTargets?: ContentTargets } {
  return targets ? { contentTargets: targets } : {}
}

export interface Team {
  id: string
  name: string
  color: string
  players: TeamPlayer[]
  /** Removed players that can still be restored (newest first) */
  trash?: TeamPlayer[]
  /** Wanted share of the training content per drill category in percent (missing = none set) */
  contentTargets?: ContentTargets
  /** Own set of tagging buttons (missing = all actions in catalogue order) */
  tagActions?: TagActionSet
  /** Criteria with weights for the detailed performance rating (missing = the default set) */
  ratingCriteria?: RatingCriterion[]
  /** Group in the team list, e.g. a league (missing = no group; `src/teams/teamOrder.ts`) */
  group?: string
  /** Own place in the team list (missing = after the ordered teams, by name) */
  order?: number
  createdAt: number
  updatedAt: number
}

let idCounter = 0

function createId(prefix: string): string {
  idCounter += 1
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}-${idCounter}`
}

export function createTeam(now: number, color: string): Team {
  return { id: createId('team'), name: 'Neue Mannschaft', color, players: [], createdAt: now, updatedAt: now }
}

/**
 * Copy of a squad under a new name: same players (new ids, with profile, without absences),
 * colour, group, targets, tag set and rating criteria. Trash, matches, attendance and
 * home programmes are not copied.
 */
export function duplicateTeam(team: Team, now: number): Team {
  const players = team.players.map(({ absences: _absences, ...p }) => ({ ...p, id: createId('player') }))
  const { trash: _trash, order: _order, ...rest } = team
  return structuredClone({ ...rest, id: createId('team'), name: `${team.name} (Kopie)`, players, createdAt: now, updatedAt: now })
}

/** Adds a player with the next free shirt number. */
export function addPlayer(team: Team): Team {
  const used = new Set(team.players.map((p) => Number.parseInt(p.number, 10)).filter((n) => !Number.isNaN(n)))
  let number = 1
  while (used.has(number)) number++
  const player: TeamPlayer = {
    id: createId('player'),
    name: '',
    number: String(number),
    position: null,
    starter: team.players.filter((p) => p.starter).length < 11,
  }
  return { ...team, players: [...team.players, player] }
}

/** How imported players are added: replace the squad or append to it. */
export type ImportMode = 'replace' | 'append'

/**
 * Adds players from an import. Without starting-eleven information the first players
 * fill the starting eleven up to 11, as with "+ Spieler".
 */
export function importPlayers(
  team: Team,
  imported: { number: string; name: string; position: Position | null; starter: boolean | null }[],
  mode: ImportMode,
): Team {
  const players = mode === 'replace' ? [] : [...team.players]
  let starters = players.filter((p) => p.starter).length
  for (const p of imported) {
    const starter = p.starter ?? starters < 11
    if (starter) starters++
    players.push({ id: createId('player'), name: p.name, number: p.number, position: p.position, starter })
  }
  return { ...team, players }
}

/** Sets (or, with undefined, removes) the development profile of one player. */
export function setPlayerProfile(players: TeamPlayer[], id: string, profile: PlayerProfile | undefined): TeamPlayer[] {
  return players.map((p) => {
    if (p.id !== id) return p
    const { profile: _old, ...rest } = p
    return profile ? { ...rest, profile } : rest
  })
}

/** Replaces the absences of one player (an empty list removes the field). */
export function setPlayerAbsences(players: TeamPlayer[], id: string, absences: Absence[]): TeamPlayer[] {
  return players.map((p) => {
    if (p.id !== id) return p
    const { absences: _old, ...rest } = p
    return absences.length > 0 ? { ...rest, absences } : rest
  })
}

/** Moves the player at `index` one step up (-1) or down (+1). */
export function movePlayer(players: TeamPlayer[], index: number, direction: -1 | 1): TeamPlayer[] {
  const target = index + direction
  if (index < 0 || index >= players.length || target < 0 || target >= players.length) return players
  const result = [...players]
  ;[result[index], result[target]] = [result[target], result[index]]
  return result
}

/** How many removed players the trash keeps; older ones are dropped. */
export const MAX_TRASH = 50

/** Moves a player from the squad into the trash. */
export function trashPlayer(team: Team, id: string): Team {
  const player = team.players.find((p) => p.id === id)
  if (!player) return team
  return {
    ...team,
    players: team.players.filter((p) => p.id !== id),
    trash: [player, ...(team.trash ?? [])].slice(0, MAX_TRASH),
  }
}

/** Puts a player from the trash back at the end of the squad. */
export function restorePlayer(team: Team, id: string): Team {
  const player = team.trash?.find((p) => p.id === id)
  if (!player) return team
  return { ...team, players: [...team.players, player], trash: (team.trash ?? []).filter((p) => p.id !== id) }
}

/** Deletes a player from the trash for good (or the whole trash without id). */
export function purgeTrash(team: Team, id?: string): Team {
  return { ...team, trash: id === undefined ? [] : (team.trash ?? []).filter((p) => p.id !== id) }
}

/** Name for display: "7 Müller", or just the number / name. */
export function playerLabel(player: Pick<TeamPlayer, 'name' | 'number'>): string {
  return [player.number, player.name].filter(Boolean).join(' ') || 'Spieler'
}

/** How a player's name appears on the pitch. */
export type NameStyle = 'full' | 'initials' | 'none'

export const NAME_STYLES: { value: NameStyle; label: string }[] = [
  { value: 'full', label: 'Name: ganz' },
  { value: 'initials', label: 'Name: Anfangsbuchstaben' },
  { value: 'none', label: 'Name: keiner' },
]

/** How squad players look on the pitch: a circle with direction arrow, or a shape without arrow. */
export type SquadLook = 'arrow' | 'circle' | 'triangle' | 'shirt' | 'badge' | 'real'

export const SQUAD_LOOKS: { value: SquadLook; label: string }[] = [
  { value: 'arrow', label: 'Spieler: Kreis mit Pfeil' },
  { value: 'circle', label: 'Spieler: Kreis ohne Pfeil' },
  { value: 'triangle', label: 'Spieler: Dreieck ohne Pfeil' },
  { value: 'shirt', label: 'Spieler: Trikot' },
  { value: 'badge', label: 'Spieler: Positions-Icon' },
  { value: 'real', label: 'Spieler: Realistische Figur' },
]

/** First letters of first name and surname(s): "Max Müller" -> "MM". */
export function nameInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toLocaleUpperCase('de'))
    .join('')
}

/** Name tag text for a player in the given style. */
export function nameForStyle(name: string, style: NameStyle): string {
  if (style === 'none') return ''
  return style === 'initials' ? nameInitials(name) : name
}

/** Teams in their own order and grouped (see `teamOrder.ts`); without an own order by name. */
export function sortTeams(teams: Team[]): Team[] {
  return orderedTeams(teams)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const POSITION_CODES = POSITIONS.map((p) => p.code)

/** Validates a team from a backup; returns null if it is broken. */
export function teamFromData(value: unknown): Team | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.name !== 'string' ||
    typeof value.color !== 'string' ||
    !Array.isArray(value.players) ||
    typeof value.createdAt !== 'number' ||
    typeof value.updatedAt !== 'number'
  ) {
    return null
  }
  const players = playersFromData(value.players)
  const trash = value.trash === undefined ? [] : Array.isArray(value.trash) ? playersFromData(value.trash) : null
  if (!players || !trash) return null
  return {
    id: value.id,
    name: value.name,
    color: value.color,
    players,
    ...(trash.length > 0 ? { trash: trash.slice(0, MAX_TRASH) } : {}),
    ...withTargets(contentTargetsFromData(value.contentTargets)),
    ...withActionSet(tagActionSetFromData(value.tagActions)),
    ...(criteriaFromData(value.ratingCriteria) ? { ratingCriteria: criteriaFromData(value.ratingCriteria)! } : {}),
    ...(typeof value.group === 'string' && cleanGroup(value.group) ? { group: cleanGroup(value.group) } : {}),
    ...(typeof value.order === 'number' && Number.isInteger(value.order) && value.order >= 0 && value.order < 100000 ? { order: value.order } : {}),
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  }
}

function playersFromData(list: unknown[]): TeamPlayer[] | null {
  const players: TeamPlayer[] = []
  for (const p of list) {
    if (
      !isRecord(p) ||
      typeof p.id !== 'string' ||
      typeof p.name !== 'string' ||
      typeof p.number !== 'string' ||
      // Unknown positions (from a newer app version) become "no position" instead of losing the team.
      !(p.position === null || typeof p.position === 'string') ||
      typeof p.starter !== 'boolean'
    ) {
      return null
    }
    const profile = profileFromData(p.profile)
    const absences = absencesFromData(p.absences)
    const mainPosition = POSITION_CODES.includes(p.position as Position) ? (p.position as Position) : null
    const altPositions = altPositionsFromData(p.altPositions, mainPosition)
    players.push({
      id: p.id,
      name: p.name,
      number: p.number,
      position: mainPosition,
      ...(altPositions ? { altPositions } : {}),
      starter: p.starter,
      ...(profile ? { profile } : {}),
      ...(absences ? { absences } : {}),
    })
  }
  return players
}
