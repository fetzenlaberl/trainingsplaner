// Backup file with a password: the JSON text encrypted with AES-GCM, the key derived from the
// password with PBKDF2 (SHA-256). Everything runs in the browser; without the password the file
// cannot be read – also not by us.

export const CRYPT_FORMAT = 'trainingsplaner-sicherung-verschluesselt'
const ITERATIONS = 250_000

interface CryptFile {
  format: typeof CRYPT_FORMAT
  version: 1
  iterations: number
  salt: string
  iv: string
  data: string
}

const toBase64 = (bytes: Uint8Array) => {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0))

async function keyFrom(password: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

/** Encrypts the backup text; the result is again a small JSON text. */
export async function encryptBackup(text: string, password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await keyFrom(password, salt, ITERATIONS)
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, new TextEncoder().encode(text)))
  const file: CryptFile = { format: CRYPT_FORMAT, version: 1, iterations: ITERATIONS, salt: toBase64(salt), iv: toBase64(iv), data: toBase64(data) }
  return JSON.stringify(file)
}

/** The file is an encrypted backup (needs a password). */
export function isEncryptedBackup(text: string): boolean {
  try {
    const v = JSON.parse(text) as { format?: unknown }
    return v?.format === CRYPT_FORMAT
  } catch {
    return false
  }
}

export class WrongPasswordError extends Error {
  constructor() {
    super('Das Passwort passt nicht zu dieser Sicherung.')
  }
}

/** The backup text of an encrypted file; WrongPasswordError when the password is wrong. */
export async function decryptBackup(text: string, password: string): Promise<string> {
  const file = JSON.parse(text) as CryptFile
  const key = await keyFrom(password, fromBase64(file.salt), file.iterations || ITERATIONS)
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(file.iv) as BufferSource }, key, fromBase64(file.data) as BufferSource)
    return new TextDecoder().decode(plain)
  } catch {
    throw new WrongPasswordError()
  }
}
