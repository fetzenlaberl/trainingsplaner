import { afterEach, describe, expect, it } from 'vitest'
import { loadComfort } from './useSchockComfort'

const KEY = 'trainingsplaner.schockComfort'
const store = new Map<string, string>()
globalThis.localStorage ??= { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } as Storage

describe('Schocken comfort settings', () => {
  afterEach(() => localStorage.removeItem(KEY))
  it('starts small with sound and reads what was stored', () => {
    expect(loadComfort()).toEqual({ big: false, sound: true })
    localStorage.setItem(KEY, JSON.stringify({ big: true, sound: false }))
    expect(loadComfort()).toEqual({ big: true, sound: false })
    localStorage.setItem(KEY, '{kaputt')
    expect(loadComfort()).toEqual({ big: false, sound: true })
  })
})
