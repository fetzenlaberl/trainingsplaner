const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36'
for (const u of process.argv.slice(2)) {
  console.log('=== ' + u)
  const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'de-AT' } })
  const h = await r.text()
  console.log(r.status, h.length)
  const hrefs = [...new Set([...h.matchAll(/href="([^"]+)"/g)].map((m) => m[1]))].filter((x) => !/\.(png|jpg|css|js|svg|ico)/.test(x))
  console.log('HREFS', hrefs.slice(0, 120).join(' | '))
  for (const m of h.matchAll(/SG\.container\.appPreloads\['([^']+)'\]\s*=\s*(\[[\s\S]*?\]);\s*(?:SG|<\/script>)/g)) {
    try {
      const d = JSON.parse(m[2])
      const first = d[0]
      console.log('PRELOAD', m[1], Array.isArray(d) ? d.length : '', first && typeof first === 'object' ? Object.keys(first).slice(0, 40).join(',') : String(first).slice(0, 80))
      console.log('   ', JSON.stringify(first).slice(0, 1500))
    } catch (e) { console.log('PRELOAD-ERR', m[1], m[2].slice(0, 200)) }
  }
}
