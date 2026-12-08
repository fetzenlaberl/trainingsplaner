import { describe, expect, it } from 'vitest'
import { driveRemote } from './driveRemote'
import { AuthError } from './googleAuth'

interface Call {
  url: string
  method: string
  auth: string | null
  body?: string
}

/** A tiny Google Drive app folder behind fetch. */
function fakeDriveApi(files: Record<string, { id: string; text: string }> = {}) {
  const calls: Call[] = []
  let status = 200
  const fetchFn = async (url: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers)
    const method = init.method ?? 'GET'
    calls.push({ url, method, auth: headers.get('Authorization'), body: init.body as string | undefined })
    if (status !== 200) return new Response('', { status })
    const u = new URL(url)
    if (u.pathname === '/drive/v3/files') {
      const list = Object.entries(files).map(([name, f]) => ({ name, id: f.id }))
      return Response.json({ files: list })
    }
    const del = u.pathname.match(/^\/drive\/v3\/files\/(.+)$/)
    if (del && method === 'DELETE') {
      for (const [name, f] of Object.entries(files)) if (f.id === del[1]) delete files[name]
      return new Response(null, { status: 204 })
    }
    const read = u.pathname.match(/^\/drive\/v3\/files\/(.+)$/)
    if (read) {
      const file = Object.values(files).find((f) => f.id === read[1])
      return file ? new Response(file.text) : new Response('', { status: 404 })
    }
    const update = u.pathname.match(/^\/upload\/drive\/v3\/files\/(.+)$/)
    if (update) {
      const file = Object.values(files).find((f) => f.id === update[1])!
      file.text = init.body as string
      return Response.json({ id: file.id })
    }
    if (u.pathname === '/upload/drive/v3/files') {
      const body = init.body as string
      const name = /"name":"([^"]+)"/.exec(body)![1]
      const text = body.split('\r\n\r\n')[2].split('\r\n--')[0]
      files[name] = { id: `id-${name}`, text }
      return Response.json({ id: files[name].id })
    }
    return new Response('', { status: 404 })
  }
  return { fetchFn, calls, files, fail: (s: number) => (status = s) }
}

describe('Drive remote', () => {
  it('deletes all files of the app folder', async () => {
    const api = fakeDriveApi({ 'drills.json': { id: 'a', text: 'x' }, 'days.json': { id: 'b', text: 'y' } })
    const remote = driveRemote('tok', api.fetchFn)
    expect(await remote.removeAll()).toBe(2)
    expect(Object.keys(api.files)).toEqual([])
    expect(api.calls.filter((c) => c.method === 'DELETE')).toHaveLength(2)
    expect(await remote.read('drills')).toBeNull()
  })

  it('reads null for a missing file and creates it in the app folder on write', async () => {
    const api = fakeDriveApi()
    const remote = driveRemote('tok', api.fetchFn)
    expect(await remote.read('drills')).toBeNull()
    await remote.write('drills', '{"a":1}')
    expect(api.files['drills.json'].text).toBe('{"a":1}')
    const create = api.calls.find((c) => c.method === 'POST')!
    expect(create.body).toContain('"parents":["appDataFolder"]')
    expect(api.calls.every((c) => c.auth === 'Bearer tok')).toBe(true)
    // The folder is listed once per run; a second write updates the new file.
    await remote.write('drills', '{"a":2}')
    expect(api.files['drills.json'].text).toBe('{"a":2}')
    expect(api.calls.filter((c) => c.url.includes('spaces=appDataFolder'))).toHaveLength(1)
  })

  it('reads and updates an existing file', async () => {
    const api = fakeDriveApi({ 'sessions.json': { id: 'f1', text: 'old' } })
    const remote = driveRemote('tok', api.fetchFn)
    expect(await remote.read('sessions')).toBe('old')
    await remote.write('sessions', 'new')
    expect(api.files['sessions.json'].text).toBe('new')
    expect(api.calls.some((c) => c.method === 'PATCH' && c.url.includes('/upload/drive/v3/files/f1'))).toBe(true)
  })

  it('reports an expired sign-in as AuthError and other failures as errors', async () => {
    const api = fakeDriveApi()
    api.fail(401)
    await expect(driveRemote('tok', api.fetchFn).read('drills')).rejects.toBeInstanceOf(AuthError)
    api.fail(500)
    await expect(driveRemote('tok', api.fetchFn).read('drills')).rejects.toThrow(/500/)
    const offline = driveRemote('tok', async () => {
      throw new TypeError('Failed to fetch')
    })
    await expect(offline.read('drills')).rejects.toThrow(/online/)
  })
})
