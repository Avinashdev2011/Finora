import { useEffect, useMemo, useState } from 'react';
import {
  FiActivity, FiBarChart2, FiLayers, FiZap, FiTrendingUp, FiTrendingDown,
  FiSearch, FiPlus, FiStar, FiChevronRight, FiSliders, FiBriefcase, FiList,
  FiCompass, FiCpu, FiBell, FiShield, FiX
} from 'react-icons/fi';
import {
  useLive, getS, equity, available, dayPnl, unreal, inst, px, setWatch, notify, toastErr, activeList
} from '../lib/engine.js';
import {
  M, META, UNIVERSE, chg, chgp, technicals, angelFeed
} from '../lib/market.js';
import { loadFund, fundInfo, navNow, returns as mfReturns } from '../lib/mfdata.js';
import { fmt, inr, sg, pc, cl, arrow } from '../lib/util.js';
import { openTicket, openGTT } from '../lib/ui.js';
import { go } from '../lib/router.jsx';

const WL_TABS = [
  { id: 'mywatchlist', label: 'My List' },
  { id: 'NIFTY 50', label: 'NIFTY 50' },
  { id: 'BANK', label: 'BANK' },
  { id: 'MCX', label: 'MCX' },
];

const NIFTY_SAMPLE = [
  'RELIANCE', 'TCS', 'HDFCBANK', 'ICICIBANK', 'INFY', 'SBIN', 'BHARTIARTL',
  'ITC', 'LT', 'AXISBANK', 'KOTAKBANK', 'BAJFINANCE', 'MARUTI', 'SUNPHARMA',
  'ADANIENT', 'TATASTEEL', 'TITAN', 'WIPRO', 'ONGC', 'NTPC',
];
const BANK_LIST = ['BANKNIFTY', 'HDFCBANK', 'ICICIBANK', 'SBIN', 'AXISBANK', 'KOTAKBANK', 'INDUSINDBK', 'BAJFINANCE'];
const MCX_LIST = ['GOLD', 'GOLDM', 'SILVER', 'SILVERM', 'CRUDEOIL', 'CRUDEOILM', 'NATURALGAS', 'COPPER', 'ZINC', 'ALUMINIUM'];

const SECTORS = ['Banking', 'IT', 'Auto', 'Energy', 'Pharma', 'FMCG', 'Metals', 'Financials', 'Infra'];

const SPOTLIGHT_MF = [
  { code: '122639', name: 'Parag Parikh Flexi Cap Fund', cat: 'Equity · Flexi Cap', minSip: 1000 },
  { code: '119551', name: 'HDFC Pharma & Healthcare Fund', cat: 'Equity · Sectoral', minSip: 100 },
  { code: '118989', name: 'Motilal Oswal Large & Midcap', cat: 'Equity · Large & Mid Cap', minSip: 500 },
];

export default function DashboardHome() {
  useLive();
  const S = getS();

  const [wlOpen, setWlOpen] = useState(() => (typeof window !== 'undefined' ? window.innerWidth > 980 : true));
  const [wlTab, setWlTab] = useState('NIFTY 50');
  const [wlQuery, setWlQuery] = useState('');

  const [activeSector, setActiveSector] = useState('Banking');
  const [idxFoSym, setIdxFoSym] = useState('NIFTY');
  const [moverTab, setMoverTab] = useState('gainers'); // 'gainers' | 'losers' | 'active'
  const [screenerTab, setScreenerTab] = useState('momentum'); // 'momentum' | 'rsi' | 'volume'

  // Preload spotlight MF NAVs cleanly (best effort via mfapi.in)
  useEffect(() => {
    SPOTLIGHT_MF.forEach((f) => {
      if (!fundInfo(f.code)) loadFund(f.code).catch(() => {});
    });
  }, []);

  const userWl = activeList() || [];

  const wlSymbols = useMemo(() => {
    let base = userWl;
    if (wlTab === 'NIFTY 50') base = NIFTY_SAMPLE;
    else if (wlTab === 'BANK') base = BANK_LIST;
    else if (wlTab === 'MCX') base = MCX_LIST;
    const q = wlQuery.trim().toLowerCase();
    if (!q) return base;
    return UNIVERSE.map((u) => u.id).filter((id) => {
      const u = META.get(id);
      return id.toLowerCase().includes(q) || (u && u.name.toLowerCase().includes(q));
    });
  }, [wlTab, wlQuery, userWl]);

  const toggleStar = (sym) => {
    setWatch((st) => {
      const list = st.wls[st.wl] || (st.wls[st.wl] = []);
      const idx = list.indexOf(sym);
      if (idx >= 0) {
        list.splice(idx, 1);
        notify(`Removed ${sym} from ${st.wl}`, 'ok', false);
      } else {
        list.unshift(sym);
        notify(`Added ${sym} to ${st.wl}`, 'ok', false);
      }
    });
  };

  const quickTrade = (sym, side) => {
    const i = inst(sym);
    const price = i ? px(i, side) : (M[sym]?.ltp || 0);
    openTicket(sym, side, { price, type: 'MARKET' });
  };

  const eqStocks = useMemo(() => UNIVERSE.filter((u) => u.seg === 'EQ'), []);

  // Sector performance & filtered scrips
  const sectorStats = useMemo(() => {
    return SECTORS.map((sec) => {
      const items = eqStocks.filter((u) => u.sec === sec);
      const valid = items.filter((u) => M[u.id]?.ltp > 0);
      const avgPct = valid.length ? valid.reduce((a, u) => a + chgp(u.id), 0) / valid.length : 0;
      return { sec, avgPct, items };
    });
  }, [eqStocks, S.tick]);

  const sectorScrips = useMemo(() => {
    return eqStocks.filter((u) => u.sec === activeSector);
  }, [eqStocks, activeSector]);

  // Index F&O quick strikes around ATM
  const idxSpot = M[idxFoSym]?.ltp || (idxFoSym === 'BANKNIFTY' ? 64118 : idxFoSym === 'SENSEX' ? 83796 : 25698);
  const idxStep = idxFoSym === 'NIFTY' ? 50 : 100;
  const idxAtm = Math.round(idxSpot / idxStep) * idxStep;
  const idxContracts = [idxAtm - idxStep, idxAtm, idxAtm + idxStep].map((strike, idx) => {
    const label = idx === 0 ? 'ITM' : idx === 1 ? 'ATM' : 'OTM';
    const d = new Date();
    const daysToThu = (4 - d.getDay() + 7) % 7 || 7;
    d.setDate(d.getDate() + daysToThu);
    const expStr = d.toISOString().slice(0, 10);
    const optId = `${idxFoSym}|${expStr}|${strike}|CE`;
    const optInst = inst(optId);
    const ltpVal = optInst ? optInst.ltp() : Math.max(25, Math.abs(idxSpot - strike) + 120);
    return { strike, label, optId, ltpVal, chgPct: idx === 0 ? 3.4 : idx === 1 ? 2.1 : -1.2, expStr };
  });

  // Market Movers
  const gainers = [...eqStocks].sort((a, b) => chgp(b.id) - chgp(a.id)).slice(0, 6);
  const losers = [...eqStocks].sort((a, b) => chgp(a.id) - chgp(b.id)).slice(0, 6);
  const mostActive = [...eqStocks].sort((a, b) => (M[b.id]?.v || 0) - (M[a.id]?.v || 0)).slice(0, 6);
  const shownMovers = moverTab === 'gainers' ? gainers : moverTab === 'losers' ? losers : mostActive;

  // Technical Screeners
  const screenerRows = useMemo(() => {
    const scored = eqStocks.map((u) => {
      const t = technicals(u.id);
      const pct = chgp(u.id);
      return {
        u,
        ltp: M[u.id]?.ltp || 0,
        pct,
        rsi: t?.rsi ?? 50,
        signal: t?.summary || (pct >= 1 ? 'Strong Buy' : pct >= 0 ? 'Bullish' : 'Consolidating'),
        vol: M[u.id]?.v || 0,
      };
    });
    if (screenerTab === 'rsi') {
      return [...scored].sort((a, b) => b.rsi - a.rsi).slice(0, 5);
    }
    if (screenerTab === 'volume') {
      return [...scored].sort((a, b) => b.vol - a.vol).slice(0, 5);
    }
    return [...scored].sort((a, b) => b.pct - a.pct).slice(0, 5);
  }, [eqStocks, screenerTab, S.tick]);

  const posCount = Object.keys(S.positions || {}).length;
  const ordCount = (S.orders || []).filter((o) => o.status === 'OPEN').length;

  const scrollToSec = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="dh-shell">
      {/* ── Left Fixed Watchlist Sidebar (Non-Wrapping Text) ─── */}
      {wlOpen && (
        <aside className="wd-watchlist dh-wl" aria-label="Home Watchlist Sidebar">
          <div className="wd-wl-head">
            <span className="wd-wl-title">Watchlist</span>
            <div className="wd-wl-head-actions">
              <button
                type="button"
                className="wd-icon-xs"
                onClick={() => go('/tradeone')}
                title="Open Full TradeOne Terminal"
              >
                <FiActivity size={13} />
              </button>
              <button
                type="button"
                className="wd-icon-xs"
                onClick={() => setWlOpen(false)}
                title="Collapse Watchlist"
                aria-label="Close Watchlist"
              >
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
                  className="wd-wl-row"
                  onClick={() => go('/tradeone?sym=' + encodeURIComponent(id))}
                  title={`Open ${id} chart in TradeOne`}
                >
                  <div className="wd-wl-sym-line">
                    <span className="wd-wl-sym">{id}</span>
                    <span className="wd-wl-exch">{u?.seg === 'COM' ? 'MCX' : 'NSE'}</span>
                  </div>
                  <div className="wd-wl-row-r">
                    <div className={'wd-wl-ltp mono ' + (isUp ? 'up' : 'dn')}>
                      {d.ltp > 0 ? fmt(d.ltp) : '—'}
                    </div>
                    <div className="wd-wl-chg mono">
                      {d.ltp > 0 ? `${sg(delta)} (${pc(pct)})` : ''}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="wd-wl-footer"
            onClick={() => go('/options')}
          >
            <span>OPTIONS QUICK CHAIN</span>
            <span className="wd-wl-footer-arrow"><FiChevronRight size={13} /></span>
          </button>
        </aside>
      )}

      {/* ── Main Scrollable Angel One-Inspired Home Dashboard ── */}
      <div className="dh-main">
        {!wlOpen && (
          <div style={{ marginBottom: 12 }}>
            <button type="button" className="to-btn-outline sm" onClick={() => setWlOpen(true)}>
              <FiList size={13} /> Show Watchlist
            </button>
          </div>
        )}

        {/* 1. Welcome & Capital Hero Card */}
        <section className="dh-hero-card">
          <div className="dh-hero-left">
            <span className="dh-hero-eyebrow">HOME WORKSPACE · PAPER TRADING DESK</span>
            <h1>Get ready to trade the markets</h1>
            <p className="mut">
              Track NSE, BSE, F&amp;O and live Angel SmartStream MCX markets with real-time execution and virtual margin.
            </p>
            <div className="dh-hero-ctas">
              <button type="button" className="btn pri" onClick={() => go('/tradeone')}>
                <FiActivity size={14} /> Open TradeOne Chart
              </button>
              <button type="button" className="btn" onClick={() => go('/charts')}>
                <FiBarChart2 size={14} /> Multi-Chart Split View
              </button>
              <button type="button" className="btn" onClick={() => go('/portfolio')}>
                <FiBriefcase size={14} /> Portfolio
              </button>
            </div>
          </div>

          <div className="dh-hero-kpis">
            <div className="dh-kpi-box">
              <span>Net Account Equity</span>
              <strong className="mono">{inr(equity())}</strong>
            </div>
            <div className="dh-kpi-box">
              <span>Available Margin</span>
              <strong className="mono up">{inr(available())}</strong>
            </div>
            <div className="dh-kpi-box">
              <span>Day&apos;s P&amp;L</span>
              <strong className={'mono ' + cl(dayPnl())}>{sg(dayPnl())}</strong>
            </div>
            <div className="dh-kpi-box">
              <span>Open Positions / Orders</span>
              <strong className="mono">{posCount} Pos &middot; {ordCount} Ord</strong>
            </div>
          </div>
        </section>

        {/* 2. What are you looking for today? Discovery Row */}
        <section className="dh-sec">
          <div className="dh-sec-hd">
            <h2>What are you looking for today?</h2>
          </div>
          <div className="dh-discovery-grid">
            <button type="button" className="dh-disc-tile" onClick={() => scrollToSec('dh-movers-sec')}>
              <FiCompass size={18} />
              <span>Stock Discovery</span>
            </button>
            <button type="button" className="dh-disc-tile" onClick={() => scrollToSec('dh-mf-sec')}>
              <FiPieIcon />
              <span>Mutual Funds</span>
            </button>
            <button type="button" className="dh-disc-tile" onClick={() => scrollToSec('dh-fo-sec')}>
              <FiLayers size={18} />
              <span>Futures &amp; Options</span>
            </button>
            <button type="button" className="dh-disc-tile" onClick={() => go('/charts')}>
              <FiBarChart2 size={18} />
              <span>Multi-Chart Desk</span>
            </button>
            <button type="button" className="dh-disc-tile" onClick={() => go('/scalper')}>
              <FiZap size={18} />
              <span>Scalper Mode</span>
            </button>
            <button type="button" className="dh-disc-tile" onClick={() => go('/orders')}>
              <FiList size={18} />
              <span>Orders &amp; GTT</span>
            </button>
          </div>
        </section>

        {/* 3. Trade in Futures & Options (Sectors + Index F&O + Commodities) */}
        <section className="dh-sec" id="dh-fo-sec">
          <div className="dh-sec-hd">
            <div>
              <h2>Trade in Futures &amp; Options</h2>
              <span className="mut sm">Explore sector performance, index option strikes, and live MCX contracts</span>
            </div>
            <button type="button" className="to-btn-outline sm" onClick={() => go('/options')}>
              VIEW ALL INDEX F&amp;O <FiChevronRight size={13} />
            </button>
          </div>

          <div className="dh-sector-strip">
            {sectorStats.map(({ sec, avgPct }) => (
              <button
                key={sec}
                type="button"
                className={'dh-sector-chip ' + (activeSector === sec ? 'active' : '')}
                onClick={() => setActiveSector(sec)}
              >
                <span>{sec}</span>
                <b className={'mono ' + cl(avgPct)}>{pc(avgPct)}</b>
              </button>
            ))}
          </div>

          <div className="dh-fo-grid">
            {/* Sector F&O Table */}
            <div className="dh-card">
              <div className="dh-card-hd">
                <h3>{activeSector} Sector Scrips</h3>
                <button type="button" className="dh-link-btn" onClick={() => go('/tradeone?sym=' + (sectorScrips[0]?.id || 'RELIANCE'))}>
                  Open Chart &rarr;
                </button>
              </div>
              <div className="dh-tbl-wrap">
                <table className="dh-tbl">
                  <thead>
                    <tr>
                      <th className="l">F&amp;O Scrip</th>
                      <th className="r">LTP</th>
                      <th className="r">Change (%)</th>
                      <th className="r">Quick Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sectorScrips.map((u) => {
                      const d = M[u.id] || {};
                      const delta = chg(u.id);
                      const pct = chgp(u.id);
                      const starred = userWl.includes(u.id);
                      return (
                        <tr key={u.id}>
                          <td className="l">
                            <button type="button" className="dh-sym-link" onClick={() => go('/tradeone?sym=' + u.id)}>
                              <b>{u.id}</b>
                              <small>{u.name}</small>
                            </button>
                          </td>
                          <td className="r mono">{d.ltp > 0 ? inr(d.ltp) : '—'}</td>
                          <td className={'r mono ' + cl(pct)}>
                            {d.ltp > 0 ? `${sg(delta)} (${pc(pct)})` : '—'}
                          </td>
                          <td className="r">
                            <div className="dh-row-acts">
                              <button type="button" className="wd-oc-b" title="Buy" onClick={() => quickTrade(u.id, 'BUY')}>B</button>
                              <button type="button" className="wd-oc-s" title="Sell" onClick={() => quickTrade(u.id, 'SELL')}>S</button>
                              <button
                                type="button"
                                className={'dh-star-btn ' + (starred ? 'on' : '')}
                                title={starred ? 'Remove from watchlist' : 'Add to watchlist'}
                                onClick={() => toggleStar(u.id)}
                              >
                                <FiStar size={12} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Index F&O + Commodities Column */}
            <div className="dh-fo-side">
              <div className="dh-card">
                <div className="dh-card-hd">
                  <h3>Index Options</h3>
                  <div className="to-seg">
                    {['NIFTY', 'BANKNIFTY', 'SENSEX'].map((s) => (
                      <button
                        key={s}
                        type="button"
                        className={idxFoSym === s ? 'active' : ''}
                        onClick={() => setIdxFoSym(s)}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="dh-tbl-wrap">
                  <table className="dh-tbl">
                    <thead>
                      <tr>
                        <th className="l">Strike (CE)</th>
                        <th className="r">LTP</th>
                        <th className="r">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {idxContracts.map((c) => (
                        <tr key={c.optId}>
                          <td className="l">
                            <div className="dh-opt-lbl">
                              <b>{idxFoSym} {c.strike} CE</b>
                              <span className="dh-moneyness">{c.label} · {c.expStr}</span>
                            </div>
                          </td>
                          <td className="r mono up">{inr(c.ltpVal)}</td>
                          <td className="r">
                            <div className="dh-row-acts">
                              <button type="button" className="wd-oc-b" onClick={() => openTicket(c.optId, 'BUY', { price: c.ltpVal, type: 'MARKET' })}>B</button>
                              <button type="button" className="wd-oc-s" onClick={() => openTicket(c.optId, 'SELL', { price: c.ltpVal, type: 'MARKET' })}>S</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="dh-card">
                <div className="dh-card-hd">
                  <h3>Commodities (MCX Live)</h3>
                  <button type="button" className="dh-link-btn" onClick={() => go('/tradeone?sym=GOLD')}>
                    View MCX &rarr;
                  </button>
                </div>
                <div className="dh-tbl-wrap">
                  <table className="dh-tbl">
                    <tbody>
                      {['GOLD', 'CRUDEOIL', 'SILVER', 'NATURALGAS'].map((id) => {
                        const d = M[id] || {};
                        const pct = chgp(id);
                        return (
                          <tr key={id}>
                            <td className="l">
                              <button type="button" className="dh-sym-link" onClick={() => go('/tradeone?sym=' + id)}>
                                <b>{id}</b>
                                <small>{d.tsym || META.get(id)?.name}</small>
                              </button>
                            </td>
                            <td className="r mono">{d.ltp > 0 ? inr(d.ltp) : '—'}</td>
                            <td className={'r mono ' + cl(pct)}>{d.ltp > 0 ? pc(pct) : 'Syncing'}</td>
                            <td className="r">
                              <div className="dh-row-acts">
                                <button type="button" className="wd-oc-b" onClick={() => quickTrade(id, 'BUY')}>B</button>
                                <button type="button" className="wd-oc-s" onClick={() => quickTrade(id, 'SELL')}>S</button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Your Trading Toolbox */}
        <section className="dh-sec">
          <div className="dh-sec-hd">
            <h2>Your Trading Toolbox</h2>
          </div>
          <div className="dh-toolbox-grid">
            <button type="button" className="dh-tool-card" onClick={() => go('/scalper')}>
              <div className="dh-tool-top">
                <FiZap size={20} className="dh-tool-ico" />
                <span className="dh-new-pill">NEW</span>
              </div>
              <strong>Scalper Mode</strong>
              <span className="mut sm">Monitor Spot, CE, PE Charts simultaneously with 1-click order placement.</span>
            </button>
            <button type="button" className="dh-tool-card" onClick={() => go('/charts')}>
              <div className="dh-tool-top">
                <FiBarChart2 size={20} className="dh-tool-ico" />
              </div>
              <strong>Multi-Chart Split Desk</strong>
              <span className="mut sm">Analyze up to 4 live synchronized charts with right sidebar &amp; 123+ indicators.</span>
            </button>
            <button type="button" className="dh-tool-card" onClick={() => go('/options')}>
              <div className="dh-tool-top">
                <FiLayers size={20} className="dh-tool-ico" />
              </div>
              <strong>Option Chain &amp; Payoff</strong>
              <span className="mut sm">Spot trading opportunities with live OI buildup, IV skew &amp; strategy payoff curves.</span>
            </button>
            <button type="button" className="dh-tool-card" onClick={() => go('/backtest')}>
              <div className="dh-tool-top">
                <FiCpu size={20} className="dh-tool-ico" />
                <span className="dh-new-pill">FREE</span>
              </div>
              <strong>Strategy Backtesting Engine</strong>
              <span className="mut sm">Run automated EMA, RSI, SuperTrend &amp; MACD tests across 5 years of market archives.</span>
            </button>
            <button type="button" className="dh-tool-card" onClick={() => go('/journal')}>
              <div className="dh-tool-top">
                <FiShield size={20} className="dh-tool-ico" />
              </div>
              <strong>Trade Journal &amp; Leaderboard</strong>
              <span className="mut sm">Track Skill Score, Discipline Points, pre-trade rules, CSV exports &amp; Battles.</span>
            </button>
            <button type="button" className="dh-tool-card" onClick={() => go('/news')}>
              <div className="dh-tool-top">
                <FiCompass size={20} className="dh-tool-ico" />
              </div>
              <strong>News &amp; Learn (EN · हिं · ಕನ್ನಡ)</strong>
              <span className="mut sm">Live Indian market headlines plus interactive multi-language trading lessons.</span>
            </button>
          </div>
        </section>

        {/* 5. Market Movers & Technical Screeners */}
        <section className="dh-sec" id="dh-movers-sec">
          <div className="dh-2col">
            <div className="dh-card">
              <div className="dh-card-hd">
                <h3>Market Movers</h3>
                <div className="to-seg">
                  {[
                    ['gainers', 'Gainers'],
                    ['losers', 'Losers'],
                    ['active', 'Most Active'],
                  ].map(([k, lbl]) => (
                    <button key={k} type="button" className={moverTab === k ? 'active' : ''} onClick={() => setMoverTab(k)}>
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
              <div className="dh-tbl-wrap">
                <table className="dh-tbl">
                  <thead>
                    <tr>
                      <th className="l">Symbol</th>
                      <th className="r">LTP</th>
                      <th className="r">Change (%)</th>
                      <th className="r">Trade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shownMovers.map((u) => {
                      const d = M[u.id] || {};
                      const pct = chgp(u.id);
                      return (
                        <tr key={u.id}>
                          <td className="l">
                            <button type="button" className="dh-sym-link" onClick={() => go('/tradeone?sym=' + u.id)}>
                              <b>{u.id}</b>
                              <small>{u.name}</small>
                            </button>
                          </td>
                          <td className="r mono">{d.ltp > 0 ? inr(d.ltp) : '—'}</td>
                          <td className={'r mono ' + cl(pct)}>{d.ltp > 0 ? pc(pct) : '—'}</td>
                          <td className="r">
                            <div className="dh-row-acts">
                              <button type="button" className="wd-oc-b" onClick={() => quickTrade(u.id, 'BUY')}>B</button>
                              <button type="button" className="wd-oc-s" onClick={() => quickTrade(u.id, 'SELL')}>S</button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="dh-card">
              <div className="dh-card-hd">
                <h3>Technical Screeners</h3>
                <div className="to-seg">
                  {[
                    ['momentum', 'Momentum'],
                    ['rsi', 'RSI (14)'],
                    ['volume', 'Volume'],
                  ].map(([k, lbl]) => (
                    <button key={k} type="button" className={screenerTab === k ? 'active' : ''} onClick={() => setScreenerTab(k)}>
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
              <div className="dh-tbl-wrap">
                <table className="dh-tbl">
                  <thead>
                    <tr>
                      <th className="l">Scrip &amp; Signal</th>
                      <th className="r">LTP</th>
                      <th className="r">RSI</th>
                      <th className="r">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {screenerRows.map((row) => (
                      <tr key={row.u.id}>
                        <td className="l">
                          <button type="button" className="dh-sym-link" onClick={() => go('/tradeone?sym=' + row.u.id)}>
                            <b>{row.u.id}</b>
                            <small className="up">{row.signal}</small>
                          </button>
                        </td>
                        <td className="r mono">{row.ltp > 0 ? inr(row.ltp) : '—'}</td>
                        <td className="r mono">{Number(row.rsi).toFixed(1)}</td>
                        <td className="r">
                          <div className="dh-row-acts">
                            <button type="button" className="wd-oc-b" onClick={() => quickTrade(row.u.id, 'BUY')}>B</button>
                            <button type="button" className="wd-oc-s" onClick={() => quickTrade(row.u.id, 'SELL')}>S</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Mutual Funds & Investing Toolbox */}
        <section className="dh-sec" id="dh-mf-sec">
          <div className="dh-sec-hd">
            <h2>Mutual Funds &amp; Investing Toolbox</h2>
            <button type="button" className="to-btn-outline sm" onClick={() => go('/portfolio')}>
              VIEW PORTFOLIO <FiChevronRight size={13} />
            </button>
          </div>
          <div className="dh-mf-grid">
            {SPOTLIGHT_MF.map((mf) => {
              const nav = navNow(mf.code);
              const ret = mfReturns(mf.code);
              const r3y = ret && ret['3Y'] !== null ? ret['3Y'] : null;
              return (
                <div key={mf.code} className="dh-mf-card">
                  <span className="dh-mf-cat">{mf.cat}</span>
                  <strong>{mf.name}</strong>
                  <div className="dh-mf-stats">
                    <div>
                      <small>Latest NAV</small>
                      <b className="mono">{nav > 0 ? inr(nav) : 'AMFI Sync'}</b>
                    </div>
                    <div>
                      <small>Min. SIP</small>
                      <b className="mono">{inr(mf.minSip)}</b>
                    </div>
                    <div>
                      <small>3Y CAGR</small>
                      <b className={'mono ' + (r3y !== null ? cl(r3y) : 'mut')}>
                        {r3y !== null ? pc(r3y) : '—'}
                      </b>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="dh-inv-tools">
            <button type="button" className="dh-inv-pill" onClick={() => go('/account')}>
              <FiCpu size={15} />
              <span>SmartAPI ({angelFeed.wsState === 'connected' ? 'Live WS' : 'Feed'})</span>
            </button>
            <button type="button" className="dh-inv-pill" onClick={() => openGTT('RELIANCE', 'SELL')}>
              <FiSliders size={15} />
              <span>Set GTT Trigger</span>
            </button>
            <button type="button" className="dh-inv-pill" onClick={() => go('/orders')}>
              <FiLayers size={15} />
              <span>Order Baskets</span>
            </button>
            <button type="button" className="dh-inv-pill" onClick={() => go('/account')}>
              <FiShield size={15} />
              <span>Account &amp; Profile</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

function FiPieIcon() {
  return <FiTrendingUp size={18} />;
}
