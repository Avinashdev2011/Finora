import { useState, useEffect } from 'react';
import {
  FiMousePointer, FiTrendingUp, FiMinus, FiSquare, FiTrash2,
  FiChevronDown, FiCornerUpLeft, FiBarChart, FiGrid, FiMaximize2,
  FiActivity, FiLayers, FiCheck, FiBookmark, FiBriefcase, FiList, FiBarChart2, FiX
} from 'react-icons/fi';
import { useLive, getS, equity, activeList, inst, px } from '../lib/engine.js';
import { M, META, TF, angelFeed, seriesSource } from '../lib/market.js';
import { fmt, inr } from '../lib/util.js';
import Chart from '../components/Chart.jsx';
import DrawingSidebar from '../components/DrawingSidebar.jsx';
import IndicatorsModal, { INDICATOR_CATALOG, PANE_INDICATOR_IDS } from '../components/IndicatorsModal.jsx';
import CustomIndicatorModal from '../components/CustomIndicatorModal.jsx';
import { loadCustomIndicators, saveCustomIndicators, loadIndConfig, saveIndConfig } from '../lib/customInd.js';
import Ticket from '../components/Ticket.jsx';
import { Chg, SymbolPicker, Pills } from '../components/ui.jsx';
import { PositionsTable, OrdersTable, TradesTable, HoldingsTable } from '../components/tables.jsx';
import { go } from '../lib/router.jsx';
import { openTicket } from '../lib/ui.js';

let lastSym = 'RELIANCE';

const TOOLS = [
  ['cursor', 'Cursor', FiMousePointer],
  ['tl', 'Trendline', FiTrendingUp],
  ['hl', 'Horizontal Line', FiMinus],
  ['vl', 'Vertical Line', FiMinus],
  ['rc', 'Rectangle', FiSquare],
  ['fib', 'Fibonacci Retracement', FiBarChart],
];

const IND = [
  ['ema', 'EMA 20'],
  ['sma', 'SMA 50'],
  ['vwap', 'VWAP (Volume-Weighted)'],
  ['st', 'Supertrend (10, 3)'],
  ['bb', 'Bollinger Bands (20, 2)'],
  ['vol', 'Volume Sub-panel'],
  ['rsi', 'RSI 14 Sub-panel'],
  ['macd', 'MACD (12, 26, 9) Sub-panel'],
];

export default function Charts() {
  useLive();
  const S = getS();

  const [sym, setSymState] = useState(lastSym);
  const [tf, setTf] = useState('5m');
  const [type, setType] = useState('candle'); // 'candle', 'heikin', 'bar', 'line', 'area'
  const [tool, setTool] = useState('cursor');
  const [ind, setInd] = useState(() => {
    try {
      const s = localStorage.getItem('finora.chart.ind.v2');
      return s ? JSON.parse(s) : { vol: true };
    } catch (e) {
      return { vol: true };
    }
  });

  const [layout, setLayout] = useState('2h'); // '1', '2h', '4'
  const [rightOpen, setRightOpen] = useState(() => (typeof window !== 'undefined' ? window.innerWidth > 960 : true));
  const [paneOrder, setPaneOrder] = useState(() => [
    ...PANE_INDICATOR_IDS,
    ...loadCustomIndicators().map((c) => c.id),
  ]);
  const [paneHeights, setPaneHeights] = useState(() => Object.fromEntries(PANE_INDICATOR_IDS.map((id) => [id, 115])));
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
  const [panes, setPanes] = useState(['RELIANCE', 'NIFTY', 'HDFCBANK', 'TCS']);
  const [menu, setMenu] = useState(false);
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [customIndicators, setCustomIndicators] = useState(() => loadCustomIndicators());
  const [indConfig, setIndConfig] = useState(() => loadIndConfig());
  const [rt, setRt] = useState('watch');
  const [bt, setBt] = useState('positions');
  const [mt, setMt] = useState('chart');

  const setSym = (s) => {
    lastSym = s;
    setSymState(s);
    setPanes((prev) => [s, prev[1] || 'NIFTY', prev[2] || 'HDFCBANK', prev[3] || 'TCS']);
  };

  useEffect(() => {
    try {
      const hash = window.location.hash || '';
      const qIdx = hash.indexOf('?');
      if (qIdx !== -1) {
        const sp = new URLSearchParams(hash.slice(qIdx));
        const s = sp.get('sym');
        if (s) setSym(s);
        const lay = sp.get('layout') || sp.get('split');
        if (lay === '1' || lay === '2h' || lay === '4') setLayout(lay);
      }
    } catch(e) {}
  }, []);

  const toggleInd = (k) => {
    const next = { ...ind, [k]: !ind[k] };
    setInd(next);
    try { localStorage.setItem('finora.chart.ind.v2', JSON.stringify(next)); } catch (e) {}
  };

  const m = M[sym] || { ltp: 0, prev: 0 };
  const list = activeList().filter((s) => M[s]);
  const activeInstrument = inst(sym);

  return (
    <div className={'term' + (rightOpen ? '' : ' rp-closed')}>
      {/* Top Chart View Tabs */}
      <div className="ctabs" role="tablist" aria-label="Chart views">
        <button role="tab" aria-selected={mt === 'chart'} onClick={() => setMt('chart')}><FiActivity /> Terminal Chart</button>
        <button role="tab" aria-selected="false" onClick={() => go('/stock/' + sym)}>Stock Overview</button>
        <button role="tab" aria-selected="false" onClick={() => go('/scalper')}>Scalper Desk</button>
        <button role="tab" aria-selected="false" onClick={() => go('/dashboard?view=overview')}>Markets</button>
        <span className="grow" />
        <span
          className="chip hide-s"
          style={{
            background: 'rgba(16, 185, 129, 0.12)',
            color: 'var(--up)',
            borderColor: 'rgba(16, 185, 129, 0.3)',
          }}
          title="Historical & Intraday Candles connected to Live Exchange Feed. Real trading is disabled; executions remain 100% paper trading."
        >
          <FiActivity /> Live Exchange Feed (Sub-100ms)
        </span>
        <span className="chip sim hide-s">REAL MARKET TICKS · VIRTUAL EXECUTION</span>
      </div>

      {/* Main Chart Control Toolbar */}
      <div className="tbar">
        {/* Symbol Selector */}
        <div className="symsearch">
          <SymbolPicker placeholder={sym} onPick={setSym} />
        </div>

        {/* Live LTP & Change */}
        <span className="mono ltpbig">{fmt(m.ltp)}</span>
        <Chg id={sym} abs />
        <span className="vs" />

        {/* Timeframe Selector */}
        <div className="seg sm" role="group" aria-label="Timeframe">
          {Object.keys(TF).map((t) => (
            <button key={t} aria-pressed={tf === t} onClick={() => setTf(t)}>{t}</button>
          ))}
        </div>

        {/* Chart Types (Candles, Heikin Ashi, Bars, Line, Area) */}
        <div className="seg sm" role="group" aria-label="Chart type">
          {[
            ['candle', 'Candles'],
            ['heikin', 'Heikin Ashi'],
            ['bar', 'Bars'],
            ['line', 'Line'],
            ['area', 'Area'],
          ].map(([k, n]) => (
            <button key={k} aria-pressed={type === k} onClick={() => setType(k)}>{n}</button>
          ))}
        </div>

        {/* Multi-chart Layout Split ([1], [2], [4]) */}
        <div className="seg sm" role="group" aria-label="Multi-chart layout">
          <button title="Single Chart" aria-pressed={layout === '1'} onClick={() => setLayout('1')}>1x</button>
          <button title="Split 2 Charts" aria-pressed={layout === '2h'} onClick={() => setLayout('2h')}>2x</button>
          <button title="Quad 4 Charts" aria-pressed={layout === '4'} onClick={() => setLayout('4')}>4x</button>
        </div>

        {/* Technical Indicators Modal Trigger */}
        <button className="btn sm" onClick={() => setMenu(true)} aria-expanded={menu}>
          <FiLayers /> Indicators
        </button>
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

        <button className="btn sm" onClick={() => go('/stock/' + sym)}>Details</button>
      </div>

      {/* Mobile Tab Switcher */}
      <div className="mtabs">
        <Pills label="Panel" value={mt} onChange={setMt} options={[['chart', 'Chart'], ['trade', 'Trade'], ['book', 'Positions']]} />
      </div>

      {/* Left Drawing Toolbar (Shared TradingView Sidebar) */}
      <div className={'ltools' + (mt !== 'chart' ? ' hidem' : '')}>
        <DrawingSidebar sym={sym} tool={tool} setTool={setTool} />
      </div>

      {/* Central Chart Workspace with Split Layout Support */}
      <div className={'cwrap' + (mt !== 'chart' ? ' hidem' : '')}>
        {layout === '1' && (
          <div className="chart-grid-1">
            <Chart
              sym={sym} tf={tf} type={type} ind={ind} tool={tool} trade={false}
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
        )}

        {layout === '2h' && (
          <div className="chart-grid-2h">
            {[0, 1].map((idx) => {
              const cellSym = panes[idx] || (idx === 0 ? sym : 'NIFTY');
              const cm = M[cellSym] || { ltp: 0, prev: 0 };
              return (
                <div key={idx} className="chart-cell">
                  <div className="wd-split-cell-hd">
                    <span className={'wd-split-idx' + (idx === 0 ? ' active' : '')}>{idx + 1}</span>
                    <div className="wd-split-picker">
                      <SymbolPicker
                        placeholder={cellSym}
                        onPick={(s) => {
                          const next = [...panes];
                          next[idx] = s;
                          setPanes(next);
                          if (idx === 0) setSymState(s);
                        }}
                      />
                    </div>
                    <span className="mono wd-split-ltp">{fmt(cm.ltp)}</span>
                    <Chg id={cellSym} />
                    <span className="grow" />
                    <span className="mut sm">{tf}</span>
                  </div>
                  <div className="wd-split-cell-body">
                    <Chart
                      sym={cellSym}
                      tf={tf}
                      type={type}
                      ind={ind}
                      tool={idx === 0 ? tool : 'cursor'}
                      trade={false}
                      onRemoveInd={toggleInd}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {layout === '4' && (
          <div className="chart-grid-4">
            {[0, 1, 2, 3].map((idx) => {
              const currentSym = panes[idx] || (idx === 0 ? sym : idx === 1 ? 'NIFTY' : idx === 2 ? 'HDFCBANK' : 'TCS');
              const cm = M[currentSym] || { ltp: 0, prev: 0 };
              return (
                <div key={idx} className="chart-cell">
                  <div className="wd-split-cell-hd">
                    <span className={'wd-split-idx' + (idx === 0 ? ' active' : '')}>{idx + 1}</span>
                    <div className="wd-split-picker">
                      <SymbolPicker
                        placeholder={currentSym}
                        onPick={(s) => {
                          const next = [...panes];
                          next[idx] = s;
                          setPanes(next);
                          if (idx === 0) setSymState(s);
                        }}
                      />
                    </div>
                    <span className="mono wd-split-ltp">{fmt(cm.ltp)}</span>
                    <Chg id={currentSym} />
                    <span className="grow" />
                    <span className="mut sm">{tf}</span>
                  </div>
                  <div className="wd-split-cell-body">
                    <Chart sym={currentSym} tf={tf} type={type} ind={ind} tool={idx === 0 ? tool : 'cursor'} trade={false} compact={true} />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Quick Trade Floating Bar */}
        {activeInstrument && layout === '1' && (
          <div className="qtrade">
            <button className="btn buy" onClick={() => openTicket(sym, 'BUY')}>
              BUY @ {fmt(px(activeInstrument, 'BUY'))}
            </button>
            <button className="btn sell" onClick={() => openTicket(sym, 'SELL')}>
              SELL @ {fmt(px(activeInstrument, 'SELL'))}
            </button>
          </div>
        )}
      </div>

      {/* Bottom Trading & Order Panel */}
      <div className={'bpanel' + (mt !== 'book' ? ' hidem' : '')}>
        <div className="ptabs" role="tablist">
          {[
            ['positions', `Positions (${Object.keys(S.positions).length})`],
            ['orders', `Orders (${S.orders.filter((o) => o.status === 'OPEN').length} Open)`],
            ['holdings', `Holdings (${Object.keys(S.holdings).length})`],
            ['trades', `Trades (${S.trades.length})`],
          ].map(([k, n]) => (
            <button key={k} role="tab" aria-selected={bt === k} onClick={() => setBt(k)}>
              {n}
            </button>
          ))}
          <span className="grow" />
          <span className="mono mut sm padr">Virtual Equity: {inr(equity())}</span>
        </div>
        <div className="pbody">
          {bt === 'positions' ? <PositionsTable /> : bt === 'orders' ? <OrdersTable limit={40} /> : bt === 'holdings' ? <HoldingsTable /> : <TradesTable limit={40} />}
        </div>
      </div>

      {/* Right Drawer Panel: Watchlist, Ticket, Info */}
      {rightOpen && (
      <aside className={'rpanel' + (mt !== 'trade' ? ' hidem' : '')}>
        <div className="ptabs" role="tablist">
          {[
            ['watch', 'Watchlist'],
            ['order', 'Order Desk'],
            ['info', 'Instrument Stats'],
          ].map(([k, n]) => (
            <button key={k} role="tab" aria-selected={rt === k} onClick={() => setRt(k)}>
              {n}
            </button>
          ))}
          <span className="grow" />
          <button type="button" onClick={() => setRightOpen(false)} title="Collapse Right Panel" style={{ padding: '8px 10px' }}>
            <FiX size={14} />
          </button>
        </div>
        <div className="pbody">
          {rt === 'watch' && list.map((s) => (
            <div
              key={s}
              role="button"
              tabIndex={0}
              className={'wlrow' + (s === sym ? ' on' : '')}
              onClick={() => setSym(s)}
              onKeyDown={(e) => e.key === 'Enter' && setSym(s)}
            >
              <span>
                <b>{s}</b>
                <small>{META.get(s)?.sec || 'Stock'}</small>
              </span>
              <span className="mono">{fmt(M[s].ltp)}</span>
              <Chg id={s} />
            </div>
          ))}

          {rt === 'order' && <Ticket iid={sym} />}

          {rt === 'info' && (
            <div className="tk">
              <div>
                <h3>{META.get(sym)?.name || sym}</h3>
                <div className="mut">{sym} · {META.get(sym)?.sec || 'NSE'}</div>
              </div>
              <div className="kv2">
                {[
                  ['Open', fmt(m.open)],
                  ['Prev Close', fmt(m.prev)],
                  ['Day High', fmt(m.hi)],
                  ['Day Low', fmt(m.lo)],
                  ['Volume', fmt(m.v, 0)],
                  ['Lot Size', META.get(sym)?.lot || 1],
                ].map(([k, v]) => (
                  <div key={k}>
                    <small>{k}</small>
                    <b className="mono">{v}</b>
                  </div>
                ))}
              </div>
              <div className="mut sm" style={{ marginTop: 10 }}>
                Real prices from public feed. Active position lines & order triggers display directly on the chart canvas.
              </div>
            </div>
          )}
        </div>
      </aside>
      )}

      {/* Right-Side Persistent Dock Menu */}
      <aside className="wd-dock-rail term-dock-rail" aria-label="Right Side Menu">
        <button
          className={'wd-dock-item ' + (rightOpen && rt === 'watch' ? 'active' : '')}
          onClick={() => {
            if (rightOpen && rt === 'watch') setRightOpen(false);
            else { setRt('watch'); setRightOpen(true); }
          }}
        >
          <FiBookmark size={16} />
          <span>Watchlist</span>
        </button>
        <button
          className={'wd-dock-item ' + (rightOpen && rt === 'order' ? 'active' : '')}
          onClick={() => {
            if (rightOpen && rt === 'order') setRightOpen(false);
            else { setRt('order'); setRightOpen(true); }
          }}
        >
          <FiBriefcase size={16} />
          <span>Order</span>
        </button>
        <button
          className={'wd-dock-item ' + (rightOpen && rt === 'info' ? 'active' : '')}
          onClick={() => {
            if (rightOpen && rt === 'info') setRightOpen(false);
            else { setRt('info'); setRightOpen(true); }
          }}
        >
          <FiBarChart2 size={16} />
          <span>Stats</span>
        </button>
        <button
          className="wd-dock-item"
          onClick={() => go('/orders')}
        >
          <FiList size={16} />
          <span>Orders</span>
        </button>
        <button
          className="wd-dock-item"
          onClick={() => go('/options')}
        >
          <FiLayers size={16} />
          <span>Options</span>
        </button>
        <button
          className="wd-dock-item"
          onClick={() => go('/dashboard')}
        >
          <FiActivity size={16} />
          <span>TradeOne</span>
        </button>
      </aside>
    </div>
  );
}
