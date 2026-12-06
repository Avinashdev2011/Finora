import { useState, useEffect, useMemo } from 'react';
import {
  FiSearch, FiSliders, FiX, FiPlus, FiChevronRight, FiChevronDown,
  FiActivity, FiBarChart2, FiLayers, FiZap, FiMaximize2, FiMinimize2,
  FiCrosshair, FiTrendingUp, FiMinus, FiSquare, FiTrash2, FiCornerUpLeft,
  FiGrid, FiCamera, FiSettings, FiList, FiBriefcase, FiMoreHorizontal,
  FiBookmark, FiLock, FiUnlock, FiCompass, FiEdit2, FiAlertOctagon, FiCornerUpRight,
  FiPlay, FiPause, FiSkipBack, FiSkipForward, FiRefreshCw, FiCalendar, FiDownload, FiCode
} from 'react-icons/fi';
import {
  useLive, getS, equity, dayPnl, available, unreal, blocked,
  inst, px, bid, ask, placeOrder, squareOff, squareOffAll, reversePosition, cancelOrder,
  notify, toastErr, activeList, LOT_SIZES
} from '../lib/engine.js';
import {
  M, META, UNIVERSE, TF, ltp, chg, chgp, agg, fetch5YHistory, sync5YArchive
} from '../lib/market.js';
import {
  loadCustomIndicators, saveCustomIndicators, loadIndConfig, saveIndConfig, DEFAULT_IND_CONFIG
} from '../lib/customInd.js';
import { fmt, inr, sg, pc, cl, arrow } from '../lib/util.js';
import { openTicket } from '../lib/ui.js';
import { go } from '../lib/router.jsx';
import Chart, {
  clearDrawings, undoDrawing, redoDrawing, canUndo, canRedo, subscribeDraw, zoomChart
} from '../components/Chart.jsx';
import DrawingSidebar from '../components/DrawingSidebar.jsx';
import IndicatorsModal, { INDICATOR_CATALOG, PANE_INDICATOR_IDS } from '../components/IndicatorsModal.jsx';
import CustomIndicatorModal from '../components/CustomIndicatorModal.jsx';
import { SymbolPicker } from '../components/ui.jsx';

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

const WD_LAYOUT_KEY = 'finora.wd.layout.v1';
const loadSavedLayout = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(WD_LAYOUT_KEY) || 'null');
    return raw && typeof raw === 'object' ? raw : {};
  } catch (e) {
    return {};
  }
};

export default function Home() {
  useLive();
  const S = getS();
  const [savedLayout] = useState(() => loadSavedLayout());

  // Workspace view states
  const [sym, setSym] = useState(() => {
    try { return localStorage.getItem('finora.wd.sym') || savedLayout.sym || 'RELIANCE'; } catch (e) { return 'RELIANCE'; }
  });
  const [centerTab, setCenterTab] = useState('chart'); // 'chart' | 'overview' | 'options'
  const [wlOpen, setWlOpen] = useState(() => (typeof window !== 'undefined' ? window.innerWidth > 960 : true));
  const [wlTab, setWlTab] = useState('NIFTY 50');
  const [wlQuery, setWlQuery] = useState('');
  const [wlSort, setWlSort] = useState('none'); // 'none' | 'alpha' | 'pct'
  const [rightDock, setRightDock] = useState(null); // null | 'positions' | 'orders' | 'depth' | 'more'

  // Chart controls
  const [tf, setTf] = useState(() => savedLayout.tf || '5m');
  const [chartType, setChartType] = useState(() => savedLayout.chartType || 'candle'); // 'candle' | 'heikin' | 'line' | 'area'
  const [splitLayout, setSplitLayout] = useState(() => (['1', '2h', '2v', '4'].includes(savedLayout.splitLayout) ? savedLayout.splitLayout : '1'));
  const [splitSyms, setSplitSyms] = useState(() => (Array.isArray(savedLayout.splitSyms) && savedLayout.splitSyms.length === 4 ? savedLayout.splitSyms : [sym, 'NIFTY', 'HDFCBANK', 'TCS']));
  const [activeCell, setActiveCell] = useState(0);
  const [tool, setTool] = useState('cursor');
  const [indOpen, setIndOpen] = useState(false);
  const [ind, setInd] = useState(() => (savedLayout.ind && typeof savedLayout.ind === 'object' ? savedLayout.ind : { vol: true }));
  const [customIndicators, setCustomIndicators] = useState(() => loadCustomIndicators());
  const [indConfig, setIndConfig] = useState(() => loadIndConfig());
  const [customModal, setCustomModal] = useState({ open: false, mode: 'custom', editCustom: null, editBuiltIn: null });
  const [paneOrder, setPaneOrder] = useState(() => {
    const base = [...PANE_INDICATOR_IDS, ...loadCustomIndicators().map((c) => c.id)];
    if (Array.isArray(savedLayout.paneOrder) && savedLayout.paneOrder.length) {
      return [...savedLayout.paneOrder, ...base.filter((id) => !savedLayout.paneOrder.includes(id))];
    }
    return base;
  });
  const [paneHeights, setPaneHeights] = useState(() => ({
    ...Object.fromEntries(PANE_INDICATOR_IDS.map((id) => [id, 115])),
    ...(savedLayout.paneHeights && typeof savedLayout.paneHeights === 'object' ? savedLayout.paneHeights : {}),
  }));
  const [indValues, setIndValues] = useState({});

  const allCatalog = useMemo(() => {
    const customMapped = customIndicators.map((ci) => ({
      id: ci.id,
      name: ci.name,
      full: ci.full || ci.name,
      cat: 'My Custom',
      tag: ci.placement || 'Pane',
      isCustom: true,
      raw: ci,
    }));
    return [...customMapped, ...INDICATOR_CATALOG];
  }, [customIndicators]);

  const movePane = (id, dir) => {
    setPaneOrder((prev) => {
      const merged = [...prev];
      INDICATOR_CATALOG.forEach((c) => { if (!merged.includes(c.id)) merged.push(c.id); });
      customIndicators.forEach((c) => { if (!merged.includes(c.id)) merged.push(c.id); });
      const activePanes = merged.filter((pid) => {
        if (!ind[pid]) return false;
        const ci = customIndicators.find((c) => c.id === pid);
        if (ci) return ci.placement !== 'Overlay';
        const pl = indConfig?.[pid]?.placement;
        return pl ? pl === 'Pane' : PANE_INDICATOR_IDS.includes(pid);
      });
      const aIdx = activePanes.indexOf(id);
      const tgtIdx = aIdx + dir;
      if (aIdx === -1 || tgtIdx < 0 || tgtIdx >= activePanes.length) return merged;
      const swapId = activePanes[tgtIdx];
      const copy = [...merged];
      const i1 = copy.indexOf(id), i2 = copy.indexOf(swapId);
      [copy[i1], copy[i2]] = [copy[i2], copy[i1]];
      return copy;
    });
  };
  const resizePane = (id, delta) => {
    setPaneHeights((prev) => ({
      ...prev,
      [id]: Math.max(55, Math.min(420, (prev[id] || 115) + delta)),
    }));
  };
  const handleSaveCustomIndicator = (item) => {
    setCustomIndicators((prev) => {
      const exists = prev.some((c) => c.id === item.id);
      const next = exists ? prev.map((c) => (c.id === item.id ? item : c)) : [item, ...prev];
      saveCustomIndicators(next);
      return next;
    });
    setPaneOrder((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
    setInd((prev) => ({ ...prev, [item.id]: true }));
    notify(`Custom indicator "${item.name}" applied to chart`, 'ok');
  };
  const handleDeleteCustomIndicator = (id) => {
    setCustomIndicators((prev) => {
      const next = prev.filter((c) => c.id !== id);
      saveCustomIndicators(next);
      return next;
    });
    setInd((prev) => ({ ...prev, [id]: false }));
    notify('Custom indicator removed', 'ok');
  };
  const handleSaveBuiltInConfig = (id, cfg) => {
    setIndConfig((prev) => {
      const next = { ...prev, [id]: cfg };
      saveIndConfig(next);
      return next;
    });
    if (cfg?.placement === 'Pane') {
      setPaneOrder((prev) => (prev.includes(id) ? prev : [...prev, id]));
    }
    notify('Indicator settings updated', 'ok');
  };
  const toggleIndicatorPlacement = (id) => {
    const ci = customIndicators.find((c) => c.id === id);
    if (ci) {
      const nextPlace = ci.placement === 'Overlay' ? 'Pane' : 'Overlay';
      handleSaveCustomIndicator({ ...ci, placement: nextPlace });
      return;
    }
    const item = INDICATOR_CATALOG.find((c) => c.id === id);
    if (!item || id === 'vol') return;
    const cur = indConfig?.[id]?.placement || item.tag;
    const nextPlace = cur === 'Pane' ? 'Overlay' : 'Pane';
    const base = DEFAULT_IND_CONFIG[id] || {};
    handleSaveBuiltInConfig(id, { ...base, ...(indConfig?.[id] || {}), placement: nextPlace });
  };
  const openIndicatorSettings = (id) => {
    const ci = customIndicators.find((c) => c.id === id);
    if (ci) {
      setCustomModal({ open: true, mode: 'custom', editCustom: ci, editBuiltIn: null });
      return;
    }
    const item = INDICATOR_CATALOG.find((c) => c.id === id);
    if (item) {
      setCustomModal({ open: true, mode: 'settings', editCustom: null, editBuiltIn: item });
    }
  };
  const [instantOrders, setInstantOrders] = useState(true);
  const [scalperMode, setScalperMode] = useState(false);
  const [quickQty, setQuickQty] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [rangeBtn, setRangeBtn] = useState('5D');
  const [clock, setClock] = useState('');
  const [hoverBar, setHoverBar] = useState(null);
  const [, setDrawVer] = useState(0);

  // 5-Year Historical Archive, Custom Date Range & Market Simulator (Bar Replay) state
  const [customRangeActive, setCustomRangeActive] = useState(false);
  const [rangeFrom, setRangeFrom] = useState(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 5);
    return d.toISOString().slice(0, 10);
  });
  const [rangeTo, setRangeTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [archiveMeta, setArchiveMeta] = useState(null);
  const [archiveBars, setArchiveBars] = useState([]);
  const [syncing5y, setSyncing5y] = useState(false);

  const [simOpen, setSimOpen] = useState(false);
  const [simIdx, setSimIdx] = useState(60);
  const [simPlaying, setSimPlaying] = useState(false);
  const [simSpeed, setSimSpeed] = useState(1);
  const [simAccount, setSimAccount] = useState({ qty: 0, avg: 0, realized: 0, trades: 0 });

  useEffect(() => subscribeDraw(() => setDrawVer((v) => v + 1)), []);

  // Overview / Option Chain states
  const [moverTab, setMoverTab] = useState('gainers');
  const [ocSym, setOcSym] = useState('NIFTY');
  const [ocChartSym, setOcChartSym] = useState('NIFTY');
  const [ocTf, setOcTf] = useState('5m');
  const [ocDockTab, setOcDockTab] = useState('positions');
  const [ocExpiryIdx, setOcExpiryIdx] = useState(0);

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
        const qSplit = sp.get('layout') || sp.get('split');
        if (qSplit === '1' || qSplit === '2h' || qSplit === '2v' || qSplit === '4') {
          setCenterTab('chart');
          setSplitLayout(qSplit);
        }
      } catch (e) {}
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  // Persist active symbol & sync active multi-split cell
  useEffect(() => {
    try { localStorage.setItem('finora.wd.sym', sym); } catch (e) {}
    setSplitSyms((prev) => {
      if (prev[activeCell] === sym) return prev;
      const next = [...prev];
      next[activeCell] = sym;
      return next;
    });
  }, [sym, activeCell]);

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

  // Load 5-year real historical archive for Simulator or Custom Date Range
  const load5YRange = async (fromStr = rangeFrom, toStr = rangeTo, forSim = false) => {
    try {
      const res = await fetch5YHistory(sym, { from: fromStr, to: toStr });
      setArchiveMeta(res);
      setArchiveBars(res.bars || []);
      if (forSim && res.bars && res.bars.length) {
        const startCursor = Math.min(Math.max(15, Math.floor(res.bars.length * 0.4)), res.bars.length - 1);
        setSimIdx(startCursor);
        setSimPlaying(false);
        setSimAccount({ qty: 0, avg: 0, realized: 0, trades: 0 });
      }
      return res;
    } catch (e) {
      toastErr(e.message || 'Could not load 5-year archive');
      return null;
    }
  };

  const handleSync5Y = async () => {
    setSyncing5y(true);
    try {
      const res = await sync5YArchive(sym, true);
      setArchiveMeta(res);
      const reloaded = await fetch5YHistory(sym, { from: customRangeActive || simOpen ? rangeFrom : '', to: customRangeActive || simOpen ? rangeTo : '' });
      setArchiveMeta(reloaded);
      setArchiveBars(reloaded.bars || []);
      notify(`5Y archive synced for ${sym}: ${reloaded.totalBars} days (+${reloaded.lastAddedCount || 0} new, -${reloaded.lastTrimmedCount || 0} oldest trimmed)`, 'ok');
    } catch (e) {
      toastErr(e.message || '5Y archive sync failed');
    } finally {
      setSyncing5y(false);
    }
  };

  const toggleSimulator = async () => {
    if (simOpen) {
      setSimPlaying(false);
      setSimOpen(false);
      setHoverBar(null);
      return;
    }
    setSimOpen(true);
    setTf('1D');
    setRangeBtn('5Y');
    await load5YRange(rangeFrom, rangeTo, true);
  };

  // Reload 5Y archive cleanly when switching symbols inside Simulator or Custom Range mode
  useEffect(() => {
    if (!simOpen && !customRangeActive) return;
    load5YRange(rangeFrom, rangeTo, simOpen);
  }, [sym, simOpen, customRangeActive]);

  // Simulator bar-replay auto-play loop
  useEffect(() => {
    if (!simOpen || !simPlaying || !archiveBars.length) return;
    const ms = Math.max(120, Math.round(900 / simSpeed));
    const timer = setInterval(() => {
      setSimIdx((prev) => {
        if (prev >= archiveBars.length - 1) {
          setSimPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, ms);
    return () => clearInterval(timer);
  }, [simOpen, simPlaying, simSpeed, archiveBars.length]);

  const visibleOverrideBars = useMemo(() => {
    if (simOpen && archiveBars.length) {
      return archiveBars.slice(0, Math.max(1, Math.min(archiveBars.length, simIdx + 1)));
    }
    if (customRangeActive && archiveBars.length) {
      return archiveBars;
    }
    return null;
  }, [simOpen, customRangeActive, archiveBars, simIdx]);

  // Active instrument metrics
  const meta = META.get(sym) || { id: sym, name: sym, seg: 'EQ', sec: 'NSE' };
  const m = M[sym] || { ltp: 0, prev: 0, open: 0, hi: 0, lo: 0 };
  const activeInst = inst(sym);
  const rawBuy = activeInst ? px(activeInst, 'BUY') : m.ltp;
  const rawSell = activeInst ? px(activeInst, 'SELL') : m.ltp;
  const delta = chg(sym);
  const deltaPct = chgp(sym);

  // Latest or crosshair-hovered candle OHLC for floating chart header
  const bars = visibleOverrideBars || agg(sym, TF[tf] || 5);
  const lastBar = bars.length ? bars[bars.length - 1] : null;
  const prevVisBar = bars.length > 1 ? bars[bars.length - 2] : lastBar;
  const srcBar = hoverBar || lastBar;
  const dispO = srcBar ? (srcBar.open ?? srcBar.o) : (m.open || m.ltp);
  const dispH = srcBar ? (srcBar.high ?? srcBar.h) : (m.hi || m.ltp);
  const dispL = srcBar ? (srcBar.low ?? srcBar.l) : (m.lo || m.ltp);
  const dispC = simOpen && lastBar
    ? (lastBar.close ?? lastBar.c)
    : hoverBar
    ? (hoverBar.close ?? hoverBar.c)
    : (m.ltp || (lastBar ? lastBar.c : 0));
  const simDelta = simOpen && lastBar && prevVisBar ? (lastBar.c - prevVisBar.c) : delta;
  const simDeltaPct = simOpen && lastBar && prevVisBar && prevVisBar.c ? (simDelta / prevVisBar.c) * 100 : deltaPct;
  const buyPrice = simOpen && lastBar ? lastBar.c : (rawBuy > 1 || dispC <= 1 ? rawBuy : dispC);
  const sellPrice = simOpen && lastBar ? lastBar.c : (rawSell > 1 || dispC <= 1 ? rawSell : dispC);
  const simCurDate = lastBar ? new Date(lastBar.t + 5.5 * 3600 * 1000).toISOString().slice(0, 10) : '';
  const simUnreal = simAccount.qty !== 0 && lastBar ? (lastBar.c - simAccount.avg) * simAccount.qty : 0;

  const execSimOrder = (side, q = Math.max(1, parseInt(quickQty, 10) || 1)) => {
    const fillPx = lastBar ? lastBar.c : dispC;
    if (!(fillPx > 0)) { toastErr('Waiting for historical bar data.'); return; }
    const signed = side === 'BUY' ? q : -q;
    setSimAccount((prev) => {
      let { qty: curQty, avg, realized, trades } = prev;
      if (curQty === 0 || Math.sign(curQty) === Math.sign(signed)) {
        const newQty = curQty + signed;
        avg = (Math.abs(curQty) * avg + q * fillPx) / Math.abs(newQty);
        curQty = newQty;
      } else {
        const closeQty = Math.min(Math.abs(curQty), q);
        realized += (fillPx - avg) * Math.sign(curQty) * closeQty;
        const rem = Math.abs(curQty) - q;
        if (rem > 0) {
          curQty = Math.sign(curQty) * rem;
        } else if (rem < 0) {
          curQty = Math.sign(signed) * Math.abs(rem);
          avg = fillPx;
        } else {
          curQty = 0;
          avg = 0;
        }
      }
      return { qty: curQty, avg, realized, trades: trades + 1 };
    });
    notify(`SIM ${side} ${q} ${sym} @ ₹${fmt(fillPx)} (${simCurDate})`, 'ok');
  };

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

  // Quick buy/sell handler (routes to Market Simulator when replay active)
  const handleQuickOrder = (side) => {
    if (simOpen) {
      execSimOrder(side);
      return;
    }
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

  // Embedded Option Chain data (Spot, Expiries, Strikes, OI Support / Max Pain / OI Resistance)
  const spotOc = M[ocSym]?.ltp || (ocSym === 'BANKNIFTY' ? 58850 : ocSym === 'SENSEX' ? 81200 : 24980);
  const spotOcPrev = M[ocSym]?.prev || spotOc;
  const spotOcChg = spotOc - spotOcPrev;
  const spotOcPct = spotOcPrev ? (spotOcChg / spotOcPrev) * 100 : 0;
  const ocStep = ocSym === 'BANKNIFTY' || ocSym === 'SENSEX' ? 100 : 50;
  const atmOc = Math.round(spotOc / ocStep) * ocStep;
  const ocStrikes = Array.from({ length: 15 }, (_, idx) => atmOc + (idx - 7) * ocStep);
  const ocExpiries = useMemo(() => {
    const out = [];
    const cur = new Date();
    const day = cur.getDay();
    const targetDay = ocSym === 'SENSEX' ? 5 : 4; // NSE Thu, BSE Fri
    const diff = (targetDay - day + 7) % 7 || 7;
    for (let w = 0; w < 3; w++) {
      const d = new Date(cur.getTime() + (diff + w * 7) * 86400000);
      out.push(d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }));
    }
    return out;
  }, [ocSym]);
  const ocRows = useMemo(() => {
    const supStrike = atmOc - 3 * ocStep;
    const resStrike = atmOc + 3 * ocStep;
    return ocStrikes.map((st, idx) => {
      const dist = (st - spotOc) / ocStep;
      const ceSym = `${ocSym} ${st} CE`;
      const peSym = `${ocSym} ${st} PE`;
      const cePx = ltp(ceSym) || +(Math.max(8, (spotOc > st ? spotOc - st : 0) + spotOc * 0.006 * Math.exp(-Math.abs(dist) * 0.25))).toFixed(2);
      const pePx = ltp(peSym) || +(Math.max(8, (st > spotOc ? st - spotOc : 0) + spotOc * 0.006 * Math.exp(-Math.abs(dist) * 0.25))).toFixed(2);
      const ceChgPct = chgp(ceSym);
      const peChgPct = chgp(peSym);
      const baseIv = 12.6 + Math.abs(dist) * 0.28;
      const ceOiL = +(st === resStrike ? 138.7 : Math.max(12.4, 96 - Math.abs(idx - 10) * 10.5)).toFixed(1);
      const peOiL = +(st === supStrike ? 142.3 : Math.max(14.1, 98 - Math.abs(idx - 4) * 10.2)).toFixed(1);
      const ceOiChg = Math.round(((idx * 17) % 68) - 24);
      const peOiChg = Math.round(((idx * 23) % 74) - 18);
      const badge = st === atmOc ? 'Max Pain' : st === supStrike ? 'OI Support' : st === resStrike ? 'OI Resistance' : '';
      return {
        st,
        ceSym,
        peSym,
        cePx,
        pePx,
        ceChgPct,
        peChgPct,
        ceIv: +(baseIv + 0.14).toFixed(2),
        peIv: +(baseIv + 0.09).toFixed(2),
        ceOiL,
        peOiL,
        ceOiChg,
        peOiChg,
        badge,
        isAtm: st === atmOc,
      };
    });
  }, [ocStrikes, ocSym, spotOc, ocStep, atmOc]);
  const ocChartLtp = ltp(ocChartSym) || spotOc;
  const ocChartChg = chg(ocChartSym);
  const ocChartChgp = chgp(ocChartSym);
  const ocChartIsOpt = /\s+(CE|PE)$/.test(ocChartSym);
  const ocChartType = ocChartSym.endsWith(' CE') ? 'CALL' : ocChartSym.endsWith(' PE') ? 'PUT' : 'SPOT';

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
              title="Open Multi-Chart Split Layout"
              onClick={() => {
                setCenterTab('chart');
                setSplitLayout((cur) => (cur === '1' ? '2h' : cur));
              }}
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

              {/* fx Indicators Modal + Custom Formula Builder Trigger */}
              <button
                className={'wd-tb-btn ' + (indOpen ? 'active' : '')}
                onClick={() => setIndOpen(true)}
                title="Open Indicators, Metrics & Strategies"
              >
                <FiActivity size={13} /> <span>Indicators</span>
              </button>
              <button
                type="button"
                className="wd-tb-btn"
                onClick={() => setCustomModal({ open: true, mode: 'custom', editCustom: null, editBuiltIn: null })}
                title="Create & Insert Your Own Custom Formula Indicator"
                aria-label="Create Indicator"
              >
                <FiCode size={13} /> <span>+ Custom</span>
              </button>

              {/* Market Simulator / 5Y Bar Replay Toggle Button */}
              <button
                type="button"
                className={'wd-tb-btn wd-sim-trigger ' + (simOpen ? 'active' : '')}
                onClick={toggleSimulator}
                title="Practice & Simulate Old 5-Year Market Data (Bar Replay)"
                aria-label="Market Simulator"
                aria-pressed={simOpen}
              >
                <FiPlay size={13} /> <span>{simOpen ? 'Exit Simulator' : 'Simulator'}</span>
              </button>

              {/* Custom Date Range Toggle */}
              <button
                type="button"
                className={'wd-tb-btn ' + (customRangeActive ? 'active' : '')}
                onClick={async () => {
                  const next = !customRangeActive;
                  setCustomRangeActive(next);
                  if (next) {
                    setTf('1D');
                    setRangeBtn('5Y');
                    await load5YRange(rangeFrom, rangeTo, false);
                  } else if (!simOpen) {
                    setArchiveBars([]);
                  }
                }}
                title="Browse 5-Year Real Historical Date Range"
                aria-label="Historical Date Range"
              >
                <FiCalendar size={13} /> <span>5Y Range</span>
              </button>

              <button
                className={'wd-tb-btn ' + (splitLayout !== '1' ? 'active' : '')}
                onClick={() => setSplitLayout((cur) => (cur === '1' ? '2h' : '1'))}
                title="Toggle Multi-Split Charts (1x / 2x / 4x)"
                aria-label="Multi-Split Charts"
              >
                <FiGrid size={13} />
                <span>{splitLayout === '1' ? 'Multi Split' : splitLayout.toUpperCase()}</span>
              </button>

              {splitLayout !== '1' && (
                <div className="wd-seg-group wd-split-seg" role="group" aria-label="Split Chart Layout">
                  {[
                    ['1', '1x'],
                    ['2h', '2H'],
                    ['2v', '2V'],
                    ['4', '4x'],
                  ].map(([k, lbl]) => (
                    <button
                      key={k}
                      className={'wd-seg-btn ' + (splitLayout === k ? 'active' : '')}
                      onClick={() => {
                        setSplitLayout(k);
                        if (k === '1') setActiveCell(0);
                      }}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              )}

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
                onClick={() => {
                  try {
                    localStorage.setItem(WD_LAYOUT_KEY, JSON.stringify({ sym, tf, chartType, splitLayout, splitSyms, ind, paneOrder, paneHeights }));
                    notify(`Workspace layout saved (${sym} ${tf} · ${splitLayout})`, 'ok');
                  } catch (e) {
                    toastErr('Could not save workspace layout.');
                  }
                }}
              >
                <span>Save</span>
              </button>
              <button className="wd-tb-btn" onClick={() => go('/account')} title="Chart & Account Settings">
                <FiSettings size={13} />
              </button>
              <button
                className="wd-tb-btn hide-sm"
                onClick={() => {
                  try {
                    const mount = document.querySelector('.wd-canvas-mount');
                    const canvases = mount ? Array.from(mount.querySelectorAll('canvas')) : [];
                    if (!canvases.length) {
                      toastErr('Chart canvas not ready for snapshot.');
                      return;
                    }
                    const mr = mount.getBoundingClientRect();
                    const dpr = window.devicePixelRatio || 1;
                    const out = document.createElement('canvas');
                    out.width = Math.max(1, Math.round(mr.width * dpr));
                    out.height = Math.max(1, Math.round(mr.height * dpr));
                    const ctx = out.getContext('2d');
                    ctx.fillStyle = document.documentElement.getAttribute('data-theme') === 'light' ? '#ffffff' : '#0d1118';
                    ctx.fillRect(0, 0, out.width, out.height);
                    canvases.forEach((cv) => {
                      const cr = cv.getBoundingClientRect();
                      if (cr.width > 0 && cr.height > 0 && cv.width > 0 && cv.height > 0) {
                        ctx.drawImage(
                          cv,
                          Math.round((cr.left - mr.left) * dpr),
                          Math.round((cr.top - mr.top) * dpr),
                          Math.round(cr.width * dpr),
                          Math.round(cr.height * dpr),
                        );
                      }
                    });
                    const link = document.createElement('a');
                    link.download = `fiona-${sym.replace(/[^a-z0-9]+/gi, '-')}-${tf}-snapshot.png`;
                    link.href = out.toDataURL('image/png');
                    link.click();
                    notify(`Downloaded ${sym} chart snapshot`, 'ok');
                  } catch (err) {
                    toastErr('Snapshot capture blocked or failed.');
                  }
                }}
                title="Download Chart Snapshot (PNG)"
              >
                <FiCamera size={13} />
              </button>
            </div>

            {/* Simulator & 5-Year Historical Date Range Bar */}
            {(simOpen || customRangeActive) && (
              <div className="wd-sim-bar" aria-label="Historical Date Range & Simulator Controls">
                <div className="wd-sim-dates">
                  <span className="wd-sim-tag">
                    <FiCalendar size={12} /> 5Y Real Data
                  </span>
                  <input
                    type="date"
                    className="wd-date-input"
                    value={rangeFrom}
                    onChange={(e) => setRangeFrom(e.target.value)}
                    aria-label="Start Date"
                    title="Historical From Date"
                  />
                  <span className="mut">to</span>
                  <input
                    type="date"
                    className="wd-date-input"
                    value={rangeTo}
                    onChange={(e) => setRangeTo(e.target.value)}
                    aria-label="End Date"
                    title="Historical To Date"
                  />
                  <button
                    type="button"
                    className="wd-sim-btn primary"
                    onClick={() => load5YRange(rangeFrom, rangeTo, simOpen)}
                    aria-label="Apply Date Range"
                  >
                    Apply Range
                  </button>
                  <button
                    type="button"
                    className="wd-sim-btn"
                    disabled={syncing5y}
                    onClick={handleSync5Y}
                    title="Download / Roll 5-Year Real Data (append new trading days & trim equal oldest days)"
                    aria-label="Sync 5Y Data"
                  >
                    <FiDownload size={12} /> {syncing5y ? 'Syncing...' : 'Sync 5Y'}
                  </button>
                  {archiveMeta && (
                    <span className="wd-sim-meta mono" title={`Source: ${archiveMeta.source || '5Y Archive'}`}>
                      {archiveBars.length}d ({archiveMeta.oldestDate || rangeFrom} &rarr; {archiveMeta.newestDate || rangeTo})
                      {archiveMeta.lastAddedCount > 0 ? ` · +${archiveMeta.lastAddedCount}/-${archiveMeta.lastTrimmedCount}d` : ''}
                    </span>
                  )}
                </div>

                {simOpen && (
                  <div className="wd-sim-controls">
                    <button
                      type="button"
                      className="wd-sim-btn"
                      onClick={() => {
                        setSimPlaying(false);
                        setSimIdx(Math.min(15, Math.max(0, archiveBars.length - 1)));
                        setSimAccount({ qty: 0, avg: 0, realized: 0, trades: 0 });
                      }}
                      title="Reset Simulator to Start of Range"
                      aria-label="Reset Simulator"
                    >
                      <FiRefreshCw size={12} /> Reset
                    </button>
                    <button
                      type="button"
                      className="wd-sim-btn"
                      disabled={simIdx <= 1}
                      onClick={() => { setSimPlaying(false); setSimIdx((i) => Math.max(1, i - 1)); }}
                      title="Step Back 1 Candle"
                      aria-label="Step Back"
                    >
                      <FiSkipBack size={12} /> -1
                    </button>
                    <button
                      type="button"
                      className={'wd-sim-btn ' + (simPlaying ? 'warn' : 'go')}
                      disabled={!archiveBars.length}
                      onClick={() => setSimPlaying((p) => !p)}
                      title={simPlaying ? 'Pause Replay' : 'Play Replay'}
                      aria-label={simPlaying ? 'Pause Replay' : 'Play Replay'}
                    >
                      {simPlaying ? <><FiPause size={12} /> Pause</> : <><FiPlay size={12} /> Play</>}
                    </button>
                    <button
                      type="button"
                      className="wd-sim-btn"
                      disabled={!archiveBars.length || simIdx >= archiveBars.length - 1}
                      onClick={() => setSimIdx((i) => Math.min(archiveBars.length - 1, i + 1))}
                      title="Step Forward 1 Candle"
                      aria-label="Step Forward"
                    >
                      +1 <FiSkipForward size={12} />
                    </button>
                    <select
                      className="wd-sim-speed"
                      value={simSpeed}
                      onChange={(e) => setSimSpeed(+e.target.value)}
                      aria-label="Replay Speed"
                    >
                      <option value={0.5}>0.5x</option>
                      <option value={1}>1x</option>
                      <option value={2}>2x</option>
                      <option value={5}>5x</option>
                      <option value={10}>10x</option>
                    </select>
                    <input
                      type="range"
                      className="wd-sim-slider"
                      min={1}
                      max={Math.max(1, archiveBars.length - 1)}
                      value={Math.min(simIdx, Math.max(1, archiveBars.length - 1))}
                      onChange={(e) => { setSimPlaying(false); setSimIdx(+e.target.value); }}
                      aria-label="Simulator Timeline Cursor"
                    />
                    <span className="wd-sim-cursor mono">
                      {simCurDate || '---'} ({Math.min(simIdx + 1, archiveBars.length)}/{archiveBars.length})
                    </span>

                    <span className="wd-sim-pnl mono">
                      Pos: <b>{simAccount.qty}</b>
                      {simAccount.qty !== 0 && ` @ ${fmt(simAccount.avg)}`}
                      {' · '}Unrl: <b className={simUnreal >= 0 ? 'up' : 'dn'}>{sg(simUnreal)}</b>
                      {' · '}Real: <b className={simAccount.realized >= 0 ? 'up' : 'dn'}>{sg(simAccount.realized)}</b>
                    </span>
                    {simAccount.qty !== 0 && (
                      <button
                        type="button"
                        className="wd-sim-btn warn"
                        onClick={() => execSimOrder(simAccount.qty > 0 ? 'SELL' : 'BUY', Math.abs(simAccount.qty))}
                        aria-label="Square Off Sim Position"
                      >
                        Close Pos
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Stage: Left Vertical Drawing Rail + Canvas */}
            <div className="wd-stage">
              {/* Full TradingView-Style Left Drawing Sidebar */}
              <DrawingSidebar sym={sym} tool={tool} setTool={setTool} />

              {/* Main Chart Canvas Container */}
              <div className="wd-canvas-outer">
                {/* Floating OHLC Header + Instant BUY / QTY / SELL Widget */}
                <div className={'wd-float-hud' + (splitLayout !== '1' ? ' is-split' : '')}>
                  <div className="wd-ohlc-line">
                    <span className="wd-hud-sym">
                      {meta.id} · {tf.toUpperCase()} · {simOpen ? `SIM ${simCurDate}` : (meta.seg === 'COM' ? 'MCX' : 'NSE')}
                    </span>
                    <span className="wd-live-dot" />
                    <span className="wd-ohlc-nums mono">
                      <span>O <b className={simDelta >= 0 ? 'up' : 'dn'}>{fmt(dispO)}</b></span>
                      <span>H <b className={simDelta >= 0 ? 'up' : 'dn'}>{fmt(dispH)}</b></span>
                      <span>L <b className={simDelta >= 0 ? 'up' : 'dn'}>{fmt(dispL)}</b></span>
                      <span>C <b className={simDelta >= 0 ? 'up' : 'dn'}>{fmt(dispC)}</b></span>
                      <span className={simDelta >= 0 ? 'up' : 'dn'}>
                        {sg(simDelta)} ({pc(simDeltaPct)})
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

                  {/* Clean TradingView-style Active Indicators Status Line with Settings, Move, Size & Delete Controls */}
                  {allCatalog.some((it) => ind[it.id]) && (
                    <div
                      className="tv-hud-ind-list"
                      onPointerDown={(e) => e.stopPropagation()}
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {allCatalog.filter((it) => ind[it.id]).map((it) => {
                        const isPane = it.isCustom
                          ? it.tag !== 'Overlay'
                          : (indConfig?.[it.id]?.placement || it.tag) === 'Pane';
                        const activePanes = paneOrder.filter((pid) => {
                          if (!ind[pid]) return false;
                          const f = allCatalog.find((c) => c.id === pid);
                          if (!f) return false;
                          return f.isCustom ? f.tag !== 'Overlay' : (indConfig?.[pid]?.placement || f.tag) === 'Pane';
                        });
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
                            {it.id !== 'vol' && (
                              <button
                                type="button"
                                className="tv-hud-ind-act"
                                onClick={() => openIndicatorSettings(it.id)}
                                title={`Configure ${it.full}`}
                                aria-label={`Settings ${it.name}`}
                              >
                                <FiSliders size={10} />
                              </button>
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
                  customIndicators={customIndicators}
                  onCreateCustom={() => setCustomModal({ open: true, mode: 'custom', editCustom: null, editBuiltIn: null })}
                  onEditCustom={(ci) => setCustomModal({ open: true, mode: 'custom', editCustom: ci, editBuiltIn: null })}
                  onDeleteCustom={handleDeleteCustomIndicator}
                  onOpenSettings={(item) => setCustomModal({ open: true, mode: 'settings', editCustom: null, editBuiltIn: item })}
                />

                <CustomIndicatorModal
                  open={customModal.open}
                  onClose={() => setCustomModal((prev) => ({ ...prev, open: false }))}
                  mode={customModal.mode}
                  sym={sym}
                  tf={tf}
                  editCustom={customModal.editCustom}
                  onSaveCustom={handleSaveCustomIndicator}
                  editBuiltIn={customModal.editBuiltIn}
                  builtInConfig={indConfig}
                  onSaveBuiltIn={handleSaveBuiltInConfig}
                />

                {/* Live / Simulator Chart Component (Single or Multi-Split) */}
                <div className="wd-canvas-mount">
                  {splitLayout === '1' ? (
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
                      onRemoveInd={(id) => setInd((p) => ({ ...p, [id]: false }))}
                      onMovePane={movePane}
                      onPaneHeightsChange={(next) => setPaneHeights((p) => ({ ...p, ...next }))}
                      onEditIndicator={openIndicatorSettings}
                      onTogglePlacement={toggleIndicatorPlacement}
                      paneOrder={paneOrder}
                      paneHeights={paneHeights}
                      customIndicators={customIndicators}
                      indConfig={indConfig}
                      overrideBars={visibleOverrideBars}
                    />
                  ) : (
                    <div className={'wd-split-grid layout-' + splitLayout} data-testid="wd-split-grid">
                      {Array.from({ length: splitLayout === '4' ? 4 : 2 }, (_, idx) => {
                        const cellSym = splitSyms[idx] || (idx === 0 ? sym : idx === 1 ? 'NIFTY' : idx === 2 ? 'HDFCBANK' : 'TCS');
                        const cm = M[cellSym] || { ltp: 0, prev: 0 };
                        const cpct = chgp(cellSym);
                        const isFocused = activeCell === idx;
                        return (
                          <div
                            key={idx}
                            className={'wd-split-cell' + (isFocused ? ' focused' : '')}
                            onMouseDown={() => {
                              setActiveCell(idx);
                              if (cellSym !== sym) setSym(cellSym);
                            }}
                          >
                            <div className="wd-split-cell-hd">
                              <span className={'wd-split-idx' + (isFocused ? ' active' : '')}>{idx + 1}</span>
                              <div className="wd-split-picker" onMouseDown={(e) => e.stopPropagation()}>
                                <SymbolPicker
                                  placeholder={cellSym}
                                  onPick={(picked) => {
                                    setSplitSyms((prev) => {
                                      const next = [...prev];
                                      next[idx] = picked;
                                      return next;
                                    });
                                    setActiveCell(idx);
                                    setSym(picked);
                                  }}
                                />
                              </div>
                              <span className="mono wd-split-ltp">{fmt(cm.ltp)}</span>
                              <span className={'mono wd-split-chg ' + (cpct >= 0 ? 'up' : 'dn')}>
                                {cpct >= 0 ? '+' : ''}{Number(cpct || 0).toFixed(2)}%
                              </span>
                              <span className="grow" />
                              <span className="mut sm">{tf}</span>
                            </div>
                            <div className="wd-split-cell-body">
                              <Chart
                                sym={cellSym}
                                tf={tf}
                                type={chartType}
                                ind={ind}
                                tool={isFocused ? tool : 'cursor'}
                                trade={false}
                                showLegend={false}
                                compact={splitLayout === '4'}
                                onBarHover={isFocused ? setHoverBar : undefined}
                                onToolDone={() => setTool('cursor')}
                                onIndValues={isFocused ? setIndValues : undefined}
                                onRemoveInd={(id) => setInd((p) => ({ ...p, [id]: false }))}
                                onMovePane={movePane}
                                onPaneHeightsChange={(next) => setPaneHeights((p) => ({ ...p, ...next }))}
                                onEditIndicator={openIndicatorSettings}
                                onTogglePlacement={toggleIndicatorPlacement}
                                paneOrder={paneOrder}
                                paneHeights={paneHeights}
                                customIndicators={customIndicators}
                                indConfig={indConfig}
                                overrideBars={isFocused ? visibleOverrideBars : undefined}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Bottom Range & IST Clock Strip */}
                <div className="wd-bottom-strip">
                  <div className="wd-ranges">
                    {[
                      ['1D', '1m', 0],
                      ['5D', '5m', 0],
                      ['1M', '15m', 0],
                      ['3M', '1h', 0],
                      ['6M', '1h', 0],
                      ['1Y', '1D', 1],
                      ['3Y', '1D', 3],
                      ['5Y', '1D', 5],
                    ].map(([r, targetTf, yrSpan]) => (
                      <button
                        key={r}
                        className={'wd-range-btn ' + (rangeBtn === r ? 'active' : '')}
                        onClick={async () => {
                          setRangeBtn(r);
                          setTf(targetTf);
                          if (yrSpan > 0) {
                            const toD = new Date();
                            const frD = new Date();
                            frD.setFullYear(frD.getFullYear() - yrSpan);
                            const fStr = frD.toISOString().slice(0, 10);
                            const tStr = toD.toISOString().slice(0, 10);
                            setRangeFrom(fStr);
                            setRangeTo(tStr);
                            setCustomRangeActive(true);
                            await load5YRange(fStr, tStr, simOpen);
                          } else if (!simOpen) {
                            setCustomRangeActive(false);
                            setArchiveBars([]);
                          }
                        }}
                      >
                        {r}
                      </button>
                    ))}
                  </div>

                  <div className="wd-strip-right mono">
                    <button
                      type="button"
                      className="wd-range-btn"
                      onClick={() => zoomChart(sym, 1.38)}
                      title="Zoom Out"
                      aria-label="Strip Zoom Out"
                    >
                      &minus;
                    </button>
                    <button
                      type="button"
                      className="wd-range-btn"
                      onClick={() => zoomChart(sym, 0.72)}
                      title="Zoom In"
                      aria-label="Strip Zoom In"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      className="wd-range-btn"
                      onClick={() => zoomChart(sym, 'realtime')}
                      title="Jump to Live Bar"
                      aria-label="Jump to Live Bar"
                    >
                      &raquo;
                    </button>
                    <span className="wd-strip-sep">|</span>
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

        {/* ─── TAB 3: SPLIT OPTIONS TRADER WORKSPACE ─── */}
        {centerTab === 'options' && (
          <div className="wd-oc-pane">
            <div className="wd-oc-bar">
              <div className="wd-oc-bar-left">
                <div className="to-seg" role="tablist" aria-label="Option Chain Underlying">
                  {['NIFTY', 'BANKNIFTY', 'SENSEX'].map((u) => (
                    <button
                      key={u}
                      className={ocSym === u ? 'active' : ''}
                      onClick={() => {
                        setOcSym(u);
                        setOcChartSym(u);
                      }}
                    >
                      {u}
                    </button>
                  ))}
                </div>

                <div className="wd-oc-expiry" aria-label="Option Expiry Selector">
                  <button
                    type="button"
                    className="wd-oc-exp-nav"
                    onClick={() => setOcExpiryIdx((i) => Math.max(0, i - 1))}
                    disabled={ocExpiryIdx === 0}
                    title="Previous Expiry"
                  >
                    &lsaquo;
                  </button>
                  <span className="wd-oc-exp-val mono">{ocExpiries[ocExpiryIdx] || ocExpiries[0]}</span>
                  <button
                    type="button"
                    className="wd-oc-exp-nav"
                    onClick={() => setOcExpiryIdx((i) => Math.min(ocExpiries.length - 1, i + 1))}
                    disabled={ocExpiryIdx >= ocExpiries.length - 1}
                    title="Next Expiry"
                  >
                    &rsaquo;
                  </button>
                </div>
              </div>

              <div className="wd-oc-bar-right">
                <button
                  type="button"
                  className="wd-oc-spot mono"
                  onClick={() => setOcChartSym(ocSym)}
                  title={`Load ${ocSym} Spot Chart`}
                >
                  Spot: <b>{fmt(spotOc)}</b>{' '}
                  <span className={spotOcChg >= 0 ? 'up' : 'dn'}>
                    {sg(spotOcChg)} ({pc(spotOcPct)})
                  </span>
                </button>
                <button className="to-btn-primary sm" onClick={() => go('/options')}>
                  Full Strategy Builder &amp; Payoff &rarr;
                </button>
              </div>
            </div>

            {/* 2-Column Split Desk (Option Chain on Left | Live Chart + Positions/Orders on Right) */}
            <div className="wd-oc-split">
              {/* LEFT: Full Interactive Option Chain */}
              <div className="wd-oc-chain-card">
                <div className="wd-oc-table-wrap">
                  <table className="wd-oc-table">
                    <thead>
                      <tr>
                        <th className="r">OI (L)</th>
                        <th className="r up">CALL LTP</th>
                        <th className="c">C</th>
                        <th className="c">STRIKE</th>
                        <th className="c">P</th>
                        <th className="r dn">PUT LTP</th>
                        <th className="r">OI (L)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ocRows.flatMap((r, idx) => {
                        const lotSz = LOT_SIZES[ocSym] || 25;
                        const prevStrike = idx > 0 ? ocRows[idx - 1].st : -Infinity;
                        const showSpotLineBefore = spotOc >= prevStrike && spotOc < r.st;
                        const ceSelected = ocChartSym === r.ceSym;
                        const peSelected = ocChartSym === r.peSym;
                        const handleOptTrade = (optSym, side, pxVal) => {
                          setOcChartSym(optSym);
                          if (instantOrders) {
                            const res = placeOrder({ iid: optSym, side, qty: 1, type: 'MARKET', product: 'NRML' });
                            if (res.ok) notify(`${side} 1 lot ${optSym} @ ₹${fmt(pxVal)}`, 'ok');
                            else toastErr(res.msg || 'Order rejected');
                          } else {
                            openTicket(optSym, side, { price: pxVal, type: 'MARKET' });
                          }
                        };
                        const rows = [];
                        if (showSpotLineBefore) {
                          rows.push(
                            <tr key={`spot-${r.st}`} className="wd-oc-spot-row">
                              <td colSpan={7}>
                                <button
                                  type="button"
                                  className="wd-oc-spot-pill mono"
                                  onClick={() => setOcChartSym(ocSym)}
                                  title={`View ${ocSym} Spot Chart`}
                                >
                                  <b>{ocSym}</b>
                                  <span>{fmt(spotOc)}</span>
                                  <span className={spotOcChg >= 0 ? 'up' : 'dn'}>
                                    {sg(spotOcChg)} ({pc(spotOcPct)})
                                  </span>
                                </button>
                              </td>
                            </tr>
                          );
                        }
                        rows.push(
                          <tr key={r.st} className={r.isAtm ? 'is-atm' : ''}>
                              <td className="r mono sm">
                                <div className="wd-oc-oi-cell">
                                  <span>{r.ceOiL.toFixed(1)}</span>
                                  <span className={r.ceOiChg >= 0 ? 'up' : 'dn'}>
                                    {r.ceOiChg >= 0 ? `+${r.ceOiChg}%` : `${r.ceOiChg}%`}
                                  </span>
                                </div>
                              </td>
                              <td className={'r mono ' + (ceSelected ? 'is-picked-ce' : '')}>
                                <button
                                  type="button"
                                  className={'wd-oc-ltp-btn' + (ceSelected ? ' active' : '')}
                                  onClick={() => setOcChartSym(r.ceSym)}
                                  title={`Click to open ${r.ceSym} chart (IV ${r.ceIv.toFixed(1)}%)`}
                                >
                                  <b className="up">{fmt(r.cePx)}</b>
                                  <span className={r.ceChgPct >= 0 ? 'up' : 'dn'}>{pc(r.ceChgPct)}</span>
                                </button>
                              </td>
                              <td className="c">
                                <div className="wd-oc-acts">
                                  <button
                                    className="wd-oc-b"
                                    onClick={() => handleOptTrade(r.ceSym, 'BUY', r.cePx)}
                                    title={`Buy ${r.ceSym} (${lotSz} qty)`}
                                  >
                                    B
                                  </button>
                                  <button
                                    className="wd-oc-s"
                                    onClick={() => handleOptTrade(r.ceSym, 'SELL', r.cePx)}
                                    title={`Sell ${r.ceSym} (${lotSz} qty)`}
                                  >
                                    S
                                  </button>
                                </div>
                              </td>
                              <td className="c mono bold wd-oc-strike">
                                <span>{r.st}</span>
                                {r.badge && (
                                  <span
                                    className={
                                      'wd-oc-oi-badge ' +
                                      (r.badge === 'OI Support' ? 'sup' : r.badge === 'OI Resistance' ? 'res' : 'mp')
                                    }
                                  >
                                    {r.badge}
                                  </span>
                                )}
                              </td>
                              <td className="c">
                                <div className="wd-oc-acts">
                                  <button
                                    className="wd-oc-b"
                                    onClick={() => handleOptTrade(r.peSym, 'BUY', r.pePx)}
                                    title={`Buy ${r.peSym} (${lotSz} qty)`}
                                  >
                                    B
                                  </button>
                                  <button
                                    className="wd-oc-s"
                                    onClick={() => handleOptTrade(r.peSym, 'SELL', r.pePx)}
                                    title={`Sell ${r.peSym} (${lotSz} qty)`}
                                  >
                                    S
                                  </button>
                                </div>
                              </td>
                              <td className={'r mono ' + (peSelected ? 'is-picked-pe' : '')}>
                                <button
                                  type="button"
                                  className={'wd-oc-ltp-btn' + (peSelected ? ' active' : '')}
                                  onClick={() => setOcChartSym(r.peSym)}
                                  title={`Click to open ${r.peSym} chart (IV ${r.peIv.toFixed(1)}%)`}
                                >
                                  <b className="dn">{fmt(r.pePx)}</b>
                                  <span className={r.peChgPct >= 0 ? 'up' : 'dn'}>{pc(r.peChgPct)}</span>
                                </button>
                              </td>
                              <td className="r mono sm">
                                <div className="wd-oc-oi-cell">
                                  <span>{r.peOiL.toFixed(1)}</span>
                                  <span className={r.peOiChg >= 0 ? 'up' : 'dn'}>
                                    {r.peOiChg >= 0 ? `+${r.peOiChg}%` : `${r.peOiChg}%`}
                                  </span>
                                </div>
                              </td>
                            </tr>
                        );
                        return rows;
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* RIGHT: Top Live Contract/Spot Chart + Bottom Positions/Orders Dock */}
              <div className="wd-oc-right-col">
                {/* RIGHT TOP: Selected Option or Spot Live Chart */}
                <div className="wd-oc-chart-card">
                  <div className="wd-oc-chart-hd">
                    <div className="wd-oc-chart-sym">
                      <b>{ocChartSym}</b>
                      <span
                        className={
                          'wd-oc-kind-tag ' +
                          (ocChartType === 'CALL' ? 'ce' : ocChartType === 'PUT' ? 'pe' : 'spot')
                        }
                      >
                        {ocChartType}
                      </span>
                      <span className="mono bold">₹{fmt(ocChartLtp)}</span>
                      <span className={'mono sm ' + (ocChartChg >= 0 ? 'up' : 'dn')}>
                        {sg(ocChartChg)} ({pc(ocChartChgp)})
                      </span>
                      {ocChartIsOpt && (
                        <button
                          type="button"
                          className="wd-oc-back-spot"
                          onClick={() => setOcChartSym(ocSym)}
                          title={`Switch chart back to ${ocSym} Spot`}
                        >
                          Spot
                        </button>
                      )}
                    </div>

                    <div className="wd-oc-chart-acts">
                      {ocChartIsOpt && (
                        <div className="wd-oc-quick-ord">
                          <button
                            type="button"
                            className="wd-oc-b-lg"
                            onClick={() => openTicket(ocChartSym, 'BUY', { price: ocChartLtp, type: 'MARKET' })}
                          >
                            BUY
                          </button>
                          <button
                            type="button"
                            className="wd-oc-s-lg"
                            onClick={() => openTicket(ocChartSym, 'SELL', { price: ocChartLtp, type: 'MARKET' })}
                          >
                            SELL
                          </button>
                        </div>
                      )}
                      <div className="wd-oc-tfs" role="group" aria-label="Option Chart Timeframes">
                        {['1m', '3m', '5m', '15m', '1h', '1D'].map((tKey) => (
                          <button
                            key={tKey}
                            type="button"
                            className={ocTf === tKey ? 'active' : ''}
                            onClick={() => setOcTf(tKey)}
                          >
                            {tKey}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="wd-oc-chart-canvas">
                    <Chart
                      sym={ocChartSym}
                      tf={ocTf}
                      type="candle"
                      ind={{}}
                      tool="cursor"
                      compact={false}
                      showLegend={true}
                    />
                  </div>
                </div>

                {/* RIGHT BOTTOM: Docked Live Positions & Orders Panel */}
                <div className="wd-oc-dock-card">
                  <div className="wd-oc-dock-hd">
                    <div className="wd-oc-dock-tabs">
                      <button
                        type="button"
                        className={ocDockTab === 'positions' ? 'active' : ''}
                        onClick={() => setOcDockTab('positions')}
                      >
                        Positions ({posList.length})
                      </button>
                      <button
                        type="button"
                        className={ocDockTab === 'orders' ? 'active' : ''}
                        onClick={() => setOcDockTab('orders')}
                      >
                        Orders ({ordersList.length})
                      </button>
                    </div>

                    <div className="wd-oc-dock-pnl">
                      <span className="mut sm">Total P&amp;L</span>
                      <b className={'mono ' + cl(unreal())}>{sg(unreal())}</b>
                      {posList.length > 0 && (
                        <button
                          type="button"
                          className="to-btn-danger sm"
                          onClick={() => squareOffAll()}
                        >
                          Exit All
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="wd-oc-dock-body">
                    {ocDockTab === 'positions' ? (
                      !posList.length ? (
                        <div className="wd-oc-empty">
                          <svg width="42" height="42" viewBox="0 0 42 42" fill="none" aria-hidden="true">
                            <path d="M8 18L14 10H28L34 18V31C34 32.1 33.1 33 32 33H10C8.9 33 8 32.1 8 31V18Z" stroke="currentColor" strokeWidth="1.4" strokeOpacity="0.45" />
                            <path d="M8 18H16L18.5 21H23.5L26 18H34" stroke="currentColor" strokeWidth="1.4" strokeOpacity="0.45" />
                          </svg>
                          <span>You don&apos;t have any positions</span>
                        </div>
                      ) : (
                        <table className="wd-oc-dock-tbl">
                          <thead>
                            <tr>
                              <th className="l">Contract</th>
                              <th className="r">Qty</th>
                              <th className="r">Avg</th>
                              <th className="r">LTP</th>
                              <th className="r">P&amp;L</th>
                              <th className="r">Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {posList.map(([key, pos]) => {
                              const posInst = inst(pos.id);
                              const curLtp = posInst ? posInst.ltp() : pos.avg;
                              const pnl = (curLtp - pos.avg) * pos.qty;
                              return (
                                <tr key={key}>
                                  <td>
                                    <button
                                      type="button"
                                      className="wd-oc-pos-link"
                                      onClick={() => setOcChartSym(pos.id)}
                                      title={`Load ${pos.id} on Chart`}
                                    >
                                      <b>{pos.id}</b>
                                      <span className="wd-pos-prod">{pos.product}</span>
                                    </button>
                                  </td>
                                  <td className={'r mono bold ' + (pos.qty > 0 ? 'up' : 'dn')}>
                                    {pos.qty > 0 ? `+${pos.qty}` : pos.qty}
                                  </td>
                                  <td className="r mono">{fmt(pos.avg)}</td>
                                  <td className="r mono">{fmt(curLtp)}</td>
                                  <td className={'r mono bold ' + cl(pnl)}>
                                    {pnl >= 0 ? '\u25B2 ' : '\u25BC '}
                                    {sg(pnl)}
                                  </td>
                                  <td className="r">
                                    <div className="wd-oc-acts">
                                      <button
                                        type="button"
                                        className="to-btn-outline sm"
                                        onClick={() => reversePosition(key)}
                                        title="Reverse Position"
                                      >
                                        &#8644;
                                      </button>
                                      <button
                                        type="button"
                                        className="to-btn-danger sm"
                                        onClick={() => squareOff(key)}
                                      >
                                        Exit
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      )
                    ) : !ordersList.length ? (
                      <div className="wd-oc-empty">
                        <svg width="40" height="40" viewBox="0 0 42 42" fill="none" aria-hidden="true">
                          <rect x="9" y="8" width="24" height="26" rx="3" stroke="currentColor" strokeWidth="1.4" strokeOpacity="0.45" />
                          <path d="M14 16H28M14 22H24M14 28H20" stroke="currentColor" strokeWidth="1.4" strokeOpacity="0.45" />
                        </svg>
                        <span>No orders placed yet</span>
                      </div>
                    ) : (
                      <table className="wd-oc-dock-tbl">
                        <thead>
                          <tr>
                            <th className="l">Contract</th>
                            <th className="c">Side</th>
                            <th className="r">Qty</th>
                            <th className="r">Price</th>
                            <th className="r">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {ordersList.slice(0, 12).map((o) => (
                            <tr key={o.id}>
                              <td>
                                <button
                                  type="button"
                                  className="wd-oc-pos-link"
                                  onClick={() => setOcChartSym(o.iid)}
                                >
                                  <b>{o.label || o.iid}</b>
                                </button>
                              </td>
                              <td className="c">
                                <span className={'wd-side-tag ' + (o.side === 'BUY' ? 'buy' : 'sell')}>
                                  {o.side}
                                </span>
                              </td>
                              <td className="r mono">{o.qty}</td>
                              <td className="r mono">{fmt(o.fill || o.price || 0)}</td>
                              <td className="r sm mut">
                                {o.status}
                                {o.status === 'OPEN' && (
                                  <button
                                    type="button"
                                    className="to-btn-outline sm"
                                    style={{ marginLeft: 6 }}
                                    onClick={() => cancelOrder(o.id)}
                                  >
                                    Cancel
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              </div>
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
                  <button
                    className="to-pop-item"
                    onClick={() => {
                      setCenterTab('chart');
                      setSplitLayout((cur) => (cur === '1' ? '2h' : cur));
                      setRightDock(null);
                    }}
                  >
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
