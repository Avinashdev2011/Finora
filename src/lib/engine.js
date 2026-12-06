// FINORA engine: state, persistence, order matching, margin, charges, GTT, baskets, funds, mutual funds.
// Orders are paper trades filled at real market prices. Everything is virtual money. No order reaches a broker or exchange.
import { useSyncExternalStore } from 'react';
import { M, META, UNIVERSE, marketOpen, isLive, feed, SESSIONS, startFeed, setNotifier, ltp as mktLtp } from './market.js';
import { navNow, fundInfo, loadFund, setMfNotifier } from './mfdata.js';
import { ymd, dayNum } from './util.js';

const BASE_KEY = 'finora.react.v3';
let KEY = BASE_KEY;
export const START = 1000000;
export const ACCOUNT_RESET_EPOCH = 1796377000000;
const DEF_WL = ['NIFTY', 'BANKNIFTY', 'SENSEX', 'RELIANCE', 'TCS', 'INFY', 'HDFCBANK', 'ICICIBANK', 'SBIN', 'ITC'];

const CONFIG_KEY = 'finora.platform_config';
export const getPlatformConfig = () => {
  try {
    const s = localStorage.getItem(CONFIG_KEY);
    if (s) return JSON.parse(s);
  } catch (e) {}
  return {
    startingCapital: 1000000,
    brokeragePerOrder: 20,
    maxIntradayLeverage: 5,
    autoSquareOffTime: '15:15',
    circuitHaltEnabled: true,
    slippageModel: 'SPREAD',
    maintenanceMode: false,
    systemNotice: '',
  };
};

export const savePlatformConfig = (cfg) => {
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
    emit();
  } catch (e) {}
};

const fresh = (epoch = ACCOUNT_RESET_EPOCH) => ({
  v: 3, resetEpoch: epoch, appliedCredits: [], name: 'Trader', start: START, cash: START, holdings: {}, positions: {}, orders: [], trades: [], gtts: [], baskets: [],
  wls: {
    'Watchlist 1': DEF_WL.slice(),
    'Banks and ETFs': ['HDFCBANK', 'ICICIBANK', 'SBIN', 'AXISBANK', 'NIFTYBEES', 'GOLDBEES'],
    'Commodities (MCX)': ['GOLD', 'SILVER', 'CRUDEOIL', 'NATURALGAS', 'COPPER'],
    'World Forex': ['USDINR', 'EURINR', 'GBPINR', 'EURUSD', 'GBPUSD', 'USDJPY'],
  },
  wl: 'Watchlist 1',
  alerts: [], journal: [], eq: [], nid: 1, realized: 0, charges: 0, dayStart: null, theme: 'dark', disciplinePoints: 100,
  ledger: [{ ts: Date.now(), type: 'OPENING', amt: START, note: 'Opening virtual balance (Reset by Admin)', bal: START }],
  mf: { h: {}, sips: [], tx: [] }, notifs: [],
  tradingPrefs: {
    defaultProduct: 'INTRADAY',
    defaultOrderType: 'MARKET',
    defaultQty: 10,
    bracketSlPct: 1,
    bracketTpPct: 2,
    enableHotkeys: true,
    soundAlerts: true,
    confirmOrders: false,
    chartDefaultPeriod: '1D',
    rulesEnabled: false,
    maxDailyTrades: 30,
    maxRiskPerOrderPct: 25,
    dailyMaxLoss: 50000,
  },
});
function load() {
  try {
    const r = JSON.parse(localStorage.getItem(KEY));
    if (r && r.v === 3) {
      const f = fresh();
      if ((Number(r.resetEpoch) || 0) < ACCOUNT_RESET_EPOCH) {
        const clean = {
          ...f,
          resetEpoch: ACCOUNT_RESET_EPOCH,
          appliedCredits: [],
          name: r.name || f.name,
          theme: r.theme || f.theme,
          wls: r.wls || f.wls,
          wl: r.wl || f.wl,
          tradingPrefs: { ...f.tradingPrefs, ...(r.tradingPrefs || {}) },
        };
        try { localStorage.setItem(KEY, JSON.stringify(clean)); } catch (e) {}
        return clean;
      }
      return {
        ...f,
        ...r,
        mf: { ...f.mf, ...r.mf },
        tradingPrefs: { ...f.tradingPrefs, ...(r.tradingPrefs || {}) },
      };
    }
  } catch (e) { /* ignore */ }
  return fresh();
}
let S = load();
export const getS = () => S;
/* Per-user storage: in cloud mode each account keeps its own local copy, so two people on one browser never share a portfolio. */
export function bindUser(uid) { KEY = uid ? BASE_KEY + '.' + uid : BASE_KEY; S = load(); dirty = false; emit(); }
export function unbindUser(wipe) { if (wipe) { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } } KEY = BASE_KEY; S = fresh(); dirty = false; emit(); }
export function replaceState(r) { if (!r || r.v !== 3 || typeof r.cash !== 'number') return false; const f = fresh(); S = { ...f, ...r, mf: { ...f.mf, ...r.mf } }; dirty = true; persist(); emit(); return true; }
/* A trimmed copy for the cloud: caps list lengths and keeps the equity curve at one point per 5 minutes. */
export function cloudSnapshot() {
  const eq = []; let last = 0; for (const p of S.eq) if (p.t - last >= 300000) { eq.push(p); last = p.t; }
  return { ...S, eq: eq.slice(-400), orders: S.orders.slice(0, 400), trades: S.trades.slice(0, 800), ledger: S.ledger.slice(0, 800), notifs: (S.notifs || []).slice(0, 60) };
}
let persistHook = null;
export const onPersist = (f) => { persistHook = f; };
export const isOpenFor = (i) => feed.status === 'ok' && isLive(i.und || i.u?.id || i.id);
export const closedMsg = (i) => {
  const sym = i.und || i.u?.id || i.id;
  const seg = i.u?.seg || (i.kind === 'COM' ? 'COM' : 'EQ');
  return (feed.status !== 'ok' ? 'Live market data is not connected, so trading is paused.' : M[sym]?.ok ? `Market is closed (${SESSIONS[seg] || SESSIONS.EQ}). Orders can be placed when it opens.` : 'No price data for this instrument yet.');
};

/* ---------- store ---------- */
let ver = 0, pending = false, dirty = false, toasts = [];
const subs = new Set();
export const subscribe = (cb) => { subs.add(cb); return () => subs.delete(cb); };
const getVer = () => ver;
export const useLive = () => useSyncExternalStore(subscribe, getVer);
export function emit() { if (pending) return; pending = true; queueMicrotask(() => { pending = false; ver++; subs.forEach((f) => f()); }); }
export function commit() { dirty = true; emit(); }
export function mutate(fn) { fn(S); commit(); }
function persist() { if (!dirty) return; dirty = false; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage unavailable */ } if (persistHook) persistHook(); }
export const getToasts = () => toasts;
export function notify(msg, kind = '', keep = true) {
  const t = { id: Math.random(), msg, kind };
  toasts = [...toasts, t]; emit();
  setTimeout(() => { toasts = toasts.filter((x) => x !== t); emit(); }, 4500);
  if (keep) { S.notifs.unshift({ ts: Date.now(), msg, kind }); S.notifs.length = Math.min(S.notifs.length, 100); dirty = true; }
}
export const toastErr = (m) => notify(m, 'bad', false);

/* ---------- instruments ---------- */
export const LOT_SIZES = {
  NIFTY: 25,
  BANKNIFTY: 15,
  FINNIFTY: 25,
  RELIANCE: 250,
  TCS: 175,
  INFY: 300,
  HDFCBANK: 550,
  ICICIBANK: 700,
  SBIN: 750,
  ITC: 1600,
  BHARTIARTL: 475,
  LT: 150,
  TATASTEEL: 5500,
  MARUTI: 50,
  BAJFINANCE: 125,
  TATAMOTORS: 575,
  GOLD: 1,
  GOLDM: 1,
  SILVER: 1,
  SILVERM: 1,
  CRUDEOIL: 100,
  CRUDEOILM: 10,
  NATURALGAS: 1250,
  COPPER: 2500,
  ZINC: 5000,
  ALUMINIUM: 5000,
};

export function inst(id) {
  if (!id) return null;
  const u = META.get(id);
  if (u) {
    const isTr = u.trade && (u.seg === 'EQ' || u.seg === 'ETF' || u.seg === 'COM' || u.seg === 'CUR');
    return {
      id,
      kind: isTr ? (u.seg === 'COM' ? 'COM' : u.seg === 'CUR' ? 'CUR' : 'EQ') : 'SPOT',
      und: id,
      u,
      name: u.name,
      label: id,
      lot: u.lot || 1,
      unit: u.unit || '',
      ex: u.seg === 'COM' ? 'MCX' : u.seg === 'CUR' ? 'FOREX' : 'NSE',
      ltp: () => (M[id]?.ok ? M[id].ltp : (M[id]?.ltp || 0)),
    };
  }

  // Futures Contract: e.g. "RELIANCE FUT", "NIFTY FUT", "BANKNIFTY FUT"
  if (id.endsWith(' FUT')) {
    const undSym = id.replace(/ FUT$/, '').trim();
    const und = META.get(undSym);
    const lot = LOT_SIZES[undSym] || (und ? und.lot : 1) || 25;
    const isMcx = und && und.seg === 'COM';
    return {
      id,
      kind: 'FUT',
      und: undSym,
      u: und || { seg: isMcx ? 'COM' : 'NFO', lot },
      name: `${und ? und.name : undSym} Near Month Futures`,
      label: id,
      lot,
      unit: 'lots',
      ex: isMcx ? 'MCX' : 'NFO',
      ltp: () => {
        const s = M[undSym]?.ltp || 0;
        return s > 0 ? +(s * 1.0025).toFixed(2) : 0;
      },
    };
  }

  // Options Contract: e.g. "NIFTY 25800 CE", "RELIANCE 1380 PE", "BANKNIFTY 63500 PE"
  const optMatch = id.match(/^([A-Za-z0-9]+)\s+(\d+(?:\.\d+)?)\s+(CE|PE)$/);
  if (optMatch) {
    const undSym = optMatch[1];
    const strike = +optMatch[2];
    const optType = optMatch[3];
    const und = META.get(undSym);
    const lot = LOT_SIZES[undSym] || (und ? und.lot : 1) || 25;
    return {
      id,
      kind: 'OPT',
      und: undSym,
      strike,
      optType,
      u: und || { seg: 'NFO', lot },
      name: `${und ? und.name : undSym} ₹${strike} ${optType}`,
      label: id,
      lot,
      unit: 'lots',
      ex: 'NFO',
      ltp: () => {
        const pxNow = mktLtp(id);
        if (pxNow > 0) return pxNow;
        const spot = M[undSym]?.ltp || strike;
        const intrinsic = optType === 'CE' ? Math.max(0, spot - strike) : Math.max(0, strike - spot);
        const dist = Math.abs(spot - strike) / Math.max(1, strike);
        const timeVal = spot * 0.012 * Math.exp(-dist * 18);
        return +Math.max(0.5, intrinsic + timeVal).toFixed(2);
      },
    };
  }

  return null;
}
const spr = (i) => Math.max(0.01, i.ltp() * 0.00004);
export const bid = (i) => Math.max(0.01, i.ltp() - spr(i) / 2);
export const ask = (i) => i.ltp() + spr(i) / 2;
export const px = (i, side) => (side === 'BUY' ? ask(i) : bid(i));
export const prodOf = (i) => (i.kind === 'EQ' ? 'INTRADAY' : 'NRML');

/* ---------- charges and margin (estimates) ---------- */
export function charges(i, side, units, price, product) {
  const v = units * price, buy = side === 'BUY', seg = i.u ? i.u.seg : 'EQ';
  const cfg = getPlatformConfig();
  const maxBr = cfg?.brokeragePerOrder ?? 20;
  let br = 0, stt = 0, ex = 0, st = 0;
  if (i.kind === 'EQ' && product === 'DELIVERY') { stt = v * 0.001; ex = v * 0.0000297; st = buy ? v * 0.00015 : 0; }
  else if (i.kind === 'EQ') { br = Math.min(maxBr, v * 0.0003); stt = buy ? 0 : v * 0.00025; ex = v * 0.0000297; st = buy ? v * 0.00003 : 0; }
  else if (i.kind === 'COM') { br = Math.min(maxBr, v * 0.0003); stt = buy ? 0 : v * 0.0001; ex = v * 0.000026; st = buy ? v * 0.00002 : 0; }
  else if (i.kind === 'FUT') { br = Math.min(maxBr, v * 0.0003); stt = seg === 'CUR' ? 0 : buy ? 0 : v * (seg === 'COM' ? 0.0001 : 0.0002); ex = v * (seg === 'CUR' ? 0.0000035 : 0.0000173); st = buy ? v * 0.00002 : 0; }
  else { br = maxBr; stt = buy ? 0 : v * 0.001; ex = v * 0.0003503; st = buy ? v * 0.00003 : 0; }
  const sebi = v * 0.000001, gst = (br + ex + sebi) * 0.18;
  return { brokerage: br, stt, exch: ex, gst, sebi, stamp: st, total: br + stt + ex + gst + sebi + st };
}
export function posMargin(i, qty, avg, product) {
  if (!qty) return 0;
  const n = Math.abs(qty);
  if (i.kind === 'EQ') return product === 'DELIVERY' ? n * avg : 0.20 * n * avg; // 5x leverage for Intraday (MIS)
  if (i.kind === 'COM') return product === 'INTRADAY' ? 0.05 * n * avg : 0.08 * n * avg; // 12.5x to 20x leverage
  if (i.kind === 'CUR') return 0.05 * n * avg; // 20x Forex leverage
  if (i.kind === 'FUT') return product === 'INTRADAY' ? 0.06 * n * avg : 0.10 * n * avg; // 10x leverage (10% SPAN margin)
  if (i.kind === 'OPT') return 1.0 * n * avg; // Options buy: 100% premium
  return 0.2 * n * avg;
}
export const blocked = () => Object.values(S.positions).reduce((a, p) => { const i = inst(p.id); return i ? a + posMargin(i, p.qty, p.avg, p.product) : a; }, 0);
export const available = () => S.cash - blocked();
export const holdMV = () => Object.entries(S.holdings).reduce((a, [s, h]) => a + h.qty * (M[s] && M[s].ok ? M[s].ltp : h.avg), 0);
export const holdCost = () => Object.values(S.holdings).reduce((a, h) => a + h.qty * h.avg, 0);
export const unreal = () => Object.values(S.positions).reduce((a, p) => { const i = inst(p.id); return i ? a + ((i.ltp() || p.avg) - p.avg) * p.qty : a; }, 0);
export const mfValue = () => Object.entries(S.mf.h).reduce((a, [id, h]) => a + h.units * (navNow(id) || h.nav || h.invested / h.units), 0);
export const mfInvested = () => Object.values(S.mf.h).reduce((a, h) => a + h.invested, 0);
export const equity = () => S.cash + holdMV() + unreal() + mfValue();
export const dayPnl = () => equity() - (S.dayStart ? S.dayStart.v : equity());

export function marginDelta(i, side, units, price, product) {
  if (i.kind === 'EQ' && product === 'DELIVERY') return side === 'BUY' ? units * price : 0;
  if (i.kind === 'OPT' && side === 'BUY') return units * price;
  const prodKey = product || (i.kind === 'EQ' ? 'INTRADAY' : 'NRML');
  const p = S.positions[i.id + '|' + prodKey] || { qty: 0, avg: 0 }, sgn = side === 'BUY' ? 1 : -1, nq = p.qty + sgn * units;
  let navg = p.avg;
  if (nq === 0) navg = 0;
  else if (p.qty === 0 || (Math.sign(nq) !== Math.sign(p.qty))) navg = price;
  else if (Math.abs(nq) > Math.abs(p.qty)) navg = (p.avg * Math.abs(p.qty) + price * units) / Math.abs(nq);
  return posMargin(i, nq, navg, prodKey) - posMargin(i, p.qty, p.avg, prodKey);
}

/* ---------- order engine ---------- */
function applyFill(i, side, units, price, product, ord) {
  const cb = charges(i, side, units, price, product), buy = side === 'BUY';
  let real = 0;
  if (i.kind === 'EQ' && product === 'DELIVERY') {
    const h = S.holdings[i.id] || { qty: 0, avg: 0, since: Date.now() };
    if (buy) { h.avg = (h.avg * h.qty + price * units) / (h.qty + units); h.qty += units; S.cash -= units * price; S.holdings[i.id] = h; }
    else { real = (price - h.avg) * units; h.qty -= units; S.cash += units * price; if (h.qty <= 0) delete S.holdings[i.id]; else S.holdings[i.id] = h; }
  } else {
    const key = i.id + '|' + product, p = S.positions[key] || { id: i.id, product, qty: 0, avg: 0 }, sgn = buy ? 1 : -1;
    let rem = units;
    if (p.qty !== 0 && Math.sign(p.qty) !== sgn) { const c = Math.min(Math.abs(p.qty), rem); real = (price - p.avg) * c * Math.sign(p.qty); p.qty += sgn * c; rem -= c; S.cash += real; }
    if (rem > 0) { const nq = p.qty + sgn * rem; p.avg = p.qty === 0 ? price : (p.avg * Math.abs(p.qty) + price * rem) / Math.abs(nq); p.qty = nq; }
    if (p.qty === 0) delete S.positions[key]; else S.positions[key] = p;
  }
  S.cash -= cb.total; S.charges += cb.total; S.realized += real;
  S.trades.unshift({ id: S.nid++, ts: Date.now(), iid: i.id, label: i.label, side, qty: units, price, product, charges: cb.total, cb, realized: real, orderId: ord ? ord.id : 0 });
  if (S.trades.length > 800) S.trades.length = 800;
  // Auto-log journal metadata & discipline score
  if (!Array.isArray(S.journal)) S.journal = [];
  if (typeof S.disciplinePoints !== 'number') S.disciplinePoints = 100;
  S.disciplinePoints = Math.max(0, S.disciplinePoints + (S.tradingPrefs?.rulesEnabled ? 10 : 4));
  S.journal.unshift({
    tradeId: S.trades[0].id,
    ts: S.trades[0].ts,
    iid: i.id,
    side,
    qty: units,
    price,
    realized: real,
    setup: ord?.src || 'Discretionary',
    emotion: 'Focused',
    rating: real > 0 ? 5 : real < 0 ? 3 : 4,
    notes: '',
  });
  if (S.journal.length > 500) S.journal.length = 500;
}
export function checkTradingRules(i, side, units, price, product) {
  const prefs = S.tradingPrefs || {};
  if (!prefs.rulesEnabled) return null;
  const todayStr = ymd(new Date());
  const todayTrades = S.trades.filter((t) => ymd(new Date(t.ts)) === todayStr).length;
  if (prefs.maxDailyTrades > 0 && todayTrades >= prefs.maxDailyTrades) {
    return `Trading Rule Triggered: Daily limit of ${prefs.maxDailyTrades} trades reached.`;
  }
  const dLoss = -(dayPnl());
  if (prefs.dailyMaxLoss > 0 && dLoss >= prefs.dailyMaxLoss) {
    return `Trading Rule Triggered: Daily loss limit of ₹${prefs.dailyMaxLoss.toLocaleString('en-IN')} hit.`;
  }
  const maxPct = Number(prefs.maxRiskPerOrderPct) || 100;
  const eqNow = Math.max(1, equity());
  const ordMargin = Math.max(0, marginDelta(i, side, units, price, product));
  if (ordMargin > eqNow * (maxPct / 100)) {
    return `Trading Rule Triggered: Order margin exceeds your ${maxPct}% per-order allocation cap.`;
  }
  return null;
}
export function validate(i, side, units, price, product) {
  if (!i || i.kind === 'SPOT') return 'Indices are for viewing only. Trade Futures, Options, Equities, Commodities, or Forex instead.';
  if (!isOpenFor(i)) return closedMsg(i);
  if (!(units > 0) || !Number.isInteger(units)) return 'Enter a whole quantity above zero.';
  if (!(price > 0)) return 'Enter a valid price.';
  if (i.kind === 'EQ' && product === 'DELIVERY' && side === 'SELL') { const h = S.holdings[i.id]; if (!h || h.qty < units) return `You hold ${h ? h.qty : 0} units of ${i.id}. Delivery sells cannot exceed holdings.`; }
  const ruleErr = checkTradingRules(i, side, units, price, product);
  if (ruleErr) return ruleErr;
  const need = marginDelta(i, side, units, price, product) + (i.kind === 'EQ' && product === 'DELIVERY' && side === 'BUY' ? charges(i, side, units, price, product).total : 0);
  if (need > available() + 0.005) return `Not enough virtual funds. Needs ${'₹' + need.toLocaleString('en-IN', { maximumFractionDigits: 2 })}, available ${'₹' + available().toLocaleString('en-IN', { maximumFractionDigits: 2 })}.`;
  return null;
}
function fillOrder(ord, i, price) {
  const err = validate(i, ord.side, ord.qty, price, ord.product);
  if (err) { ord.status = 'REJECTED'; ord.note = err; return; }
  ord.fill = price; ord.status = 'EXECUTED'; applyFill(i, ord.side, ord.qty, price, ord.product, ord);
}
function tryOrder(ord, i) {
  const buy = ord.side === 'BUY', p = px(i, ord.side), l = i.ltp();
  if (ord.type === 'LIMIT') { if (buy ? p <= ord.price : p >= ord.price) fillOrder(ord, i, p); }
  else if (ord.type === 'SL') { if (buy ? l >= ord.trig : l <= ord.trig) fillOrder(ord, i, p); }
  else if (ord.type === 'SL-L') { if (buy ? l >= ord.trig : l <= ord.trig) ord.trigd = true; if (ord.trigd && (buy ? p <= ord.price : p >= ord.price)) fillOrder(ord, i, p); }
}
export function placeOrder(o) {
  const i = inst(o.iid);
  if (!i) return { ok: false, msg: 'Unknown instrument.' };
  const units = o.qty * (i.kind === 'EQ' ? 1 : i.lot);
  const ord = { id: S.nid++, ts: Date.now(), iid: o.iid, label: i.label, side: o.side, qty: units, product: o.product, type: o.type, price: o.price || 0, trig: o.trig || 0, status: 'OPEN', fill: 0, note: '', src: o.src || '' };
  const ref = o.type === 'MARKET' ? px(i, o.side) : o.price || 0;
  const err = validate(i, o.side, units, ref, o.product)
    || ((o.type === 'SL' || o.type === 'SL-L') && !(o.trig > 0) ? 'Enter a trigger price.' : null)
    || ((o.type === 'LIMIT' || o.type === 'SL-L') && !(o.price > 0) ? 'Enter a limit price.' : null);
  S.orders.unshift(ord);
  if (S.orders.length > 500) S.orders.length = 500;
  if (err) { ord.status = 'REJECTED'; ord.note = err; commit(); return { ok: false, msg: err, order: ord }; }
  if (o.type === 'MARKET') fillOrder(ord, i, px(i, o.side)); else tryOrder(ord, i);
  commit();
  const done = ord.status === 'EXECUTED';
  return { ok: ord.status !== 'REJECTED', order: ord, msg: done ? `Executed ${o.side} ${units} ${i.label} at ${ord.fill.toFixed(2)}` : ord.status === 'REJECTED' ? ord.note : 'Order accepted and waiting for its trigger or limit price.' };
}
export function cancelOrder(id) { const o = S.orders.find((x) => x.id === id); if (o && o.status === 'OPEN') { o.status = 'CANCELLED'; commit(); notify('Order #' + id + ' cancelled'); } }
export function cancelAllOrders(iid) {
  let count = 0;
  S.orders.forEach((o) => {
    if (o.status === 'OPEN' && (!iid || o.iid === iid)) {
      o.status = 'CANCELLED';
      count++;
    }
  });
  if (count > 0) {
    commit();
    notify(`Cancelled ${count} open order${count > 1 ? 's' : ''}`);
  }
}
export function modifyOrder(id, updates) {
  const o = S.orders.find((x) => x.id === id);
  if (!o || o.status !== 'OPEN') return { ok: false, msg: 'Order is not open.' };
  if (updates.price !== undefined && +updates.price > 0) o.price = +updates.price;
  if (updates.trig !== undefined && +updates.trig > 0) o.trig = +updates.trig;
  if (updates.qty !== undefined && +updates.qty > 0) o.qty = +updates.qty;
  commit();
  notify(`Order #${id} updated`, 'ok');
  return { ok: true, order: o };
}
export function squareOff(key) {
  const p = S.positions[key]; if (!p) return;
  const i = inst(p.id), r = placeOrder({ iid: p.id, side: p.qty > 0 ? 'SELL' : 'BUY', qty: Math.abs(p.qty) / (i.kind === 'EQ' ? 1 : i.lot), product: p.product, type: 'MARKET' });
  r.ok ? notify(r.msg, 'ok') : toastErr(r.msg);
}
export function reversePosition(key) {
  const p = S.positions[key]; if (!p || !p.qty) return;
  const i = inst(p.id); if (!i) return;
  const targetQty = Math.abs(p.qty) * 2;
  const r = placeOrder({
    iid: p.id,
    side: p.qty > 0 ? 'SELL' : 'BUY',
    qty: targetQty / (i.kind === 'EQ' ? 1 : i.lot),
    product: p.product,
    type: 'MARKET',
  });
  if (r.ok) notify(`Reversed position on ${p.id} to ${p.qty > 0 ? 'SHORT' : 'LONG'}!`, 'ok');
  else toastErr(r.msg);
}
export function squareOffAll() { Object.keys(S.positions).forEach(squareOff); }
function processOrders() {
  S.orders.forEach((o) => {
    if (o.status !== 'OPEN') return;
    const i = inst(o.iid); if (!i || !isOpenFor(i)) return;
    tryOrder(o, i);
    if (o.status !== 'OPEN') notify(`${o.status === 'EXECUTED' ? 'Executed' : 'Rejected'}: ${o.side} ${o.qty} ${o.label}${o.status === 'EXECUTED' ? ' at ' + o.fill.toFixed(2) : ''}`, o.status === 'EXECUTED' ? 'ok' : 'bad');
  });
}

/* ---------- GTT (good till triggered) and baskets ---------- */
export function createGTT(g) {
  const i = inst(g.iid); if (!i || i.kind === 'SPOT') return { ok: false, msg: 'Pick a tradable instrument.' };
  const l0 = i.ltp(), legs = g.legs.map((x) => ({ trig: +x.trig, price: +x.price || 0, label: x.label }));
  if (legs.some((x) => !(x.trig > 0))) return { ok: false, msg: 'Enter a trigger price.' };
  if (!(g.qty > 0)) return { ok: false, msg: 'Enter a quantity.' };
  legs.forEach((x) => { x.dir = x.trig > l0 ? 'up' : 'down'; });
  S.gtts.unshift({ id: S.nid++, ts: Date.now(), iid: g.iid, label: i.label, side: g.side, qty: g.qty, product: g.product, kind: legs.length > 1 ? 'OCO' : 'SINGLE', legs, status: 'ACTIVE', ref: l0 });
  commit(); notify('GTT created for ' + i.label, 'ok'); return { ok: true };
}
export function cancelGTT(id) { const g = S.gtts.find((x) => x.id === id); if (g && g.status === 'ACTIVE') { g.status = 'CANCELLED'; commit(); } }
function processGTT() {
  S.gtts.forEach((g) => {
    if (g.status !== 'ACTIVE') return;
    const i = inst(g.iid); if (!i || !isOpenFor(i)) return;
    const l = i.ltp(), hit = g.legs.find((x) => (x.dir === 'up' ? l >= x.trig : l <= x.trig));
    if (!hit) return;
    const r = placeOrder({ iid: g.iid, side: g.side, qty: g.qty, product: g.product, type: hit.price > 0 ? 'LIMIT' : 'MARKET', price: hit.price, src: 'GTT' });
    g.status = r.ok ? 'TRIGGERED' : 'FAILED'; g.orderId = r.order ? r.order.id : 0; g.note = r.ok ? '' : r.msg;
    notify(`GTT ${g.status.toLowerCase()}: ${g.side} ${g.label} at trigger ${hit.trig}`, r.ok ? 'ok' : 'bad');
  });
}
export const createBasket = (name) => { S.baskets.unshift({ id: S.nid++, name: name || 'Basket ' + (S.baskets.length + 1), items: [] }); commit(); };
export const deleteBasket = (id) => { S.baskets = S.baskets.filter((b) => b.id !== id); commit(); };
export const addBasketItem = (id, it) => { const b = S.baskets.find((x) => x.id === id); if (b) { b.items.push({ ...it, k: Math.random() }); commit(); } };
export const removeBasketItem = (id, k) => { const b = S.baskets.find((x) => x.id === id); if (b) { b.items = b.items.filter((x) => x.k !== k); commit(); } };
export function execBasket(id) {
  const b = S.baskets.find((x) => x.id === id); if (!b || !b.items.length) return;
  let ok = 0, bad = 0;
  b.items.forEach((it) => { const r = placeOrder({ ...it, src: 'BASKET' }); r.ok && r.order.status !== 'REJECTED' ? ok++ : bad++; });
  notify(`Basket "${b.name}": ${ok} order(s) placed${bad ? ', ' + bad + ' rejected' : ''}`, bad ? 'bad' : 'ok');
}

/* ---------- alerts ---------- */
export function addAlert({ sym, cond = 'above', price, note = '', push = false }) {
  const s = String(sym || '').trim().toUpperCase();
  const pxNum = Number(price);
  if (!s || !(pxNum > 0)) return { ok: false, msg: 'Enter valid symbol and price.' };
  if (!Array.isArray(S.alerts)) S.alerts = [];
  const item = { id: S.nid++, ts: Date.now(), sym: s, cond: cond === 'below' ? 'below' : 'above', price: pxNum, note, push: !!push, done: false };
  S.alerts.unshift(item);
  if (S.alerts.length > 200) S.alerts.length = 200;
  commit();
  notify(`Price alert set: ${s} ${item.cond} ₹${pxNum}`, 'ok');
  return { ok: true, alert: item };
}
export function deleteAlert(id) {
  S.alerts = (S.alerts || []).filter((a) => a.id !== id && a.ts !== id);
  commit();
}
function checkAlerts() {
  (S.alerts || []).forEach((a) => {
    const meta = META.get(a.sym);
    if (a.done || !M[a.sym] || (meta && !marketOpen(meta.seg))) return;
    const l = M[a.sym].ltp;
    if (!(l > 0)) return;
    if (a.cond === 'above' ? l >= a.price : l <= a.price) {
      a.done = true; a.at = Date.now();
      const text = `Alert Triggered: ${a.sym} is ${a.cond} ₹${a.price} (LTP ₹${l.toFixed(2)})`;
      notify(text, 'ok');
      if (a.push && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        try { new Notification('Fiona Price Alert', { body: text }); } catch (e) {}
      }
      dirty = true;
    }
  });
}

/* ---------- journal, skill score & CSV export ---------- */
export function upsertJournalEntry(tradeId, patch) {
  if (!Array.isArray(S.journal)) S.journal = [];
  const idx = S.journal.findIndex((j) => j.tradeId === tradeId);
  if (idx >= 0) S.journal[idx] = { ...S.journal[idx], ...patch };
  else S.journal.unshift({ tradeId, ts: Date.now(), ...patch });
  commit();
}
export function computeSkillMetrics() {
  const closed = (S.trades || []).filter((t) => t.realized !== 0);
  const wins = closed.filter((t) => t.realized > 0);
  const losses = closed.filter((t) => t.realized < 0);
  const grossWin = wins.reduce((a, t) => a + t.realized, 0);
  const grossLoss = Math.abs(losses.reduce((a, t) => a + t.realized, 0));
  const winRate = closed.length ? (wins.length / closed.length) * 100 : 0;
  const profitFactor = grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? 3.5 : 1;
  const expectancy = closed.length ? (grossWin - grossLoss) / closed.length : 0;
  const disc = typeof S.disciplinePoints === 'number' ? S.disciplinePoints : 100;
  const rawScore = closed.length === 0
    ? Math.min(82, Math.round(45 + Math.min(35, disc / 5)))
    : Math.round(Math.min(99, Math.max(15, winRate * 0.42 + Math.min(3, profitFactor) * 12 + Math.min(30, disc / 6))));
  const grade = rawScore >= 85 ? 'A+' : rawScore >= 75 ? 'A' : rawScore >= 60 ? 'B' : rawScore >= 45 ? 'C' : 'D';
  return {
    skillScore: rawScore,
    grade,
    winRate,
    profitFactor,
    expectancy,
    totalTrades: (S.trades || []).length,
    totalClosed: closed.length,
    winsCount: wins.length,
    lossesCount: losses.length,
    disciplinePoints: disc,
  };
}
const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
export function exportTradesCSV() {
  const jMap = new Map((S.journal || []).map((j) => [j.tradeId, j]));
  const rows = [
    ['Trade ID', 'Timestamp', 'Instrument', 'Side', 'Quantity', 'Price', 'Product', 'Charges', 'Realized PnL', 'Setup', 'Notes'],
    ...(S.trades || []).map((t) => {
      const j = jMap.get(t.id) || {};
      return [
        t.id,
        new Date(t.ts).toISOString(),
        t.label || t.iid,
        t.side,
        t.qty,
        Number(t.price || 0).toFixed(2),
        t.product,
        Number(t.charges || 0).toFixed(2),
        Number(t.realized || 0).toFixed(2),
        j.setup || '',
        j.notes || '',
      ];
    }),
  ];
  return rows.map((r) => r.map(csvCell).join(',')).join('\n');
}

/* ---------- funds ---------- */
function ledger(type, amt, note) { S.ledger.unshift({ ts: Date.now(), type, amt, note, bal: S.cash }); if (S.ledger.length > 600) S.ledger.length = 600; }
export function addFunds(amt, isAdminAuthorized = false) {
  if (isAdminAuthorized !== true) {
    const msg = 'Access denied: Only an Administrator can add funds to user accounts.';
    notify(msg, 'bad');
    return { ok: false, msg };
  }
  if (!(amt > 0) || amt > 1e8) return { ok: false, msg: 'Enter an amount between ₹1 and ₹10 crore.' };
  S.cash += amt; S.start += amt; if (S.dayStart) S.dayStart.v += amt; ledger('DEPOSIT', amt, 'Added by Administrator'); commit(); notify('Admin added ₹' + amt.toLocaleString('en-IN') + ' to account', 'ok'); return { ok: true };
}
export function withdrawFunds(amt) {
  if (!(amt > 0)) return { ok: false, msg: 'Enter an amount.' };
  if (amt > available()) return { ok: false, msg: 'You can withdraw up to your available margin.' };
  S.cash -= amt; S.start -= amt; if (S.dayStart) S.dayStart.v -= amt; ledger('WITHDRAWAL', -amt, 'Withdrew virtual funds'); commit(); notify('Withdrew ₹' + amt.toLocaleString('en-IN'), 'ok'); return { ok: true };
}

/* ---------- mutual funds (real AMFI NAVs; orders fill at the latest published NAV) ---------- */
export function mfBuy(code, amt, note = 'Lumpsum') {
  const f = fundInfo(code); if (!f) return { ok: false, msg: 'Fund data is not loaded yet.' };
  if (!(amt >= 100)) return { ok: false, msg: 'Minimum investment is ₹100.' };
  if (amt > available()) return { ok: false, msg: 'Not enough available funds.' };
  const nav = navNow(code), units = amt / nav, h = S.mf.h[code] || { units: 0, invested: 0, name: f.name };
  h.units += units; h.invested += amt; h.nav = nav; h.name = f.name; S.mf.h[code] = h; S.cash -= amt;
  S.mf.tx.unshift({ ts: Date.now(), fid: code, name: f.name, type: 'BUY', amt, units, nav, note }); ledger('MF BUY', -amt, f.name);
  commit(); return { ok: true, msg: `Invested ₹${amt.toLocaleString('en-IN')} in ${f.name}: ${units.toFixed(3)} units at NAV ${nav.toFixed(4)}` };
}
export function mfRedeem(code, units) {
  const h = S.mf.h[code], f = fundInfo(code); if (!h) return { ok: false, msg: 'No holding.' };
  if (!f) return { ok: false, msg: 'Fund data is not loaded yet.' };
  if (!(units > 0) || units > h.units + 1e-9) return { ok: false, msg: 'Enter units up to your holding.' };
  const nav = navNow(code), amt = units * nav, frac = units / h.units;
  h.invested -= h.invested * frac; h.units -= units; if (h.units < 1e-6) delete S.mf.h[code];
  S.cash += amt; S.mf.tx.unshift({ ts: Date.now(), fid: code, name: h.name, type: 'SELL', amt, units, nav, note: 'Redemption' }); ledger('MF REDEEM', amt, h.name);
  commit(); return { ok: true, msg: `Redeemed ${units.toFixed(3)} units for ₹${amt.toLocaleString('en-IN', { maximumFractionDigits: 2 })}` };
}
export function createSIP(code, amt, day) {
  const f = fundInfo(code); if (!f) return { ok: false, msg: 'Fund data is not loaded yet.' };
  if (!(amt >= 100)) return { ok: false, msg: 'Minimum SIP is ₹100.' };
  S.mf.sips.unshift({ id: S.nid++, fid: code, name: f.name, amt, day: Math.min(28, Math.max(1, day | 0)), start: ymd(new Date()), active: true, done: [] });
  commit(); processSIPs(); return { ok: true, msg: 'SIP created.' };
}
export const toggleSIP = (id) => { const s = S.mf.sips.find((x) => x.id === id); if (s) { s.active = !s.active; commit(); } };
export const deleteSIP = (id) => { S.mf.sips = S.mf.sips.filter((x) => x.id !== id); commit(); };
export async function processSIPs() {
  const today = ymd(new Date()), now = new Date();
  for (const s of S.mf.sips) {
    if (!s.active) continue;
    const st = new Date(s.start + 'T12:00:00');
    for (let y = st.getFullYear(), m = st.getMonth(); y < now.getFullYear() || (y === now.getFullYear() && m <= now.getMonth()); m++) {
      if (m > 11) { m = 0; y++; }
      const due = `${y}-${String(m + 1).padStart(2, '0')}-${String(s.day).padStart(2, '0')}`, key = due.slice(0, 7);
      if (due < s.start || due > today || s.done.includes(key)) { if (y === now.getFullYear() && m >= now.getMonth()) break; continue; }
      try { await loadFund(s.fid); } catch (e) { break; }
      s.done.push(key);
      const r = mfBuy(s.fid, s.amt, 'SIP ' + key);
      notify(r.ok ? `SIP installment: ${r.msg}` : `SIP skipped for ${s.name}: ${r.msg}`, r.ok ? 'ok' : 'bad');
      if (y === now.getFullYear() && m >= now.getMonth()) break;
    }
  }
}

/* ---------- account ---------- */
export function resetAccount(amount = START, epoch = Date.now()) {
  const f = fresh(Math.max(ACCOUNT_RESET_EPOCH, Number(epoch) || Date.now()));
  const keep = { name: S.name, theme: S.theme, wls: S.wls, wl: S.wl, tradingPrefs: S.tradingPrefs };
  S = { ...f, ...keep, appliedCredits: [], start: amount, cash: amount, ledger: [{ ts: Date.now(), type: 'OPENING', amt: amount, note: 'Account reset to ₹10,00,000', bal: amount }] };
  S.dayStart = { d: ymd(new Date()), v: amount }; commit();
}
export async function syncServerWallet(email = '') {
  try {
    const base = typeof window !== 'undefined' && (window.location.port === '5173' || window.location.hostname === 'localhost')
      ? ''
      : (window.FINORA_API_URL || 'http://127.0.0.1:8787');
    const r = await fetch(`${base}/api/user/wallet?email=${encodeURIComponent(email || '')}`, { cache: 'no-store' });
    if (!r.ok) return;
    const data = await r.json();
    if (!data || !data.ok) return;
    if (data.resetEpoch > (S.resetEpoch || 0)) {
      resetAccount(START, data.resetEpoch);
    }
    const seen = new Set(S.appliedCredits || []);
    let changed = false;
    (data.credits || []).forEach((c) => {
      if (!c || !c.id || seen.has(c.id) || !(c.amt > 0)) return;
      seen.add(c.id);
      S.cash += Number(c.amt);
      S.start += Number(c.amt);
      if (S.dayStart) S.dayStart.v += Number(c.amt);
      ledger('DEPOSIT', Number(c.amt), c.note || 'Admin fund allocation');
      changed = true;
    });
    if (changed) {
      S.appliedCredits = [...seen].slice(-200);
      commit();
      notify('Administrator credited funds to your account', 'ok');
    }
  } catch (e) {}
}
export const exportData = () => JSON.stringify(S);
export function importData(txt) {
  try { const r = JSON.parse(txt); if (!r || r.v !== 3 || typeof r.cash !== 'number') return false; const f = fresh(); S = { ...f, ...r, mf: { ...f.mf, ...r.mf } }; commit(); return true; } catch (e) { return false; }
}
export function setWatch(fn) { fn(S); commit(); }
export function activeList() { return S.wls[S.wl] || (S.wl = Object.keys(S.wls)[0], S.wls[S.wl]); }

/* ---------- loop ---------- */
let started = false, n = 0;
export function startEngine() {
  if (started) return; started = true;
  setNotifier(emit); setMfNotifier(emit); startFeed();
  processSIPs();
  setInterval(() => {
    n++; processOrders(); processGTT(); checkAlerts();
    const today = ymd(new Date());
    if (feed.status === 'ok' && (!S.dayStart || S.dayStart.d !== today)) { S.dayStart = { d: today, v: equity() }; dirty = true; }
    if (n % 10 === 0 && feed.status === 'ok') { S.eq.push({ t: Date.now(), v: equity() }); if (S.eq.length > 600) S.eq.shift(); dirty = true; }
    if (n % 3600 === 0) processSIPs();
    emit();
  }, 1000);
  setInterval(persist, 3000);
  addEventListener('pagehide', persist);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') persist(); });
}
export { UNIVERSE, dayNum, marketOpen, feed };
