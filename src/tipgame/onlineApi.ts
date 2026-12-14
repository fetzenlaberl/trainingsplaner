// Online tip game: calls the database functions of supabase/tippspiel.sql over the Supabase REST API.
// The address and the publishable key come from the repository variables SUPABASE_URL and
// SUPABASE_KEY at build time (both are public by design; the functions check keys and tokens).
// Without them the online tip game is hidden.

export interface OnlineConfig {
  url: string
  key: string
}

export function onlineConfig(): OnlineConfig | null {
  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim().replace(/\/+$/, '')
  const key = (import.meta.env.VITE_SUPABASE_KEY as string | undefined)?.trim()
  return url && key ? { url, key } : null
}

export class OnlineError extends Error {
  /** Error code of the database function (e.g. "pin", "code", "owner"), "net" without connection */
  code: string
  data: Record<string, unknown>
  constructor(code: string, message: string, data: Record<string, unknown> = {}) {
    super(message)
    this.code = code
    this.data = data
  }
}

const MESSAGES: Record<string, string> = {
  net: 'Keine Verbindung zum Online-Tippspiel – bitte später noch einmal.',
  config: 'Das Online-Tippspiel ist in dieser App nicht eingerichtet.',
  code: 'Diesen Code gibt es nicht. Bitte noch einmal genau abschreiben.',
  name: 'Bitte einen Namen eingeben.',
  'pin-format': 'Die PIN hat genau 4 Ziffern.',
  pin: 'Den Namen gibt es schon und die PIN passt nicht.',
  locked: 'Zu oft eine falsche PIN – dieser Name ist für 15 Minuten gesperrt.',
  full: 'Das Tippspiel ist voll (200 Mitspieler).',
  token: 'Du bist auf diesem Gerät nicht mehr angemeldet – bitte mit Name und PIN neu beitreten.',
  owner: 'Dieses Tippspiel gehört online zu einem anderen Spielleiter-Schlüssel.',
  size: 'Das Tippspiel ist zu groß für den Online-Abgleich.',
  data: 'Die Daten des Tippspiels sind ungültig.',
}

export type Fetch = (input: string, init: RequestInit) => Promise<Response>

/** Calls one database function; the answer's "error" becomes an OnlineError. */
export async function rpc<T>(fn: string, args: Record<string, unknown>, config = onlineConfig(), fetcher: Fetch = (i, init) => fetch(i, init)): Promise<T> {
  if (!config) throw new OnlineError('config', MESSAGES.config)
  let res: Response
  try {
    res = await fetcher(`${config.url.replace(/\/+$/, '')}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: config.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    })
  } catch {
    throw new OnlineError('net', MESSAGES.net)
  }
  if (!res.ok) {
    console.error(`${fn}: HTTP ${res.status}`, await res.text().catch(() => ''))
    throw new OnlineError('net', MESSAGES.net)
  }
  const data = (await res.json()) as unknown
  if (data && typeof data === 'object' && !Array.isArray(data) && typeof (data as { error?: unknown }).error === 'string') {
    const code = (data as { error: string }).error
    let message = MESSAGES[code] ?? 'Das hat online nicht geklappt.'
    const left = (data as { left?: unknown }).left
    if (code === 'pin' && typeof left === 'number') message += left > 0 ? ` Noch ${left} Versuch${left === 1 ? '' : 'e'}.` : ' Der Name ist jetzt 15 Minuten gesperrt.'
    throw new OnlineError(code, message, data as Record<string, unknown>)
  }
  return data as T
}

let features: Promise<{ expert: boolean }> | null = null

/** What the server can do (asked once per page load; an older server answers "nothing"). */
export function serverFeatures(): Promise<{ expert: boolean }> {
  features ??= rpc<{ expert?: unknown }>('tip_features', {}).then(
    (f) => ({ expert: f?.expert === true }),
    () => {
      features = null
      return { expert: false }
    },
  )
  return features
}
