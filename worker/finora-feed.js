// FINORA data proxy: a tiny Cloudflare Worker (free plan is enough).
// /yf/*  ->  https://query1.finance.yahoo.com/*   (NSE/BSE quotes and candles)
// /mf/*  ->  https://api.mfapi.in/*               (AMFI mutual fund NAVs)
// /snapshot?s=A,B,C -> one call returning the 5-minute chart of up to 40 Yahoo symbols, cached ~25 s and shared by every user.
//   This keeps the free Worker quota (100,000 requests/day) usable by many people at once.
// It only adds CORS headers and caching. It never alters the data.
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,OPTIONS', 'access-control-allow-headers': '*' };
export default {
  async fetch(req, env, ctx) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const u = new URL(req.url);
    if (u.pathname === '/snapshot') return snapshot(req, u, ctx);
    let target, ttl;
    if (u.pathname.startsWith('/yf/')) { target = 'https://query1.finance.yahoo.com/' + u.pathname.slice(4) + u.search; ttl = 15; }
    else if (u.pathname.startsWith('/mf/')) { target = 'https://api.mfapi.in/' + u.pathname.slice(4) + u.search; ttl = 1800; }
    else return new Response('FINORA feed proxy', { headers: CORS });
    const r = await fetch(target, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; FINORA)' }, cf: { cacheTtl: ttl, cacheEverything: true } });
    const h = new Headers(r.headers); Object.entries(CORS).forEach(([k, v]) => h.set(k, v)); h.set('cache-control', 'public, max-age=' + ttl);
    return new Response(r.body, { status: r.status, headers: h });
  },
};

async function snapshot(req, u, ctx) {
  const list = (u.searchParams.get('s') || '').split(',').map((x) => x.trim()).filter(Boolean);
  if (!list.length || list.length > 40 || list.some((x) => !/^[A-Za-z0-9.^=&-]{1,24}$/.test(x))) return new Response('{"error":"bad symbols"}', { status: 400, headers: { ...CORS, 'content-type': 'application/json' } });
  const key = new Request(u.origin + '/snapshot?s=' + list.slice().sort().join(','));
  const cache = caches.default, hit = await cache.match(key);
  if (hit) { const h = new Headers(hit.headers); Object.entries(CORS).forEach(([k, v]) => h.set(k, v)); return new Response(hit.body, { status: 200, headers: h }); }
  const out = {};
  await Promise.all(list.map(async (sym) => {
    try {
      const r = await fetch('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(sym) + '?interval=5m&range=1d&includePrePost=false', { headers: { 'user-agent': 'Mozilla/5.0 (compatible; FINORA)' } });
      if (!r.ok) return; const j = await r.json(); const res = j && j.chart && j.chart.result && j.chart.result[0]; if (res) out[sym] = res;
    } catch (e) { /* leave this symbol out */ }
  }));
  const resp = new Response(JSON.stringify(out), { status: 200, headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'public, max-age=25' } });
  if (Object.keys(out).length) ctx.waitUntil(cache.put(key, resp.clone()));
  return resp;
}
