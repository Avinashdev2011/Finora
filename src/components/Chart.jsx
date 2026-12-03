import { useEffect, useRef, useState } from 'react';
import {
  createChart,
  createTextWatermark,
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
  FiTrendingUp, FiTrendingDown, FiZap, FiBell, FiCopy, FiTrash2, FiBarChart2
} from 'react-icons/fi';
import {
  M, META, agg, TF, ema, sma, rsi, macd, boll, heikinAshi, vwap, supertrend, atr, stoch,
  chg, chgp, focusSymbol, seriesState
} from '../lib/market.js';
import { subscribe, getS, inst, mutate, notify } from '../lib/engine.js';
import { fmt, pc, sg } from '../lib/util.js';
import { openTicket, openGTT } from '../lib/ui.js';
import {
  POINTER_TOOLS, ONE_CLICK_TOOLS, FREEHAND_TOOLS, MULTI_POINT_COUNTS,
  renderDrawingItem, hitTestDrawing, renderSelectionHandles
} from '../lib/chartDraw.js';

const DRAW = new Map();
const REDO = new Map();
const CHART_REG = new Map();
const DRAW_LISTENERS = new Set();
const drawPrefs = { magnet: false, stayInMode: false, locked: false, hidden: false };
const notifyDraw = () => DRAW_LISTENERS.forEach((fn) => fn());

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
  const range = ts.getVisibleLogicalRange();
  if (!range) return;
  const mid = (range.from + range.to) / 2;
  const half = Math.max(8, ((range.to - range.from) / 2) * factor);
  ts.setVisibleLogicalRange({ from: mid - half, to: mid + half });
};
export const canUndo = (s) => (DRAW.get(s)?.length || 0) > 0;
export const canRedo = (s) => (REDO.get(s)?.length || 0) > 0;
export const commitDrawing = (s, item) => {
  const arr = DRAW.get(s) || [];
  arr.push(item);
  DRAW.set(s, arr);
  REDO.set(s, []);
  notifyDraw();
};
export const clearDrawings = (s) => {
  const prev = DRAW.get(s) || [];
  if (prev.length) REDO.set(s, [...prev]);
  DRAW.set(s, []);
  notifyDraw();
};
export const undoDrawing = (s) => {
  const arr = DRAW.get(s);
  if (arr && arr.length) {
    const popped = arr.pop();
    const r = REDO.get(s) || [];
    r.push(popped);
    REDO.set(s, r);
  }
  notifyDraw();
};
export const redoDrawing = (s) => {
  const r = REDO.get(s);
  if (r && r.length) {
    const item = r.pop();
    const arr = DRAW.get(s) || [];
    arr.push(item);
    DRAW.set(s, arr);
  }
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
  paneOrder = ['rsi', 'macd', 'stoch', 'atr'],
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
  const selectedIdxRef = useRef(null);
  const dragDrawRef = useRef(null);
  const lastSigRef = useRef('');
  const lastLegendRef = useRef('');

  const propsRef = useRef({ sym, tf, type, ind, tool, compact, onBarHover, onToolDone });
  propsRef.current = { sym, tf, type, ind, tool, compact, onBarHover, onToolDone };

  const [lg, setLg] = useState(null);
  const [emptyState, setEmptyState] = useState('loading');
  const [ctxMenu, setCtxMenu] = useState(null);
  const [chartTheme, setChartTheme] = useState(() => (
    typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'
  ));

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
    const env = {
      toX: (t) => ts.timeToCoordinate(t),
      toY: (p) => series.priceToCoordinate(p),
      W,
      H,
      bars,
      isDark: chartTheme !== 'light' && (getS().theme || 'dark') !== 'light',
      fmtFn: fmt,
    };

    if (!drawPrefs.hidden) {
      const items = DRAW.get(curSym) || [];
      items.forEach((d, idx) => {
        renderDrawingItem(g, d, env, false);
        if (selectedIdxRef.current === idx) {
          renderSelectionHandles(g, d, env);
        }
      });
    }

    // Active brush stroke preview
    if (brushRef.current && brushRef.current.pts.length > 1) {
      renderDrawingItem(g, brushRef.current, env, true);
    }

    // Active 2-point / multi-point / measure preview
    const pend = pendDrawRef.current;
    const ptr = pointerPosRef.current;
    if (pend && ptr) {
      const t2 = ts.coordinateToTime(ptr.x);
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

  // Update position & open order price lines on the Y-axis
  const syncPriceLines = () => {
    const series = mainSeriesRef.current;
    if (!series) return;
    priceLinesRef.current.forEach((pl) => {
      try { series.removePriceLine(pl); } catch (e) {}
    });
    priceLinesRef.current = [];

    const curSym = propsRef.current.sym;
    const S = getS();
    const posKey = Object.keys(S.positions || {}).find((k) => k.startsWith(curSym + ':'));
    const pos = posKey ? S.positions[posKey] : null;
    if (pos && pos.qty !== 0) {
      const isLong = pos.qty > 0;
      const pnl = ((M[curSym]?.ltp || pos.avg) - pos.avg) * pos.qty;
      const pl = series.createPriceLine({
        price: pos.avg,
        color: isLong ? '#089981' : '#F23645',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: `POS ${isLong ? '+' : ''}${pos.qty} (${sg(pnl)})`,
      });
      priceLinesRef.current.push(pl);
    }

    (S.orders || [])
      .filter((o) => o.status === 'OPEN' && o.iid === curSym && o.price > 0)
      .forEach((o) => {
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
        background: { type: ColorType.Solid, color: bgCol },
        textColor: textCol,
        fontFamily: "'JetBrains Mono', Inter, system-ui, sans-serif",
        fontSize: 11,
        panes: {
          separatorColor: borderCol,
          separatorHoverColor: 'rgba(59, 130, 246, 0.4)',
          enableResize: true,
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
      handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: true },
      handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
    });

    chartRef.current = chart;
    CHART_REG.set(sym, chart);

    // Subtle background watermark in main pane
    try {
      const firstPane = chart.panes()[0];
      if (firstPane) {
        createTextWatermark(firstPane, {
          horzAlign: 'center',
          vertAlign: 'center',
          lines: [
            {
              text: sym,
              color: isDark ? 'rgba(148, 163, 184, 0.05)' : 'rgba(15, 23, 42, 0.05)',
              fontSize: compact ? 36 : 56,
              fontFamily: 'Sora, Inter, sans-serif',
              fontStyle: 'bold',
            },
          ],
        });
      }
    } catch (e) {}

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

    // Overlay Indicator Series
    const ema9Series = ind.ema9 ? chart.addSeries(LineSeries, { color: '#22C55E', lineWidth: 1.4, priceLineVisible: false, lastValueVisible: false }) : null;
    const emaSeries = ind.ema ? chart.addSeries(LineSeries, { color: '#F59E0B', lineWidth: 1.5, priceLineVisible: false, lastValueVisible: false }) : null;
    const smaSeries = ind.sma ? chart.addSeries(LineSeries, { color: '#06B6D4', lineWidth: 1.5, priceLineVisible: false, lastValueVisible: false }) : null;
    const sma200Series = ind.sma200 ? chart.addSeries(LineSeries, { color: '#EF4444', lineWidth: 1.7, priceLineVisible: false, lastValueVisible: false }) : null;
    const vwapSeries = ind.vwap ? chart.addSeries(LineSeries, { color: '#A855F7', lineWidth: 1.7, priceLineVisible: false, lastValueVisible: false }) : null;
    const bbUpSeries = ind.bb ? chart.addSeries(LineSeries, { color: '#6366F1', lineWidth: 1, priceLineVisible: false, lastValueVisible: false }) : null;
    const bbLoSeries = ind.bb ? chart.addSeries(LineSeries, { color: '#6366F1', lineWidth: 1, priceLineVisible: false, lastValueVisible: false }) : null;
    const stSeries = ind.st ? chart.addSeries(LineSeries, { lineWidth: 2, priceLineVisible: false, lastValueVisible: false }) : null;

    // Sub-pane Indicator Series arranged cleanly according to user's paneOrder
    let nextPane = 1;
    let rsiSeries = null, macdHist = null, macdLine = null, macdSig = null, stochK = null, stochD = null, atrSeries = null;
    const orderKey = (paneOrder || ['rsi', 'macd', 'stoch', 'atr']).join(',');
    (paneOrder || ['rsi', 'macd', 'stoch', 'atr']).forEach((id) => {
      if (id === 'rsi' && ind.rsi) {
        rsiSeries = chart.addSeries(LineSeries, { color: '#F59E0B', lineWidth: 1.5, priceLineVisible: false }, nextPane++);
      } else if (id === 'macd' && ind.macd) {
        const mPane = nextPane++;
        macdHist = chart.addSeries(HistogramSeries, { priceLineVisible: false, lastValueVisible: false }, mPane);
        macdLine = chart.addSeries(LineSeries, { color: '#3B82F6', lineWidth: 1.4, priceLineVisible: false, lastValueVisible: false }, mPane);
        macdSig = chart.addSeries(LineSeries, { color: '#F59E0B', lineWidth: 1.4, priceLineVisible: false, lastValueVisible: false }, mPane);
      } else if (id === 'stoch' && ind.stoch) {
        const sPane = nextPane++;
        stochK = chart.addSeries(LineSeries, { color: '#089981', lineWidth: 1.4, priceLineVisible: false }, sPane);
        stochD = chart.addSeries(LineSeries, { color: '#F23645', lineWidth: 1.4, priceLineVisible: false, lastValueVisible: false }, sPane);
      } else if (id === 'atr' && ind.atr) {
        atrSeries = chart.addSeries(LineSeries, { color: '#A855F7', lineWidth: 1.5, priceLineVisible: false }, nextPane++);
      }
    });

    const loadAllData = (fit = false) => {
      const raw = agg(sym, TF[tf] || 5);
      if (!raw || !raw.length) {
        setEmptyState(seriesState(sym, TF[tf] || 5));
        barsRef.current = [];
        return;
      }
      setEmptyState('ok');

      const transformed = type === 'heikin' ? heikinAshi(raw) : raw;
      const bars = buildAscBars(transformed);
      if (!bars.length) return;

      // Sync latest LTP into active forming bar
      const m = M[sym];
      if (m && m.ltp > 0) {
        const last = bars[bars.length - 1];
        last.close = +m.ltp;
        if (m.ltp > last.high) last.high = +m.ltp;
        if (m.ltp < last.low) last.low = +m.ltp;
      }

      barsRef.current = bars;
      const closes = bars.map((b) => b.close);
      const rawLike = bars.map((b) => ({ t: b.time * 1000, o: b.open, h: b.high, l: b.low, c: b.close, v: b.volume }));

      const sig = `${sym}|${tf}|${type}|${bars.length}|${bars[0].time}`;
      const isNewDataset = sig !== lastSigRef.current;

      if (isNewDataset) {
        lastSigRef.current = sig;
        if (type === 'line' || type === 'area') {
          mainSeries.setData(bars.map((b) => ({ time: b.time, value: b.close })));
        } else {
          mainSeries.setData(bars);
        }

        if (volSeries) {
          volSeries.setData(bars.map((b) => ({
            time: b.time,
            value: b.volume,
            color: b.close >= b.open ? 'rgba(8, 153, 129, 0.38)' : 'rgba(242, 54, 69, 0.38)',
          })));
        }

        const toLine = (arr) => bars.map((b, i) => (arr[i] != null ? { time: b.time, value: +arr[i] } : null)).filter(Boolean);
        if (ema9Series) ema9Series.setData(toLine(ema(closes, 9)));
        if (emaSeries) emaSeries.setData(toLine(ema(closes, 20)));
        if (smaSeries) smaSeries.setData(toLine(sma(closes, 50)));
        if (sma200Series) sma200Series.setData(toLine(sma(closes, 200)));
        if (vwapSeries) vwapSeries.setData(toLine(vwap(rawLike)));
        if (bbUpSeries && bbLoSeries) {
          const b = boll(closes);
          bbUpSeries.setData(toLine(b.up));
          bbLoSeries.setData(toLine(b.lo));
        }
        if (stSeries) {
          const stData = supertrend(rawLike);
          stSeries.setData(bars.map((b, i) => (stData.line[i] != null ? {
            time: b.time,
            value: +stData.line[i],
            color: stData.dir[i] === 1 ? '#089981' : '#F23645',
          } : null)).filter(Boolean));
        }
        if (rsiSeries) rsiSeries.setData(toLine(rsi(closes, 14)));
        if (macdHist && macdLine && macdSig) {
          const mc = macd(closes);
          macdHist.setData(bars.map((b, i) => ({
            time: b.time,
            value: +mc.h[i],
            color: mc.h[i] >= 0 ? 'rgba(8, 153, 129, 0.55)' : 'rgba(242, 54, 69, 0.55)',
          })));
          macdLine.setData(bars.map((b, i) => ({ time: b.time, value: +mc.m[i] })));
          macdSig.setData(bars.map((b, i) => ({ time: b.time, value: +mc.s[i] })));
        }
        if (stochK && stochD) {
          const sk = stoch(rawLike);
          stochK.setData(toLine(sk.k));
          stochD.setData(toLine(sk.d));
        }
        if (atrSeries) atrSeries.setData(toLine(atr(rawLike, 14)));

        if (fit) chart.timeScale().fitContent();
      } else {
        // Real-time update of only the active last candle
        const last = bars[bars.length - 1];
        if (type === 'line' || type === 'area') {
          mainSeries.update({ time: last.time, value: last.close });
        } else {
          mainSeries.update(last);
        }
        if (volSeries) {
          volSeries.update({
            time: last.time,
            value: last.volume,
            color: last.close >= last.open ? 'rgba(8, 153, 129, 0.38)' : 'rgba(242, 54, 69, 0.38)',
          });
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
    loadAllData(true);

    // Crosshair hover OHLC sync
    chart.subscribeCrosshairMove((param) => {
      const bars = barsRef.current;
      if (!bars.length) return;
      let found = null;
      if (param && param.time) {
        found = bars.find((b) => b.time === param.time) || null;
      }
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
        setLg(snap);
        if (propsRef.current.onBarHover) {
          propsRef.current.onBarHover(found);
        }
      }
    });

    // Keep drawing overlay locked on chart scroll/zoom/resize
    chart.timeScale().subscribeVisibleLogicalRangeChange(renderOverlay);
    const ro = new ResizeObserver(renderOverlay);
    ro.observe(host);

    const offSub = subscribe(() => loadAllData(false));
    const offDraw = () => renderOverlay();
    DRAW_LISTENERS.add(offDraw);

    const liveInterval = setInterval(() => loadAllData(false), 1000);

    return () => {
      clearInterval(liveInterval);
      offSub();
      DRAW_LISTENERS.delete(offDraw);
      ro.disconnect();
      if (CHART_REG.get(sym) === chart) CHART_REG.delete(sym);
      chart.remove();
      chartRef.current = null;
      mainSeriesRef.current = null;
      volSeriesRef.current = null;
      priceLinesRef.current = [];
    };
  }, [sym, tf, type, compact, chartTheme, (paneOrder || []).join(','), ind.ema9, ind.ema, ind.sma, ind.sma200, ind.vwap, ind.bb, ind.st, ind.vol, ind.rsi, ind.macd, ind.stoch, ind.atr]);

  // Select, move/drag drawings or delete selected drawing in Cursor/Pointer mode
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const hitEnv = () => {
      const chart = chartRef.current, series = mainSeriesRef.current;
      if (!chart || !series) return null;
      const ts = chart.timeScale();
      return {
        toX: (t) => ts.timeToCoordinate(t),
        toY: (p) => series.priceToCoordinate(p),
        W: host.clientWidth,
        H: host.clientHeight,
        ts,
        series,
      };
    };

    const coordToTP = (x, y, env) => {
      let t = env.ts.coordinateToTime(x);
      const p = env.series.coordinateToPrice(y);
      if (t == null && barsRef.current.length >= 2) {
        const b = barsRef.current;
        const firstX = env.ts.timeToCoordinate(b[0].time);
        const lastX = env.ts.timeToCoordinate(b[b.length - 1].time);
        if (firstX != null && lastX != null && lastX !== firstX) {
          const frac = (x - firstX) / (lastX - firstX);
          t = Math.round(b[0].time + frac * (b[b.length - 1].time - b[0].time));
        }
      }
      return t != null && p != null ? { t, p } : null;
    };

    const onPointerDown = (e) => {
      if (e.button !== 0 || !POINTER_TOOLS.has(propsRef.current.tool) || drawPrefs.hidden) return;
      const env = hitEnv();
      if (!env) return;
      const r = host.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      const list = DRAW.get(propsRef.current.sym) || [];
      let found = null;
      for (let i = list.length - 1; i >= 0; i--) {
        const hit = hitTestDrawing(list[i], mx, my, env);
        if (hit) { found = { idx: i, ...hit }; break; }
      }
      if (!found) {
        if (selectedIdxRef.current != null) {
          selectedIdxRef.current = null;
          renderOverlay();
        }
        return;
      }
      e.stopPropagation();
      selectedIdxRef.current = found.idx;
      renderOverlay();
      if (drawPrefs.locked) return;
      const startTP = coordToTP(mx, my, env);
      if (!startTP) return;
      dragDrawRef.current = {
        idx: found.idx,
        mode: found.mode,
        ptIdx: found.ptIdx,
        startTP,
        orig: JSON.parse(JSON.stringify(list[found.idx])),
      };
    };

    const onPointerMove = (e) => {
      if (!POINTER_TOOLS.has(propsRef.current.tool) || drawPrefs.hidden) return;
      const env = hitEnv();
      if (!env) return;
      const r = host.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;

      const drag = dragDrawRef.current;
      if (drag) {
        e.stopPropagation();
        const curTP = coordToTP(mx, my, env);
        const list = DRAW.get(propsRef.current.sym);
        const item = list && list[drag.idx];
        if (!curTP || !item) return;
        const dt = curTP.t - drag.startTP.t;
        const dp = curTP.p - drag.startTP.p;
        if (drag.mode === 'a' && item.a) {
          item.a = { t: drag.orig.a.t + dt, p: drag.orig.a.p + dp };
        } else if (drag.mode === 'b' && item.b) {
          item.b = { t: drag.orig.b.t + dt, p: drag.orig.b.p + dp };
        } else if (drag.mode === 'pts' && Array.isArray(item.pts)) {
          item.pts[drag.ptIdx] = { t: drag.orig.pts[drag.ptIdx].t + dt, p: drag.orig.pts[drag.ptIdx].p + dp };
        } else if (drag.mode === 'all') {
          if (drag.orig.a) item.a = { t: drag.orig.a.t + dt, p: drag.orig.a.p + dp };
          if (drag.orig.b) item.b = { t: drag.orig.b.t + dt, p: drag.orig.b.p + dp };
          if (Array.isArray(drag.orig.pts)) {
            item.pts = drag.orig.pts.map((pt) => ({ t: pt.t + dt, p: pt.p + dp }));
          }
        }
        renderOverlay();
        return;
      }

      const list = DRAW.get(propsRef.current.sym) || [];
      let hovering = false;
      for (let i = list.length - 1; i >= 0; i--) {
        if (hitTestDrawing(list[i], mx, my, env)) { hovering = true; break; }
      }
      host.style.cursor = hovering ? 'move' : '';
    };

    const onPointerUp = () => {
      if (dragDrawRef.current) {
        dragDrawRef.current = null;
        notifyDraw();
      }
    };

    const onKeyDown = (e) => {
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIdxRef.current != null && !drawPrefs.locked) {
        const list = DRAW.get(propsRef.current.sym) || [];
        const idx = selectedIdxRef.current;
        if (idx >= 0 && idx < list.length) {
          const removed = list.splice(idx, 1)[0];
          const redo = REDO.get(propsRef.current.sym) || [];
          redo.push(removed);
          REDO.set(propsRef.current.sym, redo);
          selectedIdxRef.current = null;
          notifyDraw();
        }
      }
    };

    host.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('pointermove', onPointerMove, true);
    window.addEventListener('pointerup', onPointerUp, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      host.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('pointermove', onPointerMove, true);
      window.removeEventListener('pointerup', onPointerUp, true);
      window.removeEventListener('keydown', onKeyDown);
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
    const t = chartRef.current.timeScale().coordinateToTime(pos.x);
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
      if (tool === 'note' || tool === 'callout') {
        const txt = window.prompt('Chart annotation text:', tool === 'callout' ? 'Breakout' : 'Key Level');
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
        commitDrawing(sym, { k: tool, a: pendDrawRef.current, b: pt });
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
                state.alerts.push({
                  id: Date.now(),
                  sym: ctxMenu.sym,
                  cond,
                  price: ctxMenu.price,
                  active: true,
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
