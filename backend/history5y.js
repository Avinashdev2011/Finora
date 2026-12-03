// Persistent 5-Year Real Historical OHLCV Engine + Daily Rolling Window Manager
// Downloads real 5-year daily candles from Angel One SmartAPI (ONE_DAY) & Yahoo Finance (5y),
// stores per-symbol JSON archives in backend/data_5y/, and runs daily rolling updates that
// append new trading days and delete the exact same count of oldest bars from the start.
'use strict';

const fs = require('fs');
const path = require('path');
const angel = require('./angel.js');

const DATA_DIR = path.join(__dirname, 'data_5y');
const INDEX_CACHE_STALE_MS = 12 * 3600 * 1000; // Re-sync daily if >12h old

const YF_MAP = {
  NIFTY: '^NSEI',
  BANKNIFTY: '^NSEBANK',
  FINNIFTY: 'NIFTY_FIN_SERVICE.NS',
  SENSEX: '^BSESN',
  GOLD: 'GC=F',
  GOLDM: 'GC=F',
  SILVER: 'SI=F',
  SILVERM: 'SI=F',
  CRUDEOIL: 'CL=F',
  CRUDEOILM: 'CL=F',
  NATURALGAS: 'NG=F',
  COPPER: 'HG=F',
  ZINC: 'ZNC=F',
  ALUMINIUM: 'ALI=F',
  'M&M': 'M&M.NS',
  'BAJAJ-AUTO': 'BAJAJ-AUTO.NS',
};

const CORE_WATCHLIST = [
  'NIFTY', 'BANKNIFTY', 'SENSEX', 'RELIANCE', 'TCS', 'HDFCBANK', 'INFY',
  'ICICIBANK', 'SBIN', 'BHARTIARTL', 'ITC', 'LT', 'GOLD', 'CRUDEOIL',
];

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function safeFileName(sym) {
  return String(sym || 'NIFTY').toUpperCase().replace(/[^A-Z0-9_-]/g, '_') + '.json';
}

function archivePath(sym) {
  return path.join(DATA_DIR, safeFileName(sym));
}

function toIstDateKey(ms) {
  const ist = new Date(ms + 5.5 * 3600 * 1000);
  return ist.toISOString().slice(0, 10);
}

function readArchive(sym) {
  try {
    const p = archivePath(sym);
    if (!fs.existsSync(p)) return null;
    const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
    if (raw && Array.isArray(raw.bars)) return raw;
  } catch (e) {}
  return null;
}

function writeArchive(sym, payload) {
  ensureDataDir();
  const p = archivePath(sym);
  const tmp = p + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(payload), 'utf8');
  fs.renameSync(tmp, p);
}

// Rolling window merge: append M new trading days and delete exact M oldest days from front
function rollDailyWindow(existingBars, incomingBars, targetCount = null) {
  const map = new Map();
  let lastExistingDay = '';
  for (const b of existingBars || []) {
    if (!b || !Number.isFinite(b.t) || !(b.c > 0)) continue;
    const dk = toIstDateKey(b.t);
    map.set(dk, { t: +b.t, o: +b.o, h: +b.h, l: +b.l, c: +b.c, v: +(b.v || 0) });
    if (dk > lastExistingDay) lastExistingDay = dk;
  }

  let addedNewDays = 0;
  for (const b of incomingBars || []) {
    if (!b || !Number.isFinite(b.t) || !(b.c > 0)) continue;
    const dk = toIstDateKey(b.t);
    const clean = { t: +b.t, o: +b.o, h: +b.h, l: +b.l, c: +b.c, v: +(b.v || 0) };
    if (!map.has(dk) && lastExistingDay && dk > lastExistingDay) {
      addedNewDays++;
    }
    map.set(dk, clean);
  }

  const merged = [...map.values()].sort((a, b) => a.t - b.t);
  let trimmedOldest = 0;
  const cap = targetCount && existingBars.length ? targetCount : merged.length;

  // Delete exact same number of oldest bars from the front as new daily bars were added
  if (existingBars.length && addedNewDays > 0 && merged.length > cap) {
    const drop = Math.min(addedNewDays, merged.length - cap);
    merged.splice(0, drop);
    trimmedOldest = drop;
  }

  // Enforce 5-year maximum horizon on first build
  if (!existingBars.length && merged.length) {
    const fiveYrAgo = merged[merged.length - 1].t - 5 * 366 * 24 * 3600 * 1000;
    while (merged.length > 260 && merged[0].t < fiveYrAgo) {
      merged.shift();
      trimmedOldest++;
    }
  }

  return {
    bars: merged,
    targetCount: existingBars.length ? cap : merged.length,
    addedNewDays,
    trimmedOldest,
    oldestDate: merged.length ? toIstDateKey(merged[0].t) : '',
    newestDate: merged.length ? toIstDateKey(merged[merged.length - 1].t) : '',
  };
}

async function fetchYahoo5Y(sym) {
  const upper = String(sym || '').toUpperCase().replace(/\.NS$/, '');
  const yfSym = YF_MAP[upper] || `${upper}.NS`;
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yfSym)}?interval=1d&range=5y&includePrePost=false`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw new Error(`Yahoo 5Y HTTP ${res.status}`);
  const j = await res.json();
  const r = j?.chart?.result?.[0];
  if (!r || !Array.isArray(r.timestamp)) throw new Error('Empty Yahoo 5Y response');
  const q = r.indicators?.quote?.[0] || {};
  const bars = [];
  for (let i = 0; i < r.timestamp.length; i++) {
    const c = q.close?.[i];
    if (!(c > 0)) continue;
    bars.push({
      t: r.timestamp[i] * 1000,
      o: +(q.open?.[i] ?? c),
      h: +(q.high?.[i] ?? c),
      l: +(q.low?.[i] ?? c),
      c: +c,
      v: +(q.volume?.[i] ?? 0),
    });
  }
  return { bars, source: `yahoo(${yfSym})` };
}

async function downloadAndSyncSymbol(sym, env = process.env, force = false) {
  const upper = String(sym || 'NIFTY').toUpperCase().replace(/\.NS$/, '');
  const existing = readArchive(upper);
  if (
    existing &&
    !force &&
    Date.now() - (existing.updatedAt || 0) < INDEX_CACHE_STALE_MS &&
    existing.bars.length >= 250
  ) {
    return { ok: true, ...existing, cached: true };
  }

  // Incremental delta sync (last 10 days) when we already hold 5Y baseline; full 1827d otherwise
  const hasFull = !!(existing && existing.bars.length >= 900);
  const fetchDays = hasFull ? 14 : 1827;

  let angelBars = [];
  let source = 'angel';
  try {
    const res = await angel.getCandles(upper, '1D', fetchDays, env);
    if (res && res.ok && Array.isArray(res.candles)) angelBars = res.candles;
  } catch (e) {
    angelBars = [];
  }

  let incoming = angelBars;
  // If baseline lacks full 5-year depth (e.g. short MCX contract or Angel throttled), merge real Yahoo 5Y history
  if (!hasFull && incoming.length < 900) {
    try {
      const yf = await fetchYahoo5Y(upper);
      if (yf.bars.length > incoming.length) {
        const comb = rollDailyWindow(yf.bars, incoming);
        incoming = comb.bars;
        source = angelBars.length ? `angel+${yf.source}` : yf.source;
      }
    } catch (e) {
      if (!incoming.length && existing?.bars?.length) {
        return { ok: true, ...existing, stale: true };
      }
    }
  }

  if (!incoming.length) {
    if (existing?.bars?.length) return { ok: true, ...existing, stale: true };
    throw new Error(`No 5-year historical data available for ${upper}`);
  }

  const rolled = rollDailyWindow(existing ? existing.bars : [], incoming, existing ? existing.targetCount : null);
  const record = {
    symbol: upper,
    source,
    updatedAt: Date.now(),
    lastSyncIst: new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 19).replace('T', ' ') + ' IST',
    targetCount: rolled.targetCount,
    totalBars: rolled.bars.length,
    oldestDate: rolled.oldestDate,
    newestDate: rolled.newestDate,
    lastAddedCount: rolled.addedNewDays,
    lastTrimmedCount: rolled.trimmedOldest,
    bars: rolled.bars,
  };
  writeArchive(upper, record);
  return { ok: true, ...record, cached: false };
}

async function get5YHistory(sym, { from = '', to = '', sync = false } = {}, env = process.env) {
  const upper = String(sym || 'NIFTY').toUpperCase().replace(/\.NS$/, '');
  let rec = readArchive(upper);
  if (!rec || sync || Date.now() - (rec.updatedAt || 0) > INDEX_CACHE_STALE_MS) {
    rec = await downloadAndSyncSymbol(upper, env, !!sync);
  }
  let filtered = rec.bars || [];
  if (from) {
    const fMs = Date.parse(from + 'T00:00:00Z') - 6 * 3600 * 1000;
    if (Number.isFinite(fMs)) filtered = filtered.filter((b) => b.t >= fMs);
  }
  if (to) {
    const tMs = Date.parse(to + 'T23:59:59Z') + 6 * 3600 * 1000;
    if (Number.isFinite(tMs)) filtered = filtered.filter((b) => b.t <= tMs);
  }
  return {
    ok: true,
    symbol: rec.symbol,
    source: rec.source,
    updatedAt: rec.updatedAt,
    lastSyncIst: rec.lastSyncIst,
    totalBars: rec.totalBars,
    targetCount: rec.targetCount,
    oldestDate: rec.oldestDate,
    newestDate: rec.newestDate,
    lastAddedCount: rec.lastAddedCount || 0,
    lastTrimmedCount: rec.lastTrimmedCount || 0,
    bars: filtered,
  };
}

let batchBusy = false;
async function syncBatch(symbols = null, env = process.env, force = false) {
  if (batchBusy) return getArchiveStatus();
  batchBusy = true;
  const targets = (Array.isArray(symbols) && symbols.length ? symbols : CORE_WATCHLIST)
    .map((s) => String(s).toUpperCase());
  let synced = 0;
  let failed = 0;
  try {
    for (const sym of targets) {
      try {
        await downloadAndSyncSymbol(sym, env, force);
        synced++;
      } catch (e) {
        failed++;
      }
      await new Promise((r) => setTimeout(r, 420));
    }
  } finally {
    batchBusy = false;
  }
  return { ...getArchiveStatus(), synced, failed };
}

function getArchiveStatus() {
  ensureDataDir();
  const files = fs.readdirSync(DATA_DIR).filter((f) => f.endsWith('.json'));
  const items = [];
  for (const f of files) {
    try {
      const raw = JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8'));
      items.push({
        symbol: raw.symbol,
        totalBars: raw.totalBars || raw.bars?.length || 0,
        oldestDate: raw.oldestDate || '',
        newestDate: raw.newestDate || '',
        lastAddedCount: raw.lastAddedCount || 0,
        lastTrimmedCount: raw.lastTrimmedCount || 0,
        lastSyncIst: raw.lastSyncIst || '',
        source: raw.source || '',
      });
    } catch (e) {}
  }
  return {
    ok: true,
    symbolCount: items.length,
    batchBusy,
    items: items.sort((a, b) => a.symbol.localeCompare(b.symbol)),
  };
}

let schedulerStarted = false;
function startDailyScheduler(env = process.env) {
  if (schedulerStarted) return;
  schedulerStarted = true;
  // Daily EOD rolling scheduler: checks every 4 hours to sync already-cached 5Y archives cleanly without blocking live intraday feeds
  setInterval(() => {
    const existingFiles = fs.existsSync(DATA_DIR)
      ? fs.readdirSync(DATA_DIR).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''))
      : [];
    if (existingFiles.length) syncBatch(existingFiles, env, false).catch(() => {});
  }, 4 * 3600 * 1000).unref();
}

module.exports = {
  rollDailyWindow,
  downloadAndSyncSymbol,
  get5YHistory,
  syncBatch,
  getArchiveStatus,
  startDailyScheduler,
  CORE_WATCHLIST,
};
