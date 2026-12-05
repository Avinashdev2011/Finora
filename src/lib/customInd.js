// Safe Recursive-Descent Custom Indicator Formula Engine + Parameter Config Store
// Zero eval / new Function: tokenizes & evaluates Pine-style vectorized expressions over OHLCV bars.

import { ema, sma, rsi, atr, wma, hma, vwap, cci, willr, mfi, roc, mom } from './market.js';
import { TV_EXTRA_STUDIES } from './tvStudies.js';

const CUSTOM_KEY = 'finora.custom_indicators.v1';
const CONFIG_KEY = 'finora.ind_config.v1';

export const DEFAULT_IND_CONFIG = {
  ema9: { period: 9, color: '#22C55E', width: 1.5 },
  ema: { period: 20, color: '#F59E0B', width: 1.5 },
  ema50: { period: 50, color: '#EC4899', width: 1.5 },
  ema200: { period: 200, color: '#A855F7', width: 1.7 },
  sma: { period: 50, color: '#06B6D4', width: 1.5 },
  sma200: { period: 200, color: '#EF4444', width: 1.8 },
  wma20: { period: 20, color: '#14B8A6', width: 1.5 },
  hma: { period: 21, color: '#84CC16', width: 1.6 },
  vwap: { color: '#8B5CF6', width: 1.7 },
  st: { period: 10, mult: 3, width: 2 },
  bb: { period: 20, mult: 2, color: '#2962FF', width: 1.2 },
  kc: { period: 20, mult: 2, color: '#0EA5E9', width: 1.2 },
  dc: { period: 20, color: '#F97316', width: 1.2 },
  psar: { step: 0.02, maxAf: 0.2, color: '#EAB308', width: 1.2 },
  rsi: { period: 14, color: '#A855F7', width: 1.6, upper: 70, lower: 30 },
  stoch: { kPeriod: 14, dPeriod: 3, color: '#2962FF', width: 1.5, upper: 80, lower: 20 },
  atr: { period: 14, color: '#06B6D4', width: 1.6 },
  adx: { period: 14, color: '#F59E0B', width: 1.7 },
  cci: { period: 20, color: '#3B82F6', width: 1.5, upper: 100, lower: -100 },
  willr: { period: 14, color: '#EC4899', width: 1.5, upper: -20, lower: -80 },
  mfi: { period: 14, color: '#14B8A6', width: 1.5, upper: 80, lower: 20 },
  roc: { period: 12, color: '#8B5CF6', width: 1.5 },
  mom: { period: 10, color: '#84CC16', width: 1.5 },
  obv: { color: '#38BDF8', width: 1.6 },
  ...Object.fromEntries(TV_EXTRA_STUDIES.map((s) => [s.id, { period: s.period || 14, color: s.color || '#38BDF8', width: 1.5 }])),
};

export const CUSTOM_PRESETS = [
  {
    name: 'EMA Spread (9 - 21)',
    short: 'EMA Diff',
    formula: 'ema(close, 9) - ema(close, 21)',
    placement: 'Pane',
    color: '#3B82F6',
    refLevel: '0',
    desc: 'Bullish/bearish momentum spread between fast EMA(9) and medium EMA(21).',
  },
  {
    name: 'Smoothed RSI (14, 5)',
    short: 'SmRSI',
    formula: 'sma(rsi(close, 14), 5)',
    placement: 'Pane',
    color: '#A855F7',
    refLevel: '70, 50, 30',
    desc: 'Noise-filtered 5-bar SMA of standard 14-period RSI.',
  },
  {
    name: 'VWAP Distance (ATR)',
    short: 'VWAP-Z',
    formula: '(close - vwap()) / max(atr(14), 0.01)',
    placement: 'Pane',
    color: '#06B6D4',
    refLevel: '2, 0, -2',
    desc: 'Normalized price distance from session VWAP in ATR units.',
  },
  {
    name: 'Donchian Equilibrium',
    short: 'EqMid',
    formula: '(highest(high, 20) + lowest(low, 20)) / 2',
    placement: 'Overlay',
    color: '#F59E0B',
    refLevel: '',
    desc: '20-bar midpoint equilibrium line plotted directly on price.',
  },
  {
    name: 'Trend Blend MA (12/26)',
    short: 'MA Blend',
    formula: '(ema(close, 12) + sma(close, 26)) / 2',
    placement: 'Overlay',
    color: '#22C55E',
    refLevel: '',
    desc: 'Hybrid Exponential + Simple Moving Average trend filter.',
  },
  {
    name: 'Stoch Raw %K (14)',
    short: 'Raw%K',
    formula: '((close - lowest(low, 14)) / max(highest(high, 14) - lowest(low, 14), 0.01)) * 100',
    placement: 'Pane',
    color: '#EC4899',
    refLevel: '80, 20',
    desc: 'Custom un-smoothed Stochastic position inside 14-bar range.',
  },
];

export function loadCustomIndicators() {
  try {
    const raw = JSON.parse(localStorage.getItem(CUSTOM_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch (e) {
    return [];
  }
}

export function saveCustomIndicators(list) {
  try {
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(list || []));
  } catch (e) {}
}

export function loadIndConfig() {
  try {
    const raw = JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}');
    return raw && typeof raw === 'object' ? raw : {};
  } catch (e) {
    return {};
  }
}

export function saveIndConfig(cfg) {
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg || {}));
  } catch (e) {}
}

// Tokenizer for safe expression evaluation
function tokenize(expr) {
  const tokens = [];
  let i = 0;
  const s = String(expr || '');
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (/[0-9.]/.test(ch)) {
      let num = '';
      while (i < s.length && /[0-9.]/.test(s[i])) num += s[i++];
      const val = parseFloat(num);
      if (!Number.isFinite(val)) throw new Error(`Invalid number "${num}"`);
      tokens.push({ t: 'num', v: val });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let id = '';
      while (i < s.length && /[a-zA-Z0-9_]/.test(s[i])) id += s[i++];
      tokens.push({ t: 'id', v: id.toLowerCase() });
      continue;
    }
    const two = s.slice(i, i + 2);
    if (['>=', '<=', '==', '!='].includes(two)) {
      tokens.push({ t: 'op', v: two });
      i += 2;
      continue;
    }
    if ('+-*/%()><,'.includes(ch)) {
      tokens.push({ t: ch === '(' || ch === ')' || ch === ',' ? ch : 'op', v: ch });
      i++;
      continue;
    }
    throw new Error(`Unexpected character "${ch}"`);
  }
  return tokens;
}

const isArr = (v) => Array.isArray(v);
const toLen = (v, def = 14) => Math.max(1, Math.min(400, Math.round(isArr(v) ? (v[v.length - 1] ?? def) : Number(v ?? def))));

function mapBinary(a, b, n, fn) {
  const arrA = isArr(a), arrB = isArr(b);
  if (!arrA && !arrB) return fn(a, b);
  const out = Array(n);
  for (let i = 0; i < n; i++) {
    const va = arrA ? a[i] : a;
    const vb = arrB ? b[i] : b;
    if (va == null || vb == null || !Number.isFinite(va) || !Number.isFinite(vb)) out[i] = null;
    else {
      const r = fn(va, vb);
      out[i] = Number.isFinite(r) ? r : null;
    }
  }
  return out;
}

function mapUnary(a, n, fn) {
  if (!isArr(a)) return fn(a);
  return a.map((v) => (v == null || !Number.isFinite(v) ? null : fn(v)));
}

function rollingExtreme(src, len, isHigh) {
  const out = Array(src.length).fill(null);
  for (let i = len - 1; i < src.length; i++) {
    let best = isHigh ? -Infinity : Infinity;
    let valid = true;
    for (let j = i - len + 1; j <= i; j++) {
      const v = src[j];
      if (v == null) { valid = false; break; }
      if (isHigh ? v > best : v < best) best = v;
    }
    if (valid) out[i] = best;
  }
  return out;
}

function rollingStddev(src, len) {
  const m = smaSafe(src, len);
  return src.map((_, i) => {
    if (m[i] == null) return null;
    let sum = 0;
    for (let j = i - len + 1; j <= i; j++) sum += ((src[j] ?? m[i]) - m[i]) ** 2;
    return Math.sqrt(sum / len);
  });
}

// Handles series with leading null values gracefully for sma/ema/rsi/wma/hma
function withCleanTail(src, fn) {
  const first = src.findIndex((v) => v != null && Number.isFinite(v));
  if (first === -1) return Array(src.length).fill(null);
  const tail = src.slice(first).map((v) => Number(v));
  const res = fn(tail);
  return Array(first).fill(null).concat(res);
}

function smaSafe(src, len) { return withCleanTail(src, (t) => sma(t, len)); }

/**
 * Evaluate a user-defined Pine-style formula over candles `[{ t, o, h, l, c, v }]`.
 * Returns array of numeric|null aligned 1:1 with `candles`, plus syntax errors if invalid.
 */
export function evaluateCustomFormula(formula, candles) {
  const n = candles ? candles.length : 0;
  const opens = candles.map((b) => +b.o);
  const highs = candles.map((b) => +b.h);
  const lows = candles.map((b) => +b.l);
  const closes = candles.map((b) => +b.c);
  const vols = candles.map((b) => +(b.v || 0));

  const seriesVars = {
    o: opens,
    open: opens,
    h: highs,
    high: highs,
    l: lows,
    low: lows,
    c: closes,
    close: closes,
    v: vols,
    vol: vols,
    volume: vols,
    hl2: closes.map((_, i) => (highs[i] + lows[i]) / 2),
    hlc3: closes.map((_, i) => (highs[i] + lows[i] + closes[i]) / 3),
    ohlc4: closes.map((_, i) => (opens[i] + highs[i] + lows[i] + closes[i]) / 4),
    hl: closes.map((_, i) => highs[i] - lows[i]),
  };

  const toSrc = (arg) => (isArr(arg) ? arg : Array(n).fill(Number(arg || 0)));

  const callFunc = (name, args) => {
    switch (name) {
      case 'sma': return smaSafe(toSrc(args[0] ?? closes), toLen(args[1], 20));
      case 'ema': return withCleanTail(toSrc(args[0] ?? closes), (t) => ema(t, toLen(args[1], 20)));
      case 'wma': return withCleanTail(toSrc(args[0] ?? closes), (t) => wma(t, toLen(args[1], 20)));
      case 'hma': return withCleanTail(toSrc(args[0] ?? closes), (t) => hma(t, toLen(args[1], 21)));
      case 'rsi': return withCleanTail(toSrc(args[0] ?? closes), (t) => rsi(t, toLen(args[1], 14)));
      case 'roc': return withCleanTail(toSrc(args[0] ?? closes), (t) => roc(t, toLen(args[1], 12)));
      case 'mom': return withCleanTail(toSrc(args[0] ?? closes), (t) => mom(t, toLen(args[1], 10)));
      case 'stddev': return rollingStddev(toSrc(args[0] ?? closes), toLen(args[1], 20));
      case 'highest': return rollingExtreme(toSrc(args[0] ?? highs), toLen(args[1], 20), true);
      case 'lowest': return rollingExtreme(toSrc(args[0] ?? lows), toLen(args[1], 20), false);
      case 'atr': return atr(candles, toLen(args[0], 14));
      case 'cci': return cci(candles, toLen(args[0], 20));
      case 'willr': return willr(candles, toLen(args[0], 14));
      case 'mfi': return mfi(candles, toLen(args[0], 14));
      case 'vwap': return vwap(candles);
      case 'abs': return mapUnary(args[0], n, Math.abs);
      case 'sqrt': return mapUnary(args[0], n, (x) => (x >= 0 ? Math.sqrt(x) : null));
      case 'log': return mapUnary(args[0], n, (x) => (x > 0 ? Math.log(x) : null));
      case 'min': return mapBinary(args[0] ?? 0, args[1] ?? 0, n, Math.min);
      case 'max': return mapBinary(args[0] ?? 0, args[1] ?? 0, n, Math.max);
      default:
        throw new Error(`Unknown function "${name}()"`);
    }
  };

  const tokens = tokenize(formula);
  if (!tokens.length) throw new Error('Formula cannot be empty');
  let pos = 0;
  const peek = () => tokens[pos];
  const take = () => tokens[pos++];

  const parseCmp = () => {
    let left = parseAdd();
    while (peek() && peek().t === 'op' && ['>', '<', '>=', '<=', '==', '!='].includes(peek().v)) {
      const op = take().v;
      const right = parseAdd();
      left = mapBinary(left, right, n, (a, b) => (
        op === '>' ? (a > b ? 1 : 0) : op === '<' ? (a < b ? 1 : 0) : op === '>=' ? (a >= b ? 1 : 0)
          : op === '<=' ? (a <= b ? 1 : 0) : op === '==' ? (a === b ? 1 : 0) : (a !== b ? 1 : 0)
      ));
    }
    return left;
  };

  const parseAdd = () => {
    let left = parseMul();
    while (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
      const op = take().v;
      const right = parseMul();
      left = mapBinary(left, right, n, (a, b) => (op === '+' ? a + b : a - b));
    }
    return left;
  };

  const parseMul = () => {
    let left = parseUnary();
    while (peek() && peek().t === 'op' && (peek().v === '*' || peek().v === '/' || peek().v === '%')) {
      const op = take().v;
      const right = parseUnary();
      left = mapBinary(left, right, n, (a, b) => {
        if (op === '*') return a * b;
        if (op === '/') return b === 0 ? null : a / b;
        return b === 0 ? null : a % b;
      });
    }
    return left;
  };

  const parseUnary = () => {
    if (peek() && peek().t === 'op' && (peek().v === '-' || peek().v === '+')) {
      const op = take().v;
      const val = parseUnary();
      return op === '-' ? mapUnary(val, n, (x) => -x) : val;
    }
    return parsePrimary();
  };

  const parsePrimary = () => {
    const tk = peek();
    if (!tk) throw new Error('Unexpected end of formula');
    if (tk.t === 'num') { take(); return tk.v; }
    if (tk.t === '(') {
      take();
      const val = parseCmp();
      if (!peek() || peek().t !== ')') throw new Error('Missing closing ")"');
      take();
      return val;
    }
    if (tk.t === 'id') {
      take();
      if (peek() && peek().t === '(') {
        take();
        const args = [];
        if (peek() && peek().t !== ')') {
          args.push(parseCmp());
          while (peek() && peek().t === ',') { take(); args.push(parseCmp()); }
        }
        if (!peek() || peek().t !== ')') throw new Error(`Missing ")" after ${tk.v}(...)`);
        take();
        return callFunc(tk.v, args);
      }
      if (seriesVars[tk.v] !== undefined) return seriesVars[tk.v];
      throw new Error(`Unknown variable "${tk.v}"`);
    }
    throw new Error(`Unexpected token "${tk.v}"`);
  };

  const out = parseCmp();
  if (pos < tokens.length) throw new Error(`Unexpected trailing "${tokens[pos].v}"`);
  return isArr(out) ? out : Array(n).fill(Number.isFinite(out) ? out : null);
}
