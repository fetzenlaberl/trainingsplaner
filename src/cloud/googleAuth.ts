import { DRIVE_SCOPE, GOOGLE_CLIENT_ID } from './config'

// Sign-in with Google Identity Services (token model): a short-lived access token (1 hour) for
// the app folder. The Google script is only loaded once the user wants to connect.

interface TokenResponse {
  access_token?: string
  expires_in?: number | string
  error?: string
}
interface TokenClient {
  requestAccessToken(options?: { prompt?: string }): void
}
interface GoogleOauth2 {
  initTokenClient(config: {
    client_id: string
    scope: string
    callback: (response: TokenResponse) => void
    error_callback?: (error: { type?: string }) => void
  }): TokenClient
  revoke(token: string, done?: () => void): void
}
declare global {
  interface Window {
    google?: { accounts?: { oauth2?: GoogleOauth2 } }
  }
}

/** The sign-in is missing, expired or was cancelled. */
export class AuthError extends Error {}

export interface StoredToken {
  token: string
  /** Milliseconds since 1970 */
  expires: number
}

const TOKEN_KEY = 'trainingsplaner-drive-token'

/** The saved token if it is still valid for at least a minute. */
export function validToken(now = Date.now()): StoredToken | null {
  try {
    const saved = JSON.parse(localStorage.getItem(TOKEN_KEY) ?? 'null') as StoredToken | null
    if (saved && typeof saved.token === 'string' && typeof saved.expires === 'number' && saved.expires - 60_000 > now) {
      return saved
    }
  } catch {
    // broken entry: treat as signed out
  }
  return null
}

export function forgetToken(): void {
  localStorage.removeItem(TOKEN_KEY)
}

/** Withdraws the app's access at Google (if signed in and the script is there) and forgets the token. */
export function revokeAccess(): void {
  const saved = validToken()
  forgetToken()
  const oauth2 = typeof window === 'undefined' ? undefined : window.google?.accounts?.oauth2
  if (saved && oauth2) oauth2.revoke(saved.token)
}

let scriptPromise: Promise<GoogleOauth2> | null = null

/** Loads the Google sign-in script (once). */
export function loadGoogleScript(): Promise<GoogleOauth2> {
  scriptPromise ??= new Promise<GoogleOauth2>((resolve, reject) => {
    const ready = window.google?.accounts?.oauth2
    if (ready) {
      resolve(ready)
      return
    }
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = () => {
      const oauth2 = window.google?.accounts?.oauth2
      if (oauth2) resolve(oauth2)
      else reject(new Error('Google-Anmeldung nicht verfügbar.'))
    }
    script.onerror = () => reject(new Error('Google ist nicht erreichbar. Bist du online?'))
    document.head.appendChild(script)
  }).catch((err: unknown) => {
    scriptPromise = null
    throw err
  })
  return scriptPromise
}

let client: TokenClient | null = null
let pending: { resolve: (t: StoredToken) => void; reject: (e: Error) => void } | null = null

/**
 * Asks Google for a token (opens Google's sign-in window; must follow a tap or click).
 * `consent` shows the permission page again (first connection).
 */
export async function requestToken(consent = false): Promise<StoredToken> {
  const oauth2 = await loadGoogleScript()
  client ??= oauth2.initTokenClient({
    client_id: GOOGLE_CLIENT_ID,
    scope: DRIVE_SCOPE,
    callback: (response) => {
      const done = pending
      pending = null
      if (!done) return
      if (!response.access_token || response.error) {
        done.reject(new AuthError('Google hat den Zugriff nicht erlaubt.'))
        return
      }
      const token = { token: response.access_token, expires: Date.now() + Number(response.expires_in ?? 3600) * 1000 }
      localStorage.setItem(TOKEN_KEY, JSON.stringify(token))
      done.resolve(token)
    },
    error_callback: (error) => {
      const done = pending
      pending = null
      done?.reject(
        new AuthError(
          error.type === 'popup_failed_to_open'
            ? 'Das Google-Fenster wurde blockiert. Bitte noch einmal tippen.'
            : 'Die Anmeldung bei Google wurde abgebrochen.',
        ),
      )
    },
  })
  pending?.reject(new AuthError('Die Anmeldung bei Google wurde abgebrochen.'))
  return new Promise<StoredToken>((resolve, reject) => {
    pending = { resolve, reject }
    client!.requestAccessToken({ prompt: consent ? 'consent' : '' })
  })
}
