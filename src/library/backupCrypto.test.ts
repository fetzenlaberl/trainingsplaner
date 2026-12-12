import { describe, expect, it } from 'vitest'
import { decryptBackup, encryptBackup, isEncryptedBackup, WrongPasswordError } from './backupCrypto'
import { needsBackup } from '../settings/backupReminder'
import { deviceOnlyCounts, deviceOnlyText } from './backupIO'

describe('backup with a password', () => {
  it('encrypts and decrypts, and refuses a wrong password', async () => {
    const text = JSON.stringify({ format: 'x', kader: ['Anna', 'Ben'] })
    const locked = await encryptBackup(text, 'geheim123')
    expect(isEncryptedBackup(locked)).toBe(true)
    expect(isEncryptedBackup(text)).toBe(false)
    expect(locked).not.toContain('Anna')
    expect(await decryptBackup(locked, 'geheim123')).toBe(text)
    await expect(decryptBackup(locked, 'falsch')).rejects.toBeInstanceOf(WrongPasswordError)
  })
})

describe('backup reminder', () => {
  const DAY = 86_400_000
  const now = 100 * DAY
  it('reminds without a backup, or a week after it when something changed', () => {
    expect(needsBackup(null, 0, now)).toBe(false)
    expect(needsBackup(null, now - DAY, now)).toBe(true)
    expect(needsBackup(now - 8 * DAY, now - DAY, now)).toBe(true)
    expect(needsBackup(now - 8 * DAY, now - 9 * DAY, now)).toBe(false)
    expect(needsBackup(now - 3 * DAY, now - DAY, now)).toBe(false)
  })

  it('names what only lives on this device', () => {
    const c = deviceOnlyCounts({ teams: [{ players: [{}, {}] }] as never, matches: [{}] as never, journal: [], attendance: [], homePrograms: [] })
    expect(deviceOnlyText(c)).toBe('1 Mannschaft (2 Spieler), 1 Spielbericht')
  })
})
