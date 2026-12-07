import { useState, useEffect, useRef } from 'react';
import {
  FiPlay, FiDownload, FiTrendingUp, FiActivity, FiSliders, FiBarChart2, FiCheckCircle, FiLock
} from 'react-icons/fi';
import {
  fetch5YHistory, ema, rsi, macd, boll, supertrend, META, M
} from '../lib/market.js';
import { notify, toastErr, getS } from '../lib/engine.js';
import { getUserPlanInfo } from '../lib/plans.js';
import { go } from '../lib/router.jsx';
import { fmt, inr, sg, cl } from '../lib/util.js';
import { Card, Stat, SymbolPicker, Table } from '../components/ui.jsx';

const STRATEGIES = [
  {
    id: 'ema_cross',
    name: 'EMA 9 / 21 Crossover',
    desc: 'Long when fast EMA(9) crosses above slow EMA(21); exits on reverse cross, stop-loss, or target.',
  },
  {
    id: 'rsi_reversion',
    name: 'RSI (14) Mean Reversion',
    desc: 'Enters when RSI(14) drops below oversold (32) and recovers; exits above 68, stop-loss, or target.',
  },
  {
    id: 'supertrend',
    name: 'SuperTrend (10, 3) Breakout',
    desc: 'Follows bullish SuperTrend flip (+1) and closes cleanly on bearish regime flip (-1).',
  },
  {
    id: 'macd_cross',
    name: 'MACD Signal Crossover',
    desc: 'Captures trend swings when MACD line crosses above the 9-period Signal line.',
  },
  {
    id: 'boll_bounce',
    name: 'Bollinger Band Reversion',
    desc: 'Buys touches below the lower 20-period Bollinger Band and targets mid/upper band mean reversion.',
  },
];

function BacktestCurve({ curve, initialCap }) {
  const ref = useRef();
  useEffect(() => {
    const cv = ref.current;
    if (!cv || !curve.length) return;
    const w = cv.clientWidth || 720, h = 220, dpr = window.devicePixelRatio || 1;
    cv.width = w * dpr;
    cv.height = h * dpr;
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = getComputedStyle(document.documentElement);
    const C = (n) => css.getPropertyValue(n).trim() || '#64748b';
    const vals = curve.map((p) => p.equity);
    const lo = Math.min(...vals, initialCap);
    const hi = Math.max(...vals, initialCap);
    const pad = (hi - lo) * 0.12 || initialCap * 0.02;
    const W = w - 88;
    const Y = (v) => h - 22 - ((v - (lo - pad)) / (hi + pad - (lo - pad))) * (h - 34);
    const X = (i) => (i / Math.max(1, vals.length - 1)) * W;

    g.clearRect(0, 0, w, h);
    g.strokeStyle = C('--line');
    g.setLineDash([4, 4]);
    g.beginPath();
    g.moveTo(0, Y(initialCap));
    g.lineTo(W, Y(initialCap));
    g.stroke();
    g.setLineDash([]);

    const col = vals[vals.length - 1] >= initialCap ? (C('--up') || '#22C55E') : (C('--dn') || '#EF4444');
    g.beginPath();
    vals.forEach((v, i) => (i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))));
    g.strokeStyle = col;
    g.lineWidth = 2;
    g.stroke();

    g.lineTo(W, h - 22);
    g.lineTo(0, h - 22);
    g.closePath();
    g.globalAlpha = 0.14;
    g.fillStyle = col;
    g.fill();
    g.globalAlpha = 1;

    g.fillStyle = C('--mut');
    g.font = '11px "JetBrains Mono",monospace';
    g.fillText(inr(hi, 0), W + 6, 16);
    g.fillText(inr(lo, 0), W + 6, h - 24);
    g.fillText('Start Cap', W + 6, Y(initialCap) + 4);
  }, [curve, initialCap]);

  return <canvas ref={ref} className="cv" style={{ width: '100%', height: 220 }} aria-label="Backtest Equity Curve" />;
}

export default function Backtest() {
  const { limits, displayPlan } = getUserPlanInfo(null, getS());
  const [sym, setSym] = useState('NIFTY');
  const [strategy, setStrategy] = useState('ema_cross');
  const [lookback, setLookback] = useState('2Y');
  const [capital, setCapital] = useState(500000);
  const [slPct, setSlPct] = useState(3);
  const [tpPct, setTpPct] = useState(6);
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState(null);

  if (!limits.backtester) {
    return (
      <div style={{ maxWidth: 620, margin: '48px auto', padding: '0 16px' }}>
        <Card>
          <div style={{ textAlign: 'center', padding: '32px 20px' }}>
            <div style={{ width: 52, height: 52, borderRadius: 12, background: 'rgba(110,82,250,0.14)', color: '#6E52FA', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
              <FiLock size={24} />
            </div>
            <h2 style={{ margin: '0 0 8px', fontSize: 20, fontWeight: 700 }}>Strategy Backtester Locked</h2>
            <p style={{ margin: '0 0 20px', fontSize: 13.5, color: '#94A3B8', lineHeight: 1.5 }}>
              Your current plan (<strong style={{ color: '#FFFFFF' }}>{displayPlan.name}</strong>) does not include the Strategy Backtester.
              Upgrade to <strong style={{ color: '#FFFFFF' }}>Pro Trader</strong> or <strong style={{ color: '#FFFFFF' }}>Quant Desk</strong> to run historical strategy simulations and export trade logs.
            </p>
            <button type="button" className="btn pri" onClick={() => go('/account')}>
              Upgrade Plan
            </button>
          </div>
        </Card>
      </div>
    );
  }

  const runSimulation = async (targetSym = sym, targetStrat = strategy) => {
    setRunning(true);
    try {
      const daysMap = { '6M': 185, '1Y': 365, '2Y': 730, '3Y': 1095, '5Y': 1825 };
      const now = new Date();
      const fromDate = new Date(now.getTime() - (daysMap[lookback] || 730) * 86400 * 1000).toISOString().slice(0, 10);
      const toDate = now.toISOString().slice(0, 10);
      const res = await fetch5YHistory(targetSym, { from: fromDate, to: toDate });
      const bars = res?.bars || [];
      if (bars.length < 35) {
        toastErr(`Not enough historical candles for ${targetSym}. Try 1Y–5Y lookback.`);
        setRunning(false);
        return;
      }

      const closes = bars.map((b) => b.c);
      const e9 = ema(closes, 9);
      const e21 = ema(closes, 21);
      const rsi14 = rsi(closes, 14);
      const mc = macd(closes);
      const bb = boll(closes, 20, 2);
      const st = supertrend(bars, 10, 3);

      let cash = Number(capital) || 500000;
      const startCap = cash;
      let posQty = 0;
      let entryPx = 0;
      let entryDate = '';
      let peakEq = cash;
      let maxDd = 0;
      const trades = [];
      const curve = [];

      for (let i = 25; i < bars.length; i++) {
        const b = bars[i];
        const dtStr = new Date(b.t).toISOString().slice(0, 10);
        const c = b.c;
        let buySig = false;
        let sellSig = false;

        if (targetStrat === 'ema_cross') {
          buySig = e9[i] > e21[i] && e9[i - 1] <= e21[i - 1];
          sellSig = e9[i] < e21[i] && e9[i - 1] >= e21[i - 1];
        } else if (targetStrat === 'rsi_reversion') {
          buySig = rsi14[i] > 32 && rsi14[i - 1] <= 32;
          sellSig = rsi14[i] >= 68;
        } else if (targetStrat === 'supertrend') {
          buySig = st.dir[i] === 1 && st.dir[i - 1] !== 1;
          sellSig = st.dir[i] === -1 && st.dir[i - 1] !== -1;
        } else if (targetStrat === 'macd_cross') {
          buySig = mc.m[i] > mc.s[i] && mc.m[i - 1] <= mc.s[i - 1];
          sellSig = mc.m[i] < mc.s[i] && mc.m[i - 1] >= mc.s[i - 1];
        } else if (targetStrat === 'boll_bounce') {
          buySig = bb.lo[i] != null && c <= bb.lo[i] * 1.005;
          sellSig = bb.mid[i] != null && c >= bb.up[i];
        }

        if (posQty > 0) {
          const chgPct = ((c - entryPx) / entryPx) * 100;
          const hitSl = slPct > 0 && chgPct <= -slPct;
          const hitTp = tpPct > 0 && chgPct >= tpPct;
          if (sellSig || hitSl || hitTp || i === bars.length - 1) {
            const pnl = (c - entryPx) * posQty;
            cash += posQty * c;
            trades.push({
              id: trades.length + 1,
              entryDate,
              exitDate: dtStr,
              entryPx,
              exitPx: c,
              qty: posQty,
              reason: hitSl ? 'Stop-Loss' : hitTp ? 'Target Hit' : i === bars.length - 1 ? 'End Window' : 'Signal Exit',
              pnl,
              retPct: chgPct,
            });
            posQty = 0;
            entryPx = 0;
          }
        } else if (buySig && i < bars.length - 2) {
          posQty = Math.max(1, Math.floor((cash * 0.96) / c));
          entryPx = c;
          entryDate = dtStr;
          cash -= posQty * c;
        }

        const eqNow = cash + posQty * c;
        if (eqNow > peakEq) peakEq = eqNow;
        const dd = peakEq > 0 ? ((peakEq - eqNow) / peakEq) * 100 : 0;
        if (dd > maxDd) maxDd = dd;
        curve.push({ t: b.t, equity: eqNow });
      }

      const finalEq = curve.length ? curve[curve.length - 1].equity : startCap;
      const netPnl = finalEq - startCap;
      const retPct = (netPnl / startCap) * 100;
      const wins = trades.filter((t) => t.pnl > 0);
      const losses = trades.filter((t) => t.pnl <= 0);
      const winRate = trades.length ? (wins.length / trades.length) * 100 : 0;
      const grossW = wins.reduce((a, t) => a + t.pnl, 0);
      const grossL = Math.abs(losses.reduce((a, t) => a + t.pnl, 0));
      const profitFactor = grossL > 0 ? grossW / grossL : grossW > 0 ? 3.5 : 1;

      setReport({
        sym: targetSym,
        strategyName: STRATEGIES.find((s) => s.id === targetStrat)?.name || targetStrat,
        barsCount: bars.length,
        startCap,
        finalEq,
        netPnl,
        retPct,
        winRate,
        profitFactor,
        maxDd,
        trades: trades.reverse(),
        curve,
      });
    } catch (e) {
      toastErr(e.message || 'Backtest execution failed.');
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    runSimulation('NIFTY', 'ema_cross');
  }, []);

  const exportBacktestCsv = () => {
    if (!report || !report.trades.length) return;
    const rows = [
      ['#', 'Symbol', 'Strategy', 'Entry Date', 'Exit Date', 'Entry Price', 'Exit Price', 'Qty', 'Reason', 'PnL', 'Return %'],
      ...report.trades.map((t) => [
        t.id,
        report.sym,
        report.strategyName,
        t.entryDate,
        t.exitDate,
        t.entryPx.toFixed(2),
        t.exitPx.toFixed(2),
        t.qty,
        t.reason,
        t.pnl.toFixed(2),
        t.retPct.toFixed(2),
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fiona-backtest-${report.sym}-${strategy}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Backtest results exported as CSV', 'ok');
  };

  return (
    <div className="page">
      <div className="row between wrapr">
        <div>
          <h1>Strategy Backtesting Engine</h1>
          <div className="mut sm">Test technical strategies on real 5-year NSE/MCX historical archives with stop-loss, targets, drawdown, and CSV export — ₹0 cost.</div>
        </div>
        {report && report.trades.length > 0 && (
          <button className="btn sm" onClick={exportBacktestCsv}>
            <FiDownload /> Export Backtest CSV
          </button>
        )}
      </div>

      <Card title="Backtest Configuration" style={{ marginTop: 12 }}>
        <div className="row wrapr g10" style={{ alignItems: 'flex-end' }}>
          <div>
            <div className="mut sm" style={{ marginBottom: 4 }}>Instrument</div>
            <SymbolPicker value={sym} onPick={setSym} placeholder="Pick symbol (e.g. NIFTY, RELIANCE)" />
          </div>
          <div>
            <div className="mut sm" style={{ marginBottom: 4 }}>Strategy Rule</div>
            <select className="mini" value={strategy} onChange={(e) => setStrategy(e.target.value)} style={{ minWidth: 210, height: 34 }}>
              {STRATEGIES.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <div className="mut sm" style={{ marginBottom: 4 }}>Lookback Window</div>
            <select className="mini" value={lookback} onChange={(e) => setLookback(e.target.value)} style={{ height: 34 }}>
              {['6M', '1Y', '2Y', '3Y', '5Y'].map((w) => (
                <option key={w} value={w}>{w}</option>
              ))}
            </select>
          </div>
          <div>
            <div className="mut sm" style={{ marginBottom: 4 }}>Capital (₹)</div>
            <input
              type="number"
              value={capital}
              onChange={(e) => setCapital(Number(e.target.value) || 100000)}
              style={{ width: 120, height: 34 }}
            />
          </div>
          <div>
            <div className="mut sm" style={{ marginBottom: 4 }}>Stop-Loss %</div>
            <input type="number" step="0.5" min="0" value={slPct} onChange={(e) => setSlPct(Number(e.target.value) || 0)} style={{ width: 80, height: 34 }} />
          </div>
          <div>
            <div className="mut sm" style={{ marginBottom: 4 }}>Target %</div>
            <input type="number" step="0.5" min="0" value={tpPct} onChange={(e) => setTpPct(Number(e.target.value) || 0)} style={{ width: 80, height: 34 }} />
          </div>
          <button className="btn pri" disabled={running} onClick={() => runSimulation(sym, strategy)} style={{ height: 34 }}>
            <FiPlay /> {running ? 'Running...' : 'Run Backtest'}
          </button>
        </div>

        <div className="row wrapr g6" style={{ marginTop: 10 }}>
          <span className="mut sm">Quick Symbols:</span>
          {['NIFTY', 'BANKNIFTY', 'RELIANCE', 'TCS', 'HDFCBANK', 'SBIN', 'CRUDEOIL', 'GOLD'].map((s) => (
            <button
              key={s}
              type="button"
              className={'btn sm ' + (sym === s ? 'pri' : '')}
              onClick={() => { setSym(s); runSimulation(s, strategy); }}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="mut sm" style={{ marginTop: 8 }}>
          {STRATEGIES.find((s) => s.id === strategy)?.desc}
        </div>
      </Card>

      {report && (
        <>
          <div className="grid g4" style={{ marginTop: 12 }}>
            <Card>
              <Stat
                label="Net Simulated Return"
                value={`${sg(report.netPnl)} (${report.retPct >= 0 ? '+' : ''}${report.retPct.toFixed(2)}%)`}
                cls={cl(report.netPnl)}
              />
            </Card>
            <Card>
              <Stat label="Final Simulated Equity" value={inr(report.finalEq)} />
            </Card>
            <Card>
              <Stat label="Win Rate & Profit Factor" value={`${report.winRate.toFixed(1)}% · PF ${report.profitFactor.toFixed(2)}`} />
            </Card>
            <Card>
              <Stat label="Max Drawdown / Trades" value={`-${report.maxDd.toFixed(2)}% · ${report.trades.length} Trades`} cls="dn" />
            </Card>
          </div>

          <Card
            title={`Equity Curve — ${report.sym} (${report.strategyName})`}
            actions={<span className="mut sm">{report.barsCount} Historical Sessions Analyzed</span>}
            style={{ marginTop: 12 }}
          >
            <BacktestCurve curve={report.curve} initialCap={report.startCap} />
          </Card>

          <Card title={`Simulated Trade Log (${report.trades.length})`} flush style={{ marginTop: 12 }}>
            <Table
              rows={report.trades}
              rowKey={(t) => t.id}
              empty="No completed trigger signals in the selected date window."
              cols={[
                { h: '#', render: (t) => t.id },
                { h: 'Entry Date', l: 1, render: (t) => <span className="mono">{t.entryDate}</span> },
                { h: 'Exit Date', l: 1, render: (t) => <span className="mono">{t.exitDate}</span> },
                { h: 'Entry Px', render: (t) => <span className="mono">₹{fmt(t.entryPx)}</span> },
                { h: 'Exit Px', render: (t) => <span className="mono">₹{fmt(t.exitPx)}</span> },
                { h: 'Qty', render: (t) => <span className="mono">{t.qty}</span> },
                { h: 'Exit Reason', l: 1, render: (t) => t.reason },
                { h: 'Return %', render: (t) => <span className={'mono ' + cl(t.pnl)}>{t.retPct >= 0 ? '+' : ''}{t.retPct.toFixed(2)}%</span> },
                { h: 'Net P&L', render: (t) => <b className={'mono ' + cl(t.pnl)}>{sg(t.pnl)}</b> },
              ]}
            />
          </Card>
        </>
      )}
    </div>
  );
}
