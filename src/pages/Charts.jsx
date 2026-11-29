import { useState, useEffect } from 'react';
import {
  FiMousePointer, FiTrendingUp, FiMinus, FiSquare, FiTrash2,
  FiChevronDown, FiCornerUpLeft, FiBarChart, FiGrid, FiMaximize2,
  FiActivity, FiLayers, FiCheck
} from 'react-icons/fi';
import { useLive, getS, equity, activeList, inst, px } from '../lib/engine.js';
import { M, META, TF, angelFeed, seriesSource } from '../lib/market.js';
import { fmt, inr } from '../lib/util.js';
import Chart, { clearDrawings, undoDrawing } from '../components/Chart.jsx';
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
      const s = localStorage.getItem('finora.chart.ind');
      return s ? JSON.parse(s) : { ema: true, vol: true, vwap: true };
    } catch (e) {
      return { ema: true, vol: true, vwap: true };
    }
  });

  const [layout, setLayout] = useState('1'); // '1', '2h', '4'
  const [panes, setPanes] = useState(['RELIANCE', 'NIFTY', 'HDFCBANK', 'TCS']);
  const [menu, setMenu] = useState(false);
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
      }
    } catch(e) {}
  }, []);

  const toggleInd = (k) => {
    const next = { ...ind, [k]: !ind[k] };
    setInd(next);
    try { localStorage.setItem('finora.chart.ind', JSON.stringify(next)); } catch (e) {}
  };

  const m = M[sym] || { ltp: 0, prev: 0 };
  const list = activeList().filter((s) => M[s]);
  const activeInstrument = inst(sym);

  return (
    <div className="term">
      {/* Top Chart View Tabs */}
      <div className="ctabs" role="tablist" aria-label="Chart views">
        <button role="tab" aria-selected="true"><FiActivity /> Terminal Chart</button>
        <button role="tab" aria-selected="false" onClick={() => go('/stock/' + sym)}>Stock Overview</button>
        <button role="tab" aria-selected="false" onClick={() => go('/scalper')}>Scalper Desk</button>
        <button role="tab" aria-selected="false" onClick={() => go('/markets')}>Markets</button>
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

        {/* Technical Indicators Dropdown */}
        <div className="menuwrap">
          <button className="btn sm" onClick={() => setMenu(!menu)} aria-expanded={menu}>
            <FiLayers /> Indicators <FiChevronDown />
          </button>
          {menu && (
            <div className="menu" onMouseLeave={() => setMenu(false)} style={{ minWidth: 240, padding: 8 }}>
              <div className="mut sm" style={{ marginBottom: 6, fontWeight: 600 }}>Active Indicators</div>
              {IND.map(([k, n]) => (
                <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 6px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={!!ind[k]}
                    onChange={() => toggleInd(k)}
                  />
                  <span>{n}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        <button className="btn sm" onClick={() => go('/stock/' + sym)}>Details</button>
      </div>

      {/* Mobile Tab Switcher */}
      <div className="mtabs">
        <Pills label="Panel" value={mt} onChange={setMt} options={[['chart', 'Chart'], ['trade', 'Trade'], ['book', 'Positions']]} />
      </div>

      {/* Left Drawing Toolbar */}
      <div className={'ltools' + (mt !== 'chart' ? ' hidem' : '')} role="toolbar" aria-label="Drawing tools">
        {TOOLS.map(([k, n, I]) => (
          <button
            key={k}
            title={n}
            aria-label={n}
            aria-pressed={tool === k}
            onClick={() => setTool(k)}
          >
            <I />
          </button>
        ))}
        <button title="Undo last drawing" aria-label="Undo last drawing" onClick={() => undoDrawing(sym)}>
          <FiCornerUpLeft />
        </button>
        <button title="Remove all drawings" aria-label="Remove all drawings" onClick={() => clearDrawings(sym)}>
          <FiTrash2 />
        </button>
      </div>

      {/* Central Chart Workspace with Split Layout Support */}
      <div className={'cwrap' + (mt !== 'chart' ? ' hidem' : '')}>
        {layout === '1' && (
          <div className="chart-grid-1">
            <Chart sym={sym} tf={tf} type={type} ind={ind} tool={tool} trade={false} />
          </div>
        )}

        {layout === '2h' && (
          <div className="chart-grid-2h">
            <div className="chart-cell">
              <Chart sym={panes[0] || sym} tf={tf} type={type} ind={ind} tool={tool} trade={false} />
            </div>
            <div className="chart-cell">
              <div className="cell-header">
                <SymbolPicker placeholder={panes[1] || 'NIFTY'} onPick={(s) => setPanes([panes[0], s, panes[2], panes[3]])} />
              </div>
              <Chart sym={panes[1] || 'NIFTY'} tf={tf} type={type} ind={ind} tool="cursor" trade={false} />
            </div>
          </div>
        )}

        {layout === '4' && (
          <div className="chart-grid-4">
            {[0, 1, 2, 3].map((idx) => {
              const currentSym = panes[idx] || (idx === 0 ? sym : idx === 1 ? 'NIFTY' : idx === 2 ? 'HDFCBANK' : 'TCS');
              return (
                <div key={idx} className="chart-cell">
                  <div className="cell-header">
                    <SymbolPicker
                      placeholder={currentSym}
                      onPick={(s) => {
                        const next = [...panes];
                        next[idx] = s;
                        setPanes(next);
                      }}
                    />
                  </div>
                  <Chart sym={currentSym} tf={tf} type={type} ind={ind} tool={idx === 0 ? tool : 'cursor'} trade={false} compact={true} />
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
    </div>
  );
}
