import { useState, useEffect, useMemo } from 'react';
import { getUserPlanInfo } from '../lib/plans.js';
import {
  FiActivity, FiLayers, FiGrid, FiMaximize2, FiMinimize2, FiZap,
  FiBookmark, FiBriefcase, FiList, FiBarChart2, FiMoreHorizontal,
  FiSliders, FiX, FiSearch, FiChevronRight, FiChevronDown,
  FiShoppingBag, FiInfo, FiAlertOctagon, FiCheck
} from 'react-icons/fi';
import {
  useLive, getS, equity, available, unreal, activeList, inst, px,
  placeOrder, squareOff, squareOffAll, cancelOrder, notify, toastErr
} from '../lib/engine.js';
import { M, META, UNIVERSE, TF, chg, chgp, agg, preload } from '../lib/market.js';
import { fmt, inr, sg, pc, cl } from '../lib/util.js';
import Chart from '../components/Chart.jsx';
import DrawingSidebar from '../components/DrawingSidebar.jsx';
import IndicatorsModal, { INDICATOR_CATALOG, PANE_INDICATOR_IDS } from '../components/IndicatorsModal.jsx';
import CustomIndicatorModal from '../components/CustomIndicatorModal.jsx';
import MultiChartLayoutMenu, { LAYOUT_META, LayoutIcon } from '../components/MultiChartLayoutMenu.jsx';
import { loadCustomIndicators, saveCustomIndicators, loadIndConfig } from '../lib/customInd.js';
import Ticket from '../components/Ticket.jsx';
import { SymbolPicker } from '../components/ui.jsx';
import { go, getQuery } from '../lib/router.jsx';
import { openTicket } from '../lib/ui.js';

const WL_TABS = [
  { id: 'mywatchlist', label: 'My List' },
  { id: 'NIFTY 50', label: 'NIFTY 50' },
  { id: 'BANK', label: 'BANK' },
  { id: 'MCX', label: 'MCX' },
];

const NIFTY_LIST = [
  'RELIANCE', 'TCS', 'HDFCBANK', 'ICICIBANK', 'INFY', 'SBIN', 'BHARTIARTL',
  'ITC', 'LT', 'AXISBANK', 'KOTAKBANK', 'BAJFINANCE', 'MARUTI', 'SUNPHARMA',
  'ADANIENT', 'TATASTEEL', 'TITAN', 'WIPRO',
];
const BANK_LIST = ['BANKNIFTY', 'HDFCBANK', 'ICICIBANK', 'SBIN', 'AXISBANK', 'KOTAKBANK', 'INDUSINDBK', 'BAJFINANCE'];
const MCX_LIST = ['GOLD', 'GOLDM', 'SILVER', 'SILVERM', 'CRUDEOIL', 'CRUDEOILM', 'NATURALGAS', 'COPPER'];

const INIT_PANES = [
  { sym: 'RELIANCE', tf: '5m' },
  { sym: 'NIFTY', tf: '5m' },
  { sym: 'BANKNIFTY', tf: '5m' },
  { sym: 'HDFCBANK', tf: '5m' },
  { sym: 'TCS', tf: '5m' },
  { sym: 'ICICIBANK', tf: '5m' },
  { sym: 'INFY', tf: '5m' },
  { sym: 'SBIN', tf: '5m' },
];

const DEFAULT_SYNC = { symbol: false, interval: true, crosshair: true, time: false, dateRange: false };

let lastSym = 'RELIANCE';

export default function Charts() {
  useLive();
  const S = getS();

  const [panes, setPanes] = useState(() => [{ sym: lastSym, tf: '5m' }, ...INIT_PANES.slice(1)]);
  const [activePane, setActivePane] = useState(0);
  const [layout, setLayout] = useState('2h'); // Default 2x multi-chart view
  const [splitMenuOpen, setSplitMenuOpen] = useState(false);
  const [sync, setSync] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('finora.mc.sync.v1') || 'null');
      return saved && typeof saved === 'object' ? { ...DEFAULT_SYNC, ...saved } : DEFAULT_SYNC;
    } catch (e) {
      return DEFAULT_SYNC;
    }
  });

  const [type, setType] = useState('candle');
  const [tool, setTool] = useState('cursor');
  const [ind, setInd] = useState(() => {
    try {
      const s = localStorage.getItem('finora.chart.ind.v2');
      return s ? JSON.parse(s) : { vol: true };
    } catch (e) {
      return { vol: true };
    }
  });
  const [menu, setMenu] = useState(false);
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [customIndicators, setCustomIndicators] = useState(() => loadCustomIndicators());
  const [indConfig] = useState(() => loadIndConfig());
  const [paneOrder, setPaneOrder] = useState(() => [
    ...PANE_INDICATOR_IDS,
    ...loadCustomIndicators().map((c) => c.id),
  ]);
  const [paneHeights, setPaneHeights] = useState(() => Object.fromEntries(PANE_INDICATOR_IDS.map((id) => [id, 110])));

  // Sidebars & modes
  const [wlOpen, setWlOpen] = useState(() => (typeof window !== 'undefined' ? window.innerWidth > 1050 : true));
  const [wlTab, setWlTab] = useState('NIFTY 50');
  const [wlQuery, setWlQuery] = useState('');
  const [rightDock, setRightDock] = useState(() => (typeof window !== 'undefined' && window.innerWidth >= 1024 ? 'order' : null)); // Show Right Sidebar drawer on desktop/tablet by default; slide-over toggle on mobile
  const [scalperMode, setScalperMode] = useState(false);
  const [quickQty, setQuickQty] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);

  const sym = panes[activePane]?.sym || 'RELIANCE';
  const tf = panes[activePane]?.tf || '5m';

  const setActiveSym = (nextSym) => {
    lastSym = nextSym;
    setPanes((prev) => prev.map((p, idx) => (sync.symbol || idx === activePane ? { ...p, sym: nextSym } : p)));
  };

  const setActiveTf = (nextTf) => {
    setPanes((prev) =>
      prev.map((p, idx) => (sync.interval || idx === activePane ? { ...p, tf: nextTf } : p))
    );
  };

  const toggleSyncKey = (key) => {
    setSync((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try { localStorage.setItem('finora.mc.sync.v1', JSON.stringify(next)); } catch (e) {}
      if (key === 'symbol' && next.symbol) {
        setPanes((ps) => ps.map((p) => ({ ...p, sym })));
      }
      if (key === 'interval' && next.interval) {
        setPanes((ps) => ps.map((p) => ({ ...p, tf })));
      }
      return next;
    });
  };

  useEffect(() => {
    if (!splitMenuOpen) return;
    const onDocDown = (e) => {
      if (!e.target.closest?.('.mc-split-wrap')) setSplitMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocDown);
    return () => document.removeEventListener('mousedown', onDocDown);
  }, [splitMenuOpen]);

  useEffect(() => {
    try {
      const sp = getQuery();
      const s = sp.get('sym');
      if (s) setPanes((prev) => prev.map((p, idx) => (idx === 0 || sync.symbol ? { ...p, sym: s } : p)));
      const lay = sp.get('layout');
      const mappedLay = lay === '1' ? 's' : lay === '3' ? '3s' : lay;
      if (mappedLay && LAYOUT_META[mappedLay]) setLayout(mappedLay);
    } catch (e) {}
  }, []);

  const toggleInd = (k) => {
    if (!ind[k]) {
      const { limits } = getUserPlanInfo(null, getS());
      const activeCount = Object.values(ind).filter(Boolean).length;
      if (activeCount >= limits.maxIndicators) {
        notify(`Your plan allows up to ${limits.maxIndicators} active indicators. Upgrade in Account for more.`, 'info');
        return;
      }
    }
    const next = { ...ind, [k]: !ind[k] };
    setInd(next);
    try { localStorage.setItem('finora.chart.ind.v2', JSON.stringify(next)); } catch (e) {}
  };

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

  const m = M[sym] || { ltp: 0, prev: 0, open: 0, hi: 0, lo: 0, v: 0 };
  const activeInst = inst(sym);
  const buyPrice = activeInst ? px(activeInst, 'BUY') : m.ltp;
  const sellPrice = activeInst ? px(activeInst, 'SELL') : m.ltp;
  const posList = Object.entries(S.positions || {});
  const ordersList = S.orders || [];

  const wlSymbols = useMemo(() => {
    let base = activeList() || [];
    if (wlTab === 'NIFTY 50') base = NIFTY_LIST;
    else if (wlTab === 'BANK') base = BANK_LIST;
    else if (wlTab === 'MCX') base = MCX_LIST;
    const q = wlQuery.trim().toLowerCase();
    if (!q) return base;
    return UNIVERSE.map((u) => u.id).filter((id) => {
      const u = META.get(id);
      return id.toLowerCase().includes(q) || (u && u.name.toLowerCase().includes(q));
    });
  }, [wlTab, wlQuery, S.wl, S.wls]);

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

  const layoutMeta = LAYOUT_META[layout] || LAYOUT_META['2h'];
  const visiblePaneCount = layoutMeta.count;

  useEffect(() => {
    panes.slice(0, visiblePaneCount).forEach((p) => {
      if (p?.sym) preload(p.sym, TF[p.tf] || 5);
    });
  }, [panes, visiblePaneCount]);
  const activeSplitLabel = `${visiblePaneCount}x (${layoutMeta.id})`;

  return (
    <div className={'wd-workstation' + (fullscreen ? ' is-fullscreen' : '')}>
      {/* ── LEFT WATCHLIST SIDEBAR (No text wrapping) ─────────── */}
      {wlOpen && !fullscreen && (
        <aside className="wd-watchlist" aria-label="Chart Watchlist Sidebar">
          <div className="wd-wl-head">
            <span className="wd-wl-title">Watchlist</span>
            <div className="wd-wl-head-actions">
              <button type="button" className="wd-icon-xs" onClick={() => setWlOpen(false)} aria-label="Close Watchlist">
                <FiX size={14} />
              </button>
            </div>
          </div>

          <div className="wd-wl-tabs" role="tablist">
            {WL_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={wlTab === t.id}
                className={'wd-wl-tab ' + (wlTab === t.id ? 'active' : '')}
                onClick={() => setWlTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="wd-wl-search-wrap">
            <div className="wd-wl-search">
              <FiSearch size={13} className="mut" />
              <input
                type="search"
                placeholder="Search symbol..."
                value={wlQuery}
                onChange={(e) => setWlQuery(e.target.value)}
                aria-label="Search watchlist"
              />
            </div>
          </div>

          <div className="wd-wl-list">
            {wlSymbols.map((id) => {
              const d = M[id] || { ltp: 0 };
              const u = META.get(id);
              const delta = chg(id);
              const pct = chgp(id);
              const isUp = delta >= 0;
              return (
                <button
                  key={id}
                  type="button"
                  className={'wd-wl-row ' + (id === sym ? 'active' : '')}
                  onClick={() => setActiveSym(id)}
                  title={`Load ${id} into active chart pane ${activePane + 1}`}
                >
                  <div className="wd-wl-sym-line">
                    <span className="wd-wl-sym">{id}</span>
                    <span className="wd-wl-exch">{u?.seg === 'COM' ? 'MCX' : 'NSE'}</span>
                  </div>
                  <div className="wd-wl-row-r">
                    <div className={'wd-wl-ltp mono ' + (isUp ? 'up' : 'dn')}>{d.ltp > 0 ? fmt(d.ltp) : '—'}</div>
                    <div className="wd-wl-chg mono">{d.ltp > 0 ? `${sg(delta)} (${pc(pct)})` : ''}</div>
                  </div>
                </button>
              );
            })}
          </div>

          <button type="button" className="wd-wl-footer" onClick={() => go('/tradeone?view=options')}>
            <span>OPTION CHAIN</span>
            <span className="wd-wl-footer-arrow"><FiChevronRight size={13} /></span>
          </button>
        </aside>
      )}

      {/* ── CENTER MULTI-CHART WORKSPACE (multichart.txt) ──────── */}
      <section className="wd-center" aria-label="Multi-Chart Workspace">
        {/* Top Subbar matching multichart.txt: Chart | Overview | Option Chain + Switch View + Scalper Mode + Fullscreen */}
        <div className="wd-subbar">
          <div className="wd-sub-tabs">
            {!wlOpen && !fullscreen && (
              <button type="button" className="wd-sub-wl-restore" onClick={() => setWlOpen(true)}>
                <FiBookmark size={13} /> Watchlist
              </button>
            )}
            <button type="button" className="wd-sub-tab active">Chart</button>
            <button type="button" className="wd-sub-tab" onClick={() => go('/tradeone?view=overview')}>Overview</button>
            <button type="button" className="wd-sub-tab" onClick={() => go('/tradeone?view=options')}>Option Chain</button>
          </div>

          <div className="wd-sub-right">
            {/* Switch View Multi-Chart Dropdown (from multichart.txt) */}
            <div className="mc-split-wrap">
              <button
                type="button"
                className="mc-split-btn"
                onClick={() => setSplitMenuOpen((o) => !o)}
                aria-expanded={splitMenuOpen}
                title="Switch Multi-Chart Split View Layout & Sync Settings"
              >
                <LayoutIcon layoutId={layout} width={16} height={14} />
                <span>Switch View ({activeSplitLabel})</span>
                <FiChevronDown size={13} />
              </button>
              {splitMenuOpen && (
                <MultiChartLayoutMenu
                  layout={layout}
                  sync={sync}
                  onToggleSync={toggleSyncKey}
                  onSelectLayout={(id) => {
                    const nextCnt = LAYOUT_META[id]?.count || 1;
                    const { limits } = getUserPlanInfo(null, getS());
                    if (nextCnt > limits.maxCharts) {
                      notify(`Your plan allows up to ${limits.maxCharts} chart(s). Upgrade in Profile for ${nextCnt}x splits.`, 'info');
                      setSplitMenuOpen(false);
                      return;
                    }
                    setLayout(id);
                    setSplitMenuOpen(false);
                    if (activePane >= nextCnt) setActivePane(0);
                  }}
                />
              )}
            </div>

            <button
              type="button"
              className={'wd-scalper-pill ' + (scalperMode ? 'active' : '')}
              onClick={() => setScalperMode((v) => !v)}
              title="Toggle Scalper Mode Quick Bar"
            >
              <FiZap size={13} />
              <span>SCALPER MODE</span>
            </button>

            <button
              type="button"
              className="wd-icon-btn"
              onClick={() => setFullscreen((f) => !f)}
              title={fullscreen ? 'Exit Fullscreen' : 'Maximize Multi-Chart'}
              aria-label="Toggle Fullscreen"
            >
              {fullscreen ? <FiMinimize2 size={14} /> : <FiMaximize2 size={14} />}
            </button>
          </div>
        </div>

        {/* Optional Scalper Strip */}
        {scalperMode && (
          <div className="wd-scalper-strip">
            <div className="wd-scalp-left">
              <span className="wd-scalp-badge"><FiZap size={12} /> SCALPER ACTIVE</span>
              <span className="mono bold">{sym}</span>
              <div className="wd-scalp-lots">
                {[1, 5, 10, 25, 50].map((q) => (
                  <button
                    key={q}
                    type="button"
                    className={'wd-lot-chip ' + (quickQty === q ? 'active' : '')}
                    onClick={() => setQuickQty(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
            <div className="wd-scalp-right">
              <button
                type="button"
                className="wd-scalp-buy"
                onClick={() => {
                  const r = placeOrder({ iid: sym, side: 'BUY', qty: quickQty, type: 'MARKET', product: META.get(sym)?.seg === 'COM' ? 'NRML' : 'INTRADAY' });
                  if (r.ok) notify(`Bought ${quickQty} ${sym}`, 'ok'); else toastErr(r.msg || 'Order failed');
                }}
              >
                BUY {quickQty} @ {fmt(buyPrice)}
              </button>
              <button
                type="button"
                className="wd-scalp-sell"
                onClick={() => {
                  const r = placeOrder({ iid: sym, side: 'SELL', qty: quickQty, type: 'MARKET', product: META.get(sym)?.seg === 'COM' ? 'NRML' : 'INTRADAY' });
                  if (r.ok) notify(`Sold ${quickQty} ${sym}`, 'ok'); else toastErr(r.msg || 'Order failed');
                }}
              >
                SELL {quickQty} @ {fmt(sellPrice)}
              </button>
              <button type="button" className="to-btn-outline sm" onClick={() => go('/scalper')}>
                Full Pro Scalper &rarr;
              </button>
            </div>
          </div>
        )}

        {/* Toolbar for Active Pane */}
        <div className="wd-toolbar">
          <div className="mc-active-badge">
            <span>Pane {activePane + 1}:</span>
            <b>{sym}</b>
            <span className={'mono ' + cl(chg(sym))}>{m.ltp > 0 ? fmt(m.ltp) : '—'}</span>
          </div>

          <span className="wd-tb-sep" />

          <div className="wd-tb-group">
            {Object.keys(TF).map((t) => (
              <button
                key={t}
                type="button"
                className={'wd-tb-btn ' + (tf === t ? 'active' : '')}
                onClick={() => setActiveTf(t)}
              >
                {t}
              </button>
            ))}
          </div>

          <span className="wd-tb-sep" />

          <div className="wd-tb-group">
            {[
              ['candle', 'Candles'],
              ['hollow', 'Hollow'],
              ['volcandle', 'Vol Candles'],
              ['heikin', 'Heikin'],
              ['bar', 'Bars'],
              ['line', 'Line'],
              ['area', 'Area'],
            ].map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                className={'wd-tb-btn ' + (type === k ? 'active' : '')}
                onClick={() => setType(k)}
              >
                {lbl}
              </button>
            ))}
          </div>

          <span className="wd-tb-sep" />

          <button type="button" className={'wd-tb-btn ' + (menu ? 'active' : '')} onClick={() => setMenu(true)}>
            <FiActivity size={13} /> <span>Indicators</span>
          </button>

          <button
            type="button"
            className={'wd-tb-btn ' + (sync.crosshair ? 'active' : '')}
            onClick={() => toggleSyncKey('crosshair')}
            title="Sync crosshair across all chart panes"
          >
            <span>{sync.crosshair ? 'Crosshair Synced' : 'Crosshair Off'}</span>
          </button>

          <button
            type="button"
            className={'wd-tb-btn ' + (sync.interval ? 'active' : '')}
            onClick={() => toggleSyncKey('interval')}
            title="Synchronize timeframe changes across all chart panes"
          >
            <span>{sync.interval ? 'Interval Synced' : 'Sync Interval Off'}</span>
          </button>

          <span className="grow" />

          <button
            type="button"
            className="wd-tb-btn"
            onClick={() => openTicket(sym, 'BUY', { price: buyPrice, type: 'MARKET' })}
          >
            <span className="up bold">Quick Order</span>
          </button>
        </div>

        {/* Chart Drawing Rail + Multi-Chart Grid Stage */}
        <div className="wd-stage">
          <DrawingSidebar sym={sym} tool={tool} setTool={setTool} />

          <div className={'mc-grid mc-layout-' + layout}>
            {Array.from({ length: visiblePaneCount }).map((_, idx) => {
              const pane = panes[idx] || { sym: 'NIFTY', tf: '5m' };
              const pMeta = M[pane.sym] || { ltp: 0 };
              const pChg = chgp(pane.sym);
              const isAct = activePane === idx;
              const pInst = inst(pane.sym);
              return (
                <div
                  key={idx}
                  className={'mc-pane ' + (isAct ? 'is-active' : '')}
                  onMouseDown={() => setActivePane(idx)}
                >
                  <div className="mc-pane-hd">
                    <div className="mc-pane-sym">
                      <span className="mc-pane-num">#{idx + 1}</span>
                      <SymbolPicker
                        placeholder={pane.sym}
                        onPick={(nextS) =>
                          setPanes((prev) => prev.map((x, j) => (sync.symbol || j === idx ? { ...x, sym: nextS } : x)))
                        }
                      />
                      <span className={'mono sm bold ' + cl(pChg)}>
                        {pMeta.ltp > 0 ? `${fmt(pMeta.ltp)} (${pc(pChg)})` : '—'}
                      </span>
                    </div>
                    <div className="mc-pane-acts">
                      <span className="mc-pane-tf mono">{pane.tf}</span>
                      {pInst && (
                        <>
                          <button
                            type="button"
                            className="wd-oc-b"
                            onClick={(e) => {
                              e.stopPropagation();
                              openTicket(pane.sym, 'BUY', { price: px(pInst, 'BUY'), type: 'MARKET' });
                            }}
                          >
                            B
                          </button>
                          <button
                            type="button"
                            className="wd-oc-s"
                            onClick={(e) => {
                              e.stopPropagation();
                              openTicket(pane.sym, 'SELL', { price: px(pInst, 'SELL'), type: 'MARKET' });
                            }}
                          >
                            S
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="mc-pane-body">
                    <Chart
                      sym={pane.sym}
                      tf={pane.tf}
                      type={type}
                      ind={ind}
                      tool={isAct ? tool : 'cursor'}
                      trade={false}
                      compact={visiblePaneCount > 2}
                      showLegend={visiblePaneCount <= 2}
                      syncGroup="mc-desk"
                      syncCrosshair={sync.crosshair}
                      syncTime={sync.time}
                      syncRange={sync.dateRange}
                      onRemoveInd={toggleInd}
                      onMovePane={movePane}
                      onPaneHeightsChange={(next) => setPaneHeights((p) => ({ ...p, ...next }))}
                      paneOrder={paneOrder}
                      paneHeights={paneHeights}
                      customIndicators={customIndicators}
                      indConfig={indConfig}
                      onToolDone={() => setTool('cursor')}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <IndicatorsModal
          open={menu}
          onClose={() => setMenu(false)}
          ind={ind}
          onToggle={toggleInd}
          onBatchSet={(patch) => {
            const next = { ...ind, ...patch };
            setInd(next);
            try { localStorage.setItem('finora.chart.ind.v2', JSON.stringify(next)); } catch (e) {}
          }}
          onReset={() => {
            const clean = { vol: true };
            setInd(clean);
            try { localStorage.setItem('finora.chart.ind.v2', JSON.stringify(clean)); } catch (e) {}
          }}
          customIndicators={customIndicators}
          onCreateCustom={() => setCustomModalOpen(true)}
          onDeleteCustom={(id) => {
            const next = customIndicators.filter((c) => c.id !== id);
            setCustomIndicators(next);
            saveCustomIndicators(next);
            if (ind[id]) toggleInd(id);
          }}
        />
        <CustomIndicatorModal
          open={customModalOpen}
          onClose={() => setCustomModalOpen(false)}
          sym={sym}
          tf={tf}
          onSaveCustom={(item) => {
            const next = customIndicators.some((c) => c.id === item.id)
              ? customIndicators.map((c) => (c.id === item.id ? item : c))
              : [item, ...customIndicators];
            setCustomIndicators(next);
            saveCustomIndicators(next);
            const nextInd = { ...ind, [item.id]: true };
            setInd(nextInd);
            try { localStorage.setItem('finora.chart.ind.v2', JSON.stringify(nextInd)); } catch (e) {}
          }}
        />
      </section>

      {/* ── RIGHT SIDEBAR OF THE CHART (Always Displayed) ──────── */}
      <div className="wd-right-wrap">
        {rightDock && !fullscreen && (
          <aside className="wd-drawer" aria-label="Right Chart Sidebar Drawer">
            <div className="wd-drawer-hd">
              <span className="bold">
                {rightDock === 'order'
                  ? `Order Desk · ${sym}`
                  : rightDock === 'positions'
                  ? `Positions (${posList.length})`
                  : rightDock === 'orders'
                  ? `Order Book (${ordersList.length})`
                  : rightDock === 'depth'
                  ? `Market Depth · ${sym}`
                  : rightDock === 'info'
                  ? `Instrument Stats · ${sym}`
                  : 'Workstation Tools'}
              </span>
              <button type="button" className="wd-icon-xs" onClick={() => setRightDock(null)} aria-label="Close Right Sidebar">
                <FiX size={14} />
              </button>
            </div>

            <div className="wd-drawer-body">
              {rightDock === 'order' && <Ticket iid={sym} />}

              {rightDock === 'positions' && (
                <div>
                  <div className="wd-drawer-summary">
                    <div>
                      <span className="mut sm">Unrealized P&amp;L</span>
                      <b className={'mono ' + cl(unreal())}>{sg(unreal())}</b>
                    </div>
                    {posList.length > 0 && (
                      <button type="button" className="to-btn-danger sm" onClick={() => squareOffAll()}>
                        <FiAlertOctagon size={12} /> Exit All
                      </button>
                    )}
                  </div>
                  {!posList.length ? (
                    <div className="wd-drawer-empty">No open positions yet. Place a trade from the Order Desk or chart.</div>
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
                          <button type="button" className="to-btn-outline sm" style={{ width: '100%', marginTop: 6 }} onClick={() => squareOff(key)}>
                            Square Off
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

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
                          <button type="button" className="to-btn-outline sm" style={{ width: '100%', marginTop: 6 }} onClick={() => cancelOrder(o.id)}>
                            Cancel Order
                          </button>
                        )}
                      </div>
                    ))
                  )}
                  <button type="button" className="to-btn-outline sm" style={{ width: '100%', marginTop: 8 }} onClick={() => go('/orders')}>
                    Open Full Order Book &rarr;
                  </button>
                </div>
              )}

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
                    <button type="button" className="to-btn-buy" onClick={() => openTicket(sym, 'BUY', { price: buyPrice, type: 'MARKET' })}>
                      BUY {sym}
                    </button>
                    <button type="button" className="to-btn-sell" onClick={() => openTicket(sym, 'SELL', { price: sellPrice, type: 'MARKET' })}>
                      SELL {sym}
                    </button>
                  </div>
                </div>
              )}

              {rightDock === 'info' && (
                <div className="mc-stats-box">
                  <h3>{META.get(sym)?.name || sym}</h3>
                  <div className="mut sm" style={{ marginBottom: 10 }}>{sym} · {META.get(sym)?.sec || 'NSE'}</div>
                  <div className="kv2">
                    {[
                      ['LTP', fmt(m.ltp)],
                      ['Open', fmt(m.open)],
                      ['Prev Close', fmt(m.prev)],
                      ['Day High', fmt(m.hi)],
                      ['Day Low', fmt(m.lo)],
                      ['Volume', fmt(m.v, 0)],
                      ['Lot Size', META.get(sym)?.lot || 1],
                      ['Virtual Cash', inr(available())],
                    ].map(([k, v]) => (
                      <div key={k}>
                        <small>{k}</small>
                        <b className="mono">{v}</b>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {rightDock === 'more' && (
                <div className="wd-more-links">
                  <button type="button" className="to-pop-item" onClick={() => go('/dashboard')}>
                    <FiActivity size={14} /> Home Dashboard Overview
                  </button>
                  <button type="button" className="to-pop-item" onClick={() => go('/tradeone')}>
                    <FiSliders size={14} /> TradeOne Single-Chart Desk
                  </button>
                  <button type="button" className="to-pop-item" onClick={() => go('/scalper')}>
                    <FiZap size={14} /> Pro Scalper Dual-Chart Desk
                  </button>
                  <button type="button" className="to-pop-item" onClick={() => go('/options')}>
                    <FiLayers size={14} /> Option Chain &amp; Payoff Builder
                  </button>
                  <button type="button" className="to-pop-item" onClick={() => go('/portfolio')}>
                    <FiBriefcase size={14} /> Portfolio &amp; Holdings
                  </button>
                </div>
              )}
            </div>
          </aside>
        )}

        {/* Far-Right Vertical Chart Utility Sidebar */}
        <aside className="wd-dock-rail" aria-label="Right Chart Sidebar">
          <button
            type="button"
            className={'wd-dock-item ' + (wlOpen ? 'active' : '')}
            onClick={() => setWlOpen((v) => !v)}
          >
            <FiBookmark size={16} />
            <span>Watchlist</span>
          </button>

          <button
            type="button"
            className={'wd-dock-item ' + (rightDock === 'order' ? 'active' : '')}
            onClick={() => setRightDock((d) => (d === 'order' ? null : 'order'))}
          >
            <FiShoppingBag size={16} />
            <span>Order Desk</span>
          </button>

          <button
            type="button"
            className={'wd-dock-item ' + (rightDock === 'positions' ? 'active' : '')}
            onClick={() => setRightDock((d) => (d === 'positions' ? null : 'positions'))}
          >
            <FiBriefcase size={16} />
            <span>Positions</span>
            {posList.length > 0 && <i className="wd-dock-badge">{posList.length}</i>}
          </button>

          <button
            type="button"
            className={'wd-dock-item ' + (rightDock === 'orders' ? 'active' : '')}
            onClick={() => setRightDock((d) => (d === 'orders' ? null : 'orders'))}
          >
            <FiList size={16} />
            <span>Orders</span>
          </button>

          <button
            type="button"
            className={'wd-dock-item ' + (rightDock === 'depth' ? 'active' : '')}
            onClick={() => setRightDock((d) => (d === 'depth' ? null : 'depth'))}
          >
            <FiBarChart2 size={16} />
            <span>Depth</span>
          </button>

          <button
            type="button"
            className={'wd-dock-item ' + (rightDock === 'info' ? 'active' : '')}
            onClick={() => setRightDock((d) => (d === 'info' ? null : 'info'))}
          >
            <FiInfo size={16} />
            <span>Stats</span>
          </button>

          <button
            type="button"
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
