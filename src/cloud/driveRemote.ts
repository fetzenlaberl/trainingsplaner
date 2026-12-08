import type { SyncedStore } from '../storage/db'
import { AuthError } from './googleAuth'
import type { SyncRemote } from './sync'

// The store files in the hidden app folder of Google Drive, over the Drive REST API.

const FILES = 'https://www.googleapis.com/drive/v3/files'
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files'

type Fetch = (url: string, init?: RequestInit) => Promise<Response>

const fileName = (store: SyncedStore) => `${store}.json`

/** A Drive remote for one sync run; `token` is the Google access token. */
export function driveRemote(token: string, fetchFn: Fetch = (url, init) => fetch(url, init)): SyncRemote & {
  /** Deletes every file of the app folder; returns how many */
  removeAll(): Promise<number>
} {
  let ids: Promise<Map<string, string>> | null = null

  async function call(url: string, init: RequestInit = {}): Promise<Response> {
    let response: Response
    try {
      response = await fetchFn(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } })
    } catch {
      throw new Error('Google Drive ist nicht erreichbar. Bist du online?')
    }
    if (response.status === 401) throw new AuthError('Die Anmeldung bei Google ist abgelaufen.')
    if (!response.ok) throw new Error(`Google Drive meldet einen Fehler (${response.status}).`)
    return response
  }

  /** Name → file id of all files in the app folder (asked once per run). */
  function fileIds(): Promise<Map<string, string>> {
    ids ??= (async () => {
      const map = new Map<string, string>()
      let page: string | undefined
      do {
        const params = new URLSearchParams({ spaces: 'appDataFolder', fields: 'nextPageToken,files(id,name)', pageSize: '100' })
        if (page) params.set('pageToken', page)
        const body = (await (await call(`${FILES}?${params}`)).json()) as {
          nextPageToken?: string
          files?: { id: string; name: string }[]
        }
        for (const f of body.files ?? []) if (!map.has(f.name)) map.set(f.name, f.id)
        page = body.nextPageToken
      } while (page)
      return map
    })()
    return ids
  }

  return {
    async removeAll() {
      const map = await fileIds()
      for (const id of new Set(map.values())) await call(`${FILES}/${id}`, { method: 'DELETE' })
      const count = map.size
      map.clear()
      return count
    },
    async read(store) {
      const id = (await fileIds()).get(fileName(store))
      if (!id) return null
      return (await call(`${FILES}/${id}?alt=media`)).text()
    },
    async write(store, text) {
      const map = await fileIds()
      const id = map.get(fileName(store))
      if (id) {
        await call(`${UPLOAD}/${id}?uploadType=media`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: text,
        })
        return
      }
      const boundary = `tp${Math.random().toString(36).slice(2)}`
      const meta = JSON.stringify({ name: fileName(store), parents: ['appDataFolder'], mimeType: 'application/json' })
      const body =
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n` +
        `--${boundary}\r\nContent-Type: application/json\r\n\r\n${text}\r\n--${boundary}--`
      const created = (await (
        await call(`${UPLOAD}?uploadType=multipart&fields=id`, {
          method: 'POST',
          headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
          body,
        })
      ).json()) as { id: string }
      map.set(fileName(store), created.id)
    },
  }
}
