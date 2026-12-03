// Angel One SmartAPI Integration for FINORA
// Supports SmartStream WebSocket v2 (zero-delay live ticks + 5-level depth),
// batch FULL market quotes, OpenAPI ScripMaster active MCX commodity contracts,
// rate-limited historical candles, and persisted .env credential management.
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const SCRIP_CACHE_PATH = path.join(__dirname, 'scrip_cache.json');
const SCRIP_MASTER_URL = 'https://margincalculator.angelbroking.com/OpenAPI_File/files/OpenAPIScripMaster.json';
const SCRIP_TTL_MS = 12 * 60 * 60 * 1000;

function base32Decode(str) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0, value = 0;
  const output = [];
  for (let i = 0; i < str.length; i++) {
    const val = alphabet.indexOf(str.charAt(i).toUpperCase());
    if (val === -1) continue;
    value = (value << 5) | val;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(output);
}

function getTOTP(secret) {
  if (!secret) return '';
  const key = base32Decode(secret.trim().replace(/\s+/g, ''));
  const time = Math.floor(Date.now() / 1000 / 30);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(time));
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1000000;
  return String(code).padStart(6, '0');
}

// Base NSE & BSE Symbols + fallback MCX tokens (replaced dynamically by active ScripMaster contracts)
const TOKENS = {
  'NIFTY': { ex: 'NSE', token: '99926000', tsym: 'Nifty 50' },
  'BANKNIFTY': { ex: 'NSE', token: '99926009', tsym: 'Nifty Bank' },
  'FINNIFTY': { ex: 'NSE', token: '99926037', tsym: 'Nifty Fin Service' },
  'SENSEX': { ex: 'BSE', token: '99919000', tsym: 'SENSEX' },
  'RELIANCE': { ex: 'NSE', token: '2885' },
  'TCS': { ex: 'NSE', token: '11536' },
  'INFY': { ex: 'NSE', token: '1594' },
  'HDFCBANK': { ex: 'NSE', token: '1333' },
  'ICICIBANK': { ex: 'NSE', token: '4963' },
  'SBIN': { ex: 'NSE', token: '3045' },
  'ITC': { ex: 'NSE', token: '1660' },
  'BHARTIARTL': { ex: 'NSE', token: '10604' },
  'LT': { ex: 'NSE', token: '11483' },
  'AXISBANK': { ex: 'NSE', token: '5900' },
  'KOTAKBANK': { ex: 'NSE', token: '1922' },
  'TATASTEEL': { ex: 'NSE', token: '3499' },
  'MARUTI': { ex: 'NSE', token: '10999' },
  'BAJFINANCE': { ex: 'NSE', token: '317' },
  'ASIANPAINT': { ex: 'NSE', token: '236' },
  'TITAN': { ex: 'NSE', token: '3506' },
  'WIPRO': { ex: 'NSE', token: '3787' },
  'HCLTECH': { ex: 'NSE', token: '7229' },
  'TECHM': { ex: 'NSE', token: '13538' },
  'ULTRACEMCO': { ex: 'NSE', token: '11532' },
  'POWERGRID': { ex: 'NSE', token: '14977' },
  'NTPC': { ex: 'NSE', token: '11630' },
  'ONGC': { ex: 'NSE', token: '2475' },
  'SUNPHARMA': { ex: 'NSE', token: '3351' },
  'JSWSTEEL': { ex: 'NSE', token: '11723' },
  'COALINDIA': { ex: 'NSE', token: '20374' },
  'M&M': { ex: 'NSE', token: '2031' },
  'CIPLA': { ex: 'NSE', token: '694' },
  'DRREDDY': { ex: 'NSE', token: '881' },
  'EICHERMOT': { ex: 'NSE', token: '910' },
  'HEROMOTOCO': { ex: 'NSE', token: '1348' },
  'HINDALCO': { ex: 'NSE', token: '1363' },
  'HINDUNILVR': { ex: 'NSE', token: '1394' },
  'GRASIM': { ex: 'NSE', token: '1232' },
  'ADANIENT': { ex: 'NSE', token: '25' },
  'ADANIPORTS': { ex: 'NSE', token: '15083' },
  'APOLLOHOSP': { ex: 'NSE', token: '157' },
  'DIVISLAB': { ex: 'NSE', token: '10940' },
  'NESTLEIND': { ex: 'NSE', token: '17963' },
  'BPCL': { ex: 'NSE', token: '526' },
  'BRITANNIA': { ex: 'NSE', token: '547' },
  'BAJAJFINSV': { ex: 'NSE', token: '16675' },
  'BAJAJ-AUTO': { ex: 'NSE', token: '16669' },
  'INDUSINDBK': { ex: 'NSE', token: '5258' },
  'NIFTYBEES': { ex: 'NSE', token: '10599' },
  'GOLDBEES': { ex: 'NSE', token: '14428' },
  'BANKBEES': { ex: 'NSE', token: '11915' },
  'ITBEES': { ex: 'NSE', token: '21614' },
  // MCX Commodities (dynamically updated from OpenAPIScripMaster active FUTCOM contracts)
  'GOLD': { ex: 'MCX', token: '495213', tsym: 'GOLD04DEC26FUT', exp: '04DEC2026', lot: 1 },
  'GOLDM': { ex: 'MCX', token: '575011', tsym: 'GOLDM04DEC26FUT', exp: '04DEC2026', lot: 100 },
  'SILVER': { ex: 'MCX', token: '495214', tsym: 'SILVER04DEC26FUT', exp: '04DEC2026', lot: 30 },
  'SILVERM': { ex: 'MCX', token: '564620', tsym: 'SILVERM26FEB27FUT', exp: '26FEB2027', lot: 5 },
  'CRUDEOIL': { ex: 'MCX', token: '576264', tsym: 'CRUDEOIL18DEC26FUT', exp: '18DEC2026', lot: 100 },
  'CRUDEOILM': { ex: 'MCX', token: '576265', tsym: 'CRUDEOILM18DEC26FUT', exp: '18DEC2026', lot: 10 },
  'NATURALGAS': { ex: 'MCX', token: '578249', tsym: 'NATURALGAS28DEC26FUT', exp: '28DEC2026', lot: 1250 },
  'COPPER': { ex: 'MCX', token: '581714', tsym: 'COPPER31DEC26FUT', exp: '31DEC2026', lot: 2500 },
  'ZINC': { ex: 'MCX', token: '581719', tsym: 'ZINC31DEC26FUT', exp: '31DEC2026', lot: 5 },
  'ALUMINIUM': { ex: 'MCX', token: '581712', tsym: 'ALUMINIUM31DEC26FUT', exp: '31DEC2026', lot: 5 },
};

const MCX_NAMES = new Set(['GOLD', 'GOLDM', 'SILVER', 'SILVERM', 'CRUDEOIL', 'CRUDEOILM', 'NATURALGAS', 'COPPER', 'ZINC', 'ALUMINIUM']);

const tokenToSym = new Map();
function rebuildReverseTokenMap() {
  tokenToSym.clear();
  for (const [sym, info] of Object.entries(TOKENS)) {
    tokenToSym.set(`${info.ex}:${info.token}`, sym);
  }
}
rebuildReverseTokenMap();

function parseAngelExpiry(expStr) {
  // e.g. "04DEC2026"
  const m = String(expStr || '').match(/^(\d{2})([A-Z]{3})(\d{4})$/);
  if (!m) return 0;
  const months = { JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5, JUL: 6, AUG: 7, SEP: 8, OCT: 9, NOV: 10, DEC: 11 };
  const mo = months[m[2]];
  if (mo === undefined) return 0;
  // End of trading day in IST (23:59)
  return Date.UTC(+m[3], mo, +m[1], 18, 29, 0);
}

let scripLoadedAt = 0;
let scripLoadPromise = null;

function applyMcxMap(mcxMap) {
  if (!mcxMap || typeof mcxMap !== 'object') return;
  for (const [name, info] of Object.entries(mcxMap)) {
    if (info && info.token) TOKENS[name] = { ex: 'MCX', token: String(info.token), tsym: info.tsym, exp: info.exp, lot: +info.lot || 1 };
  }
  rebuildReverseTokenMap();
}

// Hydrate cached MCX contract tokens immediately from disk on boot
try {
  if (fs.existsSync(SCRIP_CACHE_PATH)) {
    const cached = JSON.parse(fs.readFileSync(SCRIP_CACHE_PATH, 'utf8'));
    if (cached && cached.ts && cached.mcx) {
      scripLoadedAt = cached.ts;
      applyMcxMap(cached.mcx);
    }
  }
} catch (e) {}

async function ensureScripTokens(force = false) {
  const now = Date.now();
  if (!force && scripLoadedAt && now - scripLoadedAt < SCRIP_TTL_MS) return TOKENS;
  if (scripLoadPromise) return scripLoadPromise;

  scripLoadPromise = (async () => {
    try {
      const res = await fetch(SCRIP_MASTER_URL, { signal: AbortSignal.timeout(25000) });
      if (!res.ok) throw new Error('ScripMaster HTTP ' + res.status);
      const arr = await res.json();
      if (!Array.isArray(arr)) throw new Error('Invalid ScripMaster payload');

      const grouped = new Map();
      const todayStart = Date.now() - 8 * 3600 * 1000;
      for (const row of arr) {
        if (row.exch_seg !== 'MCX' || row.instrumenttype !== 'FUTCOM' || !MCX_NAMES.has(row.name)) continue;
        const expTs = parseAngelExpiry(row.expiry);
        if (!expTs || expTs < todayStart) continue;
        if (!grouped.has(row.name)) grouped.set(row.name, []);
        grouped.get(row.name).push({
          token: String(row.token),
          tsym: row.symbol,
          exp: row.expiry,
          lot: parseInt(row.lotsize, 10) || 1,
          expTs,
        });
      }

      const mcxOut = {};
      for (const [name, list] of grouped.entries()) {
        list.sort((a, b) => a.expTs - b.expTs);
        const pick = list[0];
        if (pick) mcxOut[name] = { token: pick.token, tsym: pick.tsym, exp: pick.exp, lot: pick.lot };
      }

      if (Object.keys(mcxOut).length > 0) {
        applyMcxMap(mcxOut);
        scripLoadedAt = Date.now();
        try { fs.writeFileSync(SCRIP_CACHE_PATH, JSON.stringify({ ts: scripLoadedAt, mcx: mcxOut }, null, 2)); } catch (e) {}
        console.log('[Angel One SmartAPI] Synced active MCX futures contracts:', Object.keys(mcxOut).join(', '));
      }
    } catch (err) {
      console.warn('[Angel One SmartAPI] ScripMaster sync skipped:', err.message);
    } finally {
      scripLoadPromise = null;
    }
    return TOKENS;
  })();

  return scripLoadPromise;
}

function getTradingSymbol(sym, info) {
  if (info && info.tsym) return info.tsym;
  if (sym === 'NIFTY') return 'Nifty 50';
  if (sym === 'BANKNIFTY') return 'Nifty Bank';
  if (sym === 'FINNIFTY') return 'Nifty Fin Service';
  if (sym === 'SENSEX') return 'SENSEX';
  if (info && info.ex === 'NSE') return sym + '-EQ';
  return sym;
}

function angelHeaders(env, jwt = null) {
  const h = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'X-UserType': 'USER',
    'X-SourceID': 'WEB',
    'X-ClientLocalIP': '152.58.7.219',
    'X-ClientPublicIP': '152.58.7.219',
    'X-MACAddress': 'fe80::1',
    'X-PrivateKey': env.ANGEL_API_KEY || '',
  };
  if (jwt) h['Authorization'] = 'Bearer ' + jwt;
  return h;
}

let session = {
  jwtToken: null,
  refreshToken: null,
  feedToken: null,
  expiresAt: 0,
  lastErr: '',
};

let loginPromise = null;
async function getValidSession(env = process.env) {
  if (session.jwtToken && Date.now() < session.expiresAt - 5 * 60 * 1000) {
    return session;
  }
  if (!loginPromise) {
    loginPromise = login(env).finally(() => {
      loginPromise = null;
    });
  }
  return loginPromise;
}

async function login(env = process.env) {
  const apiKey = env.ANGEL_API_KEY || '';
  const clientCode = env.ANGEL_CLIENT_CODE || '';
  const mpin = env.ANGEL_MPIN || '';
  const totpSecret = env.ANGEL_TOTP_KEY || '';

  if (!apiKey || !clientCode || !mpin || !totpSecret) {
    session.lastErr = 'Angel One credentials missing in environment.';
    throw new Error(session.lastErr);
  }

  const totp = getTOTP(totpSecret);
  const res = await fetch('https://apiconnect.angelone.in/rest/auth/angelbroking/user/v1/loginByPassword', {
    method: 'POST',
    headers: angelHeaders(env),
    body: JSON.stringify({ clientcode: clientCode, password: mpin, totp }),
  });

  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch (e) {
    session.lastErr = 'Angel One auth failed: ' + text.slice(0, 80);
    throw new Error(session.lastErr);
  }
  if (!json.status || !json.data || !json.data.jwtToken) {
    session.lastErr = json.message || 'Angel One login failed';
    throw new Error(session.lastErr);
  }

  session = {
    jwtToken: json.data.jwtToken,
    refreshToken: json.data.refreshToken,
    feedToken: json.data.feedToken,
    expiresAt: Date.now() + 18 * 60 * 60 * 1000,
    lastErr: '',
  };
  console.log('[Angel One SmartAPI] Session authenticated cleanly for', clientCode);
  return session;
}

// ── Live Quote Store & SmartStream WebSocket v2 (Zero-Delay Binary Feed) ──────────────
const liveQuotes = new Map(); // symbol -> { ok, symbol, exchange, token, tsym, exp, lot, ltp, open, high, low, close, v, chg, chgp, depth, t, source }
const streamSubscribers = new Set(); // active SSE responses
let wsClient = null;
let wsState = 'idle'; // 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'error'
let wsHeartbeat = null;
let wsReconnectTimer = null;
let wsLastTickAt = 0;

const EXCH_CODE_MAP = { 1: 'NSE', 2: 'NFO', 3: 'BSE', 4: 'BFO', 5: 'MCX', 7: 'CDS' };

function broadcastTick(q) {
  if (!streamSubscribers.size) return;
  const payload = `data: ${JSON.stringify({ type: 'tick', quote: q })}\n\n`;
  for (const res of streamSubscribers) {
    try { res.write(payload); } catch (e) { streamSubscribers.delete(res); }
  }
}

function parseBest5(buf, startOffset) {
  const levels = [];
  for (let i = 0; i < 5; i++) {
    const off = startOffset + i * 20;
    if (off + 20 > buf.length) break;
    const qty = Number(buf.readBigInt64LE(off + 2));
    const px = Number(buf.readBigInt64LE(off + 10)) / 100;
    const orders = buf.readInt16LE(off + 18);
    if (px > 0) levels.push({ price: px, quantity: qty, orders });
  }
  return levels;
}

function handleBinaryTick(raw) {
  const buf = Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
  if (buf.length < 123) return;
  const mode = buf.readUInt8(0);
  const exchNum = buf.readUInt8(1);
  const exch = EXCH_CODE_MAP[exchNum];
  if (!exch) return;

  const token = buf.slice(2, 27).toString('utf8').replace(/\0/g, '').trim();
  const sym = tokenToSym.get(`${exch}:${token}`);
  if (!sym) return;

  const exchTs = Number(buf.readBigInt64LE(35)) || Date.now();
  const ltp = Number(buf.readBigInt64LE(43)) / 100;
  if (!(ltp > 0)) return;

  const prev = liveQuotes.get(sym) || {};
  const info = TOKENS[sym] || {};

  let open = prev.open || ltp;
  let high = Math.max(prev.high || ltp, ltp);
  let low = prev.low ? Math.min(prev.low, ltp) : ltp;
  let close = prev.close || ltp;
  let vol = prev.v || 0;
  let depth = prev.depth || null;

  if (mode >= 2 && buf.length >= 123) {
    const o = Number(buf.readBigInt64LE(91)) / 100;
    const h = Number(buf.readBigInt64LE(99)) / 100;
    const l = Number(buf.readBigInt64LE(107)) / 100;
    const c = Number(buf.readBigInt64LE(115)) / 100;
    const v = Number(buf.readBigInt64LE(67));
    if (o > 0) open = o;
    if (h > 0) high = Math.max(h, ltp);
    if (l > 0) low = Math.min(l, ltp);
    if (c > 0) close = c;
    if (v >= 0) vol = v;
  }

  if (mode === 3 && buf.length >= 347) {
    const buy = parseBest5(buf, 147);
    const sell = parseBest5(buf, 247);
    if (buy.length || sell.length) depth = { buy, sell };
  }

  const q = {
    ok: true,
    symbol: sym,
    exchange: exch,
    token,
    tsym: info.tsym || sym,
    exp: info.exp || '',
    lot: info.lot || 1,
    ltp,
    open,
    high,
    low,
    close,
    v: vol,
    depth,
    t: exchTs > 1e12 ? exchTs : Date.now(),
    source: 'angel-ws',
  };

  liveQuotes.set(sym, q);
  wsLastTickAt = Date.now();
  broadcastTick(q);
}

function buildSubscriptionGroups() {
  const groups = new Map(); // exNum -> string[]
  for (const info of Object.values(TOKENS)) {
    const exNum = info.ex === 'NSE' ? 1 : info.ex === 'BSE' ? 3 : info.ex === 'MCX' ? 5 : null;
    if (!exNum || !info.token) continue;
    if (!groups.has(exNum)) groups.set(exNum, []);
    groups.get(exNum).push(String(info.token));
  }
  return [...groups.entries()].map(([exchangeType, tokens]) => ({ exchangeType, tokens }));
}

async function startStream(env = process.env) {
  if (!env.ANGEL_API_KEY || !env.ANGEL_CLIENT_CODE || !env.ANGEL_MPIN || !env.ANGEL_TOTP_KEY) {
    wsState = 'idle';
    return false;
  }
  if (wsClient && (wsState === 'connected' || wsState === 'connecting')) return true;

  await ensureScripTokens();
  wsState = 'connecting';
  try {
    const s = await getValidSession(env);
    const ws = new WebSocket('wss://smartapisocket.angelone.in/smart-stream', {
      headers: {
        'Authorization': s.jwtToken,
        'x-api-key': env.ANGEL_API_KEY,
        'x-client-code': env.ANGEL_CLIENT_CODE,
        'x-feed-token': s.feedToken,
      },
    });
    ws.binaryType = 'arraybuffer';
    wsClient = ws;

    ws.onopen = () => {
      wsState = 'connected';
      const tokenList = buildSubscriptionGroups();
      ws.send(JSON.stringify({
        correlationID: 'finora-live',
        action: 1,
        params: { mode: 3, tokenList },
      }));
      if (wsHeartbeat) clearInterval(wsHeartbeat);
      wsHeartbeat = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          try { ws.send('ping'); } catch (e) {}
        }
      }, 25000);
      console.log(`[Angel One SmartStream] Zero-delay WebSocket live across ${Object.keys(TOKENS).length} NSE/BSE/MCX tokens.`);
    };

    ws.onmessage = (ev) => {
      if (typeof ev.data === 'string') return; // 'pong' or ack
      handleBinaryTick(ev.data);
    };

    const scheduleReconnect = () => {
      if (wsHeartbeat) { clearInterval(wsHeartbeat); wsHeartbeat = null; }
      if (wsClient === ws) wsClient = null;
      if (wsState === 'idle') return;
      wsState = 'reconnecting';
      if (wsReconnectTimer) clearTimeout(wsReconnectTimer);
      wsReconnectTimer = setTimeout(() => startStream(env), 4000);
    };

    ws.onclose = scheduleReconnect;
    ws.onerror = (err) => {
      session.lastErr = err?.message || 'WebSocket error';
      wsState = 'error';
      try { ws.close(); } catch (e) {}
    };
    return true;
  } catch (err) {
    wsState = 'error';
    session.lastErr = err.message;
    if (wsReconnectTimer) clearTimeout(wsReconnectTimer);
    wsReconnectTimer = setTimeout(() => startStream(env), 8000);
    return false;
  }
}

function stopStream() {
  wsState = 'idle';
  if (wsHeartbeat) { clearInterval(wsHeartbeat); wsHeartbeat = null; }
  if (wsReconnectTimer) { clearTimeout(wsReconnectTimer); wsReconnectTimer = null; }
  if (wsClient) {
    try { wsClient.close(); } catch (e) {}
    wsClient = null;
  }
}

function subscribeStreamClient(res, env = process.env) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  streamSubscribers.add(res);
  // Send immediate snapshot of all cached live quotes + stream health
  const snapshot = {};
  for (const [sym, q] of liveQuotes.entries()) snapshot[sym] = q;
  res.write(`data: ${JSON.stringify({ type: 'snapshot', wsState, quotes: snapshot })}\n\n`);

  if (wsState === 'idle' || wsState === 'error') {
    startStream(env);
  }
  const keepAlive = setInterval(() => {
    try { res.write(': keepalive\n\n'); } catch (e) { clearInterval(keepAlive); }
  }, 15000);

  res.on('close', () => {
    clearInterval(keepAlive);
    streamSubscribers.delete(res);
  });
}

// ── Batch Full Market Quotes (/market/v1/quote/) ───────────────────────────────────────
let batchCacheAt = 0;
let batchPromise = null;

async function getBatchQuotes(symbols = null, env = process.env) {
  await ensureScripTokens();
  const targetList = Array.isArray(symbols) && symbols.length
    ? symbols.map((s) => String(s).toUpperCase().replace(/\.NS$/, '')).filter((s) => TOKENS[s])
    : Object.keys(TOKENS);

  const now = Date.now();
  // Return memory snapshot directly if fresh (<1.2s) or WebSocket actively delivered ticks within 1.5s
  if ((!symbols || !symbols.length) && liveQuotes.size >= targetList.length * 0.7 && (now - batchCacheAt < 1200 || now - wsLastTickAt < 1500)) {
    const out = {};
    for (const s of targetList) if (liveQuotes.has(s)) out[s] = liveQuotes.get(s);
    return { ok: true, source: wsState === 'connected' ? 'angel-ws' : 'angel-quote', wsState, count: Object.keys(out).length, quotes: out };
  }

  if (batchPromise) return batchPromise;

  batchPromise = (async () => {
    try {
      const s = await getValidSession(env);
      let jwt = s.jwtToken;

      // Chunk max 50 total tokens across exchanges per Angel API rule
      const chunks = [];
      let curExMap = {};
      let curCount = 0;
      for (const sym of targetList) {
        const info = TOKENS[sym];
        if (!curExMap[info.ex]) curExMap[info.ex] = [];
        curExMap[info.ex].push(String(info.token));
        curCount++;
        if (curCount >= 48) {
          chunks.push(curExMap);
          curExMap = {};
          curCount = 0;
        }
      }
      if (curCount > 0) chunks.push(curExMap);

      for (let i = 0; i < chunks.length; i++) {
        if (i > 0) await new Promise((r) => setTimeout(r, 380));
        const body = JSON.stringify({ mode: 'FULL', exchangeTokens: chunks[i] });
        let res = await fetch('https://apiconnect.angelone.in/rest/secure/angelbroking/market/v1/quote/', {
          method: 'POST',
          headers: angelHeaders(env, jwt),
          body,
        });
        if (res.status === 401 || res.status === 403) {
          session.jwtToken = null;
          jwt = (await getValidSession(env)).jwtToken;
          res = await fetch('https://apiconnect.angelone.in/rest/secure/angelbroking/market/v1/quote/', {
            method: 'POST',
            headers: angelHeaders(env, jwt),
            body,
          });
        }
        const json = await res.json().catch(() => null);
        if (json && json.status && json.data && Array.isArray(json.data.fetched)) {
          for (const row of json.data.fetched) {
            const sym = tokenToSym.get(`${row.exchange}:${row.symbolToken}`);
            if (!sym || !(row.ltp > 0)) continue;
            const info = TOKENS[sym] || {};
            const q = {
              ok: true,
              symbol: sym,
              exchange: row.exchange,
              token: row.symbolToken,
              tsym: row.tradingSymbol || info.tsym || sym,
              exp: info.exp || '',
              lot: info.lot || 1,
              ltp: +row.ltp,
              open: +row.open || +row.ltp,
              high: +row.high || +row.ltp,
              low: +row.low || +row.ltp,
              close: +row.close || +row.ltp,
              v: +row.tradeVolume || 0,
              depth: row.depth || liveQuotes.get(sym)?.depth || null,
              t: Date.now(),
              source: 'angel-quote',
            };
            liveQuotes.set(sym, q);
          }
        }
      }
      batchCacheAt = Date.now();
      if (wsState === 'idle') startStream(env);
    } finally {
      batchPromise = null;
    }

    const out = {};
    for (const s of targetList) if (liveQuotes.has(s)) out[s] = liveQuotes.get(s);
    return { ok: true, source: wsState === 'connected' ? 'angel-ws' : 'angel-quote', wsState, count: Object.keys(out).length, quotes: out };
  })();

  return batchPromise;
}

// ── Rate-Limited Historical Candle Queue ──────────────────────────────────────────────
const INTERVAL_MAP = {
  '1m': 'ONE_MINUTE',
  '3m': 'THREE_MINUTE',
  '5m': 'FIVE_MINUTE',
  '10m': 'TEN_MINUTE',
  '15m': 'FIFTEEN_MINUTE',
  '30m': 'THIRTY_MINUTE',
  '1h': 'ONE_HOUR',
  '60m': 'ONE_HOUR',
  '1D': 'ONE_DAY',
  'D': 'ONE_DAY',
};

const candleCache = new Map();
let candleQueueChain = Promise.resolve();
let lastCandleReqAt = 0;

function runQueued(fn) {
  const next = candleQueueChain.then(async () => {
    const elapsed = Date.now() - lastCandleReqAt;
    if (elapsed < 400) await new Promise((r) => setTimeout(r, 400 - elapsed));
    lastCandleReqAt = Date.now();
    return fn();
  });
  candleQueueChain = next.catch(() => {});
  return next;
}

function formatAngelDate(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

async function getCandles(symbol, interval, days = 5, env = process.env) {
  await ensureScripTokens();
  const upper = (symbol || '').toUpperCase().replace(/\.NS$/, '');
  const info = TOKENS[upper];
  if (!info) throw new Error(`Symbol ${symbol} not mapped in Angel One token dictionary.`);

  const angelInterval = INTERVAL_MAP[interval] || 'FIVE_MINUTE';
  const cacheKey = `${upper}:${angelInterval}:${days}`;
  const cached = candleCache.get(cacheKey);
  const now = Date.now();
  const ttl = (angelInterval === 'ONE_MINUTE' || angelInterval === 'THREE_MINUTE' || angelInterval === 'FIVE_MINUTE') ? 4500 : 20000;

  if (cached && now - cached.timestamp < ttl) {
    return {
      ok: true,
      symbol: upper,
      exchange: info.ex,
      token: info.token,
      tsym: info.tsym || upper,
      exp: info.exp || '',
      interval: angelInterval,
      candles: cached.candles,
      cached: true,
    };
  }

  return runQueued(async () => {
    const cachedAgain = candleCache.get(cacheKey);
    if (cachedAgain && Date.now() - cachedAgain.timestamp < ttl) {
      return { ok: true, symbol: upper, exchange: info.ex, token: info.token, interval: angelInterval, candles: cachedAgain.candles, cached: true };
    }

    let jwt = (await getValidSession(env)).jwtToken;
    const toDate = new Date();
    const fromDate = new Date();
    fromDate.setDate(toDate.getDate() - Math.max(1, parseInt(days, 10) || 5));
    fromDate.setHours(9, 0, 0, 0);

    const body = JSON.stringify({
      exchange: info.ex,
      symboltoken: info.token,
      interval: angelInterval,
      fromdate: formatAngelDate(fromDate),
      todate: formatAngelDate(toDate),
    });

    const executeRequest = (token) => fetch('https://apiconnect.angelone.in/rest/secure/angelbroking/historical/v1/getCandleData', {
      method: 'POST',
      headers: angelHeaders(env, token),
      body,
    });

    let res = await executeRequest(jwt);
    if (res.status === 401 || res.status === 403) {
      session.jwtToken = null;
      jwt = (await getValidSession(env)).jwtToken;
      res = await executeRequest(jwt);
    }

    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch (e) {
      if (cached && cached.candles?.length) {
        return { ok: true, symbol: upper, exchange: info.ex, token: info.token, interval: angelInterval, candles: cached.candles, stale: true };
      }
      throw new Error(`Angel One API notice (${res.status}): ${text.slice(0, 80)}`);
    }

    if (!json.status || !Array.isArray(json.data)) {
      if (cached && cached.candles?.length) {
        return { ok: true, symbol: upper, exchange: info.ex, token: info.token, interval: angelInterval, candles: cached.candles, stale: true };
      }
      throw new Error(json.message || 'Failed to fetch candlestick data from Angel One');
    }

    const candles = json.data.map((c) => ({
      t: new Date(c[0]).getTime(),
      o: +c[1],
      h: +c[2],
      l: +c[3],
      c: +c[4],
      v: +(c[5] || 0),
    }));

    candleCache.set(cacheKey, { timestamp: Date.now(), candles });
    return {
      ok: true,
      symbol: upper,
      exchange: info.ex,
      token: info.token,
      tsym: info.tsym || upper,
      exp: info.exp || '',
      interval: angelInterval,
      candles,
    };
  });
}

async function getLtp(symbol, env = process.env) {
  await ensureScripTokens();
  const upper = (symbol || '').toUpperCase().replace(/\.NS$/, '');
  const info = TOKENS[upper];
  if (!info) throw new Error(`Symbol ${symbol} not in Angel One token dictionary.`);

  const live = liveQuotes.get(upper);
  const now = Date.now();
  if (live && (wsState === 'connected' || now - live.t < 800)) {
    return live;
  }

  // Prefer batch quote (handles NSE, BSE, and MCX uniformly with depth)
  const batch = await getBatchQuotes([upper], env);
  if (batch.quotes && batch.quotes[upper]) return batch.quotes[upper];

  let jwt = (await getValidSession(env)).jwtToken;
  const doReq = (token) => fetch('https://apiconnect.angelone.in/rest/secure/angelbroking/order/v1/getLtpData', {
    method: 'POST',
    headers: angelHeaders(env, token),
    body: JSON.stringify({
      exchange: info.ex,
      tradingsymbol: getTradingSymbol(upper, info),
      symboltoken: info.token,
    }),
  });

  let res = await doReq(jwt);
  if (res.status === 401 || res.status === 403) {
    session.jwtToken = null;
    jwt = (await getValidSession(env)).jwtToken;
    res = await doReq(jwt);
  }
  const json = await res.json();
  if (!json.status || !json.data) throw new Error(json.message || 'LTP lookup failed');

  const result = {
    ok: true,
    symbol: upper,
    exchange: info.ex,
    token: info.token,
    tsym: info.tsym || upper,
    exp: info.exp || '',
    lot: info.lot || 1,
    ltp: +json.data.ltp,
    open: +json.data.open,
    high: +json.data.high,
    low: +json.data.low,
    close: +json.data.close,
    t: Date.now(),
    source: 'angel-ltp',
  };
  liveQuotes.set(upper, result);
  return result;
}

// ── Persist & Apply Angel One Credentials in .env ─────────────────────────────────────
function upsertEnvFile(updates) {
  const envPath = path.resolve(__dirname, '../.env');
  let content = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
  const lines = content.split(/\r?\n/);
  const keys = Object.keys(updates);
  const seen = new Set();
  const nextLines = lines.map((line) => {
    const m = line.match(/^\s*([\w.-]+)\s*=/);
    if (m && Object.prototype.hasOwnProperty.call(updates, m[1])) {
      seen.add(m[1]);
      return `${m[1]}=${updates[m[1]]}`;
    }
    return line;
  });
  for (const k of keys) {
    if (!seen.has(k)) nextLines.push(`${k}=${updates[k]}`);
    process.env[k] = updates[k];
  }
  fs.writeFileSync(envPath, nextLines.join('\n').replace(/\n+$/, '\n'), 'utf8');
}

async function saveConfig({ apiKey, clientCode, mpin, totpKey }, env = process.env) {
  const updates = {};
  if (apiKey && String(apiKey).trim()) updates.ANGEL_API_KEY = String(apiKey).trim();
  if (clientCode && String(clientCode).trim()) updates.ANGEL_CLIENT_CODE = String(clientCode).trim().toUpperCase();
  if (mpin && String(mpin).trim()) updates.ANGEL_MPIN = String(mpin).trim();
  if (totpKey && String(totpKey).trim()) updates.ANGEL_TOTP_KEY = String(totpKey).trim().replace(/\s+/g, '');

  if (Object.keys(updates).length) upsertEnvFile(updates);

  session = { jwtToken: null, refreshToken: null, feedToken: null, expiresAt: 0, lastErr: '' };
  stopStream();
  await ensureScripTokens(true);
  await getValidSession(env);
  await startStream(env);
  await getBatchQuotes(null, env).catch(() => {});

  return getStatus(env);
}

function getStatus(env = process.env) {
  const mcxContracts = {};
  for (const sym of MCX_NAMES) {
    if (TOKENS[sym]) {
      mcxContracts[sym] = {
        token: TOKENS[sym].token,
        tsym: TOKENS[sym].tsym,
        exp: TOKENS[sym].exp || '',
        lot: TOKENS[sym].lot || 1,
        ltp: liveQuotes.get(sym)?.ltp || 0,
      };
    }
  }
  const hasCreds = !!(env.ANGEL_API_KEY && env.ANGEL_CLIENT_CODE && env.ANGEL_MPIN && env.ANGEL_TOTP_KEY);
  return {
    ok: true,
    active: hasCreds,
    authenticated: !!(session.jwtToken && Date.now() < session.expiresAt),
    wsState,
    wsLastTickAt,
    broker: 'Angel One SmartAPI',
    clientCode: env.ANGEL_CLIENT_CODE || '',
    apiKeyMasked: env.ANGEL_API_KEY ? env.ANGEL_API_KEY.slice(0, 3) + '****' : '',
    symbolsSupported: Object.keys(TOKENS).length,
    liveQuoteCount: liveQuotes.size,
    lastError: session.lastErr || '',
    mcxContracts,
  };
}

module.exports = {
  login,
  getCandles,
  getLtp,
  getBatchQuotes,
  subscribeStreamClient,
  startStream,
  stopStream,
  saveConfig,
  getStatus,
  ensureScripTokens,
  TOKENS,
  getTOTP,
};
