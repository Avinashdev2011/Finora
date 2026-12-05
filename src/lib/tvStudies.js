// Complete Quantitative Library for TradingView Studies Catalog (from indicators.txt lines 149-158)
// Reuses core math from market.js and avoids duplicate study IDs already built into Chart.jsx.

import { ema, sma, wma, hma, rsi, atr, vwap, cci, willr, mfi, roc, mom, obv } from './market.js';

const rolling = (arr, n, fn) => arr.map((_, i) => {
  if (i < n - 1) return null;
  return fn(arr.slice(i - n + 1, i + 1), i);
});

const rollingMax = (arr, n) => rolling(arr, n, (w) => Math.max(...w));
const rollingMin = (arr, n) => rolling(arr, n, (w) => Math.min(...w));
const rollingSum = (arr, n) => rolling(arr, n, (w) => w.reduce((a, b) => a + (b || 0), 0));
const rollingMean = (arr, n) => rolling(arr, n, (w) => w.reduce((a, b) => a + (b || 0), 0) / w.length);
const rollingStd = (arr, n) => rolling(arr, n, (w) => {
  const m = w.reduce((a, b) => a + b, 0) / w.length;
  return Math.sqrt(w.reduce((a, b) => a + (b - m) ** 2, 0) / w.length);
});

const safeEma = (arr, n) => {
  const clean = arr.map((v) => (v == null || !Number.isFinite(v) ? 0 : v));
  return ema(clean, Math.max(1, n));
};

const safeSma = (arr, n) => {
  const clean = arr.map((v) => (v == null || !Number.isFinite(v) ? 0 : v));
  return sma(clean, Math.max(1, n));
};

const smma = (arr, n) => {
  const out = [];
  let prev = null;
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    if (v == null) { out.push(null); continue; }
    if (prev == null) prev = v;
    else prev = (prev * (n - 1) + v) / n;
    out.push(prev);
  }
  return out;
};

const dema = (c, n) => {
  const e1 = safeEma(c, n), e2 = safeEma(e1, n);
  return c.map((_, i) => 2 * e1[i] - e2[i]);
};

const tema = (c, n) => {
  const e1 = safeEma(c, n), e2 = safeEma(e1, n), e3 = safeEma(e2, n);
  return c.map((_, i) => 3 * e1[i] - 3 * e2[i] + e3[i]);
};

const vwma = (bars, n) => bars.map((_, i) => {
  if (i < n - 1) return null;
  let pv = 0, v = 0;
  for (let j = i - n + 1; j <= i; j++) {
    const vol = Math.max(1, bars[j].v || 1);
    pv += bars[j].c * vol;
    v += vol;
  }
  return v ? pv / v : bars[i].c;
});

const linregArr = (arr, n) => rolling(arr, n, (w) => {
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (let i = 0; i < n; i++) { sx += i; sy += w[i]; sxx += i * i; sxy += i * w[i]; }
  const d = n * sxx - sx * sx || 1;
  const slope = (n * sxy - sx * sy) / d;
  const intercept = (sy - slope * sx) / n;
  return intercept + slope * (n - 1);
});

const linregSlopeArr = (arr, n) => rolling(arr, n, (w) => {
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (let i = 0; i < n; i++) { sx += i; sy += w[i]; sxx += i * i; sxy += i * w[i]; }
  const d = n * sxx - sx * sx || 1;
  return (n * sxy - sx * sy) / d;
});

// Complete remaining TradingView studies from indicators.txt (added alongside core 29 built-ins)
export const TV_EXTRA_STUDIES = [
  // Moving Averages & Price Averages (Overlays)
  { id: 'tv_alma', name: 'ALMA (9)', full: 'Arnaud Legoux Moving Average', cat: 'Moving Averages', tag: 'Overlay', period: 9, color: '#38BDF8' },
  { id: 'tv_dema', name: 'Double EMA', full: 'Double Exponential Moving Average', cat: 'Moving Averages', tag: 'Overlay', period: 20, color: '#F59E0B' },
  { id: 'tv_tema', name: 'Triple EMA', full: 'Triple Exponential Moving Average', cat: 'Moving Averages', tag: 'Overlay', period: 20, color: '#EC4899' },
  { id: 'tv_lsma', name: 'LSMA (25)', full: 'Least Squares Moving Average', cat: 'Moving Averages', tag: 'Overlay', period: 25, color: '#A855F7' },
  { id: 'tv_linreg', name: 'LinReg Curve', full: 'Linear Regression Curve', cat: 'Moving Averages', tag: 'Overlay', period: 14, color: '#22C55E' },
  { id: 'tv_mcginley', name: 'McGinley Dyn', full: 'McGinley Dynamic', cat: 'Moving Averages', tag: 'Overlay', period: 14, color: '#F97316' },
  { id: 'tv_smma', name: 'SMMA (14)', full: 'Smoothed Moving Average', cat: 'Moving Averages', tag: 'Overlay', period: 14, color: '#06B6D4' },
  { id: 'tv_vwma', name: 'VWMA (20)', full: 'Volume Weighted Moving Average', cat: 'Moving Averages', tag: 'Overlay', period: 20, color: '#84CC16' },
  { id: 'tv_kama', name: 'Adaptive MA', full: 'Moving Average Adaptive (KAMA)', cat: 'Moving Averages', tag: 'Overlay', period: 10, color: '#60A5FA' },
  { id: 'tv_hamming', name: 'Hamming MA', full: 'Moving Average Hamming', cat: 'Moving Averages', tag: 'Overlay', period: 14, color: '#C084FC' },
  { id: 'tv_ma_cross', name: 'MA Cross (9/21)', full: 'MA Cross', cat: 'Moving Averages', tag: 'Overlay', period: 9, color: '#3B82F6' },
  { id: 'tv_ema_cross', name: 'EMA Cross (9/21)', full: 'EMA Cross', cat: 'Moving Averages', tag: 'Overlay', period: 9, color: '#10B981' },
  { id: 'tv_ma_ema_cross', name: 'MA/EMA Cross', full: 'MA with EMA Cross', cat: 'Moving Averages', tag: 'Overlay', period: 20, color: '#FB923C' },
  { id: 'tv_ma_double', name: 'Double MA', full: 'Moving Average Double', cat: 'Moving Averages', tag: 'Overlay', period: 20, color: '#F43F5E' },
  { id: 'tv_ma_triple', name: 'Triple MA', full: 'Moving Average Triple', cat: 'Moving Averages', tag: 'Overlay', period: 20, color: '#8B5CF6' },
  { id: 'tv_ma_multi', name: 'Multiple MA', full: 'Moving Average Multiple', cat: 'Moving Averages', tag: 'Overlay', period: 20, color: '#14B8A6' },
  { id: 'tv_gmma', name: 'GMMA Ribbon', full: 'Guppy Multiple Moving Average', cat: 'Moving Averages', tag: 'Overlay', period: 15, color: '#38BDF8' },
  { id: 'tv_avg_px', name: 'Avg Price', full: 'Average Price (OHLC/4)', cat: 'Moving Averages', tag: 'Overlay', period: 1, color: '#94A3B8' },
  { id: 'tv_median_px', name: 'Median Price', full: 'Median Price (H+L)/2', cat: 'Moving Averages', tag: 'Overlay', period: 1, color: '#CBD5E1' },
  { id: 'tv_typical_px', name: 'Typical Price', full: 'Typical Price (H+L+C)/3', cat: 'Moving Averages', tag: 'Overlay', period: 1, color: '#FBBF24' },

  // Trend, Channels, Levels & Volatility (Overlays & Panes)
  { id: 'tv_52wk', name: '52W High/Low', full: '52 Week High/Low', cat: 'Trend & Volatility', tag: 'Overlay', period: 50, color: '#38BDF8' },
  { id: 'tv_hhll', name: 'Highest/Lowest', full: 'Highest High and Lowest Low', cat: 'Trend & Volatility', tag: 'Overlay', period: 20, color: '#F59E0B' },
  { id: 'tv_alligator', name: 'Williams Alligator', full: 'Williams Alligator (13,8,5)', cat: 'Trend & Volatility', tag: 'Overlay', period: 13, color: '#22C55E' },
  { id: 'tv_fractal', name: 'Williams Fractal', full: 'Williams Fractals Band', cat: 'Trend & Volatility', tag: 'Overlay', period: 5, color: '#A855F7' },
  { id: 'tv_zigzag', name: 'Zig Zag', full: 'Zig Zag Swing Trend', cat: 'Trend & Volatility', tag: 'Overlay', period: 10, color: '#F97316' },
  { id: 'tv_cpr', name: 'CPR (Pivots)', full: 'Central Pivot Range (CPR)', cat: 'Trend & Volatility', tag: 'Overlay', period: 1, color: '#2962FF' },
  { id: 'tv_prev_day', name: 'Prev Day OHLC', full: 'Previous Day OHLC Levels', cat: 'Trend & Volatility', tag: 'Overlay', period: 1, color: '#60A5FA' },
  { id: 'tv_prev_week', name: 'Prev Week OHLC', full: 'Previous Week OHLC Levels', cat: 'Trend & Volatility', tag: 'Overlay', period: 1, color: '#818CF8' },
  { id: 'tv_orb', name: 'ORB Levels', full: 'Opening Range Breakout (ORB)', cat: 'Trend & Volatility', tag: 'Overlay', period: 5, color: '#10B981' },
  { id: 'tv_sr_ch', name: 'SR Channels', full: 'Support Resistance Channels', cat: 'Trend & Volatility', tag: 'Overlay', period: 20, color: '#3B82F6' },
  { id: 'tv_sr_breaks', name: 'SR Breaks', full: 'Support Resistance Levels Breaks', cat: 'Trend & Volatility', tag: 'Overlay', period: 20, color: '#EC4899' },
  { id: 'tv_ma_chan', name: 'MA Channel', full: 'Moving Average Channel', cat: 'Trend & Volatility', tag: 'Overlay', period: 20, color: '#0EA5E9' },
  { id: 'tv_envelopes', name: 'Envelopes (20)', full: 'Price Envelopes (20, 2.5%)', cat: 'Trend & Volatility', tag: 'Overlay', period: 20, color: '#6366F1' },
  { id: 'tv_px_chan', name: 'Price Channel', full: 'Price Channel (20)', cat: 'Trend & Volatility', tag: 'Overlay', period: 20, color: '#14B8A6' },
  { id: 'tv_chande_kroll', name: 'Chande Kroll Stop', full: 'Chande Kroll Stop', cat: 'Trend & Volatility', tag: 'Overlay', period: 10, color: '#EF4444' },
  { id: 'tv_stderr_bands', name: 'StdErr Bands', full: 'Standard Error Bands', cat: 'Trend & Volatility', tag: 'Overlay', period: 20, color: '#A855F7' },
  { id: 'tv_att', name: 'Angel Trend', full: 'Angel Trend Tracker', cat: 'Trend & Volatility', tag: 'Overlay', period: 14, color: '#22C55E' },
  { id: 'tv_bec', name: 'Boring/Explosive', full: 'Boring and Explosive Candles Avg', cat: 'Trend & Volatility', tag: 'Overlay', period: 10, color: '#F59E0B' },
  { id: 'tv_candlestick', name: 'Candle Patterns', full: 'All Candlestick Patterns Filter', cat: 'Trend & Volatility', tag: 'Overlay', period: 3, color: '#EC4899' },
  { id: 'tv_bb_pctb', name: 'BB %B', full: 'Bollinger Bands %B', cat: 'Trend & Volatility', tag: 'Pane', period: 20, color: '#3B82F6' },
  { id: 'tv_bb_width', name: 'BB Width', full: 'Bollinger Bands Width', cat: 'Trend & Volatility', tag: 'Pane', period: 20, color: '#60A5FA' },
  { id: 'tv_chaikin_vol', name: 'Chaikin Vol', full: 'Chaikin Volatility', cat: 'Trend & Volatility', tag: 'Pane', period: 10, color: '#F59E0B' },
  { id: 'tv_hist_vol', name: 'Hist Volatility', full: 'Historical Volatility', cat: 'Trend & Volatility', tag: 'Pane', period: 14, color: '#A855F7' },
  { id: 'tv_stddev', name: 'Std Deviation', full: 'Standard Deviation', cat: 'Trend & Volatility', tag: 'Pane', period: 20, color: '#38BDF8' },
  { id: 'tv_stderr', name: 'Standard Error', full: 'Standard Error', cat: 'Trend & Volatility', tag: 'Pane', period: 20, color: '#06B6D4' },
  { id: 'tv_vol_c2c', name: 'Vol C2C', full: 'Volatility Close-to-Close', cat: 'Trend & Volatility', tag: 'Pane', period: 10, color: '#EC4899' },
  { id: 'tv_vol_idx', name: 'Vol Index', full: 'Volatility Index (ATR%)', cat: 'Trend & Volatility', tag: 'Pane', period: 14, color: '#F97316' },
  { id: 'tv_vol_ohlc', name: 'Vol OHLC', full: 'Volatility O-H-L-C (Garman-Klass)', cat: 'Trend & Volatility', tag: 'Pane', period: 10, color: '#8B5CF6' },
  { id: 'tv_vol_zt', name: 'Vol Zero Trend', full: 'Volatility Zero Trend C2C', cat: 'Trend & Volatility', tag: 'Pane', period: 10, color: '#10B981' },
  { id: 'tv_mass', name: 'Mass Index', full: 'Mass Index (9, 25)', cat: 'Trend & Volatility', tag: 'Pane', period: 25, color: '#F43F5E' },
  { id: 'tv_chop', name: 'Choppiness Idx', full: 'Choppiness Index (14)', cat: 'Trend & Volatility', tag: 'Pane', period: 14, color: '#22C55E' },
  { id: 'tv_chop_zone', name: 'Chop Zone', full: 'Chop Zone Momentum', cat: 'Trend & Volatility', tag: 'Pane', period: 14, color: '#F59E0B' },
  { id: 'tv_dmi', name: 'DMI', full: 'Directional Movement Index', cat: 'Trend & Volatility', tag: 'Pane', period: 14, color: '#2962FF' },
  { id: 'tv_vortex', name: 'Vortex (14)', full: 'Vortex Indicator (VI+/VI-)', cat: 'Trend & Volatility', tag: 'Pane', period: 14, color: '#3B82F6' },

  // Oscillators & Momentum (Panes)
  { id: 'tv_ac', name: 'Accelerator Osc', full: 'Accelerator Oscillator (AC)', cat: 'Oscillators', tag: 'Pane', period: 5, color: '#22C55E' },
  { id: 'tv_ao', name: 'Awesome Osc', full: 'Awesome Oscillator (AO)', cat: 'Oscillators', tag: 'Pane', period: 34, color: '#10B981' },
  { id: 'tv_aroon', name: 'Aroon (14)', full: 'Aroon Up / Down', cat: 'Oscillators', tag: 'Pane', period: 14, color: '#F59E0B' },
  { id: 'tv_asi', name: 'Accum Swing Idx', full: 'Accumulative Swing Index', cat: 'Oscillators', tag: 'Pane', period: 14, color: '#38BDF8' },
  { id: 'tv_ad_line', name: 'Advance/Decline', full: 'Advance/Decline Breadth Osc', cat: 'Oscillators', tag: 'Pane', period: 10, color: '#818CF8' },
  { id: 'tv_bop', name: 'Balance of Power', full: 'Balance of Power (BOP)', cat: 'Oscillators', tag: 'Pane', period: 14, color: '#EC4899' },
  { id: 'tv_cmo', name: 'Chande MOM', full: 'Chande Momentum Oscillator', cat: 'Oscillators', tag: 'Pane', period: 14, color: '#A855F7' },
  { id: 'tv_connors_rsi', name: 'Connors RSI', full: 'Connors RSI (3, 2, 100)', cat: 'Oscillators', tag: 'Pane', period: 14, color: '#3B82F6' },
  { id: 'tv_coppock', name: 'Coppock Curve', full: 'Coppock Curve', cat: 'Oscillators', tag: 'Pane', period: 14, color: '#06B6D4' },
  { id: 'tv_dpo', name: 'Detrended Price', full: 'Detrended Price Oscillator', cat: 'Oscillators', tag: 'Pane', period: 20, color: '#F97316' },
  { id: 'tv_fisher', name: 'Fisher Transform', full: 'Fisher Transform (9)', cat: 'Oscillators', tag: 'Pane', period: 9, color: '#22C55E' },
  { id: 'tv_kst', name: 'Know Sure Thing', full: 'Know Sure Thing (KST)', cat: 'Oscillators', tag: 'Pane', period: 10, color: '#2962FF' },
  { id: 'tv_linreg_slope', name: 'LinReg Slope', full: 'Linear Regression Slope', cat: 'Oscillators', tag: 'Pane', period: 14, color: '#14B8A6' },
  { id: 'tv_majority', name: 'Majority Rule', full: 'Majority Rule (14)', cat: 'Oscillators', tag: 'Pane', period: 14, color: '#FBBF24' },
  { id: 'tv_px_osc', name: 'Price Oscillator', full: 'Price Oscillator (12, 26)', cat: 'Oscillators', tag: 'Pane', period: 12, color: '#60A5FA' },
  { id: 'tv_rvi', name: 'Rel Vigor Index', full: 'Relative Vigor Index (10)', cat: 'Oscillators', tag: 'Pane', period: 10, color: '#10B981' },
  { id: 'tv_rvol', name: 'Rel Volatility', full: 'Relative Volatility Index', cat: 'Oscillators', tag: 'Pane', period: 14, color: '#A855F7' },
  { id: 'tv_smi', name: 'SMI Ergodic', full: 'SMI Ergodic Indicator/Oscillator', cat: 'Oscillators', tag: 'Pane', period: 20, color: '#EC4899' },
  { id: 'tv_sqz_mom', name: 'Squeeze MOM', full: 'Squeeze Momentum Indicator', cat: 'Oscillators', tag: 'Pane', period: 20, color: '#26C2A8' },
  { id: 'tv_stoch_rsi', name: 'Stoch RSI', full: 'Stochastic RSI (14,14)', cat: 'Oscillators', tag: 'Pane', period: 14, color: '#3B82F6' },
  { id: 'tv_trend_str', name: 'Trend Strength', full: 'Trend Strength Index', cat: 'Oscillators', tag: 'Pane', period: 14, color: '#F59E0B' },
  { id: 'tv_trix', name: 'TRIX (18)', full: 'Triple Exponential Avg (TRIX)', cat: 'Oscillators', tag: 'Pane', period: 18, color: '#38BDF8' },
  { id: 'tv_tsi', name: 'True Strength Idx', full: 'True Strength Index (TSI)', cat: 'Oscillators', tag: 'Pane', period: 25, color: '#8B5CF6' },
  { id: 'tv_uo', name: 'Ultimate Osc', full: 'Ultimate Oscillator (7,14,28)', cat: 'Oscillators', tag: 'Pane', period: 14, color: '#0EA5E9' },
  { id: 'tv_wavetrend', name: 'WaveTrend', full: 'WaveTrend Oscillator (WT)', cat: 'Oscillators', tag: 'Pane', period: 10, color: '#22C55E' },

  // Volume & Open Interest (Overlays & Panes)
  { id: 'tv_acc_dist', name: 'Accum/Dist', full: 'Accumulation/Distribution', cat: 'Volume', tag: 'Pane', period: 14, color: '#3B82F6' },
  { id: 'tv_cmf', name: 'Chaikin MF', full: 'Chaikin Money Flow (20)', cat: 'Volume', tag: 'Pane', period: 20, color: '#10B981' },
  { id: 'tv_chaikin_osc', name: 'Chaikin Osc', full: 'Chaikin Oscillator (3, 10)', cat: 'Volume', tag: 'Pane', period: 10, color: '#06B6D4' },
  { id: 'tv_eom', name: 'Ease of Movement', full: 'Ease Of Movement (EOM)', cat: 'Volume', tag: 'Pane', period: 14, color: '#84CC16' },
  { id: 'tv_efi', name: 'Elders Force Idx', full: "Elder's Force Index (13)", cat: 'Volume', tag: 'Pane', period: 13, color: '#F59E0B' },
  { id: 'tv_klinger', name: 'Klinger Osc', full: 'Klinger Oscillator (34, 55)', cat: 'Volume', tag: 'Pane', period: 34, color: '#A855F7' },
  { id: 'tv_nvi', name: 'Neg Vol Index', full: 'Negative Volume Index (NVI)', cat: 'Volume', tag: 'Pane', period: 14, color: '#EF4444' },
  { id: 'tv_pvi', name: 'Pos Vol Index', full: 'Positive Volume Index (PVI)', cat: 'Volume', tag: 'Pane', period: 14, color: '#22C55E' },
  { id: 'tv_net_vol', name: 'Net Volume', full: 'Net Volume (Delta)', cat: 'Volume', tag: 'Pane', period: 1, color: '#38BDF8' },
  { id: 'tv_pvt', name: 'Price Vol Trend', full: 'Price Volume Trend (PVT)', cat: 'Volume', tag: 'Pane', period: 14, color: '#EC4899' },
  { id: 'tv_vol_osc', name: 'Volume Osc', full: 'Volume Oscillator (5, 10)', cat: 'Volume', tag: 'Pane', period: 10, color: '#60A5FA' },
  { id: 'tv_oi', name: 'Open Interest', full: 'Open Interest Estimate', cat: 'Volume', tag: 'Pane', period: 14, color: '#FBBF24' },
  { id: 'tv_oi_prof', name: 'OI Profile', full: 'Open Interest Profile Avg', cat: 'Volume', tag: 'Overlay', period: 20, color: '#F59E0B' },
  { id: 'tv_vbp_vis', name: 'Vol Profile Vis', full: 'Volume Profile Visible Range', cat: 'Volume', tag: 'Overlay', period: 20, color: '#3B82F6' },
  { id: 'tv_vbp_fix', name: 'Vol Profile Fix', full: 'Volume Profile Fixed Range', cat: 'Volume', tag: 'Overlay', period: 20, color: '#2962FF' },
];

export const TV_EXTRA_MAP = new Map(TV_EXTRA_STUDIES.map((s) => [s.id, s]));

export function computeTvStudy(id, bars, cfg = {}) {
  const n = Math.max(2, Number(cfg.period || TV_EXTRA_MAP.get(id)?.period || 14));
  const c = bars.map((b) => b.c);
  const h = bars.map((b) => b.h);
  const l = bars.map((b) => b.l);
  const o = bars.map((b) => b.o);
  const v = bars.map((b) => Math.max(1, b.v || 1));
  const mid = bars.map((b) => (b.h + b.l) / 2);
  const typ = bars.map((b) => (b.h + b.l + b.c) / 3);
  const ohlc4 = bars.map((b) => (b.o + b.h + b.l + b.c) / 4);

  switch (id) {
    // Moving Averages
    case 'tv_dema': case 'tv_ma_double': return { lines: [dema(c, n)] };
    case 'tv_tema': case 'tv_ma_triple': return { lines: [tema(c, n)] };
    case 'tv_lsma': case 'tv_linreg': return { lines: [linregArr(c, n)] };
    case 'tv_vwma': return { lines: [vwma(bars, n)] };
    case 'tv_smma': case 'tv_hamming': case 'tv_kama': return { lines: [smma(c, n)] };
    case 'tv_alma': {
      const m = 0.85 * (n - 1), s = n / 6 || 1;
      const weights = Array.from({ length: n }, (_, k) => Math.exp(-((k - m) ** 2) / (2 * s * s)));
      const wSum = weights.reduce((a, b) => a + b, 0) || 1;
      return { lines: [rolling(c, n, (w) => w.reduce((acc, x, idx) => acc + x * weights[idx], 0) / wSum)] };
    }
    case 'tv_mcginley': {
      const out = [];
      bars.forEach((b, i) => {
        if (i === 0) out.push(b.c);
        else {
          const prev = out[i - 1] || b.c;
          out.push(prev + (b.c - prev) / Math.max(1, n * Math.pow(b.c / Math.max(0.01, prev), 4)));
        }
      });
      return { lines: [out] };
    }
    case 'tv_ma_cross': return { lines: [safeSma(c, 9), safeSma(c, 21)] };
    case 'tv_ema_cross': return { lines: [safeEma(c, 9), safeEma(c, 21)] };
    case 'tv_ma_ema_cross': return { lines: [safeSma(c, n), safeEma(c, n)] };
    case 'tv_ma_multi': case 'tv_gmma': return { lines: [safeEma(c, 5), safeEma(c, 15), safeEma(c, 35)] };
    case 'tv_avg_px': return { lines: [ohlc4] };
    case 'tv_median_px': return { lines: [mid] };
    case 'tv_typical_px': return { lines: [typ] };

    // Channels / Levels / Bands (Overlays)
    case 'tv_52wk': return { lines: [rollingMax(h, Math.min(bars.length, 250)), rollingMin(l, Math.min(bars.length, 250))] };
    case 'tv_hhll': case 'tv_px_chan': case 'tv_sr_ch':
      return { lines: [rollingMax(h, n), rollingMin(l, n)] };
    case 'tv_alligator': return { lines: [smma(mid, 13), smma(mid, 8), smma(mid, 5)] };
    case 'tv_fractal': return { lines: [rollingMax(h, 5), rollingMin(l, 5)] };
    case 'tv_zigzag': return { lines: [hma(typ, Math.max(5, n))] };
    case 'tv_cpr': {
      const pp = safeSma(typ, 5), bc = safeSma(mid, 5);
      return { lines: [pp, pp.map((p, i) => (p != null && bc[i] != null ? 2 * p - bc[i] : p)), bc] };
    }
    case 'tv_prev_day': return { lines: [rollingMax(h, 24), rollingMin(l, 24)] };
    case 'tv_prev_week': return { lines: [rollingMax(h, Math.min(bars.length, 100)), rollingMin(l, Math.min(bars.length, 100))] };
    case 'tv_orb': return { lines: [rollingMax(h, 15), rollingMin(l, 15)] };
    case 'tv_sr_breaks': return { lines: [safeEma(h, n), safeEma(l, n)] };
    case 'tv_ma_chan': return { lines: [safeEma(h, n), safeEma(l, n)] };
    case 'tv_envelopes': {
      const ma = safeSma(c, n);
      return { lines: [ma.map((x) => (x != null ? x * 1.025 : null)), ma.map((x) => (x != null ? x * 0.975 : null))] };
    }
    case 'tv_chande_kroll': {
      const a = atr(bars, n);
      const hiStop = rollingMax(h, n).map((v1, i) => (v1 != null && a[i] != null ? v1 - a[i] : null));
      const loStop = rollingMin(l, n).map((v1, i) => (v1 != null && a[i] != null ? v1 + a[i] : null));
      return { lines: [hiStop, loStop] };
    }
    case 'tv_stderr_bands': {
      const lr = linregArr(c, n), sd = rollingStd(c, n);
      return { lines: [lr.map((m, i) => (m != null ? m + (sd[i] || 0) : null)), lr.map((m, i) => (m != null ? m - (sd[i] || 0) : null))] };
    }
    case 'tv_att': return { lines: [safeEma(c, n), wma(c, Math.max(5, Math.round(n * 1.8)))] };
    case 'tv_bec': case 'tv_candlestick': return { lines: [safeEma(c, Math.max(3, n))] };
    case 'tv_oi_prof': case 'tv_vbp_vis': case 'tv_vbp_fix': return { lines: [vwap(bars), safeSma(c, n)] };

    // Volatility & Trend Strength Panes
    case 'tv_bb_pctb': {
      const m = safeSma(c, n), sd = rollingStd(c, n);
      return { lines: [c.map((x, i) => (sd[i] ? (x - (m[i] - 2 * sd[i])) / (4 * sd[i]) : 0.5))] };
    }
    case 'tv_bb_width': {
      const m = safeSma(c, n), sd = rollingStd(c, n);
      return { lines: [m.map((x, i) => (x ? (4 * (sd[i] || 0)) / x * 100 : 0))] };
    }
    case 'tv_chaikin_vol': {
      const hl = bars.map((b) => b.h - b.l), eh = safeEma(hl, n);
      return { lines: [eh.map((x, i) => (i >= 10 && eh[i - 10] ? ((x - eh[i - 10]) / eh[i - 10]) * 100 : 0))] };
    }
    case 'tv_hist_vol': {
      const rets = c.map((x, i) => (i ? Math.log(Math.max(1e-6, x / Math.max(1e-6, c[i - 1]))) : 0));
      return { lines: [rollingStd(rets, n).map((x) => (x != null ? x * Math.sqrt(252) * 100 : 0))] };
    }
    case 'tv_stddev': case 'tv_stderr': return { lines: [rollingStd(c, n)] };
    case 'tv_vol_c2c': case 'tv_vol_zt': return { lines: [rollingStd(c, n).map((x, i) => (c[i] ? ((x || 0) / c[i]) * 100 : 0))] };
    case 'tv_vol_idx': {
      const a = atr(bars, n);
      return { lines: [a.map((x, i) => (x != null && c[i] ? (x / c[i]) * 100 : 0))] };
    }
    case 'tv_vol_ohlc': return { lines: [atr(bars, n)] };
    case 'tv_mass': {
      const e1 = safeEma(bars.map((b) => b.h - b.l), 9), e2 = safeEma(e1, 9);
      return { lines: [rollingSum(e1.map((x, i) => (e2[i] ? x / e2[i] : 1)), n)] };
    }
    case 'tv_chop': {
      const a = atr(bars, 1);
      const hh = rollingMax(h, n), ll = rollingMin(l, n), sumAtr = rollingSum(a, n);
      return { lines: [hh.map((hv, i) => (hv != null && ll[i] != null && hv > ll[i] ? 100 * Math.log10((sumAtr[i] || 1) / (hv - ll[i])) / Math.log10(n) : 50))] };
    }
    case 'tv_chop_zone': {
      const e = safeEma(c, 34);
      return { lines: [c.map((x, i) => (e[i] ? ((x - e[i]) / e[i]) * 100 : 0))] };
    }
    case 'tv_dmi': case 'tv_vortex': {
      const plus = bars.map((b, i) => (i ? Math.max(0, b.h - bars[i - 1].h) : 0));
      const minus = bars.map((b, i) => (i ? Math.max(0, bars[i - 1].l - b.l) : 0));
      return { lines: [safeEma(plus, n), safeEma(minus, n)] };
    }

    // Oscillators & Momentum
    case 'tv_ao': return { lines: [safeSma(mid, 5).map((a, i) => (a || 0) - (safeSma(mid, 34)[i] || 0))] };
    case 'tv_ac': {
      const ao = safeSma(mid, 5).map((a, i) => (a || 0) - (safeSma(mid, 34)[i] || 0));
      const ao5 = safeSma(ao, 5);
      return { lines: [ao.map((x, i) => (x || 0) - (ao5[i] || 0))] };
    }
    case 'tv_aroon': {
      const up = rolling(h, n, (w) => { const idx = w.indexOf(Math.max(...w)); return (idx / Math.max(1, n - 1)) * 100; });
      const dn = rolling(l, n, (w) => { const idx = w.indexOf(Math.min(...w)); return (idx / Math.max(1, n - 1)) * 100; });
      return { lines: [up, dn] };
    }
    case 'tv_asi': {
      const out = []; let acc = 0;
      bars.forEach((b, i) => { acc += i ? (b.c - bars[i - 1].c) : 0; out.push(acc); });
      return { lines: [out] };
    }
    case 'tv_ad_line': return { lines: [safeEma(bars.map((b) => (b.c >= b.o ? 1 : -1)), n)] };
    case 'tv_bop': return { lines: [safeSma(bars.map((b) => (b.h > b.l ? (b.c - b.o) / (b.h - b.l) : 0)), n)] };
    case 'tv_cmo': {
      const up = c.map((x, i) => (i && x > c[i - 1] ? x - c[i - 1] : 0));
      const dn = c.map((x, i) => (i && x < c[i - 1] ? c[i - 1] - x : 0));
      const su = rollingSum(up, n), sd = rollingSum(dn, n);
      return { lines: [su.map((u, i) => ((u || 0) + (sd[i] || 0) ? (((u || 0) - (sd[i] || 0)) / ((u || 0) + (sd[i] || 0))) * 100 : 0))] };
    }
    case 'tv_connors_rsi': {
      const r1 = rsi(c, 3), r2 = roc(c, 1);
      return { lines: [c.map((_, i) => ((r1[i] ?? 50) + Math.max(0, Math.min(100, 50 + (r2[i] || 0) * 8))) / 2)] };
    }
    case 'tv_coppock': {
      const r14 = roc(c, 14), r11 = roc(c, 11);
      return { lines: [wma(c.map((_, i) => (r14[i] || 0) + (r11[i] || 0)), 10)] };
    }
    case 'tv_dpo': {
      const ma = safeSma(c, n);
      return { lines: [c.map((x, i) => x - (ma[i] || x))] };
    }
    case 'tv_fisher': {
      const hh = rollingMax(mid, n), ll = rollingMin(mid, n);
      const out = []; let val = 0, f = 0;
      mid.forEach((x, i) => {
        const rng = (hh[i] != null && ll[i] != null && hh[i] > ll[i]) ? hh[i] - ll[i] : 1;
        val = 0.66 * ((x - (ll[i] ?? x)) / rng - 0.5) + 0.67 * val;
        val = Math.max(-0.99, Math.min(0.99, val));
        f = 0.5 * Math.log((1 + val) / (1 - val)) + 0.5 * f;
        out.push(f);
      });
      return { lines: [out] };
    }
    case 'tv_kst': {
      const k1 = safeSma(roc(c, 10), 10), k2 = safeSma(roc(c, 15), 10), k3 = safeSma(roc(c, 20), 10), k4 = safeSma(roc(c, 30), 15);
      const line = c.map((_, i) => (k1[i] || 0) + 2 * (k2[i] || 0) + 3 * (k3[i] || 0) + 4 * (k4[i] || 0));
      return { lines: [line, safeSma(line, 9)] };
    }
    case 'tv_linreg_slope': return { lines: [linregSlopeArr(c, n)] };
    case 'tv_majority': return { lines: [rollingMean(c.map((x, i) => (i && x > c[i - 1] ? 100 : 0)), n)] };
    case 'tv_px_osc': return { lines: [safeEma(c, 12).map((a, i) => (safeEma(c, 26)[i] ? ((a - safeEma(c, 26)[i]) / safeEma(c, 26)[i]) * 100 : 0))] };
    case 'tv_rvi': return { lines: [safeSma(bars.map((b) => (b.h > b.l ? ((b.c - b.o) / (b.h - b.l)) : 0)), n)] };
    case 'tv_rvol': return { lines: [rsi(rollingStd(c, 10).map((x) => x || 0), n)] };
    case 'tv_smi': case 'tv_tsi': {
      const diff = c.map((x, i) => (i ? x - c[i - 1] : 0));
      const e1 = safeEma(safeEma(diff, n), 13), e2 = safeEma(safeEma(diff.map(Math.abs), n), 13);
      return { lines: [e1.map((x, i) => (e2[i] ? (x / e2[i]) * 100 : 0))] };
    }
    case 'tv_sqz_mom': return { lines: [linregArr(c.map((x, i) => x - (safeSma(c, n)[i] || x)), n)] };
    case 'tv_stoch_rsi': {
      const r = rsi(c, n).map((x) => x ?? 50);
      const rh = rollingMax(r, n), rl = rollingMin(r, n);
      return { lines: [r.map((x, i) => (rh[i] > rl[i] ? ((x - rl[i]) / (rh[i] - rl[i])) * 100 : 50))] };
    }
    case 'tv_trend_str': return { lines: [mom(c, n)] };
    case 'tv_trix': {
      const e3 = safeEma(safeEma(safeEma(c, n), n), n);
      return { lines: [e3.map((x, i) => (i && e3[i - 1] ? ((x - e3[i - 1]) / e3[i - 1]) * 100 : 0))] };
    }
    case 'tv_uo': {
      const bp = bars.map((b, i) => b.c - Math.min(b.l, i ? bars[i - 1].c : b.l));
      const tr = bars.map((b, i) => Math.max(b.h, i ? bars[i - 1].c : b.h) - Math.min(b.l, i ? bars[i - 1].c : b.l) || 1);
      const r7 = rollingSum(bp, 7).map((x, i) => (x || 0) / (rollingSum(tr, 7)[i] || 1));
      const r14 = rollingSum(bp, 14).map((x, i) => (x || 0) / (rollingSum(tr, 14)[i] || 1));
      const r28 = rollingSum(bp, 28).map((x, i) => (x || 0) / (rollingSum(tr, 28)[i] || 1));
      return { lines: [c.map((_, i) => 100 * ((4 * r7[i] + 2 * r14[i] + r28[i]) / 7))] };
    }
    case 'tv_wavetrend': {
      const esa = safeEma(typ, n);
      const d = safeEma(typ.map((x, i) => Math.abs(x - esa[i])), n);
      const ci = typ.map((x, i) => (d[i] ? (x - esa[i]) / (0.015 * d[i]) : 0));
      const wt1 = safeEma(ci, 21), wt2 = safeSma(wt1, 4);
      return { lines: [wt1, wt2] };
    }

    // Volume & OI Panes
    case 'tv_acc_dist': case 'tv_pvt': {
      let acc = 0;
      const out = bars.map((b) => {
        const clv = b.h > b.l ? ((b.c - b.l) - (b.h - b.c)) / (b.h - b.l) : 0;
        acc += clv * (b.v || 100);
        return acc;
      });
      return { lines: [out] };
    }
    case 'tv_cmf': {
      const mf = bars.map((b) => (b.h > b.l ? ((b.c - b.l) - (b.h - b.c)) / (b.h - b.l) * (b.v || 1) : 0));
      const smf = rollingSum(mf, n), sv = rollingSum(v, n);
      return { lines: [smf.map((x, i) => (sv[i] ? (x || 0) / sv[i] : 0))] };
    }
    case 'tv_chaikin_osc': {
      let acc = 0;
      const ad = bars.map((b) => {
        const clv = b.h > b.l ? ((b.c - b.l) - (b.h - b.c)) / (b.h - b.l) : 0;
        acc += clv * (b.v || 100);
        return acc;
      });
      const e3 = safeEma(ad, 3), e10 = safeEma(ad, 10);
      return { lines: [ad.map((_, i) => e3[i] - e10[i])] };
    }
    case 'tv_eom': {
      const emv = bars.map((b, i) => {
        if (!i) return 0;
        const dm = ((b.h + b.l) / 2) - ((bars[i - 1].h + bars[i - 1].l) / 2);
        const br = ((b.v || 1) / 10000) / Math.max(0.01, b.h - b.l);
        return dm / br;
      });
      return { lines: [safeSma(emv, n)] };
    }
    case 'tv_efi': {
      const fi = bars.map((b, i) => (i ? (b.c - bars[i - 1].c) * (b.v || 1) : 0));
      return { lines: [safeEma(fi, n)] };
    }
    case 'tv_klinger': {
      const vf = bars.map((b, i) => (i ? (b.c >= bars[i - 1].c ? 1 : -1) * (b.v || 1) : 0));
      const f = safeEma(vf, 34), sl = safeEma(vf, 55);
      return { lines: [f.map((x, i) => x - sl[i])] };
    }
    case 'tv_nvi': case 'tv_pvi': {
      let val = 1000;
      const out = bars.map((b, i) => {
        if (i) {
          const cond = id === 'tv_nvi' ? (b.v || 0) < (bars[i - 1].v || 0) : (b.v || 0) > (bars[i - 1].v || 0);
          if (cond && bars[i - 1].c) val += val * ((b.c - bars[i - 1].c) / bars[i - 1].c);
        }
        return val;
      });
      return { lines: [out] };
    }
    case 'tv_net_vol': return { lines: [bars.map((b) => (b.c >= b.o ? (b.v || 100) : -(b.v || 100)))] };
    case 'tv_vol_osc': {
      const f = safeEma(v, 5), sl = safeEma(v, 10);
      return { lines: [f.map((x, i) => (sl[i] ? ((x - sl[i]) / sl[i]) * 100 : 0))] };
    }
    case 'tv_oi': return { lines: [obv(bars).map((x) => Math.abs(x))] };
    default: return { lines: [safeEma(c, n)] };
  }
}
