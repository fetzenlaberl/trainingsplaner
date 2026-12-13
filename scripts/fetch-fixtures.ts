// Writes public/spiele/woche.json for the tip game's "🌍 Spiele der Woche": all fixtures from eight days
// ago up to three weeks ahead. Run by the deploy workflow before the build (every few hours), so the
// app reads one file from its own address instead of asking every source itself.
// Optional: FOOTBALL_DATA_TOKEN (free key from football-data.org), NO_ESPN=1 to leave out ESPN.
// Run locally: node scripts/fetch-fixtures.ts
import { mkdirSync, writeFileSync } from 'node:fs'
import { loadFixtures, type FixtureFeed } from '../src/tipgame/fixtureSources.ts'

const DAY = 86400000
const now = Date.now()
const from = Math.floor((now - 8 * DAY) / DAY) * DAY
const to = Math.floor((now + 22 * DAY) / DAY) * DAY

async function fetchJson(url: string, headers: Record<string, string> = {}): Promise<unknown> {
  const res = await fetch(url, { headers: { 'User-Agent': 'trainingsplaner-fixtures', ...headers }, signal: AbortSignal.timeout(20000) })
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url.replace(/\?.*/, '')} ${(await res.text()).slice(0, 200)}`)
  return res.json()
}

const { fixtures, sources } = await loadFixtures(from, to, fetchJson, {
  footballDataToken: process.env.FOOTBALL_DATA_TOKEN || undefined,
  noEspn: process.env.NO_ESPN === '1',
  log: (t) => console.warn(t),
})
const feed: FixtureFeed = { version: 1, fetchedAt: new Date(now).toISOString(), from: new Date(from).toISOString(), to: new Date(to).toISOString(), sources, fixtures }
mkdirSync('public/spiele', { recursive: true })
writeFileSync('public/spiele/woche.json', JSON.stringify(feed))
const count = (key: string) => fixtures.filter((f) => f.comp === key).length
console.log(`${fixtures.length} Spiele von ${feed.from} bis ${feed.to}`)
for (const [key, source] of Object.entries(sources)) console.log(`  ${key}: ${count(key)} (${source})`)
