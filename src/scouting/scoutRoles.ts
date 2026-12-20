// Role profiles ("Spielertyp") per position group for "Im Fokus": a position alone says little, two
// strikers can have very different jobs. Several roles can be chosen per player.

import { basePosition, type Position } from '../teams/team'

export interface ScoutRole {
  key: string
  name: string
}

export const ROLE_GROUPS: { key: string; name: string; positions: Position[]; roles: ScoutRole[] }[] = [
  { key: 'TW', name: 'Torhüter', positions: ['TW'], roles: [
    { key: 'tw-line', name: 'Linienkeeper' },
    { key: 'tw-sweeper', name: 'Mitspielender Torhüter' },
  ] },
  { key: 'IV', name: 'Innenverteidiger', positions: ['IV'], roles: [
    { key: 'iv-leader', name: 'Abwehrchef' },
    { key: 'iv-builder', name: 'Aufbauspieler' },
    { key: 'iv-duel', name: 'Zweikämpfer' },
  ] },
  { key: 'AV', name: 'Außenverteidiger', positions: ['LV', 'RV'], roles: [
    { key: 'av-defender', name: 'Defensivspieler' },
    { key: 'av-winger', name: 'Schienenspieler' },
    { key: 'av-inverted', name: 'Inverser AV' },
  ] },
  { key: 'ZDM', name: 'Sechser', positions: ['ZDM'], roles: [
    { key: 'dm-destroyer', name: 'Abräumer' },
    { key: 'dm-pacemaker', name: 'Taktgeber' },
    { key: 'dm-deep', name: 'Tiefer Spielmacher' },
  ] },
  { key: 'ZM', name: 'Achter', positions: ['ZM'], roles: [
    { key: 'cm-box', name: 'Box-to-Box' },
    { key: 'cm-link', name: 'Verbindungsspieler' },
    { key: 'cm-hunter', name: 'Balljäger' },
  ] },
  { key: 'ZOM', name: 'Zehner', positions: ['ZOM'], roles: [
    { key: 'am-playmaker', name: 'Spielmacher' },
    { key: 'am-shadow', name: 'Schattenstürmer' },
    { key: 'am-space', name: 'Raumspieler' },
  ] },
  { key: 'FL', name: 'Flügel', positions: ['LM', 'RM', 'LA', 'RA'], roles: [
    { key: 'w-dribbler', name: 'Tempodribbler' },
    { key: 'w-inverted', name: 'Inverser Flügel' },
    { key: 'w-runner', name: 'Tiefenläufer' },
  ] },
  { key: 'ST', name: 'Stürmer', positions: ['ST'], roles: [
    { key: 'st-target', name: 'Zielspieler' },
    { key: 'st-deep', name: 'Tiefenstürmer' },
    { key: 'st-press', name: 'Pressingstürmer' },
    { key: 'st-false9', name: 'Falsche Neun' },
    { key: 'st-box', name: 'Strafraumstürmer' },
  ] },
]

export const MAX_ROLES = 6
const ALL = ROLE_GROUPS.flatMap((g) => g.roles)
export const ROLE_KEYS = new Set(ALL.map((r) => r.key))
export const roleName = (key: string) => ALL.find((r) => r.key === key)?.name ?? key

/** Roles offered for the chosen positions (all groups of those positions, main position first). */
export function rolesFor(positions: Position[]): { group: string; roles: ScoutRole[] }[] {
  const out: { group: string; roles: ScoutRole[] }[] = []
  for (const pos of positions) {
    const base = basePosition(pos)
    const g = ROLE_GROUPS.find((x) => base && x.positions.includes(base))
    if (g && !out.some((o) => o.group === g.name)) out.push({ group: g.name, roles: g.roles })
  }
  return out
}

export const rolesText = (keys: string[]) => keys.map(roleName).join(', ')

const fold = (t: string) =>
  t
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/** Role names separated by | or ; (or key names) → keys; names that are not known are listed. */
export function rolesFromText(text: string): { keys: string[]; unknown: string[] } {
  const keys: string[] = []
  const unknown: string[] = []
  for (const part of text.split(/[|;\r\n]+/).map((x) => x.trim()).filter(Boolean)) {
    const f = fold(part)
    const hit = ALL.find((r) => fold(r.name) === f || r.key === part)
    if (!hit) unknown.push(part)
    else if (!keys.includes(hit.key)) keys.push(hit.key)
  }
  return { keys: keys.slice(0, MAX_ROLES), unknown }
}
