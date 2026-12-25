import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

function fakeStorage(start: Record<string, string> = {}) {
  const data = new Map(Object.entries(start))
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) }
}

async function freshStore() {
  vi.resetModules()
  return (await import('./printCropStore')).usePrintCropStore
}

describe('"Nur Ausschnitt drucken"', () => {
  beforeEach(() => vi.stubGlobal('localStorage', fakeStorage()))
  afterEach(() => vi.unstubAllGlobals())

  it('is off at first', async () => {
    expect((await freshStore()).getState().on).toBe(false)
  })

  it('is remembered after switching on and off', async () => {
    ;(await freshStore()).getState().toggle()
    const again = await freshStore()
    expect(again.getState().on).toBe(true)
    again.getState().toggle()
    expect((await freshStore()).getState().on).toBe(false)
  })

  it('still switches when the storage is blocked', async () => {
    const blocked = () => {
      throw new Error('blocked')
    }
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked })
    const store = await freshStore()
    store.getState().toggle()
    expect(store.getState().on).toBe(true)
  })
})
