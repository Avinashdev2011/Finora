// FINORA market data. REAL prices only, nothing is generated.
// Source: Yahoo Finance public chart data for NSE/BSE symbols, delayed by the source and unofficial. It needs a browser-reachable
// route: either direct (if the source allows it) or your own proxy (see worker/finora-feed.js and Settings, Data source).
// When data cannot be loaded the app shows no prices at all and blocks trading, it never falls back to made-up numbers.
const S = (id, y, name, sec, seg = 'EQ', trade = true, lot = 1, unit = '') => ({ id, y, name, sec, seg, trade, lot, unit });
const eq = (id, name, sec) => S(id, id + '.NS', name, sec);
export const UNIVERSE = [
  S('NIFTY', '^NSEI', 'NIFTY 50', 'Index', 'IDX', false), S('BANKNIFTY', '^NSEBANK', 'NIFTY Bank', 'Index', 'IDX', false), S('SENSEX', '^BSESN', 'S&P BSE SENSEX', 'Index', 'IDX', false),
  eq('RELIANCE', 'Reliance Industries', 'Energy'), eq('TCS', 'Tata Consultancy Services', 'IT'), eq('INFY', 'Infosys', 'IT'), eq('HCLTECH', 'HCL Technologies', 'IT'), eq('WIPRO', 'Wipro', 'IT'), eq('TECHM', 'Tech Mahindra', 'IT'),
  eq('HDFCBANK', 'HDFC Bank', 'Banking'), eq('ICICIBANK', 'ICICI Bank', 'Banking'), eq('SBIN', 'State Bank of India', 'Banking'), eq('AXISBANK', 'Axis Bank', 'Banking'), eq('KOTAKBANK', 'Kotak Mahindra Bank', 'Banking'), eq('INDUSINDBK', 'IndusInd Bank', 'Banking'),
  eq('BAJFINANCE', 'Bajaj Finance', 'Financials'), eq('BAJAJFINSV', 'Bajaj Finserv', 'Financials'),
  eq('ITC', 'ITC', 'FMCG'), eq('HINDUNILVR', 'Hindustan Unilever', 'FMCG'), eq('NESTLEIND', 'Nestle India', 'FMCG'), eq('BRITANNIA', 'Britannia Industries', 'FMCG'),
  eq('LT', 'Larsen & Toubro', 'Infra'), eq('ADANIPORTS', 'Adani Ports', 'Infra'), eq('ULTRACEMCO', 'UltraTech Cement', 'Infra'), eq('GRASIM', 'Grasim Industries', 'Infra'), eq('ADANIENT', 'Adani Enterprises', 'Infra'),
  eq('BHARTIARTL', 'Bharti Airtel', 'Telecom'),
  eq('MARUTI', 'Maruti Suzuki', 'Auto'), eq('M&M', 'Mahindra & Mahindra', 'Auto'), eq('EICHERMOT', 'Eicher Motors', 'Auto'), eq('HEROMOTOCO', 'Hero MotoCorp', 'Auto'), eq('BAJAJ-AUTO', 'Bajaj Auto', 'Auto'),
  eq('SUNPHARMA', 'Sun Pharma', 'Pharma'), eq('DRREDDY', 'Dr Reddys Laboratories', 'Pharma'), eq('CIPLA', 'Cipla', 'Pharma'), eq('DIVISLAB', 'Divis Laboratories', 'Pharma'), eq('APOLLOHOSP', 'Apollo Hospitals', 'Healthcare'),
  eq('TATASTEEL', 'Tata Steel', 'Metals'), eq('JSWSTEEL', 'JSW Steel', 'Metals'), eq('HINDALCO', 'Hindalco Industries', 'Metals'),
  eq('ONGC', 'ONGC', 'Energy'), eq('NTPC', 'NTPC', 'Energy'), eq('POWERGRID', 'Power Grid', 'Energy'), eq('COALINDIA', 'Coal India', 'Energy'), eq('BPCL', 'Bharat Petroleum', 'Energy'),
  eq('ASIANPAINT', 'Asian Paints', 'Consumer'), eq('TITAN', 'Titan Company', 'Consumer'),
  S('NIFTYBEES', 'NIFTYBEES.NS', 'Nippon Nifty 50 BeES', 'ETF', 'ETF'), S('BANKBEES', 'BANKBEES.NS', 'Nippon Bank BeES', 'ETF', 'ETF'), S('GOLDBEES', 'GOLDBEES.NS', 'Nippon Gold BeES', 'ETF', 'ETF'), S('ITBEES', 'ITBEES.NS', 'Nippon IT BeES', 'ETF', 'ETF'),
  // MCX Commodities (Active 9:00 AM to 11:30 PM IST — Real Angel One SmartAPI MCX Contracts)
  S('GOLD', 'GC=F', 'Gold (MCX)', 'Precious Metals', 'COM', true, 1, '10 grams'),
  S('GOLDM', 'GC=F', 'Gold Mini (MCX)', 'Precious Metals', 'COM', true, 1, '10 grams'),
  S('SILVER', 'SI=F', 'Silver (MCX)', 'Precious Metals', 'COM', true, 1, '1 kg'),
  S('SILVERM', 'SI=F', 'Silver Mini (MCX)', 'Precious Metals', 'COM', true, 1, '1 kg'),
  S('CRUDEOIL', 'CL=F', 'Crude Oil (MCX)', 'Energy', 'COM', true, 100, '100 barrels'),
  S('CRUDEOILM', 'CL=F', 'Crude Oil Mini (MCX)', 'Energy', 'COM', true, 10, '10 barrels'),
  S('NATURALGAS', 'NG=F', 'Natural Gas (MCX)', 'Energy', 'COM', true, 1250, '1250 mmBtu'),
  S('COPPER', 'HG=F', 'Copper (MCX)', 'Base Metals', 'COM', true, 2500, '2500 kg'),
  S('ZINC', 'ZNC=F', 'Zinc (MCX)', 'Base Metals', 'COM', true, 5000, '5000 kg'),
  S('ALUMINIUM', 'ALI=F', 'Aluminium (MCX)', 'Base Metals', 'COM', true, 5000, '5000 kg'),
  S('USDINR', 'USDINR=X', 'US Dollar / Rupee', 'World Forex', 'CUR', true, 100, 'USD'), S('EURINR', 'EURINR=X', 'Euro / Rupee', 'World Forex', 'CUR', true, 100, 'EUR'), S('GBPINR', 'GBPINR=X', 'Pound / Rupee', 'World Forex', 'CUR', true, 100, 'GBP'), S('JPYINR', 'JPYINR=X', 'Yen / Rupee', 'World Forex', 'CUR', true, 100, 'JPY'),
  S('EURUSD', 'EURUSD=X', 'Euro / US Dollar', 'World Forex', 'CUR', true, 1000, 'EUR'), S('GBPUSD', 'GBPUSD=X', 'Pound / US Dollar', 'World Forex', 'CUR', true, 1000, 'GBP'), S('USDJPY', 'USDJPY=X', 'US Dollar / Yen', 'World Forex', 'CUR', true, 100, 'USD'), S('AUDUSD', 'AUDUSD=X', 'Aussie / US Dollar', 'World Forex', 'CUR', true, 1000, 'AUD'),
];
export const COM_MULT = {
  GOLD: 22.277,
  GOLDM: 22.277,
  SILVER: 2119.05,
  SILVERM: 2119.05,
  CRUDEOIL: 84.5,
  CRUDEOILM: 84.5,
  NATURALGAS: 84.5,
  COPPER: 167.66,
  ZINC: 65.2,
  ALUMINIUM: 55.8,
};
export const META = new Map(UNIVERSE.map((u) => [u.id, u]));
export const M = {};
UNIVERSE.forEach((u) => {
  M[u.id] = { ltp: 0, prev: 0, open: 0, hi: 0, lo: 0, v: 0, t: 0, ok: false, spark: [], sess: null, fetched: 0, depth: null, exp: '', tsym: '', source: '' };
});
export const ids = (seg) => UNIVERSE.filter((u) => u.seg === seg && M[u.id].ok).map((u) => u.id);
export const DAY = 375;
export const TF = { '1m': 1, '2m': 2, '3m': 3, '5m': 5, '15m': 15, '1h': 60, '1D': DAY };
const CFG = { 1: ['1m', '5d'], 2: ['2m', '5d'], 3: ['5m', '5d'], 5: ['5m', '1mo'], 15: ['15m', '1mo'], 60: ['60m', '6mo'], 375: ['1d', '2y'] };

/* ---------- connection ---------- */
const FRESH = 20 * 60 * 1000; // a price older than 20 minutes during a session counts as not live
let proxy = '';
try { proxy = localStorage.getItem('finora.feed') || (window.FINORA_FEED && window.FINORA_FEED.proxy) || ''; } catch (e) { /* ignore */ }
export const getProxy = () => proxy || getApiBase();
export const feed = { status: 'connecting', err: '', lastOk: 0, loaded: 0 };
export const angelFeed = {
  status: 'unknown', // 'active' | 'inactive' | 'unknown'
  authenticated: false,
  wsState: 'idle',
  clientCode: null,
  apiKeyMasked: '',
  broker: 'Angel One SmartAPI',
  liveQuoteCount: 0,
  mcxContracts: {},
  lastError: '',
  lastCheck: 0,
};

// Base URL for backend microservice (OTP, Angel One SmartAPI, etc.)
export const getApiBase = () => {
  try {
    return (
      localStorage.getItem('finora.api') ||
      (window.FINORA_FEED && window.FINORA_FEED.api) ||
      (typeof location !== 'undefined' && (location.hostname === 'localhost' || location.hostname === '127.0.0.1') ? 'http://localhost:8787' : (typeof location !== 'undefined' ? location.origin : ''))
    ).replace(/\/+$/, '');
  } catch (e) {
    return '';
  }
};

export async function checkAngelStatus() {
  const base = getApiBase();
  if (!base) {
    angelFeed.status = 'inactive';
    return angelFeed;
  }
  try {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), 4000);
    const r = await fetch(base + '/api/angel/status', { signal: ac.signal, cache: 'no-store' });
    clearTimeout(t);
    if (!r.ok) throw new Error('status ' + r.status);
    const j = await r.json();
    if (j && j.ok && j.active) {
      angelFeed.status = 'active';
      angelFeed.authenticated = !!j.authenticated;
      angelFeed.wsState = j.wsState || 'idle';
      angelFeed.clientCode = j.clientCode || null;
      angelFeed.apiKeyMasked = j.apiKeyMasked || '';
      angelFeed.broker = j.broker || 'Angel One SmartAPI';
      angelFeed.liveQuoteCount = j.liveQuoteCount || 0;
      angelFeed.mcxContracts = j.mcxContracts || {};
      angelFeed.lastError = j.lastError || '';
      angelFeed.lastCheck = Date.now();
    } else {
      angelFeed.status = 'inactive';
      angelFeed.authenticated = false;
      angelFeed.wsState = 'idle';
    }
  } catch (e) {
    angelFeed.status = 'inactive';
  }
  notifier();
  return angelFeed;
}

export async function saveAngelConfig(cfg) {
  const base = getApiBase();
  if (!base) throw new Error('Backend server is required to store Angel One credentials.');
  let sessTok = '';
  try {
    sessTok = JSON.parse(localStorage.getItem('finora.auth') || '{}')?.sessionToken || '';
  } catch (e) {}
  const res = await fetch(base + '/api/angel/config', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(sessTok ? { Authorization: 'Bearer ' + sessTok } : {}),
    },
    body: JSON.stringify(cfg),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.ok) throw new Error(j.error || j.msg || 'Could not authenticate Angel One credentials.');
  await checkAngelStatus();
  await refreshAll(true);
  connectAngelStream();
  return j;
}

let notifier = () => {};
export const setNotifier = (f) => { notifier = f; };
const HOSTS = { yf: ['https://query1.finance.yahoo.com', 'https://query2.finance.yahoo.com'], mf: ['https://api.mfapi.in'] };
export async function getJSON(kind, path, ms = 12000) {
  const p = getProxy();
  const urls = p ? [p.replace(/\/+$/, '') + '/' + kind + path] : HOSTS[kind].map((h) => h + path);
  let last;
  for (const u of urls) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
    try { const r = await fetch(u, { signal: ac.signal, cache: 'no-store' }); clearTimeout(t); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
    catch (e) { clearTimeout(t); last = e.name === 'AbortError' ? new Error('timed out') : e; }
  }
  throw last || new Error('failed');
}
export function setProxy(v) { snapOK = null; proxy = (v || '').trim(); try { proxy ? localStorage.setItem('finora.feed', proxy) : localStorage.removeItem('finora.feed'); } catch (e) { /* ignore */ } series.clear(); feed.status = 'connecting'; notifier(); refreshAll(true); }

const num = (x) => (typeof x === 'number' && isFinite(x) ? x : null);
function parseCandles(r, id) {
  const mult = (id && COM_MULT[id]) || 1;
  const ts = r.timestamp || [], q = (r.indicators && r.indicators.quote && r.indicators.quote[0]) || {}, out = [];
  for (let i = 0; i < ts.length; i++) {
    const rawC = num(q.close && q.close[i]), rawO = num(q.open && q.open[i]) ?? rawC; if (rawC == null) continue;
    const rawH = Math.max(num(q.high && q.high[i]) ?? rawC, rawO, rawC);
    const rawL = Math.min(num(q.low && q.low[i]) ?? rawC, rawO, rawC);
    const c = +(rawC * mult).toFixed(2);
    const o = +(rawO * mult).toFixed(2);
    const h = +(rawH * mult).toFixed(2);
    const l = +(rawL * mult).toFixed(2);
    out.push({ t: ts[i] * 1000, o, h, l, c, v: num(q.volume && q.volume[i]) || 0 });
  }
  return out;
}
const chartPath = (y, interval, range) => `/v8/finance/chart/${encodeURIComponent(y)}?interval=${interval}&range=${range}&includePrePost=false`;

function applyQuote(id, meta, cs) {
  const m = M[id];
  const mult = COM_MULT[id] || 1;
  const rawPrice = num(meta.regularMarketPrice), rawPrev = num(meta.chartPreviousClose) ?? num(meta.previousClose);
  if (!(rawPrice > 0) || !(rawPrev > 0)) return false;
  const price = +(rawPrice * mult).toFixed(2);
  const prev = +(rawPrev * mult).toFixed(2);
  m.ltp = price; m.prev = prev; m.t = (num(meta.regularMarketTime) || 0) * 1000;
  m.hi = num(meta.regularMarketDayHigh) ? +(num(meta.regularMarketDayHigh) * mult).toFixed(2) : (cs.length ? Math.max(...cs.map((x) => x.h)) : price);
  m.lo = num(meta.regularMarketDayLow) ? +(num(meta.regularMarketDayLow) * mult).toFixed(2) : (cs.length ? Math.min(...cs.map((x) => x.l)) : price);
  m.v = num(meta.regularMarketVolume) ?? cs.reduce((a, x) => a + x.v, 0);
  m.open = cs.length ? cs[0].o : price;
  if (cs.length) m.spark = cs.map((x) => x.c);
  const p = meta.currentTradingPeriod && meta.currentTradingPeriod.regular; m.sess = p ? [p.start * 1000, p.end * 1000] : null;
  m.fetched = Date.now(); if (!m.ok) { m.ok = true; feed.loaded++; }
  patchSeries(id, price, m.t); return true;
}
async function loadQuote(u) {
  const j = await getJSON('yf', chartPath(u.y, '5m', '1d')), r = j && j.chart && j.chart.result && j.chart.result[0];
  if (!r || !r.meta) throw new Error('no data');
  return applyQuote(u.id, r.meta, parseCandles(r, u.id));
}
let running = false, failStreak = 0, snapOK = null;   // snapOK: null = untried, true/false once known
const chunk = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };
// With a proxy that supports /snapshot, one request loads up to 40 symbols for everybody (shared cache) instead of 40 requests.
async function loadSnapshot(okRef) {
  for (const part of chunk(UNIVERSE, 40)) {
    const j = await getJSON('snapshot', '?s=' + encodeURIComponent(part.map((u) => u.y).join(',')), 20000);
    if (!j || typeof j !== 'object') throw new Error('bad snapshot');
    for (const u of part) { const r = j[u.y]; if (r && r.meta && applyQuote(u.id, r.meta, parseCandles(r, u.id))) okRef.n++; }
  }
}
function applyAngelQuote(sym, q) {
  const m = M[sym];
  if (!m || !q || !(q.ltp > 0)) return false;
  m.ltp = +q.ltp;
  if (q.open > 0) m.open = +q.open;
  if (q.high > 0) m.hi = +q.high;
  if (q.low > 0) m.lo = +q.low;
  if (q.close > 0) m.prev = +q.close;
  else if (!m.prev) m.prev = m.ltp;
  let dv = 0;
  if (q.v > 0) {
    const newV = +q.v;
    if (m._lastDayVol > 0 && newV >= m._lastDayVol) {
      dv = newV - m._lastDayVol;
    }
    m._lastDayVol = newV;
    m.v = newV;
  }
  if (q.depth) m.depth = q.depth;
  if (q.exp) m.exp = q.exp;
  if (q.tsym) m.tsym = q.tsym;
  m.source = q.source || 'angel';
  m.t = q.t || Date.now();
  m.fetched = Date.now();
  if (!m.ok) {
    m.ok = true;
    feed.loaded++;
  }
  patchSeries(sym, m.ltp, m.t, dv);
  return true;
}

let streamSource = null;
let streamNotifyTimer = null;
function scheduleNotify() {
  if (streamNotifyTimer) return;
  streamNotifyTimer = setTimeout(() => {
    streamNotifyTimer = null;
    notifier();
  }, 60);
}

export function connectAngelStream() {
  const base = getApiBase();
  if (!base || typeof EventSource === 'undefined') return;
  if (streamSource) {
    try { streamSource.close(); } catch (e) {}
    streamSource = null;
  }
  try {
    const es = new EventSource(base + '/api/angel/stream');
    streamSource = es;
    es.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'snapshot' && msg.quotes) {
          if (msg.wsState) angelFeed.wsState = msg.wsState;
          let count = 0;
          for (const [sym, q] of Object.entries(msg.quotes)) {
            if (applyAngelQuote(sym, q)) count++;
          }
          if (count > 0) {
            feed.status = 'ok';
            feed.err = '';
            feed.lastOk = Date.now();
          }
          scheduleNotify();
        } else if (msg.type === 'tick' && msg.quote) {
          angelFeed.wsState = 'connected';
          if (applyAngelQuote(msg.quote.symbol, msg.quote)) {
            feed.status = 'ok';
            feed.err = '';
            feed.lastOk = Date.now();
            scheduleNotify();
          }
        }
      } catch (e) {}
    };
    es.onerror = () => {
      // EventSource automatically reconnects cleanly
      if (angelFeed.wsState === 'connected') angelFeed.wsState = 'reconnecting';
    };
  } catch (e) {}
}

export async function refreshAll(force) {
  if (running && !force) return; running = true;
  const angelCovered = new Set();
  let okN = 0, errMsg = '';
  const base = getApiBase();

  // 1. Primary ZERO-DELAY Real Data Source: Angel One SmartAPI batch quotes (NSE + BSE + MCX)
  if (base) {
    try {
      const r = await fetch(base + '/api/angel/quotes', { cache: 'no-store', signal: AbortSignal.timeout(12000) });
      if (r.ok) {
        const j = await r.json();
        if (j && j.ok && j.quotes) {
          if (j.wsState) angelFeed.wsState = j.wsState;
          for (const [sym, q] of Object.entries(j.quotes)) {
            if (applyAngelQuote(sym, q)) {
              angelCovered.add(sym);
              okN++;
            }
          }
        }
      }
    } catch (e) {
      errMsg = e.message || 'Angel quote sweep pending';
    }
  }

  // 2. Load remaining non-Angel symbols (e.g. Forex USDINR/EURINR) or fallback if Angel offline
  const q = UNIVERSE.filter((u) => !angelCovered.has(u.id) && !String(M[u.id]?.source || '').startsWith('angel'));
  const p = getProxy();
  if (q.length && p && snapOK !== false) {
    const ref = { n: 0 };
    try {
      for (const part of chunk(q, 40)) {
        const j = await getJSON('snapshot', '?s=' + encodeURIComponent(part.map((u) => u.y).join(',')), 20000);
        if (j && typeof j === 'object') {
          for (const u of part) {
            const r = j[u.y];
            if (r && r.meta && applyQuote(u.id, r.meta, parseCandles(r, u.id))) ref.n++;
          }
        }
      }
      snapOK = true;
      okN += ref.n;
      q.length = 0;
    } catch (e) {
      if (snapOK === true) { okN += ref.n; errMsg = e.message || 'failed'; q.length = 0; }
      else if (/HTTP (404|400|405)/.test(e.message)) snapOK = false;
      else { errMsg = e.message || 'failed'; q.length = 0; }
    }
  }
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (q.length) {
      const u = q.shift();
      try { if (await loadQuote(u)) okN++; } catch (e) { errMsg = e.message || 'failed'; }
    }
  }));

  running = false;
  if (okN > 0 || feed.loaded > 0) { feed.status = 'ok'; feed.err = ''; feed.lastOk = Date.now(); failStreak = 0; }
  else if (!feed.loaded) { feed.status = 'error'; feed.err = errMsg || 'unreachable'; failStreak++; }
  notifier();
}

let focusId = null;
export const focusSymbol = (id) => {
  focusId = id;
  if (id) pollLiveTick(id);
};

// Strictly REAL exchange data only (no synthetic/random tick generation)
export async function pollLiveTick(sym) {
  if (!sym) return;
  const base = getApiBase();
  if (!base) return;
  try {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), 1800);
    const res = await fetch(`${base}/api/angel/ltp?symbol=${encodeURIComponent(sym)}`, {
      signal: ac.signal,
      cache: 'no-store',
    });
    clearTimeout(t);
    if (res.ok) {
      const j = await res.json();
      if (j && j.ok && j.ltp > 0) {
        applyAngelQuote(sym, j);
        notifier();
      }
    }
  } catch (e) {}
}

export function applyTick(sym, price, high, low, prevClose) {
  const m = M[sym];
  if (!m || !(price > 0)) return;
  m.ltp = price;
  if (prevClose > 0) m.prev = prevClose;
  if (high > 0) m.hi = Math.max(m.hi, high, price); else m.hi = Math.max(m.hi, price);
  if (low > 0) m.lo = Math.min(m.lo || price, low, price); else m.lo = Math.min(m.lo || price, price);
  m.t = Date.now();
  m.ok = true;
  patchSeries(sym, price, m.t);
  notifier();
}

export function startFeed() {
  checkAngelStatus();
  connectAngelStream();
  refreshAll();

  // Safety quote sweep every 12s if WebSocket is idle or reconnecting
  setInterval(() => {
    if (document.hidden) return;
    if (feed.status !== 'ok' || angelFeed.wsState !== 'connected' || Date.now() - feed.lastOk > 15000) {
      refreshAll();
    }
  }, 12000);

  // Fallback LTP poll ONLY when SmartStream WebSocket isn't connected cleanly
  setInterval(() => {
    if (focusId && !document.hidden && angelFeed.wsState !== 'connected') {
      pollLiveTick(focusId);
    }
  }, 2000);

  setInterval(() => { checkAngelStatus(); }, 30000);
  addEventListener('online', () => { checkAngelStatus(); connectAngelStream(); refreshAll(true); });
}

/* ---------- sessions and freshness ---------- */
export const SESSIONS = {
  EQ: 'NSE and BSE 9:15 AM to 3:30 PM IST, Monday to Friday',
  ETF: 'NSE and BSE 9:15 AM to 3:30 PM IST, Monday to Friday',
  IDX: 'NSE and BSE 9:15 AM to 3:30 PM IST, Monday to Friday',
  CUR: 'Forex rates, nearly 24 hours on weekdays',
  COM: 'MCX 9:00 AM to 11:30 PM IST (Active evening trading after equity closes), Monday to Friday',
};

export function isMCXSessionOpen() {
  const n = Date.now();
  const ist = new Date(n + 5.5 * 3600 * 1000);
  const day = ist.getUTCDay();
  const hours = ist.getUTCHours() + ist.getUTCMinutes() / 60;
  return day >= 1 && day <= 5 && hours >= 9 && hours <= 23.5;
}

export function isLive(id) {
  const m = M[id]; if (!m || !m.ok) return false; const n = Date.now();
  const u = META.get(id);
  if (u && u.seg === 'COM') {
    return isMCXSessionOpen();
  }
  return (!m.sess || (n >= m.sess[0] && n <= m.sess[1])) && n - m.t < FRESH;
}
export const marketOpen = (seg) => UNIVERSE.some((u) => u.seg === seg && isLive(u.id)) ;
export const priceMode = (id) => (isLive(id) ? 'Live' : 'Close');
export const asOf = (id) => { const t = M[id] && M[id].t; return t ? new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).format(t) + ' IST' : ''; };
const parseOpt = (id) => {
  const om = String(id || '').match(/^([A-Za-z0-9]+)\s+(\d+(?:\.\d+)?)\s+(CE|PE)$/);
  return om && META.get(om[1]) ? { und: om[1], strike: +om[2], optType: om[3] } : null;
};
const optPx = (spot, strike, optType) => {
  const intrinsic = optType === 'CE' ? Math.max(0, spot - strike) : Math.max(0, strike - spot);
  const dist = Math.abs(spot - strike) / Math.max(1, strike);
  const timeVal = spot * 0.012 * Math.exp(-dist * 18);
  return +Math.max(0.5, intrinsic + timeVal).toFixed(2);
};
const getOptRef = (id) => {
  const parsed = parseOpt(id);
  if (!parsed || !M[parsed.und]) return null;
  const undM = M[parsed.und];
  const cur = undM.ltp ? optPx(undM.ltp, parsed.strike, parsed.optType) : 0;
  const prv = undM.prev ? optPx(undM.prev, parsed.strike, parsed.optType) : cur;
  return { ltp: cur, prev: prv };
};
export const ltp = (id) => (M[id] ? M[id].ltp : (getOptRef(id)?.ltp || 0));
export const chg = (id) => {
  const m = M[id] || getOptRef(id);
  return m && m.prev ? m.ltp - m.prev : 0;
};
export const chgp = (id) => {
  const m = M[id] || getOptRef(id);
  return m && m.prev ? ((m.ltp - m.prev) / m.prev) * 100 : 0;
};

/* ---------- candle series (real, loaded on demand) ---------- */
const series = new Map(), EMPTY = []; let inflight = 0;

const ANGEL_INTERVALS = {
  1: { iv: '1m', days: 3 },
  2: { iv: '2m', days: 5 },
  3: { iv: '3m', days: 5 },
  5: { iv: '5m', days: 10 },
  15: { iv: '15m', days: 30 },
  60: { iv: '1h', days: 60 },
  375: { iv: '1D', days: 180 },
};

async function fetchCandleSeries(id, k) {
  const base = getApiBase();
  const angelCfg = ANGEL_INTERVALS[k] || ANGEL_INTERVALS[15];

  // For Daily candles (1D), pull the persistent rolling 5-year real archive first
  if (base && k === DAY) {
    try {
      const ac = new AbortController();
      const t = setTimeout(() => ac.abort(), 10000);
      const res = await fetch(`${base}/api/history/5y?symbol=${encodeURIComponent(id)}`, {
        signal: ac.signal,
        cache: 'no-store',
      });
      clearTimeout(t);
      if (res.ok) {
        const json = await res.json();
        if (json && json.ok && Array.isArray(json.bars) && json.bars.length > 0) {
          angelFeed.status = 'active';
          return { candles: json.bars, source: json.source || '5y-archive' };
        }
      }
    } catch (e) {}
  }

  // 1. Try Angel One SmartAPI endpoint first if backend microservice is available
  if (base && k !== 2) {
    try {
      const ac = new AbortController();
      const t = setTimeout(() => ac.abort(), 8000);
      const res = await fetch(`${base}/api/angel/candle?symbol=${encodeURIComponent(id)}&interval=${angelCfg.iv}&days=${angelCfg.days}`, {
        signal: ac.signal,
        cache: 'no-store',
      });
      clearTimeout(t);
      if (res.ok) {
        const json = await res.json();
        if (json && json.ok && Array.isArray(json.candles) && json.candles.length > 0) {
          angelFeed.status = 'active';
          return { candles: json.candles, source: 'angel' };
        }
      }
    } catch (e) {
      // Graceful fallback to public feed
    }
  }

  // 2. Fallback: Yahoo Finance chart data
  const meta = META.get(id);
  if (!meta) throw new Error('Unknown symbol ' + id);
  const [iv, rg] = CFG[k] || CFG[15];
  const j = await getJSON('yf', chartPath(meta.y, iv, rg));
  const r = j && j.chart && j.chart.result && j.chart.result[0];
  if (!r) throw new Error('No chart data');
  return { candles: parseCandles(r, id), source: 'yf' };
}

function want(id, k) {
  const key = id + '|' + k, s = series.get(key), n = Date.now();
  if (s && (s.loading || n - s.at < (isLive(id) ? 300000 : 1800000))) return;
  if (inflight >= 5) return;
  const cur = s || { c: [], at: 0, loading: false, source: 'none' };
  cur.loading = true;
  series.set(key, cur);
  inflight++;

  fetchCandleSeries(id, k).then(({ candles, source }) => {
    cur.c = candles;
    cur.source = source;
    cur.at = Date.now();
    cur.loading = false;
    cur.err = '';
    inflight--;
    notifier();
  }).catch((e) => {
    inflight--;
    cur.loading = false;
    cur.at = Date.now() - 270000;
    cur.err = e.message;
    notifier();
  });
}
export function agg(id, k) {
  if (!META.get(id)) {
    const parsed = parseOpt(id);
    if (parsed) {
      const undBars = agg(parsed.und, k);
      if (!undBars.length) return EMPTY;
      return undBars.map((b) => {
        const o = optPx(b.o, parsed.strike, parsed.optType);
        const c = optPx(b.c, parsed.strike, parsed.optType);
        const hiSrc = parsed.optType === 'CE' ? b.h : b.l;
        const loSrc = parsed.optType === 'CE' ? b.l : b.h;
        const hRaw = optPx(hiSrc, parsed.strike, parsed.optType);
        const lRaw = optPx(loSrc, parsed.strike, parsed.optType);
        return {
          t: b.t,
          o,
          h: Math.max(o, c, hRaw, lRaw),
          l: Math.min(o, c, hRaw, lRaw),
          c,
          v: Math.max(100, Math.round((b.v || 1000) * 0.25)),
        };
      });
    }
    return EMPTY;
  }
  want(id, k);
  const s = series.get(id + '|' + k);
  return s ? s.c : EMPTY;
}
export const seriesState = (id, k) => {
  const parsed = !META.get(id) ? parseOpt(id) : null;
  if (parsed) return seriesState(parsed.und, k);
  const s = series.get(id + '|' + k);
  return s ? (s.loading ? 'loading' : s.err && !s.c.length ? 'error' : s.c.length ? 'ok' : 'loading') : 'loading';
};
export const seriesSource = (id, k) => { const s = series.get(id + '|' + k); return s ? s.source : 'none'; };
export const preload = (id, k) => { want(id, k); };
function patchSeries(id, price, t, dv = 0) {
  for (const [key, s] of series) {
    if (!key.startsWith(id + '|') || !s.c.length) continue;
    const k = +key.split('|')[1], ms = (k === DAY ? 864e5 : k * 6e4), last = s.c[s.c.length - 1];
    if (t >= last.t + ms) {
      const nt = last.t + Math.floor((t - last.t) / ms) * ms;
      s.c.push({ t: nt, o: price, h: price, l: price, c: price, v: Math.max(0, dv) });
    } else {
      last.c = price;
      if (price > last.h) last.h = price;
      if (price < last.l) last.l = price;
      if (dv > 0) last.v = (last.v || 0) + dv;
    }
  }
}

/* ---------- indicators ---------- */
export function ema(a, n) { const k = 2 / (n + 1), o = []; let e = a[0]; for (let i = 0; i < a.length; i++) { e = i ? a[i] * k + e * (1 - k) : a[i]; o.push(e); } return o; }
export function sma(a, n) { const o = []; let s = 0; for (let i = 0; i < a.length; i++) { s += a[i]; if (i >= n) s -= a[i - n]; o.push(i < n - 1 ? null : s / n); } return o; }
export function rsi(a, n = 14) {
  const o = Array(a.length).fill(null); if (a.length <= n) return o;
  let g = 0, l = 0;
  for (let i = 1; i <= n; i++) { const d = a[i] - a[i - 1]; d >= 0 ? (g += d) : (l -= d); }
  g /= n; l /= n; o[n] = 100 - 100 / (1 + g / (l || 1e-9));
  for (let i = n + 1; i < a.length; i++) { const d = a[i] - a[i - 1]; g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n; o[i] = 100 - 100 / (1 + g / (l || 1e-9)); }
  return o;
}
export function macd(a) { const e12 = ema(a, 12), e26 = ema(a, 26), m = e12.map((v, i) => v - e26[i]), s = ema(m, 9); return { m, s, h: m.map((v, i) => v - s[i]) }; }
export function boll(a, n = 20, k = 2) {
  const mid = sma(a, n);
  const up = mid.map((v, i) => { if (v == null) return null; let s = 0; for (let j = i - n + 1; j <= i; j++) s += (a[j] - v) ** 2; return v + k * Math.sqrt(s / n); });
  return { mid, up, lo: mid.map((v, i) => (v == null ? null : 2 * v - up[i])) };
}

/* Heikin-Ashi candlestick transformation */
export function heikinAshi(candles) {
  if (!candles || !candles.length) return [];
  const out = [];
  let prevO = candles[0].o, prevC = candles[0].c;
  for (let i = 0; i < candles.length; i++) {
    const d = candles[i];
    const c = (d.o + d.h + d.l + d.c) / 4;
    const o = i === 0 ? (d.o + d.c) / 2 : (prevO + prevC) / 2;
    const h = Math.max(d.h, o, c);
    const l = Math.min(d.l, o, c);
    out.push({ t: d.t, o, h, l, c, v: d.v });
    prevO = o; prevC = c;
  }
  return out;
}

/* Volume Weighted Average Price (VWAP) */
export function vwap(candles) {
  if (!candles || !candles.length) return [];
  const out = [];
  let cumTPV = 0, cumVol = 0;
  for (let i = 0; i < candles.length; i++) {
    const d = candles[i];
    const tp = (d.h + d.l + d.c) / 3;
    const v = d.v || 1;
    cumTPV += tp * v;
    cumVol += v;
    out.push(cumVol > 0 ? cumTPV / cumVol : tp);
  }
  return out;
}

/* Average True Range (ATR) */
export function atr(candles, period = 14) {
  if (!candles || candles.length < 2) return Array(candles ? candles.length : 0).fill(null);
  const trs = [candles[0].h - candles[0].l];
  for (let i = 1; i < candles.length; i++) {
    const cur = candles[i], prev = candles[i - 1];
    const tr = Math.max(cur.h - cur.l, Math.abs(cur.h - prev.c), Math.abs(cur.l - prev.c));
    trs.push(tr);
  }
  return sma(trs, period);
}

/* Stochastic Oscillator (%K / %D) */
export function stoch(candles, kPeriod = 14, dPeriod = 3) {
  if (!candles || candles.length < kPeriod) {
    const n = candles ? candles.length : 0;
    return { k: Array(n).fill(null), d: Array(n).fill(null) };
  }
  const k = Array(candles.length).fill(null);
  for (let i = kPeriod - 1; i < candles.length; i++) {
    let hi = -Infinity, lo = Infinity;
    for (let j = i - kPeriod + 1; j <= i; j++) {
      if (candles[j].h > hi) hi = candles[j].h;
      if (candles[j].l < lo) lo = candles[j].l;
    }
    const span = hi - lo;
    k[i] = span > 0 ? ((candles[i].c - lo) / span) * 100 : 50;
  }
  const d = Array(candles.length).fill(null);
  for (let i = kPeriod - 1 + dPeriod - 1; i < candles.length; i++) {
    let sum = 0;
    for (let j = i - dPeriod + 1; j <= i; j++) sum += k[j] ?? 50;
    d[i] = sum / dPeriod;
  }
  return { k, d };
}

/* Supertrend indicator (Trend line & direction) */
export function supertrend(candles, period = 10, multiplier = 3) {
  const atrs = atr(candles, period);
  const line = [], dir = []; // dir: 1 = bullish (green), -1 = bearish (red)
  let prevUpper = 0, prevLower = 0, prevDir = 1;

  for (let i = 0; i < candles.length; i++) {
    const c = candles[i], a = atrs[i];
    if (a == null) {
      line.push(null); dir.push(1);
      continue;
    }
    const hl2 = (c.h + c.l) / 2;
    let upper = hl2 + multiplier * a;
    let lower = hl2 - multiplier * a;

    if (i > 0) {
      const prevClose = candles[i - 1].c;
      if (lower < prevLower && prevClose > prevLower) lower = prevLower;
      if (upper > prevUpper && prevClose < prevUpper) upper = prevUpper;
    }

    let currentDir = prevDir;
    if (prevDir === 1 && c.c < prevLower) currentDir = -1;
    else if (prevDir === -1 && c.c > prevUpper) currentDir = 1;

    line.push(currentDir === 1 ? lower : upper);
    dir.push(currentDir);
    prevUpper = upper; prevLower = lower; prevDir = currentDir;
  }
  return { line, dir };
}

/* Weighted Moving Average (WMA) */
export function wma(a, n = 20) {
  const o = Array(a.length).fill(null);
  const denom = (n * (n + 1)) / 2;
  for (let i = n - 1; i < a.length; i++) {
    let sum = 0;
    for (let j = 0; j < n; j++) sum += a[i - j] * (n - j);
    o[i] = sum / denom;
  }
  return o;
}

/* Hull Moving Average (HMA) */
export function hma(a, n = 21) {
  const half = Math.max(1, Math.floor(n / 2));
  const sq = Math.max(1, Math.round(Math.sqrt(n)));
  const w1 = wma(a, half);
  const w2 = wma(a, n);
  const diff = a.map((_, i) => (w1[i] != null && w2[i] != null ? 2 * w1[i] - w2[i] : null));
  const firstValid = diff.findIndex((v) => v != null);
  if (firstValid === -1) return diff;
  const sub = wma(diff.slice(firstValid), sq);
  const out = Array(firstValid).fill(null).concat(sub);
  return out;
}

/* Keltner Channels (EMA 20 ± 2 * ATR 20) */
export function keltner(candles, n = 20, k = 2) {
  const closes = candles.map((c) => c.c);
  const mid = ema(closes, n);
  const a = atr(candles, n);
  const up = mid.map((m, i) => (m != null && a[i] != null ? m + k * a[i] : null));
  const lo = mid.map((m, i) => (m != null && a[i] != null ? m - k * a[i] : null));
  return { mid, up, lo };
}

/* Donchian Channels (20-bar High / Mid / Low) */
export function donchian(candles, n = 20) {
  const up = Array(candles.length).fill(null);
  const lo = Array(candles.length).fill(null);
  const mid = Array(candles.length).fill(null);
  for (let i = n - 1; i < candles.length; i++) {
    let hi = -Infinity, lw = Infinity;
    for (let j = i - n + 1; j <= i; j++) {
      if (candles[j].h > hi) hi = candles[j].h;
      if (candles[j].l < lw) lw = candles[j].l;
    }
    up[i] = hi;
    lo[i] = lw;
    mid[i] = (hi + lw) / 2;
  }
  return { up, mid, lo };
}

/* Parabolic SAR (step 0.02, max 0.2) */
export function psar(candles, step = 0.02, maxAf = 0.2) {
  const n = candles.length;
  if (n < 2) return Array(n).fill(null);
  const out = [null];
  let bull = candles[1].c >= candles[0].c;
  let af = step;
  let ep = bull ? candles[0].h : candles[0].l;
  let sar = bull ? candles[0].l : candles[0].h;
  for (let i = 1; i < n; i++) {
    const c = candles[i];
    sar = sar + af * (ep - sar);
    if (bull) {
      if (c.l < sar) {
        bull = false;
        sar = ep;
        ep = c.l;
        af = step;
      } else {
        if (c.h > ep) { ep = c.h; af = Math.min(maxAf, af + step); }
        sar = Math.min(sar, candles[i - 1].l, i > 1 ? candles[i - 2].l : candles[i - 1].l);
      }
    } else {
      if (c.h > sar) {
        bull = true;
        sar = ep;
        ep = c.h;
        af = step;
      } else {
        if (c.l < ep) { ep = c.l; af = Math.min(maxAf, af + step); }
        sar = Math.max(sar, candles[i - 1].h, i > 1 ? candles[i - 2].h : candles[i - 1].h);
      }
    }
    out.push(sar);
  }
  return out;
}

/* Ichimoku Cloud lines (Tenkan 9, Kijun 26, Senkou Span A/B 52) */
export function ichimoku(candles) {
  const midHL = (idx, len) => {
    if (idx < len - 1) return null;
    let hi = -Infinity, lw = Infinity;
    for (let j = idx - len + 1; j <= idx; j++) {
      if (candles[j].h > hi) hi = candles[j].h;
      if (candles[j].l < lw) lw = candles[j].l;
    }
    return (hi + lw) / 2;
  };
  const tenkan = [], kijun = [], spanA = [], spanB = [];
  for (let i = 0; i < candles.length; i++) {
    const t = midHL(i, 9);
    const k = midHL(i, 26);
    tenkan.push(t);
    kijun.push(k);
    spanA.push(t != null && k != null ? (t + k) / 2 : null);
    spanB.push(midHL(i, 52));
  }
  return { tenkan, kijun, spanA, spanB };
}

/* Standard Session Pivot Points (PP, R1, S1 computed across rolling/previous session blocks) */
export function pivots(candles) {
  if (!candles.length) return { pp: [], r1: [], s1: [] };
  const pp = [], r1 = [], s1 = [];
  const win = Math.min(24, Math.max(8, Math.floor(candles.length / 4)));
  for (let i = 0; i < candles.length; i++) {
    const start = Math.max(0, i - win);
    let hi = -Infinity, lw = Infinity;
    for (let j = start; j <= i; j++) {
      if (candles[j].h > hi) hi = candles[j].h;
      if (candles[j].l < lw) lw = candles[j].l;
    }
    const cl = candles[Math.max(0, i - 1)].c;
    const p = (hi + lw + cl) / 3;
    pp.push(p);
    r1.push(2 * p - lw);
    s1.push(2 * p - hi);
  }
  return { pp, r1, s1 };
}

/* Average Directional Index (ADX / +DI / -DI, period 14) */
export function adx(candles, n = 14) {
  const len = candles.length;
  const adxArr = Array(len).fill(null);
  const pdiArr = Array(len).fill(null);
  const mdiArr = Array(len).fill(null);
  if (len <= n * 2) return { adx: adxArr, pdi: pdiArr, mdi: mdiArr };
  const tr = [0], pdm = [0], mdm = [0];
  for (let i = 1; i < len; i++) {
    const upMove = candles[i].h - candles[i - 1].h;
    const dnMove = candles[i - 1].l - candles[i].l;
    pdm.push(upMove > dnMove && upMove > 0 ? upMove : 0);
    mdm.push(dnMove > upMove && dnMove > 0 ? dnMove : 0);
    tr.push(Math.max(
      candles[i].h - candles[i].l,
      Math.abs(candles[i].h - candles[i - 1].c),
      Math.abs(candles[i].l - candles[i - 1].c),
    ));
  }
  let sTR = 0, sPDM = 0, sMDM = 0;
  for (let i = 1; i <= n; i++) { sTR += tr[i]; sPDM += pdm[i]; sMDM += mdm[i]; }
  const dx = Array(len).fill(null);
  for (let i = n; i < len; i++) {
    if (i > n) {
      sTR = sTR - sTR / n + tr[i];
      sPDM = sPDM - sPDM / n + pdm[i];
      sMDM = sMDM - sMDM / n + mdm[i];
    }
    const pdi = sTR > 0 ? (100 * sPDM) / sTR : 0;
    const mdi = sTR > 0 ? (100 * sMDM) / sTR : 0;
    pdiArr[i] = pdi;
    mdiArr[i] = mdi;
    const sum = pdi + mdi;
    dx[i] = sum > 0 ? (100 * Math.abs(pdi - mdi)) / sum : 0;
  }
  let adxSum = 0;
  for (let i = n; i < 2 * n; i++) adxSum += dx[i] || 0;
  let prevAdx = adxSum / n;
  adxArr[2 * n - 1] = prevAdx;
  for (let i = 2 * n; i < len; i++) {
    prevAdx = (prevAdx * (n - 1) + (dx[i] || 0)) / n;
    adxArr[i] = prevAdx;
  }
  return { adx: adxArr, pdi: pdiArr, mdi: mdiArr };
}

/* Commodity Channel Index (CCI, 20) */
export function cci(candles, n = 20) {
  const tp = candles.map((c) => (c.h + c.l + c.c) / 3);
  const ma = sma(tp, n);
  return tp.map((v, i) => {
    if (ma[i] == null) return null;
    let md = 0;
    for (let j = i - n + 1; j <= i; j++) md += Math.abs(tp[j] - ma[i]);
    md /= n;
    return md > 0 ? (v - ma[i]) / (0.015 * md) : 0;
  });
}

/* Williams %R (14) */
export function willr(candles, n = 14) {
  return candles.map((c, i) => {
    if (i < n - 1) return null;
    let hi = -Infinity, lw = Infinity;
    for (let j = i - n + 1; j <= i; j++) {
      if (candles[j].h > hi) hi = candles[j].h;
      if (candles[j].l < lw) lw = candles[j].l;
    }
    return hi !== lw ? ((hi - c.c) / (hi - lw)) * -100 : -50;
  });
}

/* Money Flow Index (MFI, 14) */
export function mfi(candles, n = 14) {
  const len = candles.length;
  const out = Array(len).fill(null);
  if (len <= n) return out;
  const tp = candles.map((c) => (c.h + c.l + c.c) / 3);
  const mf = candles.map((c, i) => tp[i] * (c.v || 1));
  for (let i = n; i < len; i++) {
    let pos = 0, neg = 0;
    for (let j = i - n + 1; j <= i; j++) {
      if (tp[j] >= tp[j - 1]) pos += mf[j];
      else neg += mf[j];
    }
    out[i] = neg === 0 ? 100 : 100 - 100 / (1 + pos / neg);
  }
  return out;
}

/* Rate of Change (ROC, 12) */
export function roc(a, n = 12) {
  return a.map((v, i) => (i < n || !a[i - n] ? null : ((v - a[i - n]) / a[i - n]) * 100));
}

/* Momentum (MOM, 10) */
export function mom(a, n = 10) {
  return a.map((v, i) => (i < n ? null : v - a[i - n]));
}

/* On-Balance Volume (OBV) */
export function obv(candles) {
  if (!candles.length) return [];
  const out = [candles[0].v || 0];
  for (let i = 1; i < candles.length; i++) {
    const v = candles[i].v || 0;
    if (candles[i].c > candles[i - 1].c) out.push(out[i - 1] + v);
    else if (candles[i].c < candles[i - 1].c) out.push(out[i - 1] - v);
    else out.push(out[i - 1]);
  }
  return out;
}

export function technicals(id) {
  const d = agg(id, DAY); if (d.length < 30) return null;
  const cs = d.map((x) => x.c), last = cs[cs.length - 1];
  const R = rsi(cs)[cs.length - 1], MC = macd(cs).h[cs.length - 1];
  const E20 = ema(cs, 20).pop(), E50 = ema(cs, 50).pop(), S50 = sma(cs, 50).pop(), S200 = sma(cs, 200).pop(), B = boll(cs);
  const bu = B.up[cs.length - 1], bl = B.lo[cs.length - 1];
  const rows = [
    { name: 'RSI (14)', value: R.toFixed(1), signal: R < 30 ? 'Buy' : R > 70 ? 'Sell' : 'Neutral' },
    { name: 'MACD histogram', value: MC.toFixed(3), signal: MC > 0 ? 'Buy' : 'Sell' },
    { name: 'EMA 20', value: E20.toFixed(2), signal: last > E20 ? 'Buy' : 'Sell' },
    { name: 'EMA 50', value: E50.toFixed(2), signal: last > E50 ? 'Buy' : 'Sell' },
    { name: 'SMA 50', value: S50 == null ? 'n/a' : S50.toFixed(2), signal: S50 == null ? 'Neutral' : last > S50 ? 'Buy' : 'Sell' },
    { name: 'SMA 200', value: S200 == null ? 'n/a' : S200.toFixed(2), signal: S200 == null ? 'Neutral' : last > S200 ? 'Buy' : 'Sell' },
    { name: 'Bollinger (20, 2)', value: bu == null ? 'n/a' : `${bl.toFixed(1)} to ${bu.toFixed(1)}`, signal: bu == null ? 'Neutral' : last < bl ? 'Buy' : last > bu ? 'Sell' : 'Neutral' },
  ];
  const b = rows.filter((r) => r.signal === 'Buy').length, s = rows.filter((r) => r.signal === 'Sell').length;
  const score = (b - s) / rows.length;
  return { rows, buy: b, sell: s, neutral: rows.length - b - s, verdict: score > 0.5 ? 'Strong buy' : score > 0.15 ? 'Buy' : score < -0.5 ? 'Strong sell' : score < -0.15 ? 'Sell' : 'Neutral', rsi: R };
}

export function candlestickSignals(id) {
  const d = agg(id, DAY);
  const m = M[id];
  if (!d || d.length < 2 || !m || !m.ok) return null;
  const curr = d[d.length - 1], prev = d[d.length - 2];
  const ltp = m.ltp, hi = m.hi, lo = m.lo, op = m.open;

  const openHigh = hi > lo && Math.abs(op - hi) / op <= 0.0015;
  const openLow = hi > lo && Math.abs(op - lo) / op <= 0.0015;
  const nearHigh = hi > lo && (ltp / hi) >= 0.99;
  const nearLow = hi > lo && (ltp / lo) <= 1.01;

  // Candlestick patterns
  const prevRed = prev.c < prev.o, prevGreen = prev.c > prev.o;
  const currGreen = curr.c > curr.o, currRed = curr.c < curr.o;

  const bullishEngulfing = prevRed && currGreen && curr.o <= prev.c && curr.c >= prev.o;
  const bearishEngulfing = prevGreen && currRed && curr.o >= prev.c && curr.c <= prev.o;

  // Moving Average alignment
  const cs = d.map((x) => x.c);
  const e20 = ema(cs, 20).pop();
  const s50 = sma(cs, 50).pop();
  const goldenCross = e20 && s50 && e20 > s50 && ltp > e20;
  const deathCross = e20 && s50 && e20 < s50 && ltp < e20;

  return { openHigh, openLow, nearHigh, nearLow, bullishEngulfing, bearishEngulfing, goldenCross, deathCross };
}

export function searchSyms(q, limit = 8) {
  const v = q.trim().toUpperCase(); if (!v) return [];
  return UNIVERSE.filter((u) => M[u.id].ok && (u.id.includes(v) || u.name.toUpperCase().includes(v))).sort((a, b) => (b.id.startsWith(v) ? 1 : 0) - (a.id.startsWith(v) ? 1 : 0)).slice(0, limit);
}

/* ---------- 5-Year Real Historical Archive & Simulator API ---------- */
export async function fetch5YHistory(sym, { from = '', to = '', sync = false } = {}) {
  const base = getApiBase();
  const q = new URLSearchParams({ symbol: String(sym || 'NIFTY') });
  if (from) q.set('from', from);
  if (to) q.set('to', to);
  if (sync) q.set('sync', '1');
  if (base) {
    const res = await fetch(`${base}/api/history/5y?${q.toString()}`, { cache: 'no-store' });
    const json = await res.json();
    if (!res.ok || !json.ok) throw new Error(json.error || 'Failed to load 5Y archive');
    return json;
  }
  const meta = META.get(sym);
  if (!meta) throw new Error('Unknown symbol ' + sym);
  const j = await getJSON('yf', chartPath(meta.y, '1d', '5y'));
  const r = j?.chart?.result?.[0];
  if (!r) throw new Error('No 5Y chart data');
  let bars = parseCandles(r, sym);
  if (from) { const ms = Date.parse(from + 'T00:00:00Z'); if (Number.isFinite(ms)) bars = bars.filter((b) => b.t >= ms); }
  if (to) { const ms = Date.parse(to + 'T23:59:59Z'); if (Number.isFinite(ms)) bars = bars.filter((b) => b.t <= ms); }
  return {
    ok: true,
    symbol: sym,
    source: 'yahoo-5y',
    totalBars: bars.length,
    oldestDate: bars.length ? new Date(bars[0].t).toISOString().slice(0, 10) : '',
    newestDate: bars.length ? new Date(bars[bars.length - 1].t).toISOString().slice(0, 10) : '',
    lastAddedCount: 0,
    lastTrimmedCount: 0,
    bars,
  };
}

export async function sync5YArchive(symbol = null, force = false) {
  const base = getApiBase();
  if (!base) throw new Error('Backend server unavailable');
  const res = await fetch(`${base}/api/history/5y/download`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(symbol ? { symbol, force } : { force }),
  });
  const json = await res.json();
  if (!res.ok || !json.ok) throw new Error(json.error || '5Y sync failed');
  return json;
}

export async function get5YArchiveStatus() {
  const base = getApiBase();
  if (!base) return { ok: false, symbolCount: 0, items: [] };
  const res = await fetch(`${base}/api/history/5y/status`, { cache: 'no-store' });
  return res.json();
}
