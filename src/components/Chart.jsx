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
  M, META, agg, TF, ema, sma, rsi, macd, boll, heikinAshi, vwap, supertrend,
  chg, chgp, focusSymbol, seriesState
} from '../lib/market.js';
import { subscribe, getS, inst, mutate, notify } from '../lib/engine.js';
import { fmt, pc, sg } from '../lib/util.js';
import { openTicket, openGTT } from '../lib/ui.js';

const DRAW = new Map();
const DRAW_LISTENERS = new Set();
const notifyDraw = () => DRAW_LISTENERS.forEach((fn) => fn());

export const clearDrawings = (s) => {
  DRAW.set(s, []);
  notifyDraw();
};
export const undoDrawing = (s) => {
  const arr = DRAW.get(s);
  if (arr && arr.length) arr.pop();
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
  const lastSigRef = useRef('');
  const lastLegendRef = useRef('');

  const propsRef = useRef({ sym, tf, type, ind, tool, compact, onBarHover });
  propsRef.current = { sym, tf, type, ind, tool, compact, onBarHover };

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

  // Draw overlay (Trendlines, Fibonacci, Horizontal, Vertical, Rectangles, Annotations)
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
    const items = DRAW.get(curSym) || [];
    const pend = pendDrawRef.current;
    const ptr = pointerPosRef.current;

    const drawOne = (d, isPreview = false) => {
      const toX = (t) => ts.timeToCoordinate(t);
      const toY = (p) => series.priceToCoordinate(p);
      g.save();
      g.lineWidth = 1.5;
      if (isPreview) g.setLineDash([4, 4]);

      if (d.k === 'hl') {
        const y = toY(d.a.p);
        if (y != null) {
          g.strokeStyle = '#3B82F6';
          g.beginPath(); g.moveTo(0, y); g.lineTo(W - 64, y); g.stroke();
          g.fillStyle = '#3B82F6';
          g.font = '600 10.5px "JetBrains Mono",monospace';
          g.fillText(fmt(d.a.p), 10, y - 6);
        }
      } else if (d.k === 'vl') {
        const x = toX(d.a.t);
        if (x != null) {
          g.strokeStyle = '#3B82F6';
          g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H - 26); g.stroke();
        }
      } else if (d.k === 'tl') {
        const x1 = toX(d.a.t), y1 = toY(d.a.p);
        const x2 = toX(d.b.t), y2 = toY(d.b.p);
        if (x1 != null && y1 != null && x2 != null && y2 != null) {
          g.strokeStyle = '#60A5FA';
          g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
          g.fillStyle = '#60A5FA';
          g.beginPath(); g.arc(x1, y1, 3.5, 0, Math.PI * 2); g.arc(x2, y2, 3.5, 0, Math.PI * 2); g.fill();
        }
      } else if (d.k === 'rc') {
        const x1 = toX(d.a.t), y1 = toY(d.a.p);
        const x2 = toX(d.b.t), y2 = toY(d.b.p);
        if (x1 != null && y1 != null && x2 != null && y2 != null) {
          const rx = Math.min(x1, x2), ry = Math.min(y1, y2);
          const rw = Math.abs(x2 - x1), rh = Math.abs(y2 - y1);
          g.fillStyle = 'rgba(59, 130, 246, 0.14)';
          g.fillRect(rx, ry, rw, rh);
          g.strokeStyle = '#60A5FA';
          g.strokeRect(rx, ry, rw, rh);
        }
      } else if (d.k === 'fib') {
        const x1 = toX(d.a.t), y1 = toY(d.a.p);
        const x2 = toX(d.b.t), y2 = toY(d.b.p);
        if (x1 != null && y1 != null && x2 != null && y2 != null) {
          const left = Math.min(x1, x2), right = Math.max(x1, x2);
          const span = Math.max(60, right - left);
          const yMid = y1 + (y2 - y1) * 0.5;
          // TradeOne / TradingView-style translucent Fibonacci zone shading
          g.fillStyle = 'rgba(8, 153, 129, 0.13)';
          g.fillRect(left, Math.min(y1, yMid), span, Math.abs(yMid - y1));
          g.fillStyle = 'rgba(148, 163, 184, 0.10)';
          g.fillRect(left, Math.min(yMid, y2), span, Math.abs(y2 - yMid));

          // Diagonal anchor dashed guide
          g.setLineDash([4, 4]);
          g.strokeStyle = 'rgba(148, 163, 184, 0.45)';
          g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
          g.setLineDash([]);

          const levels = [
            [0, '#94A3B8'],
            [0.382, '#60A5FA'],
            [0.5, '#089981'],
            [0.618, '#F59E0B'],
            [1, '#94A3B8'],
          ];
          g.font = '500 10.5px "JetBrains Mono",monospace';
          levels.forEach(([lvl, col]) => {
            const y = y1 + (y2 - y1) * lvl;
            const p = d.a.p + (d.b.p - d.a.p) * lvl;
            g.strokeStyle = col;
            g.beginPath(); g.moveTo(left, y); g.lineTo(left + span, y); g.stroke();
            g.fillStyle = col;
            g.textAlign = 'right';
            g.fillText(`${lvl} (${fmt(p)})`, left - 6, y + 3);
          });
        }
      } else if (d.k === 'note') {
        const x = toX(d.a.t), y = toY(d.a.p);
        if (x != null && y != null) {
          g.fillStyle = '#F59E0B';
          g.font = '600 11.5px Inter,sans-serif';
          g.fillText(d.text || 'Level', x + 4, y - 4);
        }
      }
      g.restore();
    };

    items.forEach((d) => drawOne(d, false));
    if (pend && ptr) {
      const t2 = ts.coordinateToTime(ptr.x);
      const p2 = series.coordinateToPrice(ptr.y);
      if (t2 != null && p2 != null) {
        drawOne({ k: propsRef.current.tool, a: pend, b: { t: t2, p: p2 } }, true);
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
    const emaSeries = ind.ema ? chart.addSeries(LineSeries, { color: '#3B82F6', lineWidth: 1.5, priceLineVisible: false, lastValueVisible: false }) : null;
    const smaSeries = ind.sma ? chart.addSeries(LineSeries, { color: '#F59E0B', lineWidth: 1.5, priceLineVisible: false, lastValueVisible: false }) : null;
    const vwapSeries = ind.vwap ? chart.addSeries(LineSeries, { color: '#A855F7', lineWidth: 1.7, priceLineVisible: false, lastValueVisible: false }) : null;
    const bbUpSeries = ind.bb ? chart.addSeries(LineSeries, { color: '#6366F1', lineWidth: 1, priceLineVisible: false, lastValueVisible: false }) : null;
    const bbLoSeries = ind.bb ? chart.addSeries(LineSeries, { color: '#6366F1', lineWidth: 1, priceLineVisible: false, lastValueVisible: false }) : null;
    const stSeries = ind.st ? chart.addSeries(LineSeries, { lineWidth: 2, priceLineVisible: false, lastValueVisible: false }) : null;

    // Sub-pane Indicator Series (RSI & MACD)
    let nextPane = 1;
    const rsiSeries = ind.rsi ? chart.addSeries(LineSeries, { color: '#F59E0B', lineWidth: 1.5, priceLineVisible: false }, nextPane++) : null;
    let macdHist = null, macdLine = null, macdSig = null;
    if (ind.macd) {
      const mPane = nextPane++;
      macdHist = chart.addSeries(HistogramSeries, { priceLineVisible: false, lastValueVisible: false }, mPane);
      macdLine = chart.addSeries(LineSeries, { color: '#3B82F6', lineWidth: 1.4, priceLineVisible: false, lastValueVisible: false }, mPane);
      macdSig = chart.addSeries(LineSeries, { color: '#F59E0B', lineWidth: 1.4, priceLineVisible: false, lastValueVisible: false }, mPane);
    }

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
        if (emaSeries) emaSeries.setData(toLine(ema(closes, 20)));
        if (smaSeries) smaSeries.setData(toLine(sma(closes, 50)));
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
      chart.remove();
      chartRef.current = null;
      mainSeriesRef.current = null;
      volSeriesRef.current = null;
      priceLinesRef.current = [];
    };
  }, [sym, tf, type, compact, chartTheme, ind.ema, ind.sma, ind.vwap, ind.bb, ind.st, ind.vol, ind.rsi, ind.macd]);

  // Interactive Drawing Pointer Handlers
  const getRelPos = (e) => {
    const r = hostRef.current.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const handleDrawDown = (e) => {
    if (tool === 'cursor' || !chartRef.current || !mainSeriesRef.current) return;
    const p = getRelPos(e);
    const t = chartRef.current.timeScale().coordinateToTime(p.x);
    const price = mainSeriesRef.current.coordinateToPrice(p.y);
    if (t == null || price == null) return;

    const pt = { t, p: price };
    const list = DRAW.get(sym) || [];
    DRAW.set(sym, list);

    if (tool === 'hl' || tool === 'vl') {
      list.push({ k: tool, a: pt });
      renderOverlay();
    } else if (tool === 'note') {
      const txt = window.prompt('Chart annotation text:', 'Key Level');
      if (txt) {
        list.push({ k: 'note', a: pt, text: txt });
        renderOverlay();
      }
    } else if (!pendDrawRef.current) {
      pendDrawRef.current = pt;
      pointerPosRef.current = p;
      renderOverlay();
    } else {
      list.push({ k: tool, a: pendDrawRef.current, b: pt });
      pendDrawRef.current = null;
      renderOverlay();
    }
  };

  const handleDrawMove = (e) => {
    if (!pendDrawRef.current) return;
    pointerPosRef.current = getRelPos(e);
    renderOverlay();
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

      {/* Drawing Overlay Canvas (active only when a drawing tool is chosen) */}
      <canvas
        ref={drawCvRef}
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 5,
          pointerEvents: tool !== 'cursor' ? 'auto' : 'none',
          cursor: tool !== 'cursor' ? 'crosshair' : 'default',
        }}
        onPointerDown={handleDrawDown}
        onPointerMove={handleDrawMove}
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
