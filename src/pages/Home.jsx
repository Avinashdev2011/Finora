import { useState, useEffect } from 'react';
import { useLive, getS, equity, dayPnl, available, holdMV, unreal, mfValue, blocked, mutate, squareOffAll } from '../lib/engine.js';
import { M, ids, UNIVERSE, chgp, chg, META, feed } from '../lib/market.js';
import { fmt, inr, sg, pc, cl, arrow } from '../lib/util.js';
import { Link, go } from '../lib/router.jsx';
import { openTicket } from '../lib/ui.js';
import { Card, Spark, Table, TB, Chg, Stat, PriceMode, ClosedBanner } from '../components/ui.jsx';
import {
  FiTrendingUp, FiTrendingDown, FiPieChart, FiActivity, FiZap,
  FiSliders, FiClock, FiRss, FiAlertOctagon, FiLayers, FiCompass, FiAward
} from 'react-icons/fi';

const DEF_WIDGETS = {
  indices: true,
  summary: true,
  breadth: true,
  movers: true,
  watchlist: true,
  sectors: true,
  recent: true,
};

export default function Home() {
  useLive();
  const S = getS(), e = equity(), day = dayPnl(), h = new Date().getHours();
  const hello = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';

  const [activeAssetTab, setActiveAssetTab] = useState('ALL'); // ALL, STOCKS, FO, SCALPER, MCX, MF
  const [moverTab, setMoverTab] = useState('gainers'); // gainers, losers, volume

  const eq = UNIVERSE.filter((u) => u.seg === 'EQ' && M[u.id]?.ok);
  const com = UNIVERSE.filter((u) => u.seg === 'COM' && M[u.id]?.ok);
  
  // Sorted universe collections
  const gainers = [...eq].sort((a, b) => chgp(b.id) - chgp(a.id)).slice(0, 6);
  const losers = [...eq].sort((a, b) => chgp(a.id) - chgp(b.id)).slice(0, 6);
  const volumeMovers = [...eq].sort((a, b) => (M[b.id]?.vol || 0) - (M[a.id]?.vol || 0)).slice(0, 6);

  const displayedMovers = moverTab === 'gainers' ? gainers : moverTab === 'losers' ? losers : volumeMovers;

  const watch = (S.wls[S.wl] || []).filter((s) => M[s] && M[s].ok).slice(0, 7);
  const posN = Object.keys(S.positions).length;
  const openOrd = S.orders.filter((o) => o.status === 'OPEN').length;
  const gtt = S.gtts.filter((g) => g.status === 'ACTIVE').length;
  const curve = S.eq.length > 2 ? S.eq.map((x) => x.v) : null;

  // Market Breadth calculation
  const advances = eq.filter((u) => chgp(u.id) > 0).length;
  const declines = eq.filter((u) => chgp(u.id) < 0).length;
  const unchanged = eq.length - advances - declines;
  const advanceRatio = eq.length ? Math.round((advances / eq.length) * 100) : 50;

  // Sector Performance calculation
  const sectors = {};
  eq.forEach((u) => {
    const s = u.sec || 'Other';
    if (!sectors[s]) sectors[s] = [];
    sectors[s].push(u);
  });
  const sectorList = Object.entries(sectors).map(([sec, stocks]) => {
    const avg = stocks.reduce((a, s) => a + chgp(s.id), 0) / stocks.length;
    return { sec, avg, count: stocks.length };
  }).sort((a, b) => b.avg - a.avg);

  // Widget customizer modal/drawer state
  const [cfgOpen, setCfgOpen] = useState(false);
  const [widgets, setWidgets] = useState(() => {
    try {
      const saved = localStorage.getItem('finora.home.widgets');
      return saved ? JSON.parse(saved) : DEF_WIDGETS;
    } catch (e) {
      return DEF_WIDGETS;
    }
  });

  const toggleWidget = (key) => {
    const next = { ...widgets, [key]: !widgets[key] };
    setWidgets(next);
    try { localStorage.setItem('finora.home.widgets', JSON.stringify(next)); } catch (e) {}
  };

  return (
    <div className="page">
      <ClosedBanner seg="EQ" />

      {/* Header Greeting & Controls */}
      <div className="row between wrap" style={{ gap: 12 }}>
        <div>
          <div className="row wrap" style={{ gap: 8 }}>
            <h1>Trading Terminal Hub</h1>
            <span className="tag buy" style={{ fontSize: 11, alignSelf: 'center', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span className="live-dot" style={{ width: 6, height: 6, borderRadius: '50%', background: 'currentColor', display: 'inline-block' }} /> Live Exchange Feed
            </span>
          </div>
          <div className="mut sm">High-performance paper trading platform with institutional execution speed.</div>
        </div>
        <div className="row wrap" style={{ gap: 8 }}>
          {posN > 0 && (
            <button
              className="btn sm panic-btn"
              onClick={() => {
                if (window.confirm(`Flatten all ${posN} active positions at market price?`)) {
                  squareOffAll();
                }
              }}
            >
              <FiAlertOctagon /> Flatten All ({posN})
            </button>
          )}
          <button className="btn sm" onClick={() => setCfgOpen(!cfgOpen)}>
            <FiSliders /> Customize
          </button>
          <button className="btn sm pri" onClick={() => go('/scalper')}>
            <FiZap /> Pro Scalper
          </button>
        </div>
      </div>

      {/* Asset Category Filter Pills */}
      <div className="row wrap" style={{ gap: 6, margin: '10px 0 14px' }}>
        {[
          ['ALL', 'All Markets'],
          ['STOCKS', 'Stocks (NSE/BSE)'],
          ['FO', 'F&O Options & Futures'],
          ['SCALPER', 'Pro Scalper Desk'],
          ['MCX', 'Commodities (MCX)'],
          ['MF', 'Direct Mutual Funds'],
        ].map(([k, label]) => (
          <button
            key={k}
            className={'pill ' + (activeAssetTab === k ? 'on' : '')}
            style={{ cursor: 'pointer', fontWeight: 600 }}
            onClick={() => {
              setActiveAssetTab(k);
              if (k === 'SCALPER') go('/scalper');
              if (k === 'FO') go('/options');
              if (k === 'STOCKS') go('/charts?sym=RELIANCE');
              if (k === 'MCX') go('/charts?sym=CRUDEOIL');
              if (k === 'MF') go('/portfolio');
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Widget Customizer Drawer */}
      {cfgOpen && (
        <Card title="Dashboard Widgets Customization">
          <div className="row wrap" style={{ gap: 10 }}>
            {Object.entries({
              indices: 'Benchmark Indices Cards',
              summary: 'Account Summary & Curve',
              breadth: 'Market Breadth',
              movers: 'Top Movers & Active Stocks',
              watchlist: 'Active Watchlist',
              sectors: 'Sector Performance',
              recent: 'Recent Positions & Trades',
            }).map(([k, label]) => (
              <label key={k} className="pill" style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="checkbox"
                  checked={!!widgets[k]}
                  onChange={() => toggleWidget(k)}
                />
                {label}
              </label>
            ))}
          </div>
        </Card>
      )}

      {/* 1. Benchmark Indices Cards */}
      {widgets.indices && (
        <div className="grid g4">
          {['NIFTY', 'BANKNIFTY', 'SENSEX', 'CRUDEOIL'].filter((s) => M[s] && M[s].ok).map((s) => (
            <Link key={s} to={'/stock/' + s} className="card lnk">
              <div className="row between mut">
                <b>{META.get(s)?.name || s}</b>
                <span className="sm">{s === 'SENSEX' ? 'BSE' : s === 'CRUDEOIL' ? 'MCX' : 'NSE'}</span>
              </div>
              <div className="mono xl" style={{ margin: '6px 0' }}>₹{fmt(M[s].ltp)}</div>
              <div className={'mono sm ' + cl(chg(s))}>
                {arrow(chg(s))} {sg(chg(s))} ({pc(chgp(s))})
              </div>
              <Spark id={s} />
              <PriceMode id={s} />
            </Link>
          ))}
        </div>
      )}

      {/* 2. Hero Account Summary & Equity Curve */}
      {widgets.summary && (
        <div className="hero card">
          <div className="grow">
            <div className="mut">{hello}, {S.name}</div>
            <div className="big mono">{inr(e)}</div>
            <div className={'mono ' + cl(day)}>
              {arrow(day)} {sg(day)} today · overall {sg(e - S.start)} ({pc(((e - S.start) / S.start) * 100)})
            </div>
            <div className="row wrap" style={{ marginTop: 14, gap: 8 }}>
              <button className="btn buy" onClick={() => openTicket('RELIANCE', 'BUY')}>Quick Trade</button>
              <button className="btn" onClick={() => go('/scalper')}><FiZap /> Pro Scalper</button>
              <button className="btn" onClick={() => go('/options')}><FiLayers /> Option Chain</button>
              <button className="btn" onClick={() => go('/portfolio')}>Portfolio Analytics</button>
            </div>
          </div>
          <div className="herochart">
            {curve ? <Spark data={curve} height={92} /> : <div className="mut sm">Your virtual equity curve updates during trading sessions.</div>}
          </div>
        </div>
      )}

      {/* Key Metric Stats Grid */}
      <div className="grid g4">
        <Stat label="Available margin" value={inr(available())} />
        <Stat label="Margin used" value={inr(blocked())} />
        <Stat label="Holdings value" value={inr(holdMV())} />
        <Stat label="Mutual funds" value={inr(mfValue())} />
        <Stat label="Unrealized P&L" value={sg(unreal())} cls={cl(unreal())} />
        <Stat label="Open positions" value={posN} />
        <Stat label="Pending orders" value={openOrd} />
        <Stat label="Active GTTs" value={gtt} />
      </div>

      {/* 3. Market Movers Tabs (Groww style: Top Gainers, Top Losers, Most Active) */}
      {widgets.movers && (
        <Card
          title="Market Movers & Activity"
          actions={
            <div className="seg sm">
              <button aria-pressed={moverTab === 'gainers'} onClick={() => setMoverTab('gainers')}>Top Gainers</button>
              <button aria-pressed={moverTab === 'losers'} onClick={() => setMoverTab('losers')}>Top Losers</button>
              <button aria-pressed={moverTab === 'volume'} onClick={() => setMoverTab('volume')}>Most Active</button>
            </div>
          }
        >
          <Table
            rows={displayedMovers}
            rowKey={(r) => r.id}
            onRow={(r) => go('/stock/' + r.id)}
            cols={[
              {
                h: 'Company & Symbol',
                l: 1,
                render: (r) => (
                  <div>
                    <b>{r.id}</b>
                    <div className="mut sm">{r.name}</div>
                  </div>
                ),
              },
              {
                h: 'Price (₹)',
                render: (r) => <span className="mono bold">₹{fmt(M[r.id]?.ltp || 0)}</span>,
              },
              {
                h: 'Day Change',
                render: (r) => <Chg id={r.id} />,
              },
              {
                h: 'Trend',
                render: (r) => <div style={{ width: 80 }}><Spark id={r.id} height={24} /></div>,
              },
              {
                h: '1-Click Action',
                render: (r) => (
                  <div className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
                    <button
                      className="btn sm buy"
                      onClick={(e) => {
                        e.stopPropagation();
                        openTicket(r.id, 'BUY');
                      }}
                    >
                      Buy
                    </button>
                    <button
                      className="btn sm sell"
                      onClick={(e) => {
                        e.stopPropagation();
                        openTicket(r.id, 'SELL');
                      }}
                    >
                      Sell
                    </button>
                  </div>
                ),
              },
            ]}
          />
        </Card>
      )}

      {/* 4. Market Breadth & Watchlist Split Grid */}
      <div className="grid g2">
        {widgets.breadth && (
          <Card title="NSE Market Breadth (Active Universe)">
            <div className="row between sm" style={{ marginBottom: 8 }}>
              <span className="up"><b>{advances} Advances ({advanceRatio}%)</b></span>
              <span className="mut">{unchanged} Unchanged</span>
              <span className="dn"><b>{declines} Declines ({100 - advanceRatio}%)</b></span>
            </div>
            <div style={{ height: 8, background: 'var(--dn)', borderRadius: 4, overflow: 'hidden', display: 'flex' }}>
              <div style={{ width: `${advanceRatio}%`, background: 'var(--up)', transition: 'width .3s' }} />
            </div>
            <div className="mut sm" style={{ marginTop: 12 }}>
              Ratio indicates market sentiment: {advanceRatio >= 55 ? 'Bullish bias' : advanceRatio <= 45 ? 'Bearish bias' : 'Neutral consolidation'}.
            </div>
          </Card>
        )}

        {widgets.watchlist && (
          <Card title={'Watchlist · ' + S.wl} actions={<Link to="/charts" className="btn sm">Terminal View</Link>}>
            <Table
              rows={watch}
              rowKey={(r) => r}
              onRow={(r) => go('/stock/' + r)}
              empty="Your watchlist is empty."
              cols={[
                { h: 'Symbol', l: 1, render: (r) => <b>{r}</b> },
                { h: 'LTP', render: (r) => `₹${fmt(M[r].ltp)}` },
                { h: 'Change', render: (r) => <Chg id={r} /> },
                { h: '', render: (r) => <TB id={r} /> }
              ]}
            />
          </Card>
        )}
      </div>

      {/* 5. Sector Performance Widget */}
      {widgets.sectors && (
        <Card title="Sector Performance (Intraday Return)">
          <div className="grid g3" style={{ gap: 10 }}>
            {sectorList.map((sec) => (
              <div key={sec.sec} className="card lnk" onClick={() => go('/charts')} style={{ cursor: 'pointer', padding: 12 }}>
                <div className="row between sm">
                  <b>{sec.sec}</b>
                  <span className={'mono ' + cl(sec.avg)}>{arrow(sec.avg)} {pc(sec.avg)}</span>
                </div>
                <div className="mut sm" style={{ marginTop: 4 }}>{sec.count} constituents</div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* 6. Recent Orders & Positions Preview */}
      {widgets.recent && (
        <Card title="Open Positions & Recent Activity" actions={<Link to="/orders" className="btn sm">All Orders</Link>}>
          {posN > 0 ? (
            <div className="scroll">
              <table className="tbl">
                <thead>
                  <tr>
                    <th className="l">Instrument</th>
                    <th>Product</th>
                    <th>Qty</th>
                    <th>Avg Price</th>
                    <th>LTP</th>
                    <th>P&L</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(S.positions).map(([k, p]) => {
                    const ltp = M[p.id]?.ltp || p.avg;
                    const pnl = (ltp - p.avg) * p.qty;
                    return (
                      <tr key={k}>
                        <td className="l"><b>{p.id}</b></td>
                        <td>{p.product || 'INTRADAY'}</td>
                        <td className="mono">{p.qty}</td>
                        <td className="mono">₹{fmt(p.avg)}</td>
                        <td className="mono">₹{fmt(ltp)}</td>
                        <td className={'mono ' + cl(pnl)}>{sg(pnl)}</td>
                        <td>
                          <button className="btn sm sell" onClick={() => openTicket(p.id, p.qty > 0 ? 'SELL' : 'BUY')}>
                            Exit
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty">No open positions. Click Buy on any stock or watchlist to trade.</div>
          )}
        </Card>
      )}

      {/* Quick Navigation Tiles */}
      <div className="grid g3 tiles">
        {[
          ['/scalper', 'Pro Scalper Terminal', 'Ultra low-latency dual-chart scalping with hotkeys & quick lots'],
          ['/options', 'Advanced Option Chain', 'Black-Scholes Greeks, 1-tap scalp mode, & basket payoff strategies'],
          ['/charts', 'TradingView Charts Terminal', 'Live ticks, indicators, breathing candle & countdown timer'],
          ['/orders', 'Order & Trade Book', 'Track pending orders, executed trades, and GTT trigger rules'],
          ['/portfolio', 'Portfolio & Analytics', 'Holdings, virtual equity curve, P&L breakdown, and asset allocation'],
          ['/charts?sym=CRUDEOIL', 'MCX Commodities Desk', 'Crude Oil, Gold, Silver real-time derivatives streaming'],
        ].map(([k, n, d]) => (
          <Link key={k} to={k} className="card lnk tile">
            <b>{n}</b>
            <span className="mut sm">{d}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
