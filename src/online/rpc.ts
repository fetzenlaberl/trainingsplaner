// Online functions of the app (tip game, Schocken): calls database functions over the Supabase REST
// API. The address and the publishable key come from the repository variables SUPABASE_URL and
// SUPABASE_KEY at build time (both are public by design; the functions check keys and tokens).
// Without them the online parts are hidden.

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

export type Fetch = (input: string, init: RequestInit) => Promise<Response>

export type Rpc = <T>(fn: string, args: Record<string, unknown>, config?: OnlineConfig | null, fetcher?: Fetch) => Promise<T>

/**
 * A caller of the database functions with its own error texts (code → German sentence; "net" and
 * "config" are needed). The answer's "error" becomes an OnlineError.
 */
export function createRpc(MESSAGES: Record<string, string>): Rpc {
  return async function rpc<T>(fn: string, args: Record<string, unknown>, config = onlineConfig(), fetcher: Fetch = (i, init) => fetch(i, init)): Promise<T> {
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
}
