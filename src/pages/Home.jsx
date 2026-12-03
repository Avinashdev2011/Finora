import { useState, useEffect, useMemo } from 'react';
import {
  FiSearch, FiSliders, FiX, FiPlus, FiChevronRight, FiChevronDown,
  FiActivity, FiBarChart2, FiLayers, FiZap, FiMaximize2, FiMinimize2,
  FiCrosshair, FiTrendingUp, FiMinus, FiSquare, FiTrash2, FiCornerUpLeft,
  FiGrid, FiCamera, FiSettings, FiList, FiBriefcase, FiMoreHorizontal,
  FiBookmark, FiLock, FiUnlock, FiCompass, FiEdit2, FiAlertOctagon, FiCornerUpRight
} from 'react-icons/fi';
import {
  useLive, getS, equity, dayPnl, available, unreal, blocked,
  inst, px, bid, ask, placeOrder, squareOff, squareOffAll, cancelOrder,
  notify, toastErr, activeList, LOT_SIZES
} from '../lib/engine.js';
import { M, META, UNIVERSE, TF, chg, chgp, agg } from '../lib/market.js';
import { fmt, inr, sg, pc, cl, arrow } from '../lib/util.js';
import { openTicket } from '../lib/ui.js';
import { go } from '../lib/router.jsx';
import Chart, {
  clearDrawings, undoDrawing, redoDrawing, canUndo, canRedo, subscribeDraw, zoomChart
} from '../components/Chart.jsx';
import DrawingSidebar from '../components/DrawingSidebar.jsx';
import IndicatorsModal, { INDICATOR_CATALOG, PANE_INDICATOR_IDS } from '../components/IndicatorsModal.jsx';

const WL_TABS = [
  { id: 'mywatchlist', label: 'My List' },
  { id: 'NIFTY 50', label: 'NIFTY 50' },
  { id: 'NIFTY BANK', label: 'BANK' },
  { id: 'MCX', label: 'MCX' },
];

const NIFTY_50_LIST = [
  'ADANIENT', 'ADANIPORTS', 'APOLLOHOSP', 'ASIANPAINT', 'AXISBANK',
  'BPCL', 'BAJAJ-AUTO', 'BAJFINANCE', 'BAJAJFINSV', 'BHARTIARTL',
  'BRITANNIA', 'CIPLA', 'COALINDIA', 'DIVISLAB', 'DRREDDY',
  'EICHERMOT', 'GRASIM', 'HCLTECH', 'HDFCBANK', 'HEROMOTOCO',
  'HINDALCO', 'HINDUNILVR', 'ICICIBANK', 'INDUSINDBK', 'INFY',
  'ITC', 'JSWSTEEL', 'KOTAKBANK', 'LT', 'M&M',
  'MARUTI', 'NESTLEIND', 'NTPC', 'ONGC', 'POWERGRID',
  'RELIANCE', 'SBIN', 'SUNPHARMA', 'TATASTEEL', 'TCS',
  'TECHM', 'TITAN', 'ULTRACEMCO', 'WIPRO',
];

const BANK_LIST = [
  'BANKNIFTY', 'HDFCBANK', 'ICICIBANK', 'SBIN', 'AXISBANK',
  'KOTAKBANK', 'INDUSINDBK', 'BAJFINANCE', 'BAJAJFINSV', 'BANKBEES',
];

const MCX_LIST = ['GOLD', 'GOLDM', 'SILVER', 'SILVERM', 'CRUDEOIL', 'CRUDEOILM', 'NATURALGAS', 'COPPER', 'ZINC', 'ALUMINIUM', 'NIFTY', 'BANKNIFTY'];

const INDICATORS = [
  ['ema', 'EMA 20'],
  ['sma', 'SMA 50'],
  ['vwap', 'VWAP'],
  ['st', 'Supertrend (10,3)'],
  ['bb', 'Bollinger Bands'],
  ['vol', 'Volume Panel'],
  ['rsi', 'RSI (14)'],
  ['macd', 'MACD (12,26,9)'],
];

export default function Home() {
  useLive();
  const S = getS();

  // Workspace view states
  const [sym, setSym] = useState(() => {
    try { return localStorage.getItem('finora.wd.sym') || 'RELIANCE'; } catch (e) { return 'RELIANCE'; }
  });
  const [centerTab, setCenterTab] = useState('chart'); // 'chart' | 'overview' | 'options'
  const [wlOpen, setWlOpen] = useState(() => (typeof window !== 'undefined' ? window.innerWidth > 960 : true));
  const [wlTab, setWlTab] = useState('NIFTY 50');
  const [wlQuery, setWlQuery] = useState('');
  const [wlSort, setWlSort] = useState('none'); // 'none' | 'alpha' | 'pct'
  const [rightDock, setRightDock] = useState(null); // null | 'positions' | 'orders' | 'depth' | 'more'

  // Chart controls
  const [tf, setTf] = useState('5m');
  const [chartType, setChartType] = useState('candle'); // 'candle' | 'heikin' | 'line' | 'area'
  const [tool, setTool] = useState('cursor');
  const [indOpen, setIndOpen] = useState(false);
  const [ind, setInd] = useState({ vol: true });
  const [paneOrder, setPaneOrder] = useState(PANE_INDICATOR_IDS);
  const [paneHeights, setPaneHeights] = useState(() => Object.fromEntries(PANE_INDICATOR_IDS.map((id) => [id, 115])));
  const [indValues, setIndValues] = useState({});
  const movePane = (id, dir) => {
    setPaneOrder((prev) => {
      const idx = prev.indexOf(id);
      const tgt = idx + dir;
      if (idx === -1 || tgt < 0 || tgt >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[tgt]] = [copy[tgt], copy[idx]];
      return copy;
    });
  };
  const resizePane = (id, delta) => {
    setPaneHeights((prev) => ({
      ...prev,
      [id]: Math.max(65, Math.min(340, (prev[id] || 110) + delta)),
    }));
  };
  const [instantOrders, setInstantOrders] = useState(true);
  const [scalperMode, setScalperMode] = useState(false);
  const [quickQty, setQuickQty] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [rangeBtn, setRangeBtn] = useState('5D');
  const [clock, setClock] = useState('');
  const [hoverBar, setHoverBar] = useState(null);
  const [, setDrawVer] = useState(0);

  useEffect(() => subscribeDraw(() => setDrawVer((v) => v + 1)), []);

  // Overview / Option Chain states
  const [moverTab, setMoverTab] = useState('gainers');
  const [ocSym, setOcSym] = useState('NIFTY');

  // Parse URL query params (?sym=, ?view=, ?dock=)
  useEffect(() => {
    const syncFromHash = () => {
      try {
        const hash = window.location.hash || '';
        const qIdx = hash.indexOf('?');
        if (qIdx === -1) {
          if (hash === '#/dashboard' || hash === '#dashboard') {
            setCenterTab('chart');
            setRightDock(null);
          }
          return;
        }
        const sp = new URLSearchParams(hash.slice(qIdx));
        const qSym = sp.get('sym');
        if (qSym && M[qSym]) {
          setSym(qSym);
          setCenterTab('chart');
        }
        const qView = sp.get('view');
        if (qView === 'overview' || qView === 'chart' || qView === 'options') {
          setCenterTab(qView);
        }
        const qDock = sp.get('dock');
        if (qDock === 'positions' || qDock === 'orders' || qDock === 'depth') {
          setRightDock(qDock);
        }
      } catch (e) {}
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  // Persist active symbol & reset hovered bar
  useEffect(() => {
    try { localStorage.setItem('finora.wd.sym', sym); } catch (e) {}
  }, [sym]);

  useEffect(() => {
    setHoverBar(null);
  }, [sym, tf]);

  // Live IST clock for chart status strip
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setClock(now.toLocaleTimeString('en-IN', { hour12: false }));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  // Active instrument metrics
  const meta = META.get(sym) || { id: sym, name: sym, seg: 'EQ', sec: 'NSE' };
  const m = M[sym] || { ltp: 0, prev: 0, open: 0, hi: 0, lo: 0 };
  const activeInst = inst(sym);
  const rawBuy = activeInst ? px(activeInst, 'BUY') : m.ltp;
  const rawSell = activeInst ? px(activeInst, 'SELL') : m.ltp;
  const delta = chg(sym);
  const deltaPct = chgp(sym);

  // Latest or crosshair-hovered candle OHLC for floating chart header
  const bars = agg(sym, TF[tf] || 5);
  const lastBar = bars.length ? bars[bars.length - 1] : null;
  const srcBar = hoverBar || lastBar;
  const dispO = srcBar ? (srcBar.open ?? srcBar.o) : (m.open || m.ltp);
  const dispH = srcBar ? (srcBar.high ?? srcBar.h) : (m.hi || m.ltp);
  const dispL = srcBar ? (srcBar.low ?? srcBar.l) : (m.lo || m.ltp);
  const dispC = hoverBar ? (hoverBar.close ?? hoverBar.c) : (m.ltp || (lastBar ? lastBar.c : 0));
  const buyPrice = rawBuy > 1 || dispC <= 1 ? rawBuy : dispC;
  const sellPrice = rawSell > 1 || dispC <= 1 ? rawSell : dispC;

  // Watchlist symbols
  const wlSymbols = useMemo(() => {
    let list = wlTab === 'mywatchlist'
      ? (activeList() || NIFTY_50_LIST.slice(0, 15))
      : wlTab === 'NIFTY 50'
      ? NIFTY_50_LIST
      : wlTab === 'NIFTY BANK'
      ? BANK_LIST
      : MCX_LIST;

    if (wlQuery.trim()) {
      const q = wlQuery.trim().toLowerCase();
      list = list.filter((id) => {
        const u = META.get(id);
        return id.toLowerCase().includes(q) || (u && u.name.toLowerCase().includes(q));
      });
    }
    if (wlSort === 'alpha') {
      list = [...list].sort((a, b) => a.localeCompare(b));
    } else if (wlSort === 'pct') {
      list = [...list].sort((a, b) => chgp(b) - chgp(a));
    }
    return list;
  }, [wlTab, wlQuery, wlSort, S.wl, S.wls]);

  // Quick buy/sell handler
  const handleQuickOrder = (side) => {
    if (!activeInst) {
      openTicket(sym, side, { type: 'MARKET' });
      return;
    }
    const q = Math.max(1, parseInt(quickQty, 10) || 1);
    if (instantOrders) {
      const r = placeOrder({
        iid: sym,
        side,
        qty: q,
        type: 'MARKET',
        product: meta.seg === 'COM' ? 'NRML' : 'INTRADAY',
      });
      if (r.ok) {
        notify(`${side} ${q} ${sym} executed at ₹${fmt(side === 'BUY' ? buyPrice : sellPrice)}`, 'ok');
      } else {
        toastErr(r.msg || 'Order could not be placed.');
      }
    } else {
      openTicket(sym, side, {
        price: side === 'BUY' ? buyPrice : sellPrice,
        type: 'MARKET',
      });
    }
  };

  // Real SmartStream 5-level Market Depth when available (clean spread otherwise)
  const depthLevels = useMemo(() => {
    const d = m.depth;
    if (d && Array.isArray(d.buy) && Array.isArray(d.sell) && (d.buy.length || d.sell.length)) {
      return Array.from({ length: 5 }, (_, idx) => ({
        bidQty: d.buy[idx]?.quantity || 0,
        bidPx: d.buy[idx]?.price || 0,
        askPx: d.sell[idx]?.price || 0,
        askQty: d.sell[idx]?.quantity || 0,
      }));
    }
    const base = m.ltp || 0;
    const step = base > 5000 ? 1 : 0.05;
    return Array.from({ length: 5 }, (_, idx) => {
      const n = idx + 1;
      return {
        bidQty: 0,
        bidPx: base > 0 ? +(base - n * step).toFixed(2) : 0,
        askPx: base > 0 ? +(base + n * step).toFixed(2) : 0,
        askQty: 0,
      };
    });
  }, [m.ltp, m.depth]);

  // Positions & Orders arrays
  const posList = Object.entries(S.positions || {});
  const ordersList = S.orders || [];

  // Overview stats
  const eqStocks = UNIVERSE.filter((u) => u.seg === 'EQ' && M[u.id]?.ok);
  const gainers = [...eqStocks].sort((a, b) => chgp(b.id) - chgp(a.id)).slice(0, 6);
  const losers = [...eqStocks].sort((a, b) => chgp(a.id) - chgp(b.id)).slice(0, 6);
  const volLeaders = [...eqStocks].sort((a, b) => (M[b.id]?.v || 0) - (M[a.id]?.v || 0)).slice(0, 6);
  const shownMovers = moverTab === 'gainers' ? gainers : moverTab === 'losers' ? losers : volLeaders;
  const advances = eqStocks.filter((u) => chgp(u.id) > 0).length;
  const declines = eqStocks.filter((u) => chgp(u.id) < 0).length;

  // Embedded Option Chain data
  const spotOc = M[ocSym]?.ltp || (ocSym === 'BANKNIFTY' ? 58850 : 24980);
  const ocStep = ocSym === 'BANKNIFTY' || ocSym === 'SENSEX' ? 100 : 50;
  const atmOc = Math.round(spotOc / ocStep) * ocStep;
  const ocStrikes = Array.from({ length: 13 }, (_, idx) => atmOc + (idx - 6) * ocStep);

  return (
    <div className={'wd-workstation' + (fullscreen ? ' is-full' : '')}>
      {/* ═══════════════════════════════════════════════════════════
          LEFT COLUMN: WATCHLIST PANEL
          ═══════════════════════════════════════════════════════════ */}
      {wlOpen && !fullscreen && (
        <aside className="wd-watchlist" aria-label="Watchlist">
          {/* Header */}
          <div className="wd-wl-head">
            <span className="wd-wl-title">Watchlist</span>
            <div className="wd-wl-head-actions">
              <button
                className="wd-icon-xs"
                onClick={() => setWlSort((s) => (s === 'none' ? 'pct' : s === 'pct' ? 'alpha' : 'none'))}
                title={`Sort Watchlist (${wlSort})`}
              >
                <FiSliders size={13} />
              </button>
              <button
                className="wd-icon-xs"
                onClick={() => setWlOpen(false)}
                title="Collapse Watchlist"
                aria-label="Close Watchlist"
              >
                <FiX size={14} />
              </button>
            </div>
          </div>

          {/* Watchlist Tabs */}
          <div className="wd-wl-tabs">
            {WL_TABS.map((t) => (
              <button
                key={t.id}
                className={'wd-wl-tab ' + (wlTab === t.id ? 'active' : '')}
                onClick={() => setWlTab(t.id)}
              >
                {t.label}
              </button>
            ))}
            <button
              className="wd-wl-add-btn"
              title="Open Multi-Chart Layout"
              onClick={() => go('/charts')}
            >
              <FiPlus size={13} />
            </button>
          </div>

          {/* Search Bar */}
          <div className="wd-wl-search-wrap">
            <div className="wd-wl-search">
              <FiSearch size={13} className="mut" />
              <input
                type="text"
                placeholder="Search"
                value={wlQuery}
                onChange={(e) => setWlQuery(e.target.value)}
                aria-label="Filter Watchlist"
              />
              {wlQuery && (
                <button className="wd-icon-xs" onClick={() => setWlQuery('')} aria-label="Clear search">
                  <FiX size={12} />
                </button>
              )}
            </div>
          </div>

          {/* Dense Stock Rows */}
          <div className="wd-wl-list">
            {wlSymbols.map((id) => {
              const d = M[id] || { ltp: 0, prev: 0 };
              const u = META.get(id) || { seg: 'EQ' };
              const deltaVal = chg(id);
              const pctVal = chgp(id);
              const isUp = deltaVal >= 0;
              const isSel = sym === id;
              const exch = u.seg === 'COM' ? 'MCX' : 'NSE';

              return (
                <button
                  key={id}
                  className={'wd-wl-row ' + (isSel ? 'active' : '')}
                  onClick={() => {
                    setSym(id);
                    setCenterTab('chart');
                  }}
                >
                  <div className="wd-wl-row-l">
                    <div className="wd-wl-sym-line">
                      <span className="wd-wl-sym">{id}</span>
                      <span className="wd-wl-exch">{exch}</span>
                      <span className="wd-wl-fo" title="F&O Enabled" />
                    </div>
                  </div>
                  <div className="wd-wl-row-r">
                    <div className={'wd-wl-ltp mono ' + (isUp ? 'up' : 'dn')}>
                      {d.ltp > 0 ? fmt(d.ltp) : '—'}
                      <span className="wd-tri">{isUp ? ' ▲' : ' ▼'}</span>
                    </div>
                    <div className="wd-wl-chg mono">
                      {d.ltp > 0 ? `${sg(deltaVal)} (${pc(pctVal)})` : 'Loading'}
                    </div>
                  </div>
                </button>
              );
            })}
            {!wlSymbols.length && (
              <div className="wd-wl-empty">No matching symbols in {wlTab}</div>
            )}
          </div>

          {/* Pinned Watchlist Footer */}
          <button
            className="wd-wl-footer"
            onClick={() => setCenterTab('options')}
          >
            <span>OPTIONS QUICK LIST</span>
            <span className="wd-wl-footer-arrow">
              <FiChevronRight size={14} />
            </span>
          </button>
        </aside>
      )}

      {/* ═══════════════════════════════════════════════════════════
          CENTER WORKSPACE: CHART / OVERVIEW / OPTION CHAIN
          ═══════════════════════════════════════════════════════════ */}
      <section className="wd-center" aria-label="Trading Workspace">
        {/* Sub-Header Bar */}
        <div className="wd-subbar">
          <div className="wd-sub-tabs">
            {!wlOpen && !fullscreen && (
              <button
                className="wd-sub-wl-restore"
                onClick={() => setWlOpen(true)}
                title="Show Watchlist"
              >
                <FiBookmark size={13} /> Watchlist
              </button>
            )}
            <button
              className={'wd-sub-tab ' + (centerTab === 'chart' ? 'active' : '')}
              onClick={() => setCenterTab('chart')}
            >
              Chart
            </button>
            <button
              className={'wd-sub-tab ' + (centerTab === 'overview' ? 'active' : '')}
              onClick={() => setCenterTab('overview')}
            >
              Overview
            </button>
            <button
              className={'wd-sub-tab ' + (centerTab === 'options' ? 'active' : '')}
              onClick={() => setCenterTab('options')}
            >
              Option Chain
            </button>
          </div>

          <div className="wd-sub-right">
            <button
              className={'wd-scalper-pill ' + (scalperMode ? 'active' : '')}
              onClick={() => setScalperMode(!scalperMode)}
              title="Toggle Scalper Mode Quick Bar"
            >
              <FiZap size={13} />
              <span>SCALPER MODE</span>
            </button>
            <button
              className="wd-icon-btn"
              onClick={() => setFullscreen(!fullscreen)}
              title={fullscreen ? 'Exit Fullscreen' : 'Maximize Chart'}
              aria-label="Toggle Fullscreen"
            >
              {fullscreen ? <FiMinimize2 size={14} /> : <FiMaximize2 size={14} />}
            </button>
          </div>
        </div>

        {/* Optional Rapid Scalper Strip when SCALPER MODE is toggled ON */}
        {scalperMode && (
          <div className="wd-scalper-strip">
            <div className="wd-scalp-left">
              <span className="wd-scalp-badge"><FiZap size={12} /> SCALPER ACTIVE</span>
              <span className="mono bold">{sym}</span>
              <div className="wd-scalp-lots">
                {[1, 5, 10, 25, 50].map((q) => (
                  <button
                    key={q}
                    className={'wd-lot-chip ' + (quickQty === q ? 'active' : '')}
                    onClick={() => setQuickQty(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
            <div className="wd-scalp-right">
              <button className="wd-scalp-buy" onClick={() => handleQuickOrder('BUY')}>
                BUY {quickQty} @ {fmt(buyPrice)}
              </button>
              <button className="wd-scalp-sell" onClick={() => handleQuickOrder('SELL')}>
                SELL {quickQty} @ {fmt(sellPrice)}
              </button>
              <button className="to-btn-outline sm" onClick={() => go('/scalper')}>
                Full Pro Scalper &rarr;
              </button>
            </div>
          </div>
        )}

        {/* ─── TAB 1: INSTITUTIONAL CHART VIEW (Default After Login) ─── */}
        {centerTab === 'chart' && (
          <div className="wd-chart-workspace">
            {/* Top Chart Toolbar */}
            <div className="wd-toolbar">
              <div className="wd-tb-group">
                {Object.keys(TF).map((t) => (
                  <button
                    key={t}
                    className={'wd-tb-btn ' + (tf === t ? 'active' : '')}
                    onClick={() => setTf(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <span className="wd-tb-sep" />

              {/* Candle Type */}
              <div className="wd-tb-group">
                {[
                  ['candle', 'Candles'],
                  ['heikin', 'Heikin Ashi'],
                  ['line', 'Line'],
                ].map(([k, lbl]) => (
                  <button
                    key={k}
                    className={'wd-tb-btn ' + (chartType === k ? 'active' : '')}
                    onClick={() => setChartType(k)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <span className="wd-tb-sep" />

              {/* fx Indicators Modal Trigger */}
              <button
                className={'wd-tb-btn ' + (indOpen ? 'active' : '')}
                onClick={() => setIndOpen(true)}
                title="Open Indicators, Metrics & Strategies"
              >
                <FiActivity size={13} /> <span>Indicators</span>
              </button>

              <button
                className="wd-tb-btn"
                onClick={() => go('/charts?sym=' + sym)}
                title="Open Multi-Pane Chart Grid"
              >
                <FiGrid size={13} />
              </button>

              <span className="wd-tb-sep" />

              {/* Instant Orders Toggle */}
              <label className="wd-instant-toggle" title="Execute instant 1-click orders from chart Buy/Sell buttons">
                <span>Instant Orders</span>
                <input
                  type="checkbox"
                  checked={instantOrders}
                  onChange={(e) => setInstantOrders(e.target.checked)}
                />
                <span className="wd-switch-track">
                  <span className="wd-switch-thumb" />
                </span>
              </label>

              <span className="wd-tb-sep" />

              <button
                className="wd-tb-btn"
                disabled={!canUndo(sym)}
                onClick={() => undoDrawing(sym)}
                title="Undo Drawing (Ctrl + Z)"
                aria-label="Undo Drawing"
              >
                <FiCornerUpLeft size={13} />
              </button>
              <button
                className="wd-tb-btn"
                disabled={!canRedo(sym)}
                onClick={() => redoDrawing(sym)}
                title="Redo Drawing (Ctrl + Y)"
                aria-label="Redo Drawing"
              >
                <FiCornerUpRight size={13} />
              </button>
              <button
                className="wd-tb-btn"
                disabled={!canUndo(sym)}
                onClick={() => clearDrawings(sym)}
                title="Clear All Drawings"
                aria-label="Clear All Drawings"
              >
                <FiTrash2 size={13} />
              </button>

              <span className="grow" />

              <button
                className="wd-tb-btn hide-sm"
                onClick={() => notify('Chart workspace layout saved', 'ok')}
              >
                <span>Save</span>
              </button>
              <button className="wd-tb-btn" onClick={() => go('/account')} title="Chart & Account Settings">
                <FiSettings size={13} />
              </button>
              <button
                className="wd-tb-btn hide-sm"
                onClick={() => notify('Chart snapshot ready', 'ok')}
                title="Snapshot"
              >
                <FiCamera size={13} />
              </button>
            </div>

            {/* Stage: Left Vertical Drawing Rail + Canvas */}
            <div className="wd-stage">
              {/* Full TradingView-Style Left Drawing Sidebar */}
              <DrawingSidebar sym={sym} tool={tool} setTool={setTool} />

              {/* Main Chart Canvas Container */}
              <div className="wd-canvas-outer">
                {/* Floating OHLC Header + Instant BUY / QTY / SELL Widget */}
                <div className="wd-float-hud">
                  <div className="wd-ohlc-line">
                    <span className="wd-hud-sym">
                      {meta.id} · {tf.toUpperCase()} · {meta.seg === 'COM' ? 'MCX' : 'NSE'}
                    </span>
                    <span className="wd-live-dot" />
                    <span className="wd-ohlc-nums mono">
                      <span>O <b className={delta >= 0 ? 'up' : 'dn'}>{fmt(dispO)}</b></span>
                      <span>H <b className={delta >= 0 ? 'up' : 'dn'}>{fmt(dispH)}</b></span>
                      <span>L <b className={delta >= 0 ? 'up' : 'dn'}>{fmt(dispL)}</b></span>
                      <span>C <b className={delta >= 0 ? 'up' : 'dn'}>{fmt(dispC)}</b></span>
                      <span className={delta >= 0 ? 'up' : 'dn'}>
                        {sg(delta)} ({pc(deltaPct)})
                      </span>
                    </span>
                  </div>

                  {/* Floating BUY / Qty / SELL Ticket Pill */}
                  <div className="wd-quick-pill">
                    <button
                      className="wd-qp-buy"
                      onClick={() => handleQuickOrder('BUY')}
                      title={instantOrders ? 'Instant 1-Click Buy at Market' : 'Open Buy Order Ticket'}
                    >
                      <span className="wd-qp-lbl">BUY</span>
                      <span className="wd-qp-px mono">@{fmt(buyPrice)}</span>
                    </button>

                    <input
                      type="number"
                      className="wd-qp-qty mono"
                      min="1"
                      value={quickQty}
                      onChange={(e) => setQuickQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                      aria-label="Quick Order Quantity"
                    />

                    <button
                      className="wd-qp-sell"
                      onClick={() => handleQuickOrder('SELL')}
                      title={instantOrders ? 'Instant 1-Click Sell at Market' : 'Open Sell Order Ticket'}
                    >
                      <span className="wd-qp-lbl">SELL</span>
                      <span className="wd-qp-px mono">@{fmt(sellPrice)}</span>
                    </button>
                  </div>

                  {/* Clean TradingView-style Active Indicators Status Line with Pane Size, Move & Delete Controls */}
                  {INDICATOR_CATALOG.some((it) => ind[it.id]) && (
                    <div className="tv-hud-ind-list">
                      {INDICATOR_CATALOG.filter((it) => ind[it.id]).map((it) => {
                        const isPane = it.tag === 'Pane';
                        const activePanes = paneOrder.filter((pid) => ind[pid]);
                        const pIdx = activePanes.indexOf(it.id);
                        const liveVal = indValues[it.id];
                        return (
                          <div key={it.id} className="tv-hud-ind-chip">
                            <span className="tv-hud-ind-lbl">{it.name}</span>
                            {liveVal && <span className="tv-hud-ind-val mono">{liveVal}</span>}
                            {isPane && (
                              <>
                                <button
                                  type="button"
                                  className="tv-hud-ind-act"
                                  onClick={() => resizePane(it.id, 30)}
                                  title={`Increase ${it.name} pane height`}
                                  aria-label={`Increase ${it.name} height`}
                                >
                                  +
                                </button>
                                <button
                                  type="button"
                                  className="tv-hud-ind-act"
                                  onClick={() => resizePane(it.id, -30)}
                                  title={`Decrease ${it.name} pane height`}
                                  aria-label={`Decrease ${it.name} height`}
                                >
                                  &minus;
                                </button>
                              </>
                            )}
                            {isPane && activePanes.length > 1 && (
                              <>
                                <button
                                  type="button"
                                  className="tv-hud-ind-act"
                                  disabled={pIdx <= 0}
                                  onClick={() => movePane(it.id, -1)}
                                  title="Move indicator pane up"
                                  aria-label={`Move ${it.name} up`}
                                >
                                  &uarr;
                                </button>
                                <button
                                  type="button"
                                  className="tv-hud-ind-act"
                                  disabled={pIdx >= activePanes.length - 1}
                                  onClick={() => movePane(it.id, 1)}
                                  title="Move indicator pane down"
                                  aria-label={`Move ${it.name} down`}
                                >
                                  &darr;
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              className="tv-hud-ind-act del"
                              onClick={() => setInd((p) => ({ ...p, [it.id]: false }))}
                              title={`Delete ${it.full}`}
                              aria-label={`Remove ${it.name}`}
                            >
                              <FiX size={11} />
                            </button>
                          </div>
                        );
                      })}
                      <button
                        type="button"
                        className="tv-hud-ind-clear"
                        onClick={() => setInd({})}
                        title="Delete all active indicators"
                        aria-label="Delete All Indicators"
                      >
                        Clear All
                      </button>
                    </div>
                  )}
                </div>

                <IndicatorsModal
                  open={indOpen}
                  onClose={() => setIndOpen(false)}
                  ind={ind}
                  onToggle={(k) => setInd((p) => ({ ...p, [k]: !p[k] }))}
                  onBatchSet={(patch) => setInd((p) => ({ ...p, ...patch }))}
                  onReset={() => setInd({ vol: true })}
                />

                {/* Live Chart Component */}
                <div className="wd-canvas-mount">
                  <Chart
                    sym={sym}
                    tf={tf}
                    type={chartType}
                    ind={ind}
                    tool={tool}
                    trade={false}
                    showLegend={false}
                    onBarHover={setHoverBar}
                    onToolDone={() => setTool('cursor')}
                    onIndValues={setIndValues}
                    paneOrder={paneOrder}
                    paneHeights={paneHeights}
                  />
                </div>

                {/* Bottom Range & IST Clock Strip */}
                <div className="wd-bottom-strip">
                  <div className="wd-ranges">
                    {[
                      ['1D', '1m'],
                      ['5D', '5m'],
                      ['1M', '15m'],
                      ['3M', '1h'],
                      ['6M', '1h'],
                      ['1Y', '1D'],
                      ['5Y', '1D'],
                    ].map(([r, targetTf]) => (
                      <button
                        key={r}
                        className={'wd-range-btn ' + (rangeBtn === r ? 'active' : '')}
                        onClick={() => { setRangeBtn(r); setTf(targetTf); }}
                      >
                        {r}
                      </button>
                    ))}
                  </div>

                  <div className="wd-strip-right mono">
                    <span>{clock} (UTC+5:30)</span>
                    <span className="wd-strip-sep">|</span>
                    <span>%</span>
                    <span>log</span>
                    <button
                      type="button"
                      className="wd-range-btn active"
                      onClick={() => zoomChart(sym, 'fit')}
                      title="Auto Fit Chart Scale"
                    >
                      auto
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ─── TAB 2: MARKET OVERVIEW & EQUITY STATS ─── */}
        {centerTab === 'overview' && (
          <div className="wd-overview-pane">
            <div className="wd-ov-kpis">
              <div className="wd-ov-kpi">
                <span>Account Equity</span>
                <strong className="mono">{inr(equity())}</strong>
              </div>
              <div className="wd-ov-kpi">
                <span>Available Margin</span>
                <strong className="mono up">{inr(available())}</strong>
              </div>
              <div className="wd-ov-kpi">
                <span>Day&apos;s P&amp;L</span>
                <strong className={'mono ' + cl(dayPnl())}>{sg(dayPnl())}</strong>
              </div>
              <div className="wd-ov-kpi">
                <span>Active Positions</span>
                <strong className="mono">{posList.length}</strong>
              </div>
              <div className="wd-ov-kpi">
                <span>Market Breadth (NSE)</span>
                <strong className="mono">
                  <span className="up">{advances} Adv</span> / <span className="dn">{declines} Dec</span>
                </strong>
              </div>
            </div>

            <div className="wd-ov-grid">
              {/* Top Market Movers */}
              <div className="wd-ov-card">
                <div className="wd-ov-card-hd">
                  <h3>Market Movers</h3>
                  <div className="to-seg">
                    {[
                      ['gainers', 'Top Gainers'],
                      ['losers', 'Top Losers'],
                      ['volume', 'Active Vol'],
                    ].map(([k, lbl]) => (
                      <button
                        key={k}
                        className={moverTab === k ? 'active' : ''}
                        onClick={() => setMoverTab(k)}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="wd-ov-list">
                  {shownMovers.map((u) => {
                    const d = M[u.id] || {};
                    const p = chgp(u.id);
                    return (
                      <button
                        key={u.id}
                        className="wd-ov-row"
                        onClick={() => { setSym(u.id); setCenterTab('chart'); }}
                      >
                        <div>
                          <b>{u.id}</b>
                          <span className="mut sm">{u.name}</span>
                        </div>
                        <div className="r">
                          <b className="mono">{inr(d.ltp)}</b>
                          <span className={'mono sm ' + (p >= 0 ? 'up' : 'dn')}>{pc(p)}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* MCX Commodities Trading Desk */}
              <div className="wd-ov-card">
                <div className="wd-ov-card-hd">
                  <h3>Commodities Trading (MCX)</h3>
                  <div className="to-seg">
                    <button className="active" onClick={() => { setWlTab('MCX'); setSym('GOLD'); setCenterTab('chart'); }}>
                      Chart MCX
                    </button>
                    <button onClick={() => go('/scalper')}>
                      Pro Scalper
                    </button>
                  </div>
                </div>

                <div className="wd-ov-list">
                  {['GOLD', 'GOLDM', 'SILVER', 'SILVERM', 'CRUDEOIL', 'CRUDEOILM', 'NATURALGAS', 'COPPER', 'ZINC', 'ALUMINIUM'].map((id) => {
                    const d = M[id] || {};
                    const p = chgp(id);
                    const u = META.get(id);
                    return (
                      <div key={id} className="wd-ov-row wd-ov-com-row">
                        <button
                          type="button"
                          className="wd-ov-com-main"
                          onClick={() => { setSym(id); setCenterTab('chart'); }}
                        >
                          <div>
                            <b>{id}</b>
                            <span className="mut sm">
                              {d.tsym || u?.name || id}{u?.unit ? ` · ${u.unit}` : ''}
                            </span>
                          </div>
                          <div className="r">
                            <b className="mono">{d.ltp > 0 ? inr(d.ltp) : '—'}</b>
                            <span className={'mono sm ' + (p >= 0 ? 'up' : 'dn')}>
                              {d.ltp > 0 ? `${arrow(p)} ${pc(p)}` : 'Syncing'}
                            </span>
                          </div>
                        </button>
                        <button
                          type="button"
                          className="to-btn-buy sm"
                          onClick={() => openTicket(id, 'BUY', { type: 'MARKET' })}
                          title={`Trade ${id} on MCX`}
                        >
                          Trade
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ─── TAB 3: INLINE OPTION CHAIN ─── */}
        {centerTab === 'options' && (
          <div className="wd-oc-pane">
            <div className="wd-oc-bar">
              <div className="to-seg">
                {['NIFTY', 'BANKNIFTY', 'SENSEX'].map((u) => (
                  <button
                    key={u}
                    className={ocSym === u ? 'active' : ''}
                    onClick={() => setOcSym(u)}
                  >
                    {u}
                  </button>
                ))}
              </div>
              <div className="wd-oc-spot mono">
                Spot: <b>{fmt(spotOc)}</b> &middot; ATM: <b>{atmOc}</b>
              </div>
              <button className="to-btn-primary sm" onClick={() => go('/options')}>
                Full Strategy Builder &amp; Payoff &rarr;
              </button>
            </div>

            <div className="wd-oc-table-wrap">
              <table className="wd-oc-table">
                <thead>
                  <tr>
                    <th className="up">Call OI</th>
                    <th className="up">Call LTP</th>
                    <th>Call Action</th>
                    <th className="c">Strike</th>
                    <th>Put Action</th>
                    <th className="dn">Put LTP</th>
                    <th className="dn">Put OI</th>
                  </tr>
                </thead>
                <tbody>
                  {ocStrikes.map((st) => {
                    const dist = (st - spotOc) / ocStep;
                    const cePx = +(Math.max(12, (spotOc > st ? spotOc - st : 0) + 125 * Math.exp(-Math.abs(dist) * 0.25))).toFixed(2);
                    const pePx = +(Math.max(12, (st > spotOc ? st - spotOc : 0) + 125 * Math.exp(-Math.abs(dist) * 0.25))).toFixed(2);
                    const isAtm = st === atmOc;
                    const lotSz = LOT_SIZES[ocSym] || 25;
                    return (
                      <tr key={st} className={isAtm ? 'is-atm' : ''}>
                        <td className="mono mut">{Math.round(80 + Math.abs(dist) * 35)}L</td>
                        <td className="mono up bold">{fmt(cePx)}</td>
                        <td>
                          <div className="wd-oc-acts">
                            <button
                              className="wd-oc-b"
                              onClick={() => openTicket(`${ocSym} ${st} CE`, 'BUY', { price: cePx, type: 'MARKET' })}
                              title={`Buy ${lotSz} qty`}
                            >
                              B
                            </button>
                            <button
                              className="wd-oc-s"
                              onClick={() => openTicket(`${ocSym} ${st} CE`, 'SELL', { price: cePx, type: 'MARKET' })}
                              title={`Sell ${lotSz} qty`}
                            >
                              S
                            </button>
                          </div>
                        </td>
                        <td className="c mono bold wd-oc-strike">{st}</td>
                        <td>
                          <div className="wd-oc-acts">
                            <button
                              className="wd-oc-b"
                              onClick={() => openTicket(`${ocSym} ${st} PE`, 'BUY', { price: pePx, type: 'MARKET' })}
                              title={`Buy ${lotSz} qty`}
                            >
                              B
                            </button>
                            <button
                              className="wd-oc-s"
                              onClick={() => openTicket(`${ocSym} ${st} PE`, 'SELL', { price: pePx, type: 'MARKET' })}
                              title={`Sell ${lotSz} qty`}
                            >
                              S
                            </button>
                          </div>
                        </td>
                        <td className="mono dn bold">{fmt(pePx)}</td>
                        <td className="mono mut">{Math.round(92 + Math.abs(dist) * 28)}L</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* ═══════════════════════════════════════════════════════════
          RIGHT SECTION: EXPANDABLE DRAWER + VERTICAL ICON RAIL
          ═══════════════════════════════════════════════════════════ */}
      <div className="wd-right-wrap">
        {rightDock && !fullscreen && (
          <aside className="wd-drawer" aria-label="Trading Side Drawer">
            <div className="wd-drawer-hd">
              <span className="bold">
                {rightDock === 'positions'
                  ? `Positions (${posList.length})`
                  : rightDock === 'orders'
                  ? `Order Book (${ordersList.length})`
                  : rightDock === 'depth'
                  ? `Market Depth · ${sym}`
                  : 'Workstation Tools'}
              </span>
              <button className="wd-icon-xs" onClick={() => setRightDock(null)} aria-label="Close Drawer">
                <FiX size={14} />
              </button>
            </div>

            <div className="wd-drawer-body">
              {/* Positions Drawer */}
              {rightDock === 'positions' && (
                <div>
                  <div className="wd-drawer-summary">
                    <div>
                      <span className="mut sm">Unrealized P&amp;L</span>
                      <b className={'mono ' + cl(unreal())}>{sg(unreal())}</b>
                    </div>
                    {posList.length > 0 && (
                      <button
                        className="to-btn-danger sm"
                        onClick={() => {
                          if (window.confirm('Flatten all open positions?')) squareOffAll();
                        }}
                      >
                        <FiAlertOctagon size={12} /> Exit All
                      </button>
                    )}
                  </div>
                  {!posList.length ? (
                    <div className="wd-drawer-empty">
                      No open positions yet. Click BUY or SELL on the chart to enter a trade.
                    </div>
                  ) : (
                    posList.map(([key, pos]) => {
                      const posInst = inst(pos.id);
                      const curLtp = posInst ? posInst.ltp() : pos.avg;
                      const pnl = (curLtp - pos.avg) * pos.qty;
                      return (
                        <div key={key} className="wd-pos-card">
                          <div className="wd-pos-top">
                            <b>{pos.id}</b>
                            <span className="wd-pos-prod">{pos.product}</span>
                          </div>
                          <div className="wd-pos-mid mono sm">
                            <span>Qty: <b className={pos.qty > 0 ? 'up' : 'dn'}>{pos.qty}</b></span>
                            <span>Avg: {fmt(pos.avg)}</span>
                            <b className={cl(pnl)}>{sg(pnl)}</b>
                          </div>
                          <button className="to-btn-outline sm" style={{ width: '100%', marginTop: 6 }} onClick={() => squareOff(key)}>
                            Square Off
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* Orders Drawer */}
              {rightDock === 'orders' && (
                <div>
                  {!ordersList.length ? (
                    <div className="wd-drawer-empty">No orders placed in this session yet.</div>
                  ) : (
                    ordersList.slice(0, 15).map((o) => (
                      <div key={o.id} className="wd-pos-card">
                        <div className="wd-pos-top">
                          <span>
                            <span className={'wd-side-tag ' + (o.side === 'BUY' ? 'buy' : 'sell')}>{o.side}</span>{' '}
                            <b>{o.label || o.iid}</b>
                          </span>
                          <span className="mut sm">{o.status}</span>
                        </div>
                        <div className="wd-pos-mid mono sm">
                          <span>Qty: {o.qty}</span>
                          <span>Px: {fmt(o.fill || o.price || 0)}</span>
                        </div>
                        {o.status === 'OPEN' && (
                          <button className="to-btn-outline sm" style={{ width: '100%', marginTop: 6 }} onClick={() => cancelOrder(o.id)}>
                            Cancel Order
                          </button>
                        )}
                      </div>
                    ))
                  )}
                  <button className="to-btn-outline sm" style={{ width: '100%', marginTop: 8 }} onClick={() => go('/orders')}>
                    Open Full Order Book &rarr;
                  </button>
                </div>
              )}

              {/* Market Depth Drawer */}
              {rightDock === 'depth' && (
                <div>
                  <div className="wd-depth-head mut sm">
                    <span>Bid Qty / Price</span>
                    <span>Ask Price / Qty</span>
                  </div>
                  {depthLevels.map((lv, i) => (
                    <div key={i} className="wd-depth-row mono sm">
                      <span className="up">{lv.bidQty} &middot; {fmt(lv.bidPx)}</span>
                      <span className="dn">{fmt(lv.askPx)} &middot; {lv.askQty}</span>
                    </div>
                  ))}
                  <div className="wd-depth-actions">
                    <button className="to-btn-buy" onClick={() => handleQuickOrder('BUY')}>
                      BUY {sym}
                    </button>
                    <button className="to-btn-sell" onClick={() => handleQuickOrder('SELL')}>
                      SELL {sym}
                    </button>
                  </div>
                </div>
              )}

              {/* More Tools Drawer */}
              {rightDock === 'more' && (
                <div className="wd-more-links">
                  <button className="to-pop-item" onClick={() => go('/scalper')}>
                    <FiZap size={14} /> Pro Scalper Dual-Chart Desk
                  </button>
                  <button className="to-pop-item" onClick={() => go('/options')}>
                    <FiLayers size={14} /> Strategy Payoff &amp; Greeks Builder
                  </button>
                  <button className="to-pop-item" onClick={() => go('/charts')}>
                    <FiBarChart2 size={14} /> Multi-Chart Split View
                  </button>
                  <button className="to-pop-item" onClick={() => go('/portfolio')}>
                    <FiBriefcase size={14} /> Equity &amp; Mutual Fund Portfolio
                  </button>
                  <button className="to-pop-item" onClick={() => go('/account')}>
                    <FiSettings size={14} /> User Profile, Margin &amp; Reset
                  </button>
                </div>
              )}
            </div>
          </aside>
        )}

        {/* Far-Right Vertical Icon Dock Rail (Matches Uploaded Screenshot) */}
        <aside className="wd-dock-rail" aria-label="Utility Dock">
          <button
            className={'wd-dock-item ' + (wlOpen ? 'active' : '')}
            onClick={() => setWlOpen(!wlOpen)}
          >
            <FiBookmark size={16} />
            <span>Watchlist</span>
          </button>

          <button
            className={'wd-dock-item ' + (rightDock === 'positions' ? 'active' : '')}
            onClick={() => setRightDock((d) => (d === 'positions' ? null : 'positions'))}
          >
            <FiBriefcase size={16} />
            <span>Positions</span>
            {posList.length > 0 && <i className="wd-dock-badge">{posList.length}</i>}
          </button>

          <button
            className={'wd-dock-item ' + (rightDock === 'orders' ? 'active' : '')}
            onClick={() => setRightDock((d) => (d === 'orders' ? null : 'orders'))}
          >
            <FiList size={16} />
            <span>Orders</span>
          </button>

          <button
            className={'wd-dock-item ' + (rightDock === 'depth' ? 'active' : '')}
            onClick={() => setRightDock((d) => (d === 'depth' ? null : 'depth'))}
          >
            <FiBarChart2 size={16} />
            <span>Market Depth</span>
          </button>

          <button
            className={'wd-dock-item ' + (centerTab === 'options' ? 'active' : '')}
            onClick={() => setCenterTab('options')}
          >
            <FiLayers size={16} />
            <span>Option Chain</span>
          </button>

          <button
            className={'wd-dock-item ' + (rightDock === 'more' ? 'active' : '')}
            onClick={() => setRightDock((d) => (d === 'more' ? null : 'more'))}
          >
            <FiMoreHorizontal size={16} />
            <span>More</span>
          </button>
        </aside>
      </div>
    </div>
  );
}
