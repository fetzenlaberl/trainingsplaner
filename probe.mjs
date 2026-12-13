const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36'
const get = async (u) => { const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'de-AT' } }); return [r.status, await r.text()] }
const preloads = (h) => [...h.matchAll(/SG\.container\.appPreloads\['([^']+)'\]\s*=\s*(\[[\s\S]*?\]);\s*(?:SG|<\/script>)/g)].flatMap((m) => { try { return [[m[1], JSON.parse(m[2])]] } catch { return [] } })
const [rs, robots] = await get('https://www.oefb.at/robots.txt'); console.log('ROBOTS', rs); console.log(robots.slice(0, 2500))
const [s, h] = await get('https://www.oefb.at/bewerbe/Bewerb/231761?2-Klasse-Weinviertel')
console.log('BEWERB', s, h.length)
for (const [k, d] of preloads(h)) {
  const f = d[0]
  if (!f || typeof f !== 'object' || 'ref' in f || 'partner' in f) continue
  console.log('PRELOAD', k, Object.keys(f).join(','))
  console.log('   ', JSON.stringify(f).slice(0, 2500))
}
const cat = preloads((await get('https://www.oefb.at/bewerbe/'))[1]).find(([, d]) => d[0]?.kategorie)
if (cat) for (const c of cat[1]) console.log('KAT', c.kategorie, c.bewerbe.length, c.bewerbe.slice(0, 3).map((b) => b.name).join(' / '))
