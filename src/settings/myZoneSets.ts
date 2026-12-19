// "Meine Trainer-Zonen": zones the user saved under an own name, to place them again later
// (kept on this device only, like "Zuletzt benutzt").
import type { Zone } from '../model/types'

const STORAGE_KEY = 'trainingsplaner.myZoneSets'
export const MAX_MY_ZONE_SETS = 30
export const MAX_ZONES_PER_SET = 40
export const MAX_NAME = 40

export interface MyZoneSet {
  name: string
  zones: Zone[]
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

function isZone(v: unknown): v is Zone {
  if (typeof v !== 'object' || v === null) return false
  const z = v as Record<string, unknown>
  return typeof z.id === 'string' && ['rect', 'triangle', 'ellipse'].includes(z.shape as string) && isNum(z.x) && isNum(z.y) && isNum(z.width) && isNum(z.height) && typeof z.color === 'string'
}

export function cleanName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME)
}

export function parseMyZoneSets(value: unknown): MyZoneSet[] {
  if (!Array.isArray(value)) return []
  const result: MyZoneSet[] = []
  for (const v of value) {
    if (typeof v !== 'object' || v === null) continue
    const { name, zones } = v as { name?: unknown; zones?: unknown }
    const clean = typeof name === 'string' ? cleanName(name) : ''
    if (!clean || !Array.isArray(zones)) continue
    const ok = zones.filter(isZone).slice(0, MAX_ZONES_PER_SET)
    if (ok.length > 0 && !result.some((r) => r.name === clean)) result.push({ name: clean, zones: ok })
  }
  return result.slice(0, MAX_MY_ZONE_SETS)
}

/** The list with this set added; a set with the same name is replaced (and moves to the top). */
export function withMyZoneSet(list: MyZoneSet[], name: string, zones: Zone[]): MyZoneSet[] {
  const clean = cleanName(name)
  if (!clean || zones.length === 0) return list
  const entry = { name: clean, zones: zones.slice(0, MAX_ZONES_PER_SET).map((z) => ({ ...z })) }
  return [entry, ...list.filter((s) => s.name !== clean)].slice(0, MAX_MY_ZONE_SETS)
}

export function withoutMyZoneSet(list: MyZoneSet[], name: string): MyZoneSet[] {
  return list.filter((s) => s.name !== name)
}

export function loadMyZoneSets(): MyZoneSet[] {
  try {
    return parseMyZoneSets(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]'))
  } catch {
    return []
  }
}

export function saveMyZoneSets(list: MyZoneSet[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  } catch {
    // Only a convenience; a full storage just means the list is not kept.
  }
}
