import { useEffect, useRef, useState } from 'react';
import {
  createChart,
  CandlestickSeries,
  BarSeries,
  LineSeries,
  AreaSeries,
  HistogramSeries,
  ColorType,
  CrosshairMode,
  LineStyle,
} from 'lightweight-charts';
import {
  FiTrendingUp, FiTrendingDown, FiZap, FiBell, FiCopy, FiTrash2, FiBarChart2,
  FiSliders, FiX, FiMaximize2, FiMinimize2, FiMove, FiLock, FiUnlock, FiEye, FiEyeOff, FiPlay
} from 'react-icons/fi';

const CHART_INTERACTION_ON = {
  handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: true },
  handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
};
const CHART_INTERACTION_OFF = {
  handleScroll: { mouseWheel: false, pressedMouseMove: false, horzTouchDrag: false, vertTouchDrag: false },
  handleScale: { axisPressedMouseMove: false, mouseWheel: false, pinch: false },
};
import {
  M, META, agg, TF, ema, sma, rsi, macd, boll, heikinAshi, vwap, supertrend, atr, stoch,
  wma, hma, keltner, donchian, psar, ichimoku, pivots, adx, cci, willr, mfi, roc, mom, obv,
  ltp, chg, chgp, focusSymbol, seriesState
} from '../lib/market.js';
import { evaluateCustomFormula, DEFAULT_IND_CONFIG } from '../lib/customInd.js';
import { TV_EXTRA_STUDIES, computeTvStudy } from '../lib/tvStudies.js';
import { subscribe, getS, inst, mutate, notify, squareOff, reversePosition } from '../lib/engine.js';
import { fmt, pc, sg } from '../lib/util.js';
import { openTicket, openGTT } from '../lib/ui.js';
import { INDICATOR_CATALOG, PANE_INDICATOR_IDS } from './IndicatorsModal.jsx';
import {
  POINTER_TOOLS, ONE_CLICK_TOOLS, TEXT_PROMPT_TOOLS, FREEHAND_TOOLS, MULTI_POINT_COUNTS,
  renderDrawingItem, hitTestDrawing, renderSelectionHandles, drawingIntersectsRect, resolvePosPrices
} from '../lib/chartDraw.js';

const DRAW = new Map();
const HIST = new Map();
const REDO = new Map();
const SEL = new Map();
const CHART_REG = new Map();
const CHART_BARS_REG = new Map();
const DRAW_LISTENERS = new Set();
const SYNC_PEERS = new Set();
let nextSyncPeerId = 1;
const drawPrefs = { magnet: false, stayInMode: false, locked: false, hidden: false };
const notifyDraw = () => DRAW_LISTENERS.forEach((fn) => fn());
const ALL_IND_KEYS = INDICATOR_CATALOG.map((it) => it.id);

const getSelSet = (s) => {
  let set = SEL.get(s);
  if (!set) { set = new Set(); SEL.set(s, set); }
  return set;
};

const pushHistSnapshot = (s) => {
  const h = HIST.get(s) || [];
  h.push(JSON.stringify(DRAW.get(s) || []));
  if (h.length > 80) h.shift();
  HIST.set(s, h);
  REDO.set(s, []);
};

export const getSelectedCount = (s) => getSelSet(s).size;
export const hasDrawings = (s) => (DRAW.get(s)?.length || 0) > 0;
export const clearSelectedDrawings = (s) => {
  const set = getSelSet(s);
  if (!set.size) return;
  set.clear();
  notifyDraw();
};

export const getDrawPrefs = () => ({ ...drawPrefs });
export const setDrawPrefs = (patch) => {
  Object.assign(drawPrefs, patch);
  notifyDraw();
};
export const subscribeDraw = (fn) => {
  DRAW_LISTENERS.add(fn);
  return () => DRAW_LISTENERS.delete(fn);
};
export const zoomChart = (sym, factor = 0.72) => {
  const chart = CHART_REG.get(sym);
  if (!chart) return;
  const ts = chart.timeScale();
  if (factor === 'fit') {
    ts.fitContent();
    return;
  }
  if (factor === 'realtime') {
    ts.scrollToRealTime();
    return;
  }
  const range = ts.getVisibleLogicalRange();
  if (!range) return;
  const totalBars = CHART_BARS_REG.get(sym) || 0;
  const curSpan = Math.max(8, range.to - range.from);
  const maxSpan = Math.max(totalBars + 18, 220);
  const nextSpan = Math.max(10, Math.min(maxSpan, curSpan * factor));
  const atRightEdge = totalBars > 0 ? range.to >= totalBars - 4 : ts.scrollPosition() >= -4;
  if (atRightEdge) {
    const clampedTo = Math.max(nextSpan - 6, Math.min(totalBars + 12, range.to));
    ts.setVisibleLogicalRange({ from: clampedTo - nextSpan, to: clampedTo });
  } else {
    const mid = (range.from + range.to) / 2;
    const half = nextSpan / 2;
    ts.setVisibleLogicalRange({ from: mid - half, to: mid + half });
  }
};
export const canUndo = (s) => (HIST.get(s)?.length || 0) > 0;
export const canRedo = (s) => (REDO.get(s)?.length || 0) > 0;
export const commitDrawing = (s, item) => {
  pushHistSnapshot(s);
  const arr = DRAW.get(s) || [];
  arr.push(item);
  DRAW.set(s, arr);
  getSelSet(s).clear();
  notifyDraw();
};
export const deleteSelectedDrawings = (s) => {
  const arr = DRAW.get(s) || [];
  const sel = getSelSet(s);
  if (!sel.size) return 0;
  const idxs = [...sel].filter((i) => i >= 0 && i < arr.length).sort((a, b) => b - a);
  if (!idxs.length) { sel.clear(); notifyDraw(); return 0; }
  pushHistSnapshot(s);
  idxs.forEach((idx) => arr.splice(idx, 1));
  sel.clear();
  notifyDraw();
  return idxs.length;
};
export const clearDrawings = (s) => {
  const prev = DRAW.get(s) || [];
  if (!prev.length) return;
  pushHistSnapshot(s);
  DRAW.set(s, []);
  getSelSet(s).clear();
  notifyDraw();
};
export const undoDrawing = (s) => {
  const h = HIST.get(s);
  if (!h || !h.length) return;
  const r = REDO.get(s) || [];
  r.push(JSON.stringify(DRAW.get(s) || []));
  REDO.set(s, r);
  DRAW.set(s, JSON.parse(h.pop()));
  getSelSet(s).clear();
  notifyDraw();
};
export const redoDrawing = (s) => {
  const r = REDO.get(s);
  if (!r || !r.length) return;
  const h = HIST.get(s) || [];
  h.push(JSON.stringify(DRAW.get(s) || []));
  HIST.set(s, h);
  DRAW.set(s, JSON.parse(r.pop()));
  getSelSet(s).clear();
  notifyDraw();
};

function formatIstTick(unixSec, isDaily) {
  const d = new Date(unixSec * 1000);
  if (isDaily) {
    return d.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short' });
  }
  return d.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function buildAscBars(raw) {
  const out = [];
  let prevTime = -1;
  for (let i = 0; i < raw.length; i++) {
    const b = raw[i];
    const t = Math.floor(b.t / 1000);
    if (!Number.isFinite(t) || t <= prevTime) continue;
    prevTime = t;
    out.push({
      time: t,
      open: +b.o,
      high: +b.h,
      low: +b.l,
      close: +b.c,
      volume: +(b.v || 0),
    });
  }
  return out;
}

function getIntraBarStep(bars, tfSec = 300) {
  if (!bars || bars.length < 2) return tfSec;
  let minPositive = Infinity;
  const lim = Math.min(bars.length, 40);
  for (let i = 1; i < lim; i++) {
    const d = bars[i].time - bars[i - 1].time;
    if (d > 0 && d < minPositive) minPositive = d;
  }
  return Number.isFinite(minPositive) && minPositive > 0 ? minPositive : tfSec;
}

function timeToContinuousLogical(bars, t, tfSec = 300) {
  if (!bars || !bars.length || t == null) return null;
  const n = bars.length;
  const step = getIntraBarStep(bars, tfSec);
  if (t <= bars[0].time) return (t - bars[0].time) / step;
  if (t >= bars[n - 1].time) return (n - 1) + (t - bars[n - 1].time) / step;
  let lo = 0, hi = n - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (bars[mid].time <= t) lo = mid;
    else hi = mid;
  }
  const dt = bars[hi].time - bars[lo].time;
  return dt > 0 ? lo + (t - bars[lo].time) / dt : lo;
}

function logicalToContinuousTime(bars, logical, tfSec = 300) {
  if (!bars || !bars.length || logical == null || !Number.isFinite(logical)) return null;
  const n = bars.length;
  const step = getIntraBarStep(bars, tfSec);
  if (logical <= 0) return Math.round(bars[0].time + logical * step);
  if (logical >= n - 1) return Math.round(bars[n - 1].time + (logical - (n - 1)) * step);
  const i = Math.floor(logical);
  const frac = logical - i;
  return Math.round(bars[i].time + frac * (bars[i + 1].time - bars[i].time));
}

function timeToContinuousX(ts, bars, t, tfSec = 300) {
  if (!ts || t == null) return null;
  const exact = ts.timeToCoordinate(t);
  if (exact != null) return exact;
  if (!bars || !bars.length) return null;
  const logical = timeToContinuousLogical(bars, t, tfSec);
  if (logical != null) {
    const c = ts.logicalToCoordinate(logical);
    if (c != null) return c;
  }
  if (bars.length >= 2) {
    const x0 = ts.timeToCoordinate(bars[0].time);
    const x1 = ts.timeToCoordinate(bars[bars.length - 1].time);
    if (x0 != null && x1 != null && x1 !== x0) {
      return x0 + ((t - bars[0].time) / (bars[bars.length - 1].time - bars[0].time)) * (x1 - x0);
    }
  }
  return null;
}

function xToContinuousT(ts, bars, x, tfSec = 300) {
  if (!ts || x == null) return null;
  if (bars && bars.length >= 2) {
    const logical = ts.coordinateToLogical(x);
    if (logical != null && Number.isFinite(logical)) {
      return logicalToContinuousTime(bars, logical, tfSec);
    }
  }
  const exact = ts.coordinateToTime(x);
  if (exact != null) return exact;
  if (bars && bars.length >= 2) {
    const x0 = ts.timeToCoordinate(bars[0].time);
    const x1 = ts.timeToCoordinate(bars[bars.length - 1].time);
    if (x0 != null && x1 != null && x1 !== x0) {
      const frac = (x - x0) / (x1 - x0);
      return Math.round(bars[0].time + frac * (bars[bars.length - 1].time - bars[0].time));
    }
  }
  return null;
}

function syncChartPaneSizes(chart, host, activeIds, paneHeights, sigRef = null, force = false) {
  if (!chart || !host || !activeIds || !activeIds.length) return;
  try {
    const panes = chart.panes();
    if (!panes || panes.length <= 1) return;
    const totalH = Math.max(260, (host.clientHeight || 560) - 34);
    const desiredSubs = activeIds.map((pid) => {
      const v = paneHeights && paneHeights[pid];
      return Number.isFinite(v) && v >= 50 ? v : 115;
    });
    const rawSum = desiredSubs.reduce((a, b) => a + b, 0);
    const maxSubBudget = Math.max(140, Math.floor(totalH * 0.82));
    const scale = rawSum > maxSubBudget ? maxSubBudget / rawSum : 1;
    const finalSubs = desiredSubs.map((h) => Math.max(52, Math.round(h * scale)));
    const sig = `${totalH}|${activeIds.map((id, i) => `${id}:${finalSubs[i]}`).join(',')}`;
    if (!force && sigRef && sigRef.current === sig) return;
    if (sigRef) sigRef.current = sig;

    if (typeof panes[0].setStretchFactor === 'function') {
      const mainH = Math.max(110, totalH - finalSubs.reduce((a, b) => a + b, 0));
      const denom = mainH + finalSubs.reduce((a, b) => a + b, 0) || totalH;
      panes[0].setStretchFactor(mainH / denom);
      finalSubs.forEach((h, idx) => {
        const p = panes[idx + 1];
        if (p && typeof p.setStretchFactor === 'function') p.setStretchFactor(h / denom);
      });
    } else {
      const mainH = Math.max(110, totalH - finalSubs.reduce((a, b) => a + b, 0));
      panes[0].setHeight?.(mainH);
      finalSubs.forEach((h, idx) => {
        const p = panes[idx + 1];
        if (p) p.setHeight?.(h);
      });
    }
  } catch (e) {}
}

function getEffectivePaneIds({ ind, paneOrder, indConfig, customIndicators }) {
  const defaultPaneSet = new Set(PANE_INDICATOR_IDS);
  const customMap = new Map((customIndicators || []).map((c) => [c.id, c]));
  const wantsPane = (id) => {
    const ci = customMap.get(id);
    if (ci) return ci.placement !== 'Overlay';
    const pl = indConfig?.[id]?.placement;
    if (pl) return pl === 'Pane';
    return defaultPaneSet.has(id);
  };
  const seen = new Set();
  const ordered = [];
  const pushIf = (id) => {
    if (!seen.has(id) && ind[id] && wantsPane(id)) {
      seen.add(id);
      ordered.push(id);
    }
  };
  (paneOrder || []).forEach(pushIf);
  ALL_IND_KEYS.forEach(pushIf);
  (customIndicators || []).forEach((ci) => pushIf(ci.id));
  return ordered;
}

export default function Chart({
  sym,
  tf = '5m',
  type = 'candle',
  ind = {},
  tool = 'cursor',
  compact = false,
  showLegend = true,
  onBarHover = null,
  onToolDone = null,
  onIndValues = null,
  onRemoveInd = null,
  onMovePane = null,
  onPaneHeightsChange = null,
  onEditIndicator = null,
  onTogglePlacement = null,
  paneOrder = PANE_INDICATOR_IDS,
  paneHeights = {},
  customIndicators = [],
  indConfig = {},
  overrideBars = null,
  syncGroup = '',
  syncCrosshair = false,
  syncTime = false,
  syncRange = false,
}) {
  const hostRef = useRef(null);
  const drawCvRef = useRef(null);

  const chartRef = useRef(null);
  const mainSeriesRef = useRef(null);
  const volSeriesRef = useRef(null);
  const priceLinesRef = useRef([]);
  const barsRef = useRef([]);
  const pendDrawRef = useRef(null);
  const pointerPosRef = useRef(null);
  const brushRef = useRef(null);
  const marqueeRef = useRef(null);
  const dragDrawRef = useRef(null);
  const lastSigRef = useRef('');
  const lastLegendRef = useRef('');
  const lastIndStrRef = useRef('');
  const loadDataRef = useRef(null);
  const measureBoxesRef = useRef(null);
  const activePaneIdsRef = useRef([]);
  const paneApiMapRef = useRef(new Map());
  const savedRangeRef = useRef({ key: '', range: null });
  const liveHeightsRef = useRef(null);
  const lastBoxStrRef = useRef('');
  const mainPaneHRef = useRef(0);
  const lastPosSigRef = useRef('');
  const updatePosBoxesRef = useRef(null);
  const lastPaneSigRef = useRef('');
  const lastHostHRef = useRef(0);
  const lastDataSnapRef = useRef('');
  const lastPriceLinesSigRef = useRef('');
  const lastHoverTimeRef = useRef(null);
  const syncLockRef = useRef(false);

  const propsRef = useRef({
    sym, tf, type, ind, tool, compact, onBarHover, onToolDone, onIndValues,
    onRemoveInd, onMovePane, onPaneHeightsChange, onEditIndicator, onTogglePlacement,
    paneOrder, paneHeights, customIndicators, indConfig, overrideBars,
    syncGroup, syncCrosshair, syncTime, syncRange,
  });
  propsRef.current = {
    sym, tf, type, ind, tool, compact, onBarHover, onToolDone, onIndValues,
    onRemoveInd, onMovePane, onPaneHeightsChange, onEditIndicator, onTogglePlacement,
    paneOrder, paneHeights, customIndicators, indConfig, overrideBars,
    syncGroup, syncCrosshair, syncTime, syncRange,
  };

  const [lg, setLg] = useState(null);
  const [emptyState, setEmptyState] = useState('loading');
  const [ctxMenu, setCtxMenu] = useState(null);
  const [selCount, setSelCount] = useState(() => getSelectedCount(sym));
  const [drawVer, setDrawVer] = useState(0);
  const [indList, setIndList] = useState({});
  const [paneBoxes, setPaneBoxes] = useState([]);
  const [dragReorder, setDragReorder] = useState(null);
  const [livePosBoxes, setLivePosBoxes] = useState([]);
  const [chartTheme, setChartTheme] = useState(() => (
    typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'
  ));

  useEffect(() => {
    const syncSel = () => {
      setSelCount(getSelectedCount(propsRef.current.sym));
      setDrawVer((v) => v + 1);
    };
    syncSel();
    return subscribeDraw(syncSel);
  }, [sym]);

  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return;
    const syncTheme = () => {
      const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
      setChartTheme((prev) => (prev === next ? prev : next));
    };
    const mo = new MutationObserver(syncTheme);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, []);

  // Focus live tick polling on active symbol (project options to underlying)
  useEffect(() => {
    const om = String(sym || '').match(/^([A-Za-z0-9]+)\s+(\d+(?:\.\d+)?)\s+(CE|PE)$/);
    const pollSym = om ? om[1] : sym;
    if (META.get(pollSym)) focusSymbol(pollSym);
  }, [sym]);

  // Dismiss context menu on outside click / Escape
  useEffect(() => {
    if (!ctxMenu) return;
    const dismiss = () => setCtxMenu(null);
    const onKey = (e) => { if (e.key === 'Escape') setCtxMenu(null); };
    window.addEventListener('click', dismiss);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', dismiss);
      window.removeEventListener('keydown', onKey);
    };
  }, [ctxMenu]);

  // Draw overlay (All TradingView line, Gann/Fib, pattern, brush, projection, and marker tools)
  const renderOverlay = () => {
    const cv = drawCvRef.current;
    const host = hostRef.current;
    const chart = chartRef.current;
    const series = mainSeriesRef.current;
    if (!cv || !host) return;

    const W = host.clientWidth;
    const H = host.clientHeight;
    if (W < 20 || H < 20) return;

    const dpr = window.devicePixelRatio || 1;
    if (cv.width !== W * dpr || cv.height !== H * dpr) {
      cv.width = W * dpr;
      cv.height = H * dpr;
      cv.style.width = W + 'px';
      cv.style.height = H + 'px';
    }
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);

    if (!chart || !series) return;
    const ts = chart.timeScale();
    const curSym = propsRef.current.sym;
    const bars = barsRef.current;
    const tfSec = TF[propsRef.current.tf] || 5;
    const curLtp = ltp(curSym) || M[curSym]?.ltp || bars[bars.length - 1]?.close || 0;
    const mainPaneH = Math.max(80, mainPaneHRef.current || H);
    const env = {
      toX: (t) => timeToContinuousX(ts, bars, t, tfSec),
      toY: (p) => series.priceToCoordinate(p),
      W,
      H,
      bars,
      ltp: curLtp,
      isDark: chartTheme !== 'light' && (getS().theme || 'dark') !== 'light',
      fmtFn: fmt,
    };

    // Live Open Position(s) Up/Down Visual Band & Entry Guide
    if (!propsRef.current.overrideBars && curLtp > 0) {
      const livePositions = Object.entries(getS().positions || {}).filter(
        ([k, p]) => k.startsWith(curSym + '|') && p && p.qty !== 0
      );
      if (livePositions.length) {
        const yLtp = series.priceToCoordinate(curLtp);
        livePositions.forEach(([, pos]) => {
          const yEntry = series.priceToCoordinate(pos.avg);
          const isLong = pos.qty > 0;
          const pnl = (curLtp - pos.avg) * pos.qty;
          const inProfit = pnl >= 0;
          const bandRgb = inProfit ? '8, 153, 129' : '242, 54, 69';
          if (yEntry != null && yLtp != null) {
            const clippedTop = Math.max(0, Math.min(yEntry, yLtp));
            const clippedBot = Math.min(mainPaneH, Math.max(yEntry, yLtp));
            if (clippedBot > clippedTop) {
              g.save();
              const grad = g.createLinearGradient(0, yEntry, 0, yLtp);
              grad.addColorStop(0, `rgba(${bandRgb}, 0.04)`);
              grad.addColorStop(1, `rgba(${bandRgb}, 0.16)`);
              g.fillStyle = grad;
              g.fillRect(0, clippedTop, W, clippedBot - clippedTop);
              g.restore();
            }
            // Vertical Up/Down Movement Rail near price scale
            const barX = Math.max(12, W - 76);
            const yEClamp = Math.max(4, Math.min(mainPaneH - 4, yEntry));
            const yLClamp = Math.max(4, Math.min(mainPaneH - 4, yLtp));
            g.save();
            g.strokeStyle = inProfit ? '#089981' : '#F23645';
            g.lineWidth = 2.5;
            g.beginPath();
            g.moveTo(barX, yEClamp);
            g.lineTo(barX, yLClamp);
            g.stroke();
            g.fillStyle = inProfit ? '#089981' : '#F23645';
            g.beginPath();
            g.arc(barX, yLClamp, 3.8, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = isLong ? '#089981' : '#F23645';
            g.beginPath();
            g.arc(barX, yEClamp, 3, 0, Math.PI * 2);
            g.fill();
            g.restore();
          }
          if (yEntry != null && yEntry >= 2 && yEntry <= mainPaneH - 2) {
            g.save();
            g.strokeStyle = isLong ? 'rgba(8, 153, 129, 0.85)' : 'rgba(242, 54, 69, 0.85)';
            g.lineWidth = 1.25;
            g.setLineDash([5, 4]);
            g.beginPath();
            g.moveTo(0, yEntry);
            g.lineTo(W, yEntry);
            g.stroke();
            g.restore();
          }
        });
      }
    }

    if (!drawPrefs.hidden) {
      const items = DRAW.get(curSym) || [];
      const selSet = getSelSet(curSym);
      const isMulti = selSet.size > 1;
      items.forEach((d, idx) => {
        renderDrawingItem(g, d, env, false);
        if (selSet.has(idx)) {
          renderSelectionHandles(g, d, env, isMulti);
        }
      });
    }

    // Active marquee multi-select box preview
    if (marqueeRef.current) {
      const mq = marqueeRef.current;
      const rx = Math.min(mq.x1, mq.x2), ry = Math.min(mq.y1, mq.y2);
      const rw = Math.abs(mq.x2 - mq.x1), rh = Math.abs(mq.y2 - mq.y1);
      g.save();
      g.fillStyle = 'rgba(41, 98, 255, 0.12)';
      g.strokeStyle = '#3B82F6';
      g.lineWidth = 1.25;
      g.setLineDash([4, 3]);
      g.fillRect(rx, ry, rw, rh);
      g.strokeRect(rx, ry, rw, rh);
      g.restore();
    }

    // Active brush stroke preview
    if (brushRef.current && brushRef.current.pts.length > 1) {
      renderDrawingItem(g, brushRef.current, env, true);
    }

    // Active 2-point / multi-point / measure preview
    const pend = pendDrawRef.current;
    const ptr = pointerPosRef.current;
    if (pend && ptr) {
      const t2 = xToContinuousT(ts, bars, ptr.x, tfSec);
      const p2 = series.coordinateToPrice(ptr.y);
      if (t2 != null && p2 != null) {
        if (Array.isArray(pend.pts)) {
          renderDrawingItem(g, { k: pend.k, pts: [...pend.pts, { t: t2, p: p2 }] }, env, true);
        } else {
          renderDrawingItem(g, { k: propsRef.current.tool, a: pend, b: { t: t2, p: p2 } }, env, true);
        }
      }
    }
  };

  // Update live floating position tags anchored to entry Y & moving with LTP
  const updateLivePosBoxes = () => {
    const series = mainSeriesRef.current;
    const host = hostRef.current;
    const curSym = propsRef.current.sym;
    if (!series || !host || propsRef.current.overrideBars) {
      if (lastPosSigRef.current !== '') {
        lastPosSigRef.current = '';
        setLivePosBoxes([]);
      }
      return;
    }
    const S = getS();
    const entries = Object.entries(S.positions || {}).filter(
      ([k, p]) => k.startsWith(curSym + '|') && p && p.qty !== 0
    );
    if (!entries.length) {
      if (lastPosSigRef.current !== '') {
        lastPosSigRef.current = '';
        setLivePosBoxes([]);
      }
      return;
    }
    const curLtp = ltp(curSym) || barsRef.current[barsRef.current.length - 1]?.close || 0;
    const mainH = Math.max(120, mainPaneHRef.current || host.clientHeight || 300);
    const boxes = entries.map(([posKey, pos], idx) => {
      const isLong = pos.qty > 0;
      const refPx = curLtp > 0 ? curLtp : pos.avg;
      const pnl = (refPx - pos.avg) * pos.qty;
      const pctMove = pos.avg ? (((refPx - pos.avg) / pos.avg) * 100 * (isLong ? 1 : -1)) : 0;
      const rawY = series.priceToCoordinate(pos.avg);
      const yLtp = curLtp > 0 ? series.priceToCoordinate(curLtp) : null;
      const offscreenDir = rawY == null
        ? (refPx > pos.avg ? 'down' : 'up')
        : (rawY < 28 ? 'up' : rawY > mainH - 26 ? 'down' : null);
      const baseY = rawY != null ? rawY : (refPx > pos.avg ? mainH - 34 : 44);
      const clampedTop = Math.max(40, Math.min(mainH - 34, Math.round(baseY - 14) + idx * 28));
      return {
        key: posKey,
        product: pos.product,
        qty: pos.qty,
        avg: pos.avg,
        ltp: refPx,
        pnl,
        pctMove,
        isLong,
        inProfit: pnl >= 0,
        dirUp: refPx >= pos.avg,
        top: clampedTop,
        offscreenDir,
        yLtp: yLtp != null ? Math.max(40, Math.min(mainH - 28, Math.round(yLtp - 12))) : null,
      };
    });
    const sig = JSON.stringify(boxes.map((b) => [b.key, b.qty, b.avg, b.pnl.toFixed(2), b.top, b.yLtp, b.offscreenDir]));
    if (sig !== lastPosSigRef.current) {
      lastPosSigRef.current = sig;
      setLivePosBoxes(boxes);
    }
  };
  updatePosBoxesRef.current = updateLivePosBoxes;

  // Update position & open order price lines on the Y-axis
  const syncPriceLines = (force = false) => {
    const series = mainSeriesRef.current;
    if (!series) return;
    const curSym = propsRef.current.sym;
    const S = getS();
    const posEntries = Object.entries(S.positions || {}).filter(
      ([k, p]) => k.startsWith(curSym + '|') && p && p.qty !== 0
    );
    const openOrders = (S.orders || []).filter((o) => o.status === 'OPEN' && o.iid === curSym && o.price > 0);
    const plSig = JSON.stringify([
      curSym,
      posEntries.map(([k, p]) => [k, p.qty, p.avg]),
      openOrders.map((o) => [o.id, o.side, o.qty, o.price]),
    ]);

    if (force || plSig !== lastPriceLinesSigRef.current) {
      lastPriceLinesSigRef.current = plSig;
      priceLinesRef.current.forEach((pl) => {
        try { series.removePriceLine(pl); } catch (e) {}
      });
      priceLinesRef.current = [];

      posEntries.forEach(([, pos]) => {
        const isLong = pos.qty > 0;
        const pl = series.createPriceLine({
          price: pos.avg,
          color: isLong ? '#089981' : '#F23645',
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: '',
        });
        priceLinesRef.current.push(pl);
      });

      openOrders.forEach((o) => {
        const pl = series.createPriceLine({
          price: o.price,
          color: o.side === 'BUY' ? '#089981' : '#F23645',
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          axisLabelVisible: true,
          title: `${o.side} ${o.qty}`,
        });
        priceLinesRef.current.push(pl);
      });
    }
    updateLivePosBoxes();
  };

  // Build / rebuild chart series when sym, tf, type, ind, or theme changes
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const isDark = chartTheme !== 'light' && (getS().theme || 'dark') !== 'light';
    const bgCol = isDark ? '#0D1118' : '#FFFFFF';
    const textCol = isDark ? '#8B949E' : '#475569';
    const gridCol = isDark ? 'rgba(255, 255, 255, 0.038)' : 'rgba(15, 23, 42, 0.055)';
    const borderCol = isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(15, 23, 42, 0.14)';

    const chart = createChart(host, {
      autoSize: true,
      layout: {
        attributionLogo: false,
        background: { type: ColorType.Solid, color: bgCol },
        textColor: textCol,
        fontFamily: "'JetBrains Mono', Inter, system-ui, sans-serif",
        fontSize: 11,
        panes: {
          separatorColor: isDark ? 'rgba(148, 163, 184, 0.24)' : 'rgba(15, 23, 42, 0.18)',
          separatorHoverColor: 'rgba(148, 163, 184, 0.34)',
          enableResize: false,
        },
      },
      grid: {
        vertLines: { color: gridCol },
        horzLines: { color: gridCol },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: isDark ? 'rgba(148, 163, 184, 0.4)' : 'rgba(15, 23, 42, 0.35)',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: isDark ? '#1E2534' : '#334155',
        },
        horzLine: {
          color: isDark ? 'rgba(148, 163, 184, 0.4)' : 'rgba(15, 23, 42, 0.35)',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: isDark ? '#1E2534' : '#334155',
        },
      },
      rightPriceScale: {
        borderColor: borderCol,
        scaleMargins: { top: 0.12, bottom: ind.vol ? 0.22 : 0.08 },
      },
      timeScale: {
        borderColor: borderCol,
        timeVisible: tf !== '1D',
        secondsVisible: false,
        rightOffset: 6,
        barSpacing: compact ? 7 : 9,
        tickMarkFormatter: (time) => formatIstTick(time, tf === '1D'),
      },
      localization: {
        timeFormatter: (time) => formatIstTick(time, tf === '1D'),
      },
      ...CHART_INTERACTION_ON,
    });

    chartRef.current = chart;
    CHART_REG.set(sym, chart);

    // Create Main Price Series
    let mainSeries;
    if (type === 'bar') {
      mainSeries = chart.addSeries(BarSeries, {
        upColor: '#089981',
        downColor: '#F23645',
      });
    } else if (type === 'line') {
      mainSeries = chart.addSeries(LineSeries, {
        color: '#2962FF',
        lineWidth: 2,
        lastValueVisible: true,
        priceLineVisible: true,
      });
    } else if (type === 'area') {
      mainSeries = chart.addSeries(AreaSeries, {
        lineColor: '#2962FF',
        topColor: 'rgba(41, 98, 255, 0.32)',
        bottomColor: 'rgba(41, 98, 255, 0.02)',
        lineWidth: 2,
      });
    } else if (type === 'hollow') {
      mainSeries = chart.addSeries(CandlestickSeries, {
        upColor: 'rgba(0, 0, 0, 0)',
        downColor: '#F23645',
        borderVisible: true,
        borderUpColor: '#089981',
        borderDownColor: '#F23645',
        wickUpColor: '#089981',
        wickDownColor: '#F23645',
      });
    } else if (type === 'volcandle') {
      mainSeries = chart.addSeries(CandlestickSeries, {
        upColor: '#089981',
        downColor: '#F23645',
        borderVisible: true,
        borderUpColor: '#089981',
        borderDownColor: '#F23645',
        wickUpColor: '#089981',
        wickDownColor: '#F23645',
      });
    } else {
      mainSeries = chart.addSeries(CandlestickSeries, {
        upColor: '#089981',
        downColor: '#F23645',
        borderVisible: false,
        wickUpColor: '#089981',
        wickDownColor: '#F23645',
      });
    }
    mainSeriesRef.current = mainSeries;

    // Optional Volume Histogram
    let volSeries = null;
    if (ind.vol) {
      volSeries = chart.addSeries(HistogramSeries, {
        priceFormat: { type: 'volume' },
        priceScaleId: '',
        lastValueVisible: false,
        priceLineVisible: false,
      });
      volSeries.priceScale().applyOptions({
        scaleMargins: { top: 0.82, bottom: 0 },
      });
    }
    volSeriesRef.current = volSeries;

    const cfgOf = (id) => ({ ...(DEFAULT_IND_CONFIG[id] || {}), ...(propsRef.current.indConfig?.[id] || {}) });
    const oscSet = new Set(PANE_INDICATOR_IDS);
    const activePaneIds = getEffectivePaneIds(propsRef.current);
    activePaneIdsRef.current = activePaneIds;
    const paneOf = (id) => {
      const idx = activePaneIds.indexOf(id);
      return idx >= 0 ? idx + 1 : 0;
    };

    const mkLine = (opts, paneIdx, idForScale = null) => {
      const isOscOnMain = paneIdx === 0 && idForScale && oscSet.has(idForScale);
      return chart.addSeries(
        LineSeries,
        {
          lineWidth: 1.4,
          priceLineVisible: false,
          lastValueVisible: paneIdx > 0,
          ...(isOscOnMain ? { priceScaleId: 'ind-ov-' + idForScale } : {}),
          ...opts,
        },
        paneIdx,
      );
    };
    const addLevels = (s, lvls) => lvls.forEach(([price, color, title, style = LineStyle.Dashed]) => {
      if (!Number.isFinite(price)) return;
      s.createPriceLine({ price, color, lineWidth: 1, lineStyle: style, axisLabelVisible: !!title, title: title || '' });
    });

    // Built-in Indicators (each respects custom Period/Color/Width and Placement in Main Chart or Sub-Pane)
    const ov = {
      ema9: ind.ema9 ? mkLine({ color: cfgOf('ema9').color, lineWidth: cfgOf('ema9').width }, paneOf('ema9')) : null,
      ema: ind.ema ? mkLine({ color: cfgOf('ema').color, lineWidth: cfgOf('ema').width }, paneOf('ema')) : null,
      ema50: ind.ema50 ? mkLine({ color: cfgOf('ema50').color, lineWidth: cfgOf('ema50').width }, paneOf('ema50')) : null,
      ema200: ind.ema200 ? mkLine({ color: cfgOf('ema200').color, lineWidth: cfgOf('ema200').width }, paneOf('ema200')) : null,
      sma: ind.sma ? mkLine({ color: cfgOf('sma').color, lineWidth: cfgOf('sma').width }, paneOf('sma')) : null,
      sma200: ind.sma200 ? mkLine({ color: cfgOf('sma200').color, lineWidth: cfgOf('sma200').width }, paneOf('sma200')) : null,
      wma20: ind.wma20 ? mkLine({ color: cfgOf('wma20').color, lineWidth: cfgOf('wma20').width }, paneOf('wma20')) : null,
      hma: ind.hma ? mkLine({ color: cfgOf('hma').color, lineWidth: cfgOf('hma').width }, paneOf('hma')) : null,
      vwap: ind.vwap ? mkLine({ color: cfgOf('vwap').color, lineWidth: cfgOf('vwap').width }, paneOf('vwap')) : null,
      bb: ind.bb ? (() => {
        const p = paneOf('bb'), c = cfgOf('bb');
        return {
          up: mkLine({ color: c.color, lineWidth: c.width }, p),
          mid: mkLine({ color: '#FF6D00', lineWidth: c.width, lineStyle: LineStyle.Dashed }, p),
          lo: mkLine({ color: c.color, lineWidth: c.width }, p),
        };
      })() : null,
      kc: ind.kc ? (() => {
        const p = paneOf('kc'), c = cfgOf('kc');
        return {
          up: mkLine({ color: c.color, lineWidth: c.width }, p),
          mid: mkLine({ color: '#0284C7', lineWidth: 1.1, lineStyle: LineStyle.Dashed }, p),
          lo: mkLine({ color: c.color, lineWidth: c.width }, p),
        };
      })() : null,
      dc: ind.dc ? (() => {
        const p = paneOf('dc'), c = cfgOf('dc');
        return {
          up: mkLine({ color: c.color, lineWidth: c.width }, p),
          mid: mkLine({ color: '#FB923C', lineWidth: 1.1, lineStyle: LineStyle.Dotted }, p),
          lo: mkLine({ color: c.color, lineWidth: c.width }, p),
        };
      })() : null,
      psar: ind.psar ? mkLine({ color: cfgOf('psar').color, lineWidth: cfgOf('psar').width, lineStyle: LineStyle.Dotted }, paneOf('psar')) : null,
      ichimoku: ind.ichimoku ? (() => {
        const p = paneOf('ichimoku');
        return {
          tenkan: mkLine({ color: '#2962FF', lineWidth: 1.3 }, p),
          kijun: mkLine({ color: '#F23645', lineWidth: 1.3 }, p),
          spanA: mkLine({ color: 'rgba(8, 153, 129, 0.72)', lineWidth: 1.1 }, p),
          spanB: mkLine({ color: 'rgba(242, 54, 69, 0.72)', lineWidth: 1.1 }, p),
        };
      })() : null,
      pivots: ind.pivots ? (() => {
        const p = paneOf('pivots');
        return {
          pp: mkLine({ color: '#94A3B8', lineWidth: 1.2, lineStyle: LineStyle.Dashed }, p),
          r1: mkLine({ color: '#F23645', lineWidth: 1.1, lineStyle: LineStyle.Dotted }, p),
          s1: mkLine({ color: '#089981', lineWidth: 1.1, lineStyle: LineStyle.Dotted }, p),
        };
      })() : null,
      st: ind.st ? mkLine({ lineWidth: cfgOf('st').width }, paneOf('st')) : null,
    };

    const sp = {};
    if (ind.rsi) {
      const c = cfgOf('rsi'), p = paneOf('rsi');
      sp.rsi = mkLine({ color: c.color, lineWidth: c.width }, p, 'rsi');
      addLevels(sp.rsi, [[c.upper ?? 70, 'rgba(242, 54, 69, 0.72)', String(c.upper ?? 70)], [50, 'rgba(148, 163, 184, 0.32)', '', LineStyle.Dotted], [c.lower ?? 30, 'rgba(8, 153, 129, 0.72)', String(c.lower ?? 30)]]);
    }
    if (ind.macd) {
      const p = paneOf('macd');
      const scaleOpts = p === 0 ? { priceScaleId: 'ind-ov-macd' } : {};
      const hist = chart.addSeries(HistogramSeries, { priceLineVisible: false, lastValueVisible: false, ...scaleOpts }, p);
      const line = mkLine({ color: '#2962FF', lineWidth: 1.5, ...scaleOpts }, p, 'macd');
      const sigS = mkLine({ color: '#FF6D00', lineWidth: 1.4, ...scaleOpts }, p, 'macd');
      addLevels(line, [[0, 'rgba(148, 163, 184, 0.45)', '', LineStyle.Dotted]]);
      sp.macd = { hist, line, sig: sigS };
    }
    if (ind.stoch) {
      const c = cfgOf('stoch'), p = paneOf('stoch');
      const kS = mkLine({ color: c.color, lineWidth: c.width }, p, 'stoch');
      const dS = mkLine({ color: '#FF6D00', lineWidth: 1.4 }, p, 'stoch');
      addLevels(kS, [[c.upper ?? 80, 'rgba(242, 54, 69, 0.72)', String(c.upper ?? 80)], [c.lower ?? 20, 'rgba(8, 153, 129, 0.72)', String(c.lower ?? 20)]]);
      sp.stoch = { k: kS, d: dS };
    }
    if (ind.atr) {
      const c = cfgOf('atr');
      sp.atr = mkLine({ color: c.color, lineWidth: c.width }, paneOf('atr'), 'atr');
    }
    if (ind.adx) {
      const c = cfgOf('adx'), p = paneOf('adx');
      const adxS = mkLine({ color: c.color, lineWidth: c.width }, p, 'adx');
      const pdiS = mkLine({ color: '#089981', lineWidth: 1.3 }, p, 'adx');
      const mdiS = mkLine({ color: '#F23645', lineWidth: 1.3 }, p, 'adx');
      addLevels(adxS, [[25, 'rgba(148, 163, 184, 0.45)', '25']]);
      sp.adx = { adx: adxS, pdi: pdiS, mdi: mdiS };
    }
    if (ind.cci) {
      const c = cfgOf('cci');
      sp.cci = mkLine({ color: c.color, lineWidth: c.width }, paneOf('cci'), 'cci');
      addLevels(sp.cci, [[c.upper ?? 100, 'rgba(242, 54, 69, 0.65)', `+${c.upper ?? 100}`], [0, 'rgba(148, 163, 184, 0.35)', '', LineStyle.Dotted], [c.lower ?? -100, 'rgba(8, 153, 129, 0.65)', String(c.lower ?? -100)]]);
    }
    if (ind.willr) {
      const c = cfgOf('willr');
      sp.willr = mkLine({ color: c.color, lineWidth: c.width }, paneOf('willr'), 'willr');
      addLevels(sp.willr, [[c.upper ?? -20, 'rgba(242, 54, 69, 0.65)', String(c.upper ?? -20)], [c.lower ?? -80, 'rgba(8, 153, 129, 0.65)', String(c.lower ?? -80)]]);
    }
    if (ind.mfi) {
      const c = cfgOf('mfi');
      sp.mfi = mkLine({ color: c.color, lineWidth: c.width }, paneOf('mfi'), 'mfi');
      addLevels(sp.mfi, [[c.upper ?? 80, 'rgba(242, 54, 69, 0.65)', String(c.upper ?? 80)], [c.lower ?? 20, 'rgba(8, 153, 129, 0.65)', String(c.lower ?? 20)]]);
    }
    if (ind.roc) {
      const c = cfgOf('roc');
      sp.roc = mkLine({ color: c.color, lineWidth: c.width }, paneOf('roc'), 'roc');
      addLevels(sp.roc, [[0, 'rgba(148, 163, 184, 0.45)', '0', LineStyle.Dotted]]);
    }
    if (ind.mom) {
      const c = cfgOf('mom');
      sp.mom = mkLine({ color: c.color, lineWidth: c.width }, paneOf('mom'), 'mom');
      addLevels(sp.mom, [[0, 'rgba(148, 163, 184, 0.45)', '0', LineStyle.Dotted]]);
    }
    if (ind.obv) {
      const c = cfgOf('obv');
      sp.obv = mkLine({ color: c.color, lineWidth: c.width, priceFormat: { type: 'volume' } }, paneOf('obv'), 'obv');
    }

    // Active Custom Formula Indicators (user-created overlays or sub-panes)
    const customSeriesList = [];
    (propsRef.current.customIndicators || []).forEach((ci) => {
      if (!ind[ci.id]) return;
      const pIdx = paneOf(ci.id);
      const col = ci.color || '#3B82F6';
      const w = Math.max(1, Math.min(4, Number(ci.width) || 1.6));
      let sObj;
      if (ci.plotType === 'hist') {
        sObj = chart.addSeries(HistogramSeries, { color: col, priceLineVisible: false, lastValueVisible: pIdx > 0 }, pIdx);
      } else if (ci.plotType === 'area') {
        sObj = chart.addSeries(AreaSeries, { lineColor: col, topColor: col + '44', bottomColor: col + '06', lineWidth: w, priceLineVisible: false, lastValueVisible: pIdx > 0 }, pIdx);
      } else {
        sObj = chart.addSeries(LineSeries, { color: col, lineWidth: w, priceLineVisible: false, lastValueVisible: pIdx > 0 }, pIdx);
      }
      if (ci.refLevel) {
        String(ci.refLevel).split(',').map((v) => parseFloat(v.trim())).filter(Number.isFinite).forEach((lvl) => {
          sObj.createPriceLine({ price: lvl, color: 'rgba(148, 163, 184, 0.5)', lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title: String(lvl) });
        });
      }
      customSeriesList.push({ ci, series: sObj });
    });

    // Extended TradingView Studies from indicators.txt (89 additional studies)
    const tvStudyList = [];
    TV_EXTRA_STUDIES.forEach((stMeta) => {
      if (!ind[stMeta.id]) return;
      const c = cfgOf(stMeta.id);
      const pIdx = paneOf(stMeta.id);
      const col = c.color || stMeta.color || '#38BDF8';
      const w = Math.max(1, Math.min(4, Number(c.width) || 1.5));
      const palette = [col, '#F59E0B', '#22C55E'];
      const seriesArr = [mkLine({ color: palette[0], lineWidth: w }, pIdx, stMeta.id)];
      if (['tv_ma_cross', 'tv_ema_cross', 'tv_ma_ema_cross', 'tv_52wk', 'tv_hhll', 'tv_px_chan', 'tv_sr_ch',
        'tv_prev_day', 'tv_prev_week', 'tv_orb', 'tv_sr_breaks', 'tv_ma_chan', 'tv_envelopes', 'tv_chande_kroll',
        'tv_stderr_bands', 'tv_att', 'tv_oi_prof', 'tv_vbp_vis', 'tv_vbp_fix', 'tv_dmi', 'tv_vortex', 'tv_aroon',
        'tv_kst', 'tv_wavetrend', 'tv_fractal'].includes(stMeta.id)) {
        seriesArr.push(mkLine({ color: palette[1], lineWidth: Math.max(1, w - 0.2) }, pIdx, stMeta.id));
      }
      if (['tv_ma_multi', 'tv_gmma', 'tv_alligator', 'tv_cpr'].includes(stMeta.id)) {
        seriesArr.push(mkLine({ color: palette[1], lineWidth: Math.max(1, w - 0.2) }, pIdx, stMeta.id));
        seriesArr.push(mkLine({ color: palette[2], lineWidth: Math.max(1, w - 0.2) }, pIdx, stMeta.id));
      }
      tvStudyList.push({ meta: stMeta, cfg: c, seriesArr });
    });

    const pMap = new Map();
    const initPanes = chart.panes();
    activePaneIds.forEach((pid, idx) => {
      if (initPanes[idx + 1]) pMap.set(pid, initPanes[idx + 1]);
    });
    paneApiMapRef.current = pMap;

    const measurePaneBoxes = () => {
      try {
        const panes = chart.panes();
        const hostRect = host.getBoundingClientRect();
        const orderedIds = activePaneIdsRef.current || [];
        const boxes = [];
        let accTop = 0;
        for (let i = 0; i < panes.length; i++) {
          const p = panes[i];
          const el = typeof p.getHTMLElement === 'function' ? p.getHTMLElement() : null;
          let top = accTop;
          let height = p.getHeight();
          if (el) {
            const er = el.getBoundingClientRect();
            if (er.height > 0) {
              top = Math.round(er.top - hostRect.top);
              height = Math.round(er.height);
            }
          }
          accTop = top + height + 1;
          boxes.push({ idx: i, pid: i === 0 ? 'main' : orderedIds[i - 1], top, height });
        }
        mainPaneHRef.current = boxes[0]?.height || hostRect.height;
        const sigBox = JSON.stringify(boxes);
        if (sigBox !== lastBoxStrRef.current) {
          lastBoxStrRef.current = sigBox;
          setPaneBoxes(boxes);
        }
      } catch (e) {}
    };
    measureBoxesRef.current = measurePaneBoxes;

    const applyPaneHeights = (force = false) => {
      syncChartPaneSizes(
        chart,
        host,
        activePaneIdsRef.current,
        liveHeightsRef.current || propsRef.current.paneHeights,
        lastPaneSigRef,
        force,
      );
      lastHostHRef.current = host.clientHeight || 0;
      requestAnimationFrame(measurePaneBoxes);
    };

    const loadAllData = (fit = false) => {
      const customBars = propsRef.current.overrideBars;
      const isOverride = Array.isArray(customBars) && customBars.length > 0;
      const raw = isOverride ? customBars : agg(sym, TF[tf] || 5);
      if (!raw || !raw.length) {
        setEmptyState(isOverride ? 'ok' : seriesState(sym, TF[tf] || 5));
        barsRef.current = [];
        return;
      }
      setEmptyState('ok');

      const transformed = type === 'heikin' ? heikinAshi(raw) : raw;
      const bars = buildAscBars(transformed);
      if (!bars.length) return;

      // Only overlay today's live LTP when rendering live real-time data (never in historical Simulator mode)
      if (!isOverride) {
        const livePx = ltp(sym) || M[sym]?.ltp || 0;
        if (livePx > 0) {
          const last = bars[bars.length - 1];
          last.close = +livePx;
          if (livePx > last.high) last.high = +livePx;
          if (livePx < last.low) last.low = +livePx;
        }
      }

      barsRef.current = bars;
      CHART_BARS_REG.set(sym, bars.length);
      const closes = bars.map((b) => b.close);
      const rawLike = bars.map((b) => ({ t: b.time * 1000, o: b.open, h: b.high, l: b.low, c: b.close, v: b.volume }));
      const lastBar = bars[bars.length - 1];
      const nIdx = bars.length - 1;

      const sig = `${sym}|${tf}|${type}|${isOverride ? 'OV' : 'LIVE'}|${bars.length}|${bars[0].time}|${lastBar.time}`;
      const isNewDataset = sig !== lastSigRef.current;
      const snapKey = `${sig}|${lastBar.close}|${lastBar.high}|${lastBar.low}|${lastBar.volume}`;
      if (!isNewDataset && snapKey === lastDataSnapRef.current) {
        syncPriceLines(false);
        return;
      }
      lastDataSnapRef.current = snapKey;

      const styleBar = (b, idx, arr) => {
        if (type !== 'volcandle') return b;
        const start = Math.max(0, idx - 19);
        let sumV = 0;
        for (let j = start; j <= idx; j++) sumV += arr[j].volume || 0;
        const avgV = sumV / Math.max(1, idx - start + 1) || 1;
        const ratio = (b.volume || 0) / avgV;
        const up = b.close >= b.open;
        const fill = ratio >= 1.5
          ? (up ? '#059669' : '#E11D48')
          : ratio >= 0.8
            ? (up ? 'rgba(16, 185, 129, 0.72)' : 'rgba(244, 63, 94, 0.72)')
            : (up ? 'rgba(16, 185, 129, 0.28)' : 'rgba(244, 63, 94, 0.28)');
        const edge = up ? '#10B981' : '#F43F5E';
        return { ...b, color: fill, borderColor: edge, wickColor: edge };
      };

      if (isNewDataset) {
        lastSigRef.current = sig;
        if (type === 'line' || type === 'area') {
          mainSeries.setData(bars.map((b) => ({ time: b.time, value: b.close })));
        } else {
          mainSeries.setData(type === 'volcandle' ? bars.map((b, i) => styleBar(b, i, bars)) : bars);
        }
        if (volSeries) {
          volSeries.setData(bars.map((b) => ({
            time: b.time,
            value: b.volume,
            color: b.close >= b.open ? 'rgba(8, 153, 129, 0.38)' : 'rgba(242, 54, 69, 0.38)',
          })));
        }
      } else {
        if (type === 'line' || type === 'area') {
          mainSeries.update({ time: lastBar.time, value: lastBar.close });
        } else {
          mainSeries.update(styleBar(lastBar, bars.length - 1, bars));
        }
        if (volSeries) {
          volSeries.update({
            time: lastBar.time,
            value: lastBar.volume,
            color: lastBar.close >= lastBar.open ? 'rgba(8, 153, 129, 0.38)' : 'rgba(242, 54, 69, 0.38)',
          });
        }
      }

      const toLine = (arr) => bars.map((b, i) => (arr[i] != null && Number.isFinite(+arr[i]) ? { time: b.time, value: +arr[i] } : null)).filter(Boolean);
      const updLast = (s, arr) => {
        if (!s) return;
        if (isNewDataset) s.setData(toLine(arr));
        else if (arr[nIdx] != null && Number.isFinite(+arr[nIdx])) s.update({ time: lastBar.time, value: +arr[nIdx] });
      };
      const indVals = {};
      if (volSeries) indVals.vol = fmt(lastBar.volume, 0);

      // Single-line Overlays (with dynamic Periods)
      const simpleOverlays = [
        ['ema9', ov.ema9, () => ema(closes, cfgOf('ema9').period || 9), 2],
        ['ema', ov.ema, () => ema(closes, cfgOf('ema').period || 20), 2],
        ['ema50', ov.ema50, () => ema(closes, cfgOf('ema50').period || 50), 2],
        ['ema200', ov.ema200, () => ema(closes, cfgOf('ema200').period || 200), 2],
        ['sma', ov.sma, () => sma(closes, cfgOf('sma').period || 50), 2],
        ['sma200', ov.sma200, () => sma(closes, cfgOf('sma200').period || 200), 2],
        ['wma20', ov.wma20, () => wma(closes, cfgOf('wma20').period || 20), 2],
        ['hma', ov.hma, () => hma(closes, cfgOf('hma').period || 21), 2],
        ['vwap', ov.vwap, () => vwap(rawLike), 2],
        ['psar', ov.psar, () => psar(rawLike, cfgOf('psar').step || 0.02, cfgOf('psar').maxAf || 0.2), 2],
      ];
      simpleOverlays.forEach(([key, seriesObj, calcFn, dec]) => {
        if (!seriesObj) return;
        const arr = calcFn();
        updLast(seriesObj, arr);
        if (arr[nIdx] != null) indVals[key] = fmt(arr[nIdx], dec);
      });

      if (ov.bb) {
        const b = boll(closes, cfgOf('bb').period || 20, cfgOf('bb').mult || 2);
        updLast(ov.bb.up, b.up); updLast(ov.bb.mid, b.mid); updLast(ov.bb.lo, b.lo);
        if (b.mid[nIdx] != null) indVals.bb = `${fmt(b.up[nIdx], 1)} / ${fmt(b.lo[nIdx], 1)}`;
      }
      if (ov.kc) {
        const k = keltner(rawLike, cfgOf('kc').period || 20, cfgOf('kc').mult || 2);
        updLast(ov.kc.up, k.up); updLast(ov.kc.mid, k.mid); updLast(ov.kc.lo, k.lo);
        if (k.mid[nIdx] != null) indVals.kc = `${fmt(k.up[nIdx], 1)} / ${fmt(k.lo[nIdx], 1)}`;
      }
      if (ov.dc) {
        const d = donchian(rawLike, cfgOf('dc').period || 20);
        updLast(ov.dc.up, d.up); updLast(ov.dc.mid, d.mid); updLast(ov.dc.lo, d.lo);
        if (d.mid[nIdx] != null) indVals.dc = `${fmt(d.up[nIdx], 1)} / ${fmt(d.lo[nIdx], 1)}`;
      }
      if (ov.ichimoku) {
        const ic = ichimoku(rawLike);
        updLast(ov.ichimoku.tenkan, ic.tenkan); updLast(ov.ichimoku.kijun, ic.kijun);
        updLast(ov.ichimoku.spanA, ic.spanA); updLast(ov.ichimoku.spanB, ic.spanB);
        if (ic.tenkan[nIdx] != null) indVals.ichimoku = `${fmt(ic.tenkan[nIdx], 1)} / ${fmt(ic.kijun[nIdx] || 0, 1)}`;
      }
      if (ov.pivots) {
        const pv = pivots(rawLike);
        updLast(ov.pivots.pp, pv.pp); updLast(ov.pivots.r1, pv.r1); updLast(ov.pivots.s1, pv.s1);
        if (pv.pp[nIdx] != null) indVals.pivots = `PP ${fmt(pv.pp[nIdx], 1)}`;
      }
      if (ov.st) {
        const stData = supertrend(rawLike, cfgOf('st').period || 10, cfgOf('st').mult || 3);
        if (isNewDataset) {
          ov.st.setData(bars.map((b, i) => (stData.line[i] != null ? {
            time: b.time, value: +stData.line[i], color: stData.dir[i] === 1 ? '#089981' : '#F23645',
          } : null)).filter(Boolean));
        } else if (stData.line[nIdx] != null) {
          ov.st.update({ time: lastBar.time, value: +stData.line[nIdx], color: stData.dir[nIdx] === 1 ? '#089981' : '#F23645' });
        }
        if (stData.line[nIdx] != null) indVals.st = fmt(stData.line[nIdx], 2);
      }

      // Oscillators & Momentum (with dynamic Periods)
      const simplePanes = [
        ['rsi', sp.rsi, () => rsi(closes, cfgOf('rsi').period || 14), 1],
        ['atr', sp.atr, () => atr(rawLike, cfgOf('atr').period || 14), 2],
        ['cci', sp.cci, () => cci(rawLike, cfgOf('cci').period || 20), 1],
        ['willr', sp.willr, () => willr(rawLike, cfgOf('willr').period || 14), 1],
        ['mfi', sp.mfi, () => mfi(rawLike, cfgOf('mfi').period || 14), 1],
        ['roc', sp.roc, () => roc(closes, cfgOf('roc').period || 12), 2],
        ['mom', sp.mom, () => mom(closes, cfgOf('mom').period || 10), 2],
        ['obv', sp.obv, () => obv(rawLike), 0],
      ];
      simplePanes.forEach(([key, seriesObj, calcFn, dec]) => {
        if (!seriesObj) return;
        const arr = calcFn();
        updLast(seriesObj, arr);
        if (arr[nIdx] != null) indVals[key] = dec === 0 ? fmt(arr[nIdx], 0) : Number(arr[nIdx]).toFixed(dec);
      });

      if (sp.macd) {
        const mc = macd(closes);
        if (isNewDataset) {
          sp.macd.hist.setData(bars.map((b, i) => ({
            time: b.time, value: +mc.h[i], color: mc.h[i] >= 0 ? 'rgba(8, 153, 129, 0.55)' : 'rgba(242, 54, 69, 0.55)',
          })));
          sp.macd.line.setData(bars.map((b, i) => ({ time: b.time, value: +mc.m[i] })));
          sp.macd.sig.setData(bars.map((b, i) => ({ time: b.time, value: +mc.s[i] })));
        } else {
          sp.macd.hist.update({
            time: lastBar.time, value: +mc.h[nIdx], color: mc.h[nIdx] >= 0 ? 'rgba(8, 153, 129, 0.55)' : 'rgba(242, 54, 69, 0.55)',
          });
          sp.macd.line.update({ time: lastBar.time, value: +mc.m[nIdx] });
          sp.macd.sig.update({ time: lastBar.time, value: +mc.s[nIdx] });
        }
        if (mc.m[nIdx] != null) indVals.macd = `${Number(mc.m[nIdx]).toFixed(2)} / ${Number(mc.s[nIdx]).toFixed(2)}`;
      }
      if (sp.stoch) {
        const sk = stoch(rawLike, cfgOf('stoch').kPeriod || 14, cfgOf('stoch').dPeriod || 3);
        updLast(sp.stoch.k, sk.k); updLast(sp.stoch.d, sk.d);
        if (sk.k[nIdx] != null) indVals.stoch = `${Number(sk.k[nIdx]).toFixed(1)} / ${Number(sk.d[nIdx] || 0).toFixed(1)}`;
      }
      if (sp.adx) {
        const ax = adx(rawLike, cfgOf('adx').period || 14);
        updLast(sp.adx.adx, ax.adx); updLast(sp.adx.pdi, ax.pdi); updLast(sp.adx.mdi, ax.mdi);
        if (ax.adx[nIdx] != null) indVals.adx = `${Number(ax.adx[nIdx]).toFixed(1)}`;
      }

      // User Custom Formula Indicators live evaluation & rendering
      customSeriesList.forEach(({ ci, series: sObj }) => {
        try {
          const vals = evaluateCustomFormula(ci.formula, rawLike);
          updLast(sObj, vals);
          if (vals[nIdx] != null && Number.isFinite(vals[nIdx])) {
            indVals[ci.id] = Number(vals[nIdx]).toFixed(2);
          }
        } catch (e) {}
      });

      // Extended TradingView Studies evaluation & rendering
      tvStudyList.forEach(({ meta: stMeta, cfg, seriesArr }) => {
        try {
          const res = computeTvStudy(stMeta.id, rawLike, cfg);
          const lines = res?.lines || [];
          seriesArr.forEach((sObj, sIdx) => {
            if (lines[sIdx]) updLast(sObj, lines[sIdx]);
          });
          if (lines[0] && lines[0][nIdx] != null && Number.isFinite(+lines[0][nIdx])) {
            indVals[stMeta.id] = Number(lines[0][nIdx]).toFixed(2);
          }
        } catch (e) {}
      });

      if (propsRef.current.ind?.long_short_tool) {
        const listD = DRAW.get(sym) || [];
        let posD = listD.find((d) => d.k === 'long_pos' || d.k === 'short_pos');
        if (!posD && bars.length >= 2) {
          const idxA = Math.max(0, bars.length - 14);
          const idxB = Math.max(idxA + 4, bars.length - 2);
          const entryP = +(bars[bars.length - 1].close).toFixed(2);
          const spanP = Math.max(entryP * 0.012, (bars[bars.length - 1].high - bars[bars.length - 1].low) * 2.5 || 5);
          posD = {
            k: 'long_pos',
            a: { t: bars[idxA].time, p: entryP },
            b: { t: bars[idxB].time, p: +(entryP + spanP).toFixed(2) },
            slP: +(entryP - spanP * 0.55).toFixed(2),
            qty: 1,
          };
          listD.push(posD);
          DRAW.set(sym, listD);
          getSelSet(sym).add(listD.length - 1);
          notifyDraw();
        }
        if (posD) {
          const rp = resolvePosPrices(posD);
          const rew = rp.isLong ? rp.tpP - rp.entryP : rp.entryP - rp.tpP;
          const rsk = rp.isLong ? rp.entryP - rp.slP : rp.slP - rp.entryP;
          const rrVal = rsk > 0 && rew > 0 ? (rew / rsk).toFixed(2) : '0.00';
          indVals.long_short_tool = `${rp.isLong ? 'LONG' : 'SHORT'} 1:${rrVal}`;
        }
      }

      const indStr = JSON.stringify(indVals);
      if (indStr !== lastIndStrRef.current) {
        lastIndStrRef.current = indStr;
        setIndList(indVals);
        if (propsRef.current.onIndValues) propsRef.current.onIndValues(indVals);
      }

      if (isNewDataset) {
        applyPaneHeights(true);
        if (fit) {
          const rKey = `${sym}|${tf}|${isOverride ? 'OV' : 'LIVE'}`;
          const sr = savedRangeRef.current;
          if (sr && sr.key === rKey && sr.range && sr.range.from != null && sr.range.to != null) {
            try { chart.timeScale().setVisibleLogicalRange(sr.range); } catch (e) { chart.timeScale().fitContent(); }
          } else {
            chart.timeScale().fitContent();
          }
        }
      }

      // Emit legend snapshot if idle
      const last = bars[bars.length - 1];
      if (last) {
        const dec = last.high - last.low < 5 ? 3 : 2;
        const snap = {
          o: fmt(last.open, dec),
          h: fmt(last.high, dec),
          l: fmt(last.low, dec),
          c: fmt(last.close, dec),
          up: last.close >= last.open,
          chg: `${sg(chg(sym))} (${pc(chgp(sym))})`,
          cup: chg(sym) >= 0,
          v: fmt(last.volume, 0),
        };
        const lk = JSON.stringify(snap);
        if (lk !== lastLegendRef.current) {
          lastLegendRef.current = lk;
          setLg(snap);
        }
      }
      syncPriceLines();
      renderOverlay();
    };

    lastSigRef.current = '';
    lastDataSnapRef.current = '';
    lastPaneSigRef.current = '';
    lastPriceLinesSigRef.current = '';
    lastHoverTimeRef.current = null;
    loadDataRef.current = loadAllData;
    loadAllData(true);

    const peerId = nextSyncPeerId++;
    const syncPeer = {
      id: peerId,
      chart,
      seriesRef: mainSeriesRef,
      barsRef,
      getGroup: () => propsRef.current.syncGroup,
      withLock: (fn) => {
        syncLockRef.current = true;
        try { fn(); } finally {
          queueMicrotask(() => { syncLockRef.current = false; });
        }
      },
    };
    SYNC_PEERS.add(syncPeer);

    // Crosshair hover OHLC + Cross-pane Crosshair sync
    chart.subscribeCrosshairMove((param) => {
      const { syncGroup: sgId, syncCrosshair: sc } = propsRef.current;
      if (sgId && sc && !syncLockRef.current) {
        SYNC_PEERS.forEach((p) => {
          if (p.id === peerId || p.getGroup() !== sgId || !p.seriesRef.current) return;
          p.withLock(() => {
            try {
              if (param && param.time != null && p.barsRef.current.length) {
                const match = p.barsRef.current.find((b) => b.time === param.time) || p.barsRef.current[p.barsRef.current.length - 1];
                p.chart.setCrosshairPosition(match.close, param.time, p.seriesRef.current);
              } else {
                p.chart.clearCrosshairPosition();
              }
            } catch (e) {}
          });
        });
      }
      const bars = barsRef.current;
      if (!bars.length) return;
      let found = null;
      if (param && param.time) {
        found = bars.find((b) => b.time === param.time) || null;
      }
      const hoverKey = found ? found.time : 'LAST';
      if (hoverKey === lastHoverTimeRef.current) return;
      lastHoverTimeRef.current = hoverKey;
      const target = found || bars[bars.length - 1];
      if (target) {
        const dec = target.high - target.low < 5 ? 3 : 2;
        const snap = {
          o: fmt(target.open, dec),
          h: fmt(target.high, dec),
          l: fmt(target.low, dec),
          c: fmt(target.close, dec),
          up: target.close >= target.open,
          chg: `${sg(chg(sym))} (${pc(chgp(sym))})`,
          cup: chg(sym) >= 0,
          v: fmt(target.volume, 0),
        };
        const sk = JSON.stringify(snap);
        if (sk !== lastLegendRef.current) {
          lastLegendRef.current = sk;
          setLg(snap);
        }
        if (propsRef.current.onBarHover) {
          propsRef.current.onBarHover(found);
        }
      }
    });

    // Click-to-align timestamp across charts when Sync Time is enabled
    chart.subscribeClick((param) => {
      const { syncGroup: sgId, syncTime: st } = propsRef.current;
      if (!sgId || !st || !param || param.time == null || syncLockRef.current) return;
      SYNC_PEERS.forEach((p) => {
        if (p.id === peerId || p.getGroup() !== sgId) return;
        const pb = p.barsRef.current;
        if (!pb || !pb.length) return;
        let idx = pb.findIndex((b) => b.time >= param.time);
        if (idx < 0) idx = pb.length - 1;
        p.withLock(() => {
          try {
            const cur = p.chart.timeScale().getVisibleLogicalRange();
            const span = cur && cur.to > cur.from ? cur.to - cur.from : 60;
            p.chart.timeScale().setVisibleLogicalRange({ from: idx - span * 0.5, to: idx + span * 0.5 });
          } catch (e) {}
        });
      });
    });

    // Keep drawing overlay, pane geometry & visible scroll range locked (+ sync Date range)
    const saveVisibleRange = () => {
      try {
        const lr = chart.timeScale().getVisibleLogicalRange();
        const customBars = propsRef.current.overrideBars;
        const isOv = Array.isArray(customBars) && customBars.length > 0;
        if (lr) savedRangeRef.current = { key: `${sym}|${tf}|${isOv ? 'OV' : 'LIVE'}`, range: lr };
        const { syncGroup: sgId, syncRange: sr } = propsRef.current;
        if (sgId && sr && !syncLockRef.current) {
          const vr = chart.timeScale().getVisibleRange();
          if (vr && vr.from != null && vr.to != null) {
            SYNC_PEERS.forEach((p) => {
              if (p.id === peerId || p.getGroup() !== sgId) return;
              p.withLock(() => {
                try { p.chart.timeScale().setVisibleRange(vr); } catch (e) {}
              });
            });
          }
        }
      } catch (e) {}
      renderOverlay();
      if (updatePosBoxesRef.current) updatePosBoxesRef.current();
    };
    chart.timeScale().subscribeVisibleLogicalRangeChange(saveVisibleRange);
    const ro = new ResizeObserver(() => {
      renderOverlay();
      const curH = host.clientHeight || 0;
      if (Math.abs(curH - lastHostHRef.current) >= 4) {
        applyPaneHeights(true);
      } else {
        requestAnimationFrame(measurePaneBoxes);
      }
      if (updatePosBoxesRef.current) updatePosBoxesRef.current();
    });
    ro.observe(host);

    const offSub = subscribe(() => loadAllData(false));
    const offDraw = () => renderOverlay();
    DRAW_LISTENERS.add(offDraw);

    const liveInterval = setInterval(() => loadAllData(false), 1000);

    return () => {
      try {
        const lr = chart.timeScale().getVisibleLogicalRange();
        const customBars = propsRef.current.overrideBars;
        const isOv = Array.isArray(customBars) && customBars.length > 0;
        if (lr) savedRangeRef.current = { key: `${sym}|${tf}|${isOv ? 'OV' : 'LIVE'}`, range: lr };
      } catch (e) {}
      SYNC_PEERS.delete(syncPeer);
      paneApiMapRef.current.clear();
      measureBoxesRef.current = null;
      loadDataRef.current = null;
      clearInterval(liveInterval);
      offSub();
      DRAW_LISTENERS.delete(offDraw);
      ro.disconnect();
      if (CHART_REG.get(sym) === chart) {
        CHART_REG.delete(sym);
        CHART_BARS_REG.delete(sym);
      }
      chart.remove();
      chartRef.current = null;
      mainSeriesRef.current = null;
      volSeriesRef.current = null;
      priceLinesRef.current = [];
    };
  }, [
    sym,
    tf,
    type,
    compact,
    chartTheme,
    JSON.stringify(ind),
    JSON.stringify(customIndicators),
    JSON.stringify(indConfig),
  ]);

  // Re-render smoothly when historical Range or Simulator bar replay cursor changes
  const overrideSig = Array.isArray(overrideBars) && overrideBars.length
    ? `${overrideBars.length}|${overrideBars[0].t}|${overrideBars[overrideBars.length - 1].t}`
    : 'live';
  useEffect(() => {
    if (loadDataRef.current) loadDataRef.current(true);
  }, [overrideSig]);

  // Reorder sub-panes IN-PLACE via IPaneApi.moveTo (zero rebuild) and apply pane heights
  useEffect(() => {
    const chart = chartRef.current;
    const activeIds = getEffectivePaneIds(propsRef.current);
    activePaneIdsRef.current = activeIds;
    if (chart && paneApiMapRef.current.size) {
      activeIds.forEach((pid, idx) => {
        const pObj = paneApiMapRef.current.get(pid);
        const wantIdx = idx + 1;
        if (pObj && typeof pObj.moveTo === 'function') {
          try {
            if (pObj.paneIndex() !== wantIdx) pObj.moveTo(wantIdx);
          } catch (e) {}
        }
      });
    }
    liveHeightsRef.current = null;
    syncChartPaneSizes(chart, hostRef.current, activeIds, paneHeights, lastPaneSigRef, true);
    if (measureBoxesRef.current) requestAnimationFrame(measureBoxesRef.current);
  }, [paneHeights, (paneOrder || []).join(','), JSON.stringify(ind), JSON.stringify(customIndicators), JSON.stringify(indConfig)]);

  // Select, multi-select (Shift+Click or marquee box), move together, or corner-resize without panning chart
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const hitEnv = () => {
      const chart = chartRef.current, series = mainSeriesRef.current;
      if (!chart || !series) return null;
      const ts = chart.timeScale();
      const tfSec = TF[propsRef.current.tf] || 5;
      return {
        toX: (t) => timeToContinuousX(ts, barsRef.current, t, tfSec),
        toY: (p) => series.priceToCoordinate(p),
        W: host.clientWidth,
        H: host.clientHeight,
        ts,
        series,
        tfSec,
      };
    };

    const coordToTP = (x, y, env) => {
      const t = xToContinuousT(env.ts, barsRef.current, x, env.tfSec);
      const p = env.series.coordinateToPrice(y);
      return t != null && p != null ? { t, p } : null;
    };

    const setChartPanEnabled = (enabled) => {
      const c = chartRef.current;
      if (!c) return;
      try {
        c.applyOptions({
          handleScroll: enabled ? { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: true } : false,
          handleScale: enabled ? { axisPressedMouseMove: true, mouseWheel: true, pinch: true } : false,
        });
      } catch (e) {}
    };

    const findHitAt = (mx, my, env) => {
      const list = DRAW.get(propsRef.current.sym) || [];
      for (let i = list.length - 1; i >= 0; i--) {
        const hit = hitTestDrawing(list[i], mx, my, env);
        if (hit) return { idx: i, ...hit, list };
      }
      return null;
    };

    const onMouseDown = (e) => {
      if (e.button !== 0 || !POINTER_TOOLS.has(propsRef.current.tool) || drawPrefs.hidden) return;
      const env = hitEnv();
      if (!env) return;
      const r = host.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      if (findHitAt(mx, my, env) || propsRef.current.tool === 'multi_select' || e.shiftKey) {
        e.stopPropagation();
      }
    };

    const onPointerDown = (e) => {
      if (e.button !== 0 || !POINTER_TOOLS.has(propsRef.current.tool) || drawPrefs.hidden) return;
      const env = hitEnv();
      if (!env) return;
      const curSym = propsRef.current.sym;
      const selSet = getSelSet(curSym);
      const r = host.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      const found = findHitAt(mx, my, env);

      if (!found) {
        if (propsRef.current.tool === 'multi_select' || e.shiftKey) {
          e.stopPropagation();
          setChartPanEnabled(false);
          marqueeRef.current = { x1: mx, y1: my, x2: mx, y2: my, additive: e.shiftKey || e.ctrlKey };
          renderOverlay();
        } else if (selSet.size) {
          selSet.clear();
          notifyDraw();
        }
        return;
      }

      e.stopPropagation();
      const additive = e.shiftKey || e.ctrlKey || e.metaKey;
      if (additive) {
        if (selSet.has(found.idx)) selSet.delete(found.idx);
        else selSet.add(found.idx);
        notifyDraw();
        if (!selSet.has(found.idx)) return;
      } else if (!selSet.has(found.idx)) {
        selSet.clear();
        selSet.add(found.idx);
        notifyDraw();
      }

      if (drawPrefs.locked || found.list[found.idx]?.locked) return;
      const startTP = coordToTP(mx, my, env);
      if (!startTP) return;
      const bars = barsRef.current;
      const startL = env.ts.coordinateToLogical(mx);
      setChartPanEnabled(false);

      const moveTargets = found.mode === 'all' && selSet.size > 1
        ? [...selSet].filter((i) => found.list[i])
        : [found.idx];

      dragDrawRef.current = {
        idx: found.idx,
        mode: found.mode,
        ptIdx: found.ptIdx,
        startTP,
        startL: startL != null && Number.isFinite(startL) ? startL : timeToContinuousLogical(bars, startTP.t, env.tfSec),
        pushedHist: false,
        origMap: moveTargets.map((idx) => {
          const orig = JSON.parse(JSON.stringify(found.list[idx]));
          if ((orig.k === 'long_pos' || orig.k === 'short_pos') && orig.slP == null) {
            orig.slP = resolvePosPrices(orig).slP;
          }
          return {
            idx,
            orig,
            aL: orig.a ? timeToContinuousLogical(bars, orig.a.t, env.tfSec) : null,
            bL: orig.b ? timeToContinuousLogical(bars, orig.b.t, env.tfSec) : null,
            ptsL: Array.isArray(orig.pts) ? orig.pts.map((pt) => timeToContinuousLogical(bars, pt.t, env.tfSec)) : null,
          };
        }),
      };
    };

    const cursorForHit = (hit) => {
      if (!hit) return propsRef.current.tool === 'multi_select' ? 'crosshair' : '';
      if (hit.mode === 'tp' || hit.mode === 'sl') return 'ns-resize';
      if (hit.mode === 'a' || hit.mode === 'b') return 'nwse-resize';
      if (hit.mode === 'tr' || hit.mode === 'bl') return 'nesw-resize';
      if (hit.mode === 'pts') return 'grab';
      return 'move';
    };

    const onPointerMove = (e) => {
      if (!POINTER_TOOLS.has(propsRef.current.tool) || drawPrefs.hidden) return;
      const env = hitEnv();
      if (!env) return;
      const r = host.getBoundingClientRect();
      const rawMx = e.clientX - r.left, rawMy = e.clientY - r.top;

      if (marqueeRef.current) {
        e.stopPropagation();
        marqueeRef.current.x2 = rawMx;
        marqueeRef.current.y2 = rawMy;
        renderOverlay();
        return;
      }

      const drag = dragDrawRef.current;
      if (drag) {
        e.stopPropagation();
        const mx = Math.max(2, Math.min(r.width - 58, rawMx));
        const my = Math.max(4, Math.min(r.height - 24, rawMy));
        const curTP = coordToTP(mx, my, env);
        const curSym = propsRef.current.sym;
        const list = DRAW.get(curSym);
        const bars = barsRef.current;
        if (!curTP || !list) return;
        const curL = env.ts.coordinateToLogical(mx);
        const useLogical = drag.startL != null && curL != null && Number.isFinite(curL) && bars && bars.length >= 2;
        let dL = useLogical ? curL - drag.startL : 0;
        if (useLogical && drag.mode === 'all') {
          const visLeftL = env.ts.coordinateToLogical(6);
          const visRightL = env.ts.coordinateToLogical(Math.max(40, r.width - 72));
          const minBoundL = Math.max(0, visLeftL != null && Number.isFinite(visLeftL) ? visLeftL : 0);
          const maxBoundL = visRightL != null && Number.isFinite(visRightL) ? visRightL : (bars.length + 4);
          let minOrigL = Infinity, maxOrigL = -Infinity;
          drag.origMap.forEach(({ aL, bL, ptsL }) => {
            if (aL != null) { minOrigL = Math.min(minOrigL, aL); maxOrigL = Math.max(maxOrigL, aL); }
            if (bL != null) { minOrigL = Math.min(minOrigL, bL); maxOrigL = Math.max(maxOrigL, bL); }
            if (Array.isArray(ptsL)) ptsL.forEach((v) => {
              if (v != null) { minOrigL = Math.min(minOrigL, v); maxOrigL = Math.max(maxOrigL, v); }
            });
          });
          if (Number.isFinite(minOrigL) && minOrigL + dL < minBoundL) dL = minBoundL - minOrigL;
          if (Number.isFinite(maxOrigL) && maxBoundL > minBoundL + 6 && maxOrigL + dL > maxBoundL) {
            dL = Math.max(Number.isFinite(minOrigL) ? minBoundL - minOrigL : -Infinity, maxBoundL - maxOrigL);
          }
        } else if (useLogical) {
          const visLeftL = env.ts.coordinateToLogical(6);
          const minBoundL = Math.max(0, visLeftL != null && Number.isFinite(visLeftL) ? visLeftL : 0);
          const targetOrigL = drag.mode === 'a' || drag.mode === 'bl'
            ? drag.origMap[0]?.aL
            : drag.mode === 'b' || drag.mode === 'tr'
              ? drag.origMap[0]?.bL
              : drag.origMap[0]?.ptsL?.[drag.ptIdx];
          if (targetOrigL != null && targetOrigL + dL < minBoundL) dL = minBoundL - targetOrigL;
        }
        const dt = curTP.t - drag.startTP.t;
        const dp = curTP.p - drag.startTP.p;
        const shiftT = (origT, origL) => (
          useLogical && origL != null
            ? (logicalToContinuousTime(bars, origL + dL, env.tfSec) ?? origT + dt)
            : origT + dt
        );
        if (!drag.pushedHist && (dt !== 0 || dp !== 0 || dL !== 0)) {
          pushHistSnapshot(curSym);
          drag.pushedHist = true;
        }
        drag.origMap.forEach(({ idx, orig, aL, bL, ptsL }) => {
          const item = list[idx];
          if (!item) return;
          if (drag.mode === 'tp' && orig.b) {
            item.b = { t: shiftT(orig.b.t, bL), p: orig.b.p + dp };
          } else if (drag.mode === 'sl') {
            item.slP = +(orig.slP + dp).toFixed(2);
          } else if (drag.mode === 'a' && orig.a) {
            item.a = { t: shiftT(orig.a.t, aL), p: orig.a.p + dp };
          } else if (drag.mode === 'b' && orig.b) {
            item.b = { t: shiftT(orig.b.t, bL), p: orig.b.p + dp };
          } else if (drag.mode === 'tr' && orig.a && orig.b) {
            item.b = { t: shiftT(orig.b.t, bL), p: orig.b.p };
            item.a = { t: orig.a.t, p: orig.a.p + dp };
          } else if (drag.mode === 'bl' && orig.a && orig.b) {
            item.a = { t: shiftT(orig.a.t, aL), p: orig.a.p };
            item.b = { t: orig.b.t, p: orig.b.p + dp };
          } else if (drag.mode === 'pts' && Array.isArray(item.pts)) {
            item.pts[drag.ptIdx] = {
              t: shiftT(orig.pts[drag.ptIdx].t, ptsL?.[drag.ptIdx]),
              p: orig.pts[drag.ptIdx].p + dp,
            };
          } else if (drag.mode === 'all') {
            if (orig.a) item.a = { t: shiftT(orig.a.t, aL), p: orig.a.p + dp };
            if (orig.b) item.b = { t: shiftT(orig.b.t, bL), p: orig.b.p + dp };
            if (orig.slP != null) item.slP = +(orig.slP + dp).toFixed(2);
            if (Array.isArray(orig.pts)) {
              item.pts = orig.pts.map((pt, pi) => ({ t: shiftT(pt.t, ptsL?.[pi]), p: pt.p + dp }));
            }
          }
        });
        renderOverlay();
        return;
      }

      const hit = findHitAt(rawMx, rawMy, env);
      host.style.cursor = cursorForHit(hit);
    };

    const onPointerUp = () => {
      if (marqueeRef.current) {
        const mq = marqueeRef.current;
        marqueeRef.current = null;
        setChartPanEnabled(true);
        const env = hitEnv();
        const curSym = propsRef.current.sym;
        const selSet = getSelSet(curSym);
        if (!mq.additive) selSet.clear();
        if (env && (Math.abs(mq.x2 - mq.x1) > 4 || Math.abs(mq.y2 - mq.y1) > 4)) {
          const list = DRAW.get(curSym) || [];
          list.forEach((d, idx) => {
            if (drawingIntersectsRect(d, mq, env)) selSet.add(idx);
          });
        }
        notifyDraw();
        return;
      }
      if (dragDrawRef.current) {
        dragDrawRef.current = null;
        setChartPanEnabled(true);
        notifyDraw();
      }
    };

    const onKeyDown = (e) => {
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && !drawPrefs.locked) {
        deleteSelectedDrawings(propsRef.current.sym);
      }
    };

    host.addEventListener('mousedown', onMouseDown, true);
    host.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('pointermove', onPointerMove, true);
    window.addEventListener('pointerup', onPointerUp, true);
    window.addEventListener('mouseup', onPointerUp, true);
    window.addEventListener('pointercancel', onPointerUp, true);
    window.addEventListener('blur', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      host.removeEventListener('mousedown', onMouseDown, true);
      host.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('pointermove', onPointerMove, true);
      window.removeEventListener('pointerup', onPointerUp, true);
      window.removeEventListener('mouseup', onPointerUp, true);
      window.removeEventListener('pointercancel', onPointerUp, true);
      window.removeEventListener('blur', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      setChartPanEnabled(true);
      host.style.cursor = '';
    };
  }, [sym]);
  const getRelPos = (e) => {
    const r = hostRef.current.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const toChartPt = (e) => {
    if (!chartRef.current || !mainSeriesRef.current) return null;
    const pos = getRelPos(e);
    const ts = chartRef.current.timeScale();
    const tfSec = TF[propsRef.current.tf] || 5;
    const t = xToContinuousT(ts, barsRef.current, pos.x, tfSec);
    let p = mainSeriesRef.current.coordinateToPrice(pos.y);
    if (t == null || p == null) return null;

    if (drawPrefs.magnet && barsRef.current.length) {
      const bar = barsRef.current.find((b) => b.time === t);
      if (bar) {
        const cands = [bar.open, bar.high, bar.low, bar.close];
        p = cands.reduce((best, c) => (Math.abs(c - p) < Math.abs(best - p) ? c : best), cands[0]);
      }
    }
    return { pt: { t, p }, pos };
  };

  const finishToolIfSingle = () => {
    if (!drawPrefs.stayInMode && propsRef.current.tool !== 'measure' && propsRef.current.onToolDone) {
      propsRef.current.onToolDone();
    }
  };

  const handleDrawDown = (e) => {
    if (POINTER_TOOLS.has(tool)) return;
    if (drawPrefs.locked && tool !== 'measure') {
      notify('Drawings are locked. Unlock in sidebar to edit.', 'warn', false);
      return;
    }
    const res = toChartPt(e);
    if (!res) return;
    const { pt, pos } = res;

    if (FREEHAND_TOOLS.has(tool)) {
      brushRef.current = { k: tool, pts: [pt] };
      renderOverlay();
      return;
    }

    const list = DRAW.get(sym) || [];
    DRAW.set(sym, list);

    if (ONE_CLICK_TOOLS.has(tool)) {
      if (TEXT_PROMPT_TOOLS[tool]) {
        const txt = window.prompt('Chart annotation text:', TEXT_PROMPT_TOOLS[tool]);
        if (!txt) return;
        commitDrawing(sym, { k: tool, a: pt, text: txt });
      } else {
        commitDrawing(sym, { k: tool, a: pt });
      }
      renderOverlay();
      finishToolIfSingle();
      return;
    }

    const multiMax = MULTI_POINT_COUNTS[tool];
    if (multiMax) {
      if (!pendDrawRef.current || pendDrawRef.current.k !== tool) {
        pendDrawRef.current = { k: tool, pts: [pt] };
      } else {
        pendDrawRef.current.pts.push(pt);
        if (pendDrawRef.current.pts.length >= multiMax) {
          commitDrawing(sym, { k: tool, pts: pendDrawRef.current.pts });
          pendDrawRef.current = null;
          pointerPosRef.current = null;
          finishToolIfSingle();
        }
      }
      pointerPosRef.current = pos;
      renderOverlay();
      return;
    }

    if (!pendDrawRef.current) {
      pendDrawRef.current = pt;
      pointerPosRef.current = pos;
      renderOverlay();
    } else {
      if (tool !== 'measure') {
        let finalB = pt;
        if (['long_pos', 'short_pos', 'price_range', 'date_range', 'date_price_range', 'frvp', 'reg_trend', 'bars_pattern', 'ghost_feed', 'rc', 'rot_rc', 'ellipse', 'gann_box'].includes(tool) && barsRef.current.length >= 2) {
          const tfSec = TF[propsRef.current.tf] || 5;
          const aL = timeToContinuousLogical(barsRef.current, pendDrawRef.current.t, tfSec);
          const bL = timeToContinuousLogical(barsRef.current, pt.t, tfSec);
          if (aL != null && bL != null && Math.abs(bL - aL) < 5) {
            const minBT = logicalToContinuousTime(barsRef.current, aL + 8, tfSec);
            if (minBT != null) finalB = { t: minBT, p: pt.p };
          }
        }
        const entryItem = { k: tool, a: pendDrawRef.current, b: finalB };
        if (tool === 'long_pos' || tool === 'short_pos') {
          const isL = tool === 'long_pos';
          const span = Math.max(0.5, Math.abs(finalB.p - pendDrawRef.current.p));
          entryItem.slP = +(isL ? pendDrawRef.current.p - span * 0.55 : pendDrawRef.current.p + span * 0.55).toFixed(2);
          entryItem.qty = 1;
        }
        commitDrawing(sym, entryItem);
      }
      pendDrawRef.current = null;
      pointerPosRef.current = null;
      renderOverlay();
      finishToolIfSingle();
    }
  };

  const handleDrawMove = (e) => {
    if (brushRef.current) {
      const res = toChartPt(e);
      if (res) {
        brushRef.current.pts.push(res.pt);
        renderOverlay();
      }
      return;
    }
    if (!pendDrawRef.current) return;
    pointerPosRef.current = getRelPos(e);
    renderOverlay();
  };

  const handleDrawUp = () => {
    if (!brushRef.current) return;
    if (brushRef.current.pts.length > 1) {
      commitDrawing(sym, brushRef.current);
    }
    brushRef.current = null;
    renderOverlay();
    finishToolIfSingle();
  };

  const handleContextMenu = (e) => {
    if (!mainSeriesRef.current || !hostRef.current) return;
    e.preventDefault();
    const p = getRelPos(e);
    const price = mainSeriesRef.current.coordinateToPrice(p.y);
    if (price == null) return;
    const dec = 2;
    const x = Math.max(10, Math.min(e.clientX, window.innerWidth - 235));
    const y = Math.max(10, Math.min(e.clientY, window.innerHeight - 320));
    setCtxMenu({ x, y, price, sym, dec });
  };

  const meta = META.get(sym);

  const labelForPid = (pid) => {
    const ci = (customIndicators || []).find((c) => c.id === pid);
    if (ci) return ci.name;
    const cat = INDICATOR_CATALOG.find((c) => c.id === pid);
    return cat ? cat.name : pid;
  };

  const commitHeightPatch = (patch, persist = true) => {
    const base = { ...(liveHeightsRef.current || paneHeights || {}), ...patch };
    liveHeightsRef.current = base;
    syncChartPaneSizes(chartRef.current, hostRef.current, activePaneIdsRef.current, base, lastPaneSigRef, true);
    if (measureBoxesRef.current) requestAnimationFrame(measureBoxesRef.current);
    if (persist) {
      onPaneHeightsChange?.(base);
    }
  };

  const lockChartPanScale = (locked) => {
    if (!chartRef.current) return;
    try { chartRef.current.applyOptions(locked ? CHART_INTERACTION_OFF : CHART_INTERACTION_ON); } catch (e) {}
  };

  const startPaneDrag = (resizerIdx, e) => {
    if (e.button !== 0 || resizerIdx < 1 || resizerIdx >= paneBoxes.length) return;
    e.preventDefault();
    e.stopPropagation();
    const hostH = hostRef.current?.clientHeight || 560;
    const startY = e.clientY;
    const currBox = paneBoxes[resizerIdx];
    const prevBox = paneBoxes[resizerIdx - 1];
    if (!currBox || !prevBox) return;
    const startCurrH = currBox.height || 115;
    const startPrevH = prevBox.height || 260;
    let latestPatch = null;
    let rafId = null;

    lockChartPanScale(true);
    try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch (err) {}

    const computePatch = (clientY) => {
      const dy = clientY - startY;
      if (resizerIdx === 1) {
        const nextH = Math.max(55, Math.min(Math.max(180, hostH - 140), Math.round(startCurrH - dy)));
        return { [currBox.pid]: nextH };
      }
      const totalPair = startPrevH + startCurrH;
      const nextPrev = Math.max(55, Math.min(totalPair - 55, Math.round(startPrevH + dy)));
      const nextCurr = Math.max(55, totalPair - nextPrev);
      return { [prevBox.pid]: nextPrev, [currBox.pid]: nextCurr };
    };

    const onMove = (ev) => {
      ev.preventDefault();
      latestPatch = computePatch(ev.clientY);
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        if (latestPatch) commitHeightPatch(latestPatch, false);
      });
    };
    const cleanup = () => {
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', cleanup, true);
      window.removeEventListener('mouseup', cleanup, true);
      window.removeEventListener('pointercancel', cleanup, true);
      window.removeEventListener('blur', cleanup);
      lockChartPanScale(false);
      if (latestPatch) commitHeightPatch(latestPatch, true);
      else liveHeightsRef.current = null;
    };
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', cleanup, true);
    window.addEventListener('mouseup', cleanup, true);
    window.addEventListener('pointercancel', cleanup, true);
    window.addEventListener('blur', cleanup);
  };

  // Drag Indicator HUD bar vertically to move pane up/down without ever panning left or sticking
  const startHudReorderDrag = (pid, paneIdx, e) => {
    if (e.button !== 0 || e.target.closest('button')) return;
    e.preventDefault();
    e.stopPropagation();
    const hostRect = hostRef.current?.getBoundingClientRect();
    if (!hostRect) return;
    const subBoxes = paneBoxes.slice(1);
    if (subBoxes.length < 2 && !onTogglePlacement) return;
    const startY = e.clientY;
    let moved = false;
    let targetPid = pid;

    lockChartPanScale(true);

    const resolveTarget = (clientY) => {
      const relY = clientY - hostRect.top;
      for (let i = 0; i < subBoxes.length; i++) {
        const b = subBoxes[i];
        if (relY >= b.top && relY <= b.top + b.height) return b.pid;
      }
      if (relY < (subBoxes[0]?.top ?? 999)) return subBoxes[0]?.pid || pid;
      return subBoxes[subBoxes.length - 1]?.pid || pid;
    };

    const onMove = (ev) => {
      ev.preventDefault();
      if (!moved && Math.abs(ev.clientY - startY) < 8) return;
      moved = true;
      targetPid = resolveTarget(ev.clientY);
      setDragReorder({ srcPid: pid, targetPid });
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', cleanup, true);
      window.removeEventListener('mouseup', cleanup, true);
      window.removeEventListener('pointercancel', cleanup, true);
      window.removeEventListener('blur', cleanup);
      lockChartPanScale(false);
      setDragReorder(null);
      if (moved && targetPid && targetPid !== pid && onMovePane) {
        const curIdx = activePaneIdsRef.current.indexOf(pid);
        const tgtIdx = activePaneIdsRef.current.indexOf(targetPid);
        if (curIdx >= 0 && tgtIdx >= 0 && curIdx !== tgtIdx) {
          onMovePane(pid, tgtIdx - curIdx);
        }
      }
    };
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', cleanup, true);
    window.addEventListener('mouseup', cleanup, true);
    window.addEventListener('pointercancel', cleanup, true);
    window.addEventListener('blur', cleanup);
  };

  return (
    <div
      className="chartwrap"
      onContextMenu={handleContextMenu}
      onDoubleClick={() => {
        if (chartRef.current) chartRef.current.timeScale().fitContent();
      }}
    >
      {/* TradingView Lightweight Charts Container */}
      <div
        ref={hostRef}
        style={{ position: 'absolute', inset: 0 }}
        aria-label={'Price chart for ' + sym}
      />

      {/* Interactive Draggable Horizontal Pane Dividers + In-Pane Indicator HUD Bars */}
      {!compact && paneBoxes.length > 1 && paneBoxes.slice(1).map((box, relIdx) => {
        if (!box.pid || box.height < 20) return null;
        const subCount = paneBoxes.length - 1;
        const isMax = box.height >= 260;
        const isDragSrc = dragReorder?.srcPid === box.pid;
        const isDropTarget = dragReorder?.targetPid === box.pid && !isDragSrc;
        return (
          <div key={box.pid + '_' + relIdx}>
            <div
              className="tv-pane-resizer"
              style={{ top: Math.max(20, box.top - 4) }}
              onPointerDown={(e) => startPaneDrag(box.idx, e)}
              onMouseDown={(e) => e.stopPropagation()}
              title={`Drag vertically to resize ${labelForPid(box.pid)} pane (${box.height}px)`}
              aria-label={`Resize ${labelForPid(box.pid)} divider`}
            >
              <span className="tv-pane-grip" />
            </div>

            {isDropTarget && (
              <div
                className="tv-pane-drop-ring"
                style={{ top: box.top + 1, height: Math.max(24, box.height - 2) }}
              />
            )}

            <div
              className={'tv-pane-hud' + (isDragSrc ? ' dragging' : '') + (isDropTarget ? ' drop-over' : '')}
              style={{ top: box.top + 5 }}
              onPointerDown={(e) => startHudReorderDrag(box.pid, box.idx, e)}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              title={subCount > 1 ? 'Drag vertically to reorder indicator pane' : undefined}
            >
              {subCount > 1 && onMovePane && (
                <span className="tv-pane-drag-ico" aria-hidden="true">
                  <FiMove size={10} />
                </span>
              )}
              <span className="tv-pane-lbl">{labelForPid(box.pid)}</span>
              {indList[box.pid] && <span className="tv-pane-val mono">{indList[box.pid]}</span>}

              {onMovePane && subCount > 1 && (
                <>
                  <button
                    type="button"
                    className="tv-pane-btn"
                    disabled={relIdx === 0}
                    onClick={() => onMovePane(box.pid, -1)}
                    title="Move pane up"
                    aria-label={`Pane move ${labelForPid(box.pid)} up`}
                  >
                    &uarr;
                  </button>
                  <button
                    type="button"
                    className="tv-pane-btn"
                    disabled={relIdx === subCount - 1}
                    onClick={() => onMovePane(box.pid, 1)}
                    title="Move pane down"
                    aria-label={`Pane move ${labelForPid(box.pid)} down`}
                  >
                    &darr;
                  </button>
                </>
              )}

              <button
                type="button"
                className="tv-pane-btn"
                onClick={() => commitHeightPatch({ [box.pid]: Math.min(420, (liveHeightsRef.current?.[box.pid] ?? paneHeights?.[box.pid] ?? box.height ?? 115) + 40) })}
                title="Increase pane size (+40px)"
                aria-label={`Pane grow ${labelForPid(box.pid)}`}
              >
                +
              </button>
              <button
                type="button"
                className="tv-pane-btn"
                onClick={() => commitHeightPatch({ [box.pid]: Math.max(60, (liveHeightsRef.current?.[box.pid] ?? paneHeights?.[box.pid] ?? box.height ?? 115) - 40) })}
                title="Decrease pane size (-40px)"
                aria-label={`Pane shrink ${labelForPid(box.pid)}`}
              >
                &minus;
              </button>
              <button
                type="button"
                className="tv-pane-btn"
                onClick={() => commitHeightPatch({ [box.pid]: isMax ? 115 : 320 })}
                title={isMax ? 'Restore pane size' : 'Maximize pane'}
                aria-label={`Pane maximize ${labelForPid(box.pid)}`}
              >
                {isMax ? <FiMinimize2 size={10} /> : <FiMaximize2 size={10} />}
              </button>

              {onTogglePlacement && (
                <button
                  type="button"
                  className="tv-pane-btn"
                  onClick={() => onTogglePlacement(box.pid)}
                  title="Move indicator to Main Price Chart"
                  aria-label={`Move ${labelForPid(box.pid)} to price chart`}
                >
                  &#8644;
                </button>
              )}

              {onEditIndicator && (
                <button
                  type="button"
                  className="tv-pane-btn"
                  onClick={() => onEditIndicator(box.pid)}
                  title="Configure period, color, width & levels"
                  aria-label={`Configure ${labelForPid(box.pid)}`}
                >
                  <FiSliders size={10} />
                </button>
              )}

              {onRemoveInd && (
                <button
                  type="button"
                  className="tv-pane-btn del"
                  onClick={() => onRemoveInd(box.pid)}
                  title={`Remove ${labelForPid(box.pid)}`}
                  aria-label={`Pane remove ${labelForPid(box.pid)}`}
                >
                  <FiX size={11} />
                </button>
              )}
            </div>
          </div>
        );
      })}

      {/* Drawing Overlay Canvas (active whenever a non-pointer drawing tool is chosen) */}
      <canvas
        ref={drawCvRef}
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 5,
          pointerEvents: !POINTER_TOOLS.has(tool) ? 'auto' : 'none',
          cursor: !POINTER_TOOLS.has(tool) ? 'crosshair' : 'default',
        }}
        onPointerDown={handleDrawDown}
        onPointerMove={handleDrawMove}
        onPointerUp={handleDrawUp}
      />

      {/* Live Open Position Up/Down Floating Tags & LTP Tracker Badges */}
      {livePosBoxes.map((b) => (
        <div key={b.key}>
          <div
            className={'tv-live-pos-tag ' + (b.isLong ? 'long' : 'short') + (b.inProfit ? ' win' : ' loss')}
            style={{ top: b.top }}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            role="status"
            aria-label={`Live position ${b.isLong ? 'Long' : 'Short'} ${Math.abs(b.qty)} on ${sym}`}
          >
            {b.offscreenDir && (
              <span className="tv-pos-offscreen" title={`Entry price is ${b.offscreenDir === 'up' ? 'above' : 'below'} visible scale`}>
                {b.offscreenDir === 'up' ? '\u25B2' : '\u25BC'}
              </span>
            )}
            <span className="tv-pos-side">{b.isLong ? 'BUY' : 'SELL'} {b.qty > 0 ? `+${b.qty}` : b.qty}</span>
            <span className="tv-pos-avg mono">@{fmt(b.avg)}</span>
            <span className={'tv-pos-pnl mono ' + (b.inProfit ? 'up' : 'dn')}>
              {b.inProfit ? '\u25B2' : '\u25BC'} {sg(b.pnl)} ({b.pctMove >= 0 ? '+' : ''}{b.pctMove.toFixed(2)}%)
            </span>
            <button
              type="button"
              className="tv-pos-act rev"
              onClick={() => reversePosition(b.key)}
              title="Reverse Position Direction"
              aria-label={`Reverse ${sym} position`}
            >
              &#8644;
            </button>
            <button
              type="button"
              className="tv-pos-act cls"
              onClick={() => squareOff(b.key)}
              title="Close Position (Square Off)"
              aria-label={`Close ${sym} position`}
            >
              <FiX size={11} />
            </button>
          </div>

          {b.yLtp != null && Math.abs(b.yLtp - b.top) >= 24 && (
            <div
              className={'tv-live-ltp-badge mono ' + (b.inProfit ? 'win' : 'loss')}
              style={{ top: b.yLtp }}
              title={`Live Price @ ${fmt(b.ltp)}`}
            >
              <span>{b.dirUp ? '\u25B2' : '\u25BC'}</span>
              <span>{sg(b.pnl)}</span>
            </div>
          )}
        </div>
      ))}

      {/* Empty / Loading Overlay (no boxes) */}
      {!barsRef.current.length && emptyState !== 'ok' && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            pointerEvents: 'none',
            color: '#788296',
            fontSize: 13,
            zIndex: 2,
          }}
        >
          {emptyState === 'error'
            ? 'Chart data unavailable. Check connection.'
            : 'Loading live chart data...'}
        </div>
      )}

      {/* FXSSI Long / Short Position Tool Floating Control Bar (LongShortPositionTool.ex5) */}
      {(() => {
        void drawVer;
        const posItems = (DRAW.get(sym) || []).map((d, i) => ({ d, i })).filter(({ d }) => d.k === 'long_pos' || d.k === 'short_pos');
        if (compact || (!ind?.long_short_tool && !posItems.length)) return null;
        const selSet = getSelSet(sym);
        const activeEntry = posItems.find(({ i }) => selSet.has(i)) || posItems[posItems.length - 1] || null;
        const activePos = activeEntry?.d || null;
        const rp = activePos ? resolvePosPrices(activePos) : null;
        const rrText = rp && (rp.isLong ? rp.entryP - rp.slP : rp.slP - rp.entryP) > 0
          ? `1:${(((rp.isLong ? rp.tpP - rp.entryP : rp.entryP - rp.tpP) / Math.max(0.01, rp.isLong ? rp.entryP - rp.slP : rp.slP - rp.entryP))).toFixed(2)}`
          : '1:1.82';

        const spawnOrFlipPos = (wantLong) => {
          const bars = barsRef.current;
          if (!bars.length) return;
          pushHistSnapshot(sym);
          const list = DRAW.get(sym) || [];
          const wantK = wantLong ? 'long_pos' : 'short_pos';
          if (activeEntry) {
            const tgt = list[activeEntry.i];
            const curRp = resolvePosPrices(tgt);
            const tpSpan = Math.max(0.5, Math.abs(curRp.tpP - curRp.entryP));
            const slSpan = Math.max(0.5, Math.abs(curRp.slP - curRp.entryP));
            tgt.k = wantK;
            tgt.b = { t: tgt.b.t, p: +(wantLong ? curRp.entryP + tpSpan : curRp.entryP - tpSpan).toFixed(2) };
            tgt.slP = +(wantLong ? curRp.entryP - slSpan : curRp.entryP + slSpan).toFixed(2);
          } else {
            const idxA = Math.max(0, bars.length - 14);
            const idxB = Math.max(idxA + 4, bars.length - 2);
            const entryP = +(M[sym]?.ltp || bars[bars.length - 1].close).toFixed(2);
            const spanP = Math.max(entryP * 0.012, 5);
            list.push({
              k: wantK,
              a: { t: bars[idxA].time, p: entryP },
              b: { t: bars[idxB].time, p: +(wantLong ? entryP + spanP : entryP - spanP).toFixed(2) },
              slP: +(wantLong ? entryP - spanP * 0.55 : entryP + spanP * 0.55).toFixed(2),
              qty: 1,
            });
            DRAW.set(sym, list);
            getSelSet(sym).clear();
            getSelSet(sym).add(list.length - 1);
          }
          notifyDraw();
        };

        return (
          <div
            className="fxssi-pos-bar"
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            role="region"
            aria-label="Long Short Position Tool Controls"
          >
            <button
              type="button"
              className={'fxssi-btn buy' + (rp?.isLong ? ' on' : '')}
              onClick={() => spawnOrFlipPos(true)}
              title="Place / Switch to Long Position"
              aria-label="FXSSI Buy Long"
            >
              BUY Long
            </button>
            <button
              type="button"
              className={'fxssi-btn sell' + (activePos && !rp?.isLong ? ' on' : '')}
              onClick={() => spawnOrFlipPos(false)}
              title="Place / Switch to Short Position"
              aria-label="FXSSI Sell Short"
            >
              SELL Short
            </button>
            {activePos && (
              <>
                <span className="fxssi-rr mono" title="Risk : Reward Ratio">
                  R:R {rrText}
                </span>
                <label className="fxssi-qty-wrap" title="Position Quantity">
                  <span>Qty</span>
                  <input
                    type="number"
                    min="1"
                    className="fxssi-qty mono"
                    value={activePos.qty || 1}
                    onChange={(e) => {
                      const list = DRAW.get(sym) || [];
                      if (list[activeEntry.i]) {
                        list[activeEntry.i].qty = Math.max(1, parseInt(e.target.value, 10) || 1);
                        notifyDraw();
                      }
                    }}
                    aria-label="FXSSI Qty"
                  />
                </label>
                <button
                  type="button"
                  className={'fxssi-ico' + (activePos.locked ? ' active' : '')}
                  onClick={() => {
                    const list = DRAW.get(sym) || [];
                    if (list[activeEntry.i]) {
                      list[activeEntry.i].locked = !list[activeEntry.i].locked;
                      notifyDraw();
                    }
                  }}
                  title={activePos.locked ? 'Unlock Position Drag' : 'Lock Position'}
                  aria-label="FXSSI Lock Position"
                >
                  {activePos.locked ? <FiLock size={11} /> : <FiUnlock size={11} />}
                </button>
                <button
                  type="button"
                  className={'fxssi-ico' + (activePos.hiddenZones ? ' active' : '')}
                  onClick={() => {
                    const list = DRAW.get(sym) || [];
                    if (list[activeEntry.i]) {
                      list[activeEntry.i].hiddenZones = !list[activeEntry.i].hiddenZones;
                      notifyDraw();
                    }
                  }}
                  title={activePos.hiddenZones ? 'Show Target/Stop Zones' : 'Hide Target/Stop Zones'}
                  aria-label="FXSSI Toggle Visibility"
                >
                  {activePos.hiddenZones ? <FiEyeOff size={11} /> : <FiEye size={11} />}
                </button>
                <button
                  type="button"
                  className="fxssi-btn exec"
                  onClick={() => openTicket(sym, rp.isLong ? 'BUY' : 'SELL', { qty: rp.qty, type: 'MARKET' })}
                  title="Execute Order with Long/Short Setup"
                  aria-label="FXSSI Execute Order"
                >
                  <FiPlay size={10} /> Trade
                </button>
                <button
                  type="button"
                  className="fxssi-ico del"
                  onClick={() => {
                    pushHistSnapshot(sym);
                    const list = DRAW.get(sym) || [];
                    list.splice(activeEntry.i, 1);
                    getSelSet(sym).clear();
                    notifyDraw();
                  }}
                  title="Delete Position Tool"
                  aria-label="FXSSI Delete Position"
                >
                  <FiTrash2 size={11} />
                </button>
              </>
            )}
          </div>
        );
      })()}

      {/* Floating Multi-Select Move / Delete Action Pill */}
      {selCount > 0 && !drawPrefs.locked && (
        <div className="tv-draw-sel-bar" onClick={(e) => e.stopPropagation()}>
          <span className="tv-draw-sel-cnt">
            {selCount} selected &middot; Drag to move
          </span>
          <button
            type="button"
            className="tv-draw-sel-btn del"
            onClick={() => deleteSelectedDrawings(sym)}
            title="Delete selected drawings (Del)"
            aria-label="Delete Selected"
          >
            <FiTrash2 size={12} /> Delete ({selCount})
          </button>
          <button
            type="button"
            className="tv-draw-sel-btn"
            onClick={() => clearSelectedDrawings(sym)}
            title="Clear selection"
            aria-label="Clear Selection"
          >
            &times;
          </button>
        </div>
      )}

      {/* Optional Legend (used in Multi-Chart Terminal & Pro Scalper) */}
      {showLegend && lg && (
        <div className="legend">
          <div className="h">
            {sym}{' '}
            <span className="mut">
              · {meta && meta.name} · {tf} {type === 'heikin' ? '(Heikin Ashi)' : ''}
            </span>
          </div>
          <div className="ln">
            O <i className={lg.up ? 'up' : 'dn'}>{lg.o}</i>{' '}
            H <i className={lg.up ? 'up' : 'dn'}>{lg.h}</i>{' '}
            L <i className={lg.up ? 'up' : 'dn'}>{lg.l}</i>{' '}
            C <i className={lg.up ? 'up' : 'dn'}>{lg.c}</i>{' '}
            <i className={lg.cup ? 'up' : 'dn'}>{lg.chg}</i>
            {ind.vol && !compact && <span className="mut"> · Vol {lg.v}</span>}
          </div>
          {onRemoveInd && INDICATOR_CATALOG.some((it) => ind[it.id]) && (
            <div className="tv-hud-ind-list" style={{ marginTop: 4 }}>
              {INDICATOR_CATALOG.filter((it) => ind[it.id]).map((it) => (
                <span key={it.id} className="tv-hud-ind-chip">
                  <span>{it.name}</span>
                  {indList[it.id] && <span className="tv-hud-ind-val mono">{indList[it.id]}</span>}
                  <button
                    type="button"
                    className="tv-hud-ind-act"
                    onClick={() => onRemoveInd(it.id)}
                    title={`Delete ${it.full}`}
                    aria-label={`Remove ${it.name}`}
                  >
                    &times;
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Right-Click Context Menu */}
      {ctxMenu && (
        <div
          className="chart-ctx-menu"
          style={{ left: ctxMenu.x, top: ctxMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="ctx-head">
            <b>{ctxMenu.sym}</b>
            <span className="mono">₹{fmt(ctxMenu.price, ctxMenu.dec)}</span>
          </div>

          <button
            type="button"
            className="ctx-item up"
            onClick={() => {
              openTicket(ctxMenu.sym, 'BUY', { price: ctxMenu.price, type: 'LIMIT' });
              setCtxMenu(null);
            }}
          >
            <FiTrendingUp /> Buy Limit @ ₹{fmt(ctxMenu.price, ctxMenu.dec)}
          </button>

          <button
            type="button"
            className="ctx-item dn"
            onClick={() => {
              openTicket(ctxMenu.sym, 'SELL', { price: ctxMenu.price, type: 'LIMIT' });
              setCtxMenu(null);
            }}
          >
            <FiTrendingDown /> Sell Limit @ ₹{fmt(ctxMenu.price, ctxMenu.dec)}
          </button>

          <button
            type="button"
            className="ctx-item"
            onClick={() => {
              openTicket(ctxMenu.sym, 'BUY', { type: 'MARKET' });
              setCtxMenu(null);
            }}
          >
            <FiZap /> Quick Market Order
          </button>

          <div className="ctx-divider" />

          <button
            type="button"
            className="ctx-item"
            onClick={() => {
              const curLtp = M[ctxMenu.sym]?.ltp || ctxMenu.price;
              const cond = ctxMenu.price >= curLtp ? 'above' : 'below';
              mutate((state) => {
                state.alerts.unshift({
                  id: Date.now(),
                  ts: Date.now(),
                  sym: ctxMenu.sym,
                  cond,
                  price: ctxMenu.price,
                  active: true,
                  done: false,
                });
              });
              notify(`Alert set for ${ctxMenu.sym} ${cond} ₹${fmt(ctxMenu.price, ctxMenu.dec)}`, 'ok');
              setCtxMenu(null);
            }}
          >
            <FiBell /> Add Alert at ₹{fmt(ctxMenu.price, ctxMenu.dec)}
          </button>

          <button
            type="button"
            className="ctx-item"
            onClick={() => {
              openGTT(ctxMenu.sym, 'SELL');
              setCtxMenu(null);
            }}
          >
            <FiBarChart2 /> Place GTT Trigger
          </button>

          <div className="ctx-divider" />

          <button
            type="button"
            className="ctx-item"
            onClick={() => {
              clearDrawings(ctxMenu.sym);
              setCtxMenu(null);
            }}
          >
            <FiTrash2 /> Clear All Drawings
          </button>

          <button
            type="button"
            className="ctx-item"
            onClick={() => {
              if (chartRef.current) chartRef.current.timeScale().fitContent();
              setCtxMenu(null);
            }}
          >
            <FiBarChart2 /> Fit Chart to Screen
          </button>

          <button
            type="button"
            className="ctx-item"
            onClick={() => {
              try {
                navigator.clipboard.writeText(String(ctxMenu.price));
                notify(`Copied ₹${fmt(ctxMenu.price, ctxMenu.dec)}`, 'ok', false);
              } catch (err) {}
              setCtxMenu(null);
            }}
          >
            <FiCopy /> Copy Price (₹{fmt(ctxMenu.price, ctxMenu.dec)})
          </button>
        </div>
      )}
    </div>
  );
}
