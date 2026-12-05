import { useEffect, useRef, useState } from 'react';
import { useLive, getS, equity, dayPnl, available, holdMV, holdCost, unreal, mfValue, mfInvested, blocked, squareOff, notify } from '../lib/engine.js';
import { fmt, inr, sg, pc, cl } from '../lib/util.js';
import { Link } from '../lib/router.jsx';
import { Card, Pills, Stat } from '../components/ui.jsx';
import { PositionsTable, HoldingsTable } from '../components/tables.jsx';
import { FiPieChart, FiTrendingUp, FiAlertCircle, FiBriefcase, FiDollarSign } from 'react-icons/fi';

function Curve({ pts, base }) {
  const ref = useRef();
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const w = cv.clientWidth, h = 200, dpr = devicePixelRatio || 1;
    cv.width = w * dpr;
    cv.height = h * dpr;
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = getComputedStyle(document.documentElement), C = (n) => css.getPropertyValue(n).trim();
    const lo = Math.min(...pts, base), hi = Math.max(...pts, base), pad = (hi - lo) * 0.15 || 1000, W = w - 76;
    const Y = (v) => h - 20 - ((v - (lo - pad)) / (hi + pad - (lo - pad))) * (h - 30);
    const X = (i) => (i / Math.max(1, pts.length - 1)) * W;

    g.strokeStyle = C('--line');
    g.setLineDash([4, 4]);
    g.beginPath();
    g.moveTo(0, Y(base));
    g.lineTo(W, Y(base));
    g.stroke();
    g.setLineDash([]);

    const col = C(pts[pts.length - 1] >= base ? '--up' : '--dn');
    g.beginPath();
    pts.forEach((v, i) => (i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))));
    g.strokeStyle = col;
    g.lineWidth = 2;
    g.stroke();

    g.lineTo(W, h - 20);
    g.lineTo(0, h - 20);
    g.closePath();
    g.globalAlpha = 0.12;
    g.fillStyle = col;
    g.fill();
    g.globalAlpha = 1;

    g.fillStyle = C('--mut');
    g.font = '11px "JetBrains Mono",monospace';
    g.textAlign = 'left';
    g.fillText(fmt(hi, 0), W + 6, 12);
    g.fillText(fmt(lo, 0), W + 6, h - 22);
    g.fillText('Base Capital', W + 6, Y(base) + 4);
  });
  return <canvas ref={ref} className="cv" style={{ height: 200 }} aria-label="Equity curve" />;
}

function Donut({ parts }) {
  const ref = useRef();
  const total = parts.reduce((a, p) => a + Math.max(0, p.v), 0) || 1;
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const s = 200, dpr = devicePixelRatio || 1;
    cv.width = s * dpr;
    cv.height = s * dpr;
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    let a = -Math.PI / 2;
    parts.forEach((p) => {
      const d = (Math.max(0, p.v) / total) * Math.PI * 2;
      g.beginPath();
      g.arc(s / 2, s / 2, 90, a, a + d);
      g.arc(s / 2, s / 2, 58, a + d, a, true);
      g.closePath();
      g.fillStyle = p.c;
      g.fill();
      a += d;
    });
  });
  return (
    <div className="row wrap" style={{ gap: 24, alignItems: 'center' }}>
      <canvas ref={ref} style={{ width: 200, height: 200 }} role="img" aria-label="Asset Allocation Chart" />
      <div className="legendcol grow">
        {parts.map((p) => (
          <div key={p.n} className="row between" style={{ padding: '4px 0' }}>
            <span className="row g6">
              <i className="swatch" style={{ background: p.c, width: 10, height: 10, borderRadius: 2 }} />
              {p.n}
            </span>
            <span className="mono">
              ₹{inr(p.v)} ({((Math.max(0, p.v) / total) * 100).toFixed(1)}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Portfolio() {
  useLive();
  const S = getS();
  const [tab, setTab] = useState('positions');
  const [confirmSquare, setConfirmSquare] = useState(false);

  const e = equity();
  const day = dayPnl();
  const hv = holdMV();
  const hc = holdCost();
  const un = unreal();
  const mv = mfValue();
  const mi = mfInvested();

  const numPositions = Object.keys(S.positions).length;
  const numHoldings = Object.keys(S.holdings).length;

  const pts = S.eq.length > 2 ? S.eq.map((x) => x.v) : [S.start, e];
  const parts = [
    { n: 'Available Cash', v: Math.max(0, S.cash - blocked()), c: '#4FA3FF' },
    { n: 'Equity & ETFs', v: Math.max(0, hv), c: '#6B5BF5' },
    { n: 'Mutual Funds', v: Math.max(0, mv), c: '#22C55E' },
    { n: 'Margin Blocked', v: Math.max(0, blocked()), c: '#F59E0B' },
  ];

  const handleSquareAll = () => {
    Object.keys(S.positions).forEach((k) => squareOff(k));
    notify('All open positions have been squared off.', 'ok');
    setConfirmSquare(false);
  };

  return (
    <div className="page">
      <div className="row between wrapr">
        <div>
          <h1>Portfolio, Positions & Asset Allocation</h1>
          <div className="mut sm">Comprehensive overview of virtual equity, open intraday positions, delivery holdings, and margin utilization.</div>
        </div>
        <div className="row g8">
          {numPositions > 0 && !confirmSquare && (
            <button className="btn sell sm" onClick={() => setConfirmSquare(true)}>
              Square Off All ({numPositions})
            </button>
          )}
          {confirmSquare && (
            <div className="row g6">
              <span className="err sm">Close all {numPositions} positions?</span>
              <button className="btn sell sm" onClick={handleSquareAll}>Yes, Square Off</button>
              <button className="btn sm" onClick={() => setConfirmSquare(false)}>Cancel</button>
            </div>
          )}
          <span className="tag buy">Paper Trading Active</span>
        </div>
      </div>

      <div className="grid g4" style={{ marginTop: 12 }}>
        <Card>
          <Stat label="Total Net Worth" value={`₹${inr(e)}`} />
        </Card>
        <Card>
          <Stat label="Today's Total P&L" value={sg(day)} cls={cl(day)} />
        </Card>
        <Card>
          <Stat
            label="Overall Cumulative P&L"
            value={`${sg(e - S.start)} (${pc(((e - S.start) / S.start) * 100)})`}
            cls={cl(e - S.start)}
          />
        </Card>
        <Card>
          <Stat label="Realized P&L" value={sg(S.realized)} cls={cl(S.realized)} />
        </Card>

        <Card>
          <Stat label="Available Cash Margin" value={`₹${inr(available())}`} />
        </Card>
        <Card>
          <Stat label="Margin Utilized" value={`₹${inr(blocked())}`} />
        </Card>
        <Card>
          <Stat
            label="Holdings Market Value"
            value={`₹${inr(hv)} (${sg(hv - hc)})`}
            cls={cl(hv - hc)}
          />
        </Card>
        <Card>
          <Stat
            label="Mutual Funds Portfolio"
            value={`₹${inr(mv)} (${sg(mv - mi)})`}
            cls={cl(mv - mi)}
          />
        </Card>
      </div>

      <div className="grid g2" style={{ marginTop: 14 }}>
        <Card title="Account Equity Curve">
          <Curve pts={pts} base={S.start} />
        </Card>
        <Card title="Asset Allocation Breakdown">
          <Donut parts={parts} />
        </Card>
      </div>

      <div className="row between wrapr" style={{ marginTop: 14 }}>
        <Pills
          label="Portfolio View"
          value={tab}
          onChange={setTab}
          options={[
            ['positions', `Open Positions (${numPositions})`],
            ['holdings', `Delivery Holdings (${numHoldings})`],
          ]}
        />
      </div>

      <Card flush style={{ marginTop: 10 }}>
        {tab === 'positions' ? <PositionsTable /> : <HoldingsTable />}
      </Card>

      <div className="mut sm" style={{ marginTop: 10 }}>
        Completed executions are archived in <Link to="/orders">Order &amp; Trade Book</Link>, and margin allocations are managed under <Link to="/account">Account &amp; Profile</Link>.
      </div>
    </div>
  );
}
