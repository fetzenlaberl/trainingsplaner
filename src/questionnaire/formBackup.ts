import { decryptBackup, encryptBackup, isEncryptedBackup } from '../library/backupCrypto'
import { formFromData, type Answer, type FormData } from './questionnaire'
import type { SeasonSnapshot } from './seasons'

// Encrypted backup file of the whole questionnaire (answers, archive, template, club part, manifest).
// The password never leaves the device; without it the file cannot be read.

const KIND = 'tpex-sicherung'

export const MIN_PASSWORD = 6

export async function encryptForm(form: FormData, password: string): Promise<string> {
  if (password.length < MIN_PASSWORD) throw new Error(`Das Passwort braucht mindestens ${MIN_PASSWORD} Zeichen.`)
  return encryptBackup(JSON.stringify({ kind: KIND, version: 1, savedAt: Date.now(), form }), password)
}

export const isEncryptedFormFile = isEncryptedBackup

/** The questionnaire in an encrypted file; throws WrongPasswordError for a wrong password and an Error for other files. */
export async function decryptForm(text: string, password: string): Promise<FormData> {
  const plain = JSON.parse(await decryptBackup(text, password)) as { kind?: unknown; form?: unknown }
  if (plain.kind !== KIND) throw new Error('Das ist keine Sicherung des TPEX-Fragebogens.')
  return formFromData(plain.form)
}

const newer = <T extends { updatedAt?: number; savedAt?: number }>(a: T, b: T) => ((b.updatedAt ?? b.savedAt ?? 0) > (a.updatedAt ?? a.savedAt ?? 0) ? b : a)

function mergeById<T extends { id: string }>(here: T[], other: T[]): T[] {
  const m = new Map(here.map((x) => [x.id, x]))
  for (const o of other) {
    const h = m.get(o.id) as (T & { updatedAt?: number; savedAt?: number }) | undefined
    m.set(o.id, h ? (newer(h, o as typeof h) as T) : o)
  }
  return [...m.values()]
}

/** Adds the sheets and closed seasons of the backup to this device (same id: the newer one wins); template and club part stay as they are. */
export function mergeForms(here: FormData, backup: FormData): FormData {
  const answers = mergeById<Answer>(here.answers, backup.answers).sort((a, b) => b.updatedAt - a.updatedAt)
  const archive = mergeById<SeasonSnapshot>(here.archive, backup.archive).sort((a, b) => b.savedAt - a.savedAt)
  return { ...here, answers, archive }
}
