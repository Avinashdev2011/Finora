import { useState, useEffect, useRef } from 'react';
import {
  useLive, getS, available, placeOrder, notify, toastErr, inst, px, LOT_SIZES
} from '../lib/engine.js';
import { getUserPlanInfo } from '../lib/plans.js';
import { openTicket } from '../lib/ui.js';
import { M, META } from '../lib/market.js';
import { fmt, inr, pc, sg, cl, arrow } from '../lib/util.js';
import { Card, Pills, Field } from '../components/ui.jsx';
import {
  FiLayers, FiTrendingUp, FiTrendingDown, FiShield, FiPlus,
  FiTrash2, FiActivity, FiZap, FiCheck, FiInfo, FiSliders,
  FiCheckSquare, FiSquare, FiPlay
} from 'react-icons/fi';

/* ------------------------------------------------------------------ GREEKS ENGINE */
function calcGreeks(spot, strike, tYears, r = 0.065, vol = 0.16) {
  if (tYears <= 0) tYears = 0.0001;
  const sqrtT = Math.sqrt(tYears);
  const d1 = (Math.log(spot / strike) + (r + (vol * vol) / 2) * tYears) / (vol * sqrtT);
  const d2 = d1 - vol * sqrtT;

  const cdf = (x) => {
    const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
    const sign = x < 0 ? -1 : 1;
    const absX = Math.abs(x) / Math.sqrt(2);
    const t = 1.0 / (1.0 + p * absX);
    const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX);
    return 0.5 * (1.0 + sign * y);
  };
  const pdf = (x) => Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);

  const deltaCE = cdf(d1);
  const deltaPE = deltaCE - 1;
  const gamma = pdf(d1) / (spot * vol * sqrtT);
  const vega = (spot * sqrtT * pdf(d1)) / 100;
  const thetaCE = (-(spot * pdf(d1) * vol) / (2 * sqrtT) - r * strike * Math.exp(-r * tYears) * cdf(d2)) / 365;
  const thetaPE = (-(spot * pdf(d1) * vol) / (2 * sqrtT) + r * strike * Math.exp(-r * tYears) * cdf(-d2)) / 365;

  return { deltaCE, deltaPE, gamma, vega, thetaCE, thetaPE };
}

/* ------------------------------------------------------------------ PAYOFF CHART */
function PayoffCanvas({ legs, spot, lotSize }) {
  const cvRef = useRef();

  useEffect(() => {
    const cv = cvRef.current;
    if (!cv || !legs.length) return;
    const w = cv.clientWidth, h = 260, dpr = devicePixelRatio || 1;
    cv.width = w * dpr; cv.height = h * dpr;
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    const css = getComputedStyle(document.documentElement);
    const up = css.getPropertyValue('--up').trim() || '#10B981';
    const dn = css.getPropertyValue('--dn').trim() || '#F43F5E';
    const line = css.getPropertyValue('--line').trim() || '#1D2638';
    const mut = css.getPropertyValue('--mut').trim() || '#7C8BA1';
    const acc = css.getPropertyValue('--acc-t').trim() || '#38BDF8';

    const minPx = spot * 0.92, maxPx = spot * 1.08;
    const steps = 80;
    const curve = [];

    let minPnl = Infinity, maxPnl = -Infinity;

    for (let i = 0; i <= steps; i++) {
      const pAtExp = minPx + (i / steps) * (maxPx - minPx);
      let totalPnl = 0;
      legs.forEach((leg) => {
        const isCE = leg.type === 'CE', isBuy = leg.action === 'BUY';
        const intrinsic = isCE ? Math.max(0, pAtExp - leg.strike) : Math.max(0, leg.strike - pAtExp);
        const pnlPerShare = isBuy ? (intrinsic - leg.premium) : (leg.premium - intrinsic);
        totalPnl += pnlPerShare * leg.qty * lotSize;
      });
      minPnl = Math.min(minPnl, totalPnl);
      maxPnl = Math.max(maxPnl, totalPnl);
      curve.push({ px: pAtExp, pnl: totalPnl });
    }

    const padTop = 20, padBtm = 30, padL = 10, padR = 64;
    const plotW = w - padL - padR, plotH = h - padTop - padBtm;
    const bound = Math.max(Math.abs(minPnl), Math.abs(maxPnl), 1000) * 1.15;

    const X = (px) => padL + ((px - minPx) / (maxPx - minPx)) * plotW;
    const Y = (pnl) => padTop + (plotH / 2) - (pnl / bound) * (plotH / 2);

    // Zero PnL line
    const zeroY = Y(0);
    g.strokeStyle = line; g.lineWidth = 1;
    g.beginPath(); g.moveTo(padL, zeroY); g.lineTo(w - padR, zeroY); g.stroke();

    // Spot Price vertical line
    const spotX = X(spot);
    g.setLineDash([4, 4]); g.strokeStyle = acc;
    g.beginPath(); g.moveTo(spotX, padTop); g.lineTo(spotX, h - padBtm); g.stroke();
    g.setLineDash([]);
    g.fillStyle = acc; g.font = '10.5px "JetBrains Mono",monospace';
    g.fillText(`Spot ₹${fmt(spot)}`, spotX + 4, padTop + 14);

    // Plot Payoff Curve
    g.lineWidth = 2.5;
    for (let i = 1; i < curve.length; i++) {
      const prev = curve[i - 1], curr = curve[i];
      g.beginPath();
      g.moveTo(X(prev.px), Y(prev.pnl));
      g.lineTo(X(curr.px), Y(curr.pnl));
      g.strokeStyle = curr.pnl >= 0 ? up : dn;
      g.stroke();
    }

    // Y Axis Labels
    g.fillStyle = mut; g.font = '10px "JetBrains Mono",monospace'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(`+₹${fmt(bound * 0.75, 0)}`, w - padR + 6, Y(bound * 0.75));
    g.fillText('₹0', w - padR + 6, zeroY);
    g.fillText(`-₹${fmt(bound * 0.75, 0)}`, w - padR + 6, Y(-bound * 0.75));

    // X Axis Min/Max
    g.textBaseline = 'top'; g.textAlign = 'center';
    g.fillText(`₹${fmt(minPx, 0)} (-8%)`, padL + 40, h - padBtm + 8);
    g.fillText(`₹${fmt(maxPx, 0)} (+8%)`, w - padR - 40, h - padBtm + 8);
  }, [legs, spot, lotSize]);

  return <canvas ref={cvRef} style={{ width: '100%', height: 260, display: 'block' }} />;
}

/* ------------------------------------------------------------------ MAIN COMPONENT */
export default function Options() {
  useLive();
  const S = getS();

  const [underlying, setUnderlying] = useState('NIFTY');
  const [tab, setTab] = useState('chain'); // 'chain', 'builder', 'futures'
  const [chainMode, setchainMode] = useState('standard'); // 'standard', 'scalp', 'basket'
  const [chainMatrix, setChainMatrix] = useState('price'); // 'price', 'greeks', 'all'
  const [expiry, setExpiry] = useState('28-Nov-2026');
  const [scalpLots, setScalpLots] = useState(1);

  // Specifications
  const specs = {
    NIFTY: { lot: 25, step: 50, spot: M['NIFTY']?.ltp || 24500, futPrem: 38 },
    BANKNIFTY: { lot: 15, step: 100, spot: M['BANKNIFTY']?.ltp || 52200, futPrem: 75 },
    SENSEX: { lot: 10, step: 100, spot: M['SENSEX']?.ltp || 80400, futPrem: 110 },
    FINNIFTY: { lot: 25, step: 50, spot: M['FINNIFTY']?.ltp || 23800, futPrem: 35 },
    RELIANCE: { lot: 250, step: 20, spot: M['RELIANCE']?.ltp || 1410, futPrem: 3.5 },
  };

  const currentSpec = specs[underlying] || specs.NIFTY;
  const spot = currentSpec.spot;
  const lotSize = currentSpec.lot;
  const step = currentSpec.step;
  const atmStrike = Math.round(spot / step) * step;

  // Generate Option Chain Strikes (-7 to +7 strikes)
  const strikes = [];
  let maxCallOi = 1, maxPutOi = 1;
  let totalCallOi = 0, totalPutOi = 0;

  for (let s = atmStrike - 7 * step; s <= atmStrike + 7 * step; s += step) {
    const diff = spot - s;
    const timeYears = 5 / 365;
    const greeks = calcGreeks(spot, s, timeYears);

    const callPrem = Math.max(1, (diff > 0 ? diff : 0) + 140 * Math.exp(-Math.abs(diff) / 320));
    const putPrem = Math.max(1, (diff < 0 ? -diff : 0) + 140 * Math.exp(-Math.abs(diff) / 320));
    const callOi = Math.round(50000 + Math.abs(Math.sin(s)) * 40000);
    const putOi = Math.round(50000 + Math.abs(Math.cos(s)) * 40000);

    maxCallOi = Math.max(maxCallOi, callOi);
    maxPutOi = Math.max(maxPutOi, putOi);
    totalCallOi += callOi;
    totalPutOi += putOi;

    strikes.push({
      strike: s,
      isAtm: s === atmStrike,
      isItmCE: s < spot,
      isItmPE: s > spot,
      call: {
        ltp: callPrem, chg: (Math.sin(s) * 6).toFixed(2),
        oi: callOi, oiChg: Math.round((Math.sin(s) * 4000)),
        iv: 14.8, delta: greeks.deltaCE, theta: greeks.thetaCE, gamma: greeks.gamma, vega: greeks.vega,
        bid: Math.max(0.5, callPrem - 0.25), ask: callPrem + 0.25,
      },
      put: {
        ltp: putPrem, chg: (Math.cos(s) * 6).toFixed(2),
        oi: putOi, oiChg: Math.round((Math.cos(s) * 4000)),
        iv: 15.2, delta: greeks.deltaPE, theta: greeks.thetaPE, gamma: greeks.gamma, vega: greeks.vega,
        bid: Math.max(0.5, putPrem - 0.25), ask: putPrem + 0.25,
      },
    });
  }

  // PCR (Put-Call Ratio) Calculation
  const pcr = totalCallOi > 0 ? (totalPutOi / totalCallOi).toFixed(2) : '1.00';
  const pcrSentiment = pcr > 1.15 ? 'Bullish' : pcr < 0.85 ? 'Bearish' : 'Neutral';
  const maxPainStrike = atmStrike; // Maximum Pain strike typically centers near ATM

  // Strategy Builder State
  const [strategyType, setStrategyType] = useState('bull_call');
  const [legs, setLegs] = useState([
    { id: 1, action: 'BUY', strike: atmStrike, type: 'CE', premium: Math.round(140), qty: 1 },
    { id: 2, action: 'SELL', strike: atmStrike + step * 2, type: 'CE', premium: Math.round(65), qty: 1 },
  ]);

  const applyPresetStrategy = (type) => {
    setStrategyType(type);
    if (type === 'bull_call') {
      setLegs([
        { id: 1, action: 'BUY', strike: atmStrike, type: 'CE', premium: 140, qty: 1 },
        { id: 2, action: 'SELL', strike: atmStrike + step * 2, type: 'CE', premium: 65, qty: 1 },
      ]);
    } else if (type === 'bear_put') {
      setLegs([
        { id: 1, action: 'BUY', strike: atmStrike, type: 'PE', premium: 140, qty: 1 },
        { id: 2, action: 'SELL', strike: atmStrike - step * 2, type: 'PE', premium: 65, qty: 1 },
      ]);
    } else if (type === 'straddle') {
      setLegs([
        { id: 1, action: 'BUY', strike: atmStrike, type: 'CE', premium: 140, qty: 1 },
        { id: 2, action: 'BUY', strike: atmStrike, type: 'PE', premium: 140, qty: 1 },
      ]);
    } else if (type === 'iron_condor') {
      setLegs([
        { id: 1, action: 'SELL', strike: atmStrike + step, type: 'CE', premium: 85, qty: 1 },
        { id: 2, action: 'BUY', strike: atmStrike + step * 3, type: 'CE', premium: 40, qty: 1 },
        { id: 3, action: 'SELL', strike: atmStrike - step, type: 'PE', premium: 85, qty: 1 },
        { id: 4, action: 'BUY', strike: atmStrike - step * 3, type: 'PE', premium: 40, qty: 1 },
      ]);
    } else if (type === 'strangle') {
      setLegs([
        { id: 1, action: 'BUY', strike: atmStrike + step * 2, type: 'CE', premium: 65, qty: 1 },
        { id: 2, action: 'BUY', strike: atmStrike - step * 2, type: 'PE', premium: 65, qty: 1 },
      ]);
    }
  };

  const toggleBasketLeg = (strike, type, action = 'BUY', premium = 100) => {
    const existing = legs.find((l) => l.strike === strike && l.type === type);
    if (existing) {
      setLegs(legs.filter((l) => !(l.strike === strike && l.type === type)));
    } else {
      setLegs([...legs, { id: Date.now() + Math.random(), action, strike, type, premium: Math.round(premium), qty: 1 }]);
    }
  };

  const handleExecuteStrategy = () => {
    legs.forEach((leg) => {
      placeOrder({
        iid: `${underlying} ${leg.strike} ${leg.type}`,
        side: leg.action,
        qty: leg.qty * lotSize,
        product: 'NRML',
        type: 'MARKET',
        src: 'STRATEGY_BUILDER',
      });
    });
    notify(`Multi-leg strategy (${strategyType.replace('_', ' ')}) executed! ${legs.length} legs placed.`, 'ok');
  };

  // Instant Scalp Execution
  const handleFastScalp = (strike, type) => {
    const sym = `${underlying} ${strike} ${type}`;
    const row = strikes.find((r) => r.strike === strike);
    const price = type === 'CE' ? row?.call.ltp : row?.put.ltp;
    const r = placeOrder({
      iid: sym,
      side: 'BUY',
      qty: scalpLots * lotSize,
      product: 'INTRADAY',
      type: 'MARKET',
      src: 'FAST_SCALPER',
    });
    if (r.ok) notify(`Instant Scalp: Bought ${scalpLots}L (${scalpLots * lotSize}) of ${sym} @ ₹${fmt(price)}`, 'ok');
    else toastErr(r.msg || 'Scalp order rejected');
  };

  const netDebitCredit = legs.reduce((acc, l) => acc + (l.action === 'BUY' ? -l.premium : l.premium) * l.qty * lotSize, 0);

  return (
    <div className="page">
      {/* Top Header */}
      <div className="row between wrap" style={{ gap: 12 }}>
        <div>
          <h1>Derivatives, Option Chain & Strategy Hub</h1>
          <div className="mut sm">Advanced 3-Mode Option Chain, Black-Scholes Greeks, 1-tap Scalp entries, and Multi-leg Payoff Strategy Architect.</div>
        </div>
        <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
          <div className="seg sm">
            {['NIFTY', 'BANKNIFTY', 'SENSEX', 'FINNIFTY', 'RELIANCE'].map((u) => (
              <button key={u} aria-pressed={underlying === u} onClick={() => setUnderlying(u)}>{u}</button>
            ))}
          </div>
          <span className="mono bold" style={{ fontSize: 16 }}>Spot: ₹{fmt(spot)}</span>
        </div>
      </div>

      {/* Pro PCR & Sentiment Banner */}
      <div className="pcr-banner">
        <div className="pcr-pill">
          <span className="pcr-pill-label">Put-Call Ratio (PCR)</span>
          <span className={'pcr-pill-val ' + (pcr > 1 ? 'up' : 'dn')}>{pcr} ({pcrSentiment})</span>
        </div>
        <div className="pcr-pill">
          <span className="pcr-pill-label">Max Pain Strike</span>
          <span className="pcr-pill-val">₹{fmt(maxPainStrike)}</span>
        </div>
        <div className="pcr-pill">
          <span className="pcr-pill-label">ATM Implied Volatility (IV)</span>
          <span className="pcr-pill-val">15.0%</span>
        </div>
        <div className="pcr-pill">
          <span className="pcr-pill-label">Expiry Date</span>
          <select className="mini" value={expiry} onChange={(e) => setExpiry(e.target.value)}>
            <option value="28-Nov-2026">28-Nov-2026 (Near Week)</option>
            <option value="05-Dec-2026">05-Dec-2026 (Next Week)</option>
            <option value="26-Dec-2026">26-Dec-2026 (Monthly)</option>
          </select>
        </div>
        <div className="pcr-pill" style={{ marginLeft: 'auto' }}>
          <span className="pcr-pill-label">Contract Lot Size</span>
          <span className="pcr-pill-val">{lotSize} Units</span>
        </div>
      </div>

      {/* Navigation and Pro 3-Mode Switcher */}
      <div className="row wrap between" style={{ marginTop: 12, marginBottom: 8, gap: 8 }}>
        <div className="option-mode-tabs">
          <button
            className={'option-mode-btn ' + (chainMode === 'standard' ? 'active' : '')}
            onClick={() => { setchainMode('standard'); setTab('chain'); }}
          >
            <FiLayers /> Standard Mode
          </button>
          <button
            className={'option-mode-btn ' + (chainMode === 'scalp' ? 'active' : '')}
            onClick={() => { setchainMode('scalp'); setTab('chain'); }}
          >
            <FiZap /> Instant Scalp Mode
          </button>
          <button
            className={'option-mode-btn ' + (chainMode === 'basket' ? 'active' : '')}
            onClick={() => { setchainMode('basket'); setTab('chain'); }}
          >
            <FiActivity /> Basket Strategy Mode
          </button>
        </div>

        <div className="seg sm">
          <button aria-pressed={tab === 'futures'} onClick={() => setTab('futures')}><FiTrendingUp /> Futures Desk</button>
        </div>
      </div>

      {/* 1. Pro STANDARD & INSTANT SCALP OPTION CHAIN */}
      {tab === 'chain' && (
        <Card flush>
          <div className="row wrap between pad" style={{ borderBottom: '1px solid var(--line)', gap: 8 }}>
            {chainMode === 'standard' ? (
              <div className="seg sm">
                <button aria-pressed={chainMatrix === 'price'} onClick={() => setChainMatrix('price')}>LTP & OI</button>
                <button
                  aria-pressed={chainMatrix === 'greeks'}
                  onClick={() => {
                    const { limits } = getUserPlanInfo(null, getS());
                    if (!limits.optionGreeks) {
                      notify('Option Greeks require Pro Trader or Quant Desk plan. Upgrade in Account.', 'info');
                      return;
                    }
                    setChainMatrix('greeks');
                  }}
                >
                  Option Greeks
                </button>
                <button
                  aria-pressed={chainMatrix === 'all'}
                  onClick={() => {
                    const { limits } = getUserPlanInfo(null, getS());
                    if (!limits.optionGreeks) {
                      notify('Full Matrix (with Greeks) requires Pro Trader or Quant Desk plan. Upgrade in Account.', 'info');
                      return;
                    }
                    setChainMatrix('all');
                  }}
                >
                  Full Matrix
                </button>
              </div>
            ) : chainMode === 'scalp' ? (
              <div className="row wrap" style={{ gap: 8 }}>
                <span className="sm bold"><FiZap /> 1-Tap Scalp Lots:</span>
                {[1, 2, 5, 10, 20].map((l) => (
                  <button
                    key={l}
                    className={'btn sm ' + (scalpLots === l ? 'pri' : '')}
                    style={{ padding: '2px 8px', fontSize: 11 }}
                    onClick={() => setScalpLots(l)}
                  >
                    {l}L ({l * lotSize})
                  </button>
                ))}
              </div>
            ) : (
              <div className="row wrap" style={{ gap: 6 }}>
                <span className="sm bold"><FiActivity /> Pre-built Templates:</span>
                {[
                  ['bull_call', 'Bull Call'],
                  ['bear_put', 'Bear Put'],
                  ['straddle', 'Straddle'],
                  ['iron_condor', 'Iron Condor'],
                  ['strangle', 'Strangle'],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    className={'btn sm ' + (strategyType === id ? 'pri' : '')}
                    onClick={() => applyPresetStrategy(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            <div className="row sm mut">
              <span className="tag buy">Calls (CE) Left</span>
              <span className="tag sell">Puts (PE) Right</span>
              <span>Yellow = ATM</span>
            </div>
          </div>

          <div className="scroll">
            <table className="tbl option-chain-table">
              <thead>
                <tr>
                  <th
                    colSpan={chainMode === 'scalp' ? 2 : chainMode === 'basket' ? 3 : chainMatrix === 'all' ? 7 : chainMatrix === 'greeks' ? 5 : 4}
                    style={{ textAlign: 'center', background: 'var(--s2)', borderRight: '1px solid var(--line)' }}
                  >
                    CALL OPTIONS (CE)
                  </th>
                  <th style={{ textAlign: 'center', background: 'var(--s3)', minWidth: 90 }}>STRIKE</th>
                  <th
                    colSpan={chainMode === 'scalp' ? 2 : chainMode === 'basket' ? 3 : chainMatrix === 'all' ? 7 : chainMatrix === 'greeks' ? 5 : 4}
                    style={{ textAlign: 'center', background: 'var(--s2)', borderLeft: '1px solid var(--line)' }}
                  >
                    PUT OPTIONS (PE)
                  </th>
                </tr>
                <tr>
                  {/* Call Headers */}
                  {chainMode === 'basket' && <th>Select Leg</th>}
                  {chainMode === 'standard' && (chainMatrix === 'price' || chainMatrix === 'all') && <th className="l">OI</th>}
                  {chainMode === 'standard' && (chainMatrix === 'price' || chainMatrix === 'all') && <th>Chg OI</th>}
                  {chainMode === 'standard' && (chainMatrix === 'greeks' || chainMatrix === 'all') && <th>IV%</th>}
                  {chainMode === 'standard' && (chainMatrix === 'greeks' || chainMatrix === 'all') && <th>Delta</th>}
                  {chainMode === 'standard' && (chainMatrix === 'greeks' || chainMatrix === 'all') && <th>Theta</th>}
                  {chainMode === 'standard' && <th>Bid / Ask</th>}
                  <th style={{ borderRight: '1px solid var(--line)' }}>
                    {chainMode === 'scalp' ? '1-Tap Fast Buy Call' : 'Call LTP'}
                  </th>

                  {/* Strike Header */}
                  <th style={{ textAlign: 'center' }}>Strike Price</th>

                  {/* Put Headers */}
                  <th style={{ borderLeft: '1px solid var(--line)' }}>
                    {chainMode === 'scalp' ? '1-Tap Fast Buy Put' : 'Put LTP'}
                  </th>
                  {chainMode === 'standard' && <th>Bid / Ask</th>}
                  {chainMode === 'standard' && (chainMatrix === 'greeks' || chainMatrix === 'all') && <th>Delta</th>}
                  {chainMode === 'standard' && (chainMatrix === 'greeks' || chainMatrix === 'all') && <th>Theta</th>}
                  {chainMode === 'standard' && (chainMatrix === 'greeks' || chainMatrix === 'all') && <th>IV%</th>}
                  {chainMode === 'standard' && (chainMatrix === 'price' || chainMatrix === 'all') && <th>Chg OI</th>}
                  {chainMode === 'standard' && (chainMatrix === 'price' || chainMatrix === 'all') && <th>OI</th>}
                  {chainMode === 'basket' && <th>Select Leg</th>}
                </tr>
              </thead>
              <tbody>
                {strikes.map((row) => {
                  const isCallLeg = legs.some((l) => l.strike === row.strike && l.type === 'CE');
                  const isPutLeg = legs.some((l) => l.strike === row.strike && l.type === 'PE');

                  return (
                    <tr key={row.strike} className={row.isAtm ? 'atm-row' : ''}>
                      {/* Basket Mode Checkbox Call */}
                      {chainMode === 'basket' && (
                        <td style={{ textAlign: 'center' }}>
                          <button
                            className={'btn sm ' + (isCallLeg ? 'pri' : '')}
                            style={{ padding: '2px 6px', fontSize: 11 }}
                            onClick={() => toggleBasketLeg(row.strike, 'CE', 'BUY', row.call.ltp)}
                          >
                            {isCallLeg ? <FiCheckSquare /> : <FiSquare />} +CE
                          </button>
                        </td>
                      )}

                      {/* Standard Columns Call */}
                      {chainMode === 'standard' && (chainMatrix === 'price' || chainMatrix === 'all') && (
                        <td className={'l mono sm ' + (row.isItmCE ? 'itm-cell' : '')}>
                          <div style={{ position: 'relative' }}>
                            <span style={{ position: 'relative', zIndex: 1 }}>{fmt(row.call.oi, 0)}</span>
                            <div style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: `${(row.call.oi / maxCallOi) * 100}%`, background: 'var(--up)', opacity: 0.15 }} />
                          </div>
                        </td>
                      )}
                      {chainMode === 'standard' && (chainMatrix === 'price' || chainMatrix === 'all') && (
                        <td className={'mono sm ' + (row.isItmCE ? 'itm-cell' : '') + ' ' + cl(row.call.oiChg)}>
                          {sg(row.call.oiChg)}
                        </td>
                      )}
                      {chainMode === 'standard' && (chainMatrix === 'greeks' || chainMatrix === 'all') && <td className={'mono sm ' + (row.isItmCE ? 'itm-cell' : '')}>{row.call.iv}%</td>}
                      {chainMode === 'standard' && (chainMatrix === 'greeks' || chainMatrix === 'all') && <td className={'mono sm ' + (row.isItmCE ? 'itm-cell' : '')}>{row.call.delta.toFixed(2)}</td>}
                      {chainMode === 'standard' && (chainMatrix === 'greeks' || chainMatrix === 'all') && <td className={'mono sm ' + (row.isItmCE ? 'itm-cell' : '')}>{row.call.theta.toFixed(1)}</td>}
                      {chainMode === 'standard' && <td className={'mono sm ' + (row.isItmCE ? 'itm-cell' : '')}>{fmt(row.call.bid)} / {fmt(row.call.ask)}</td>}

                      {/* Call Action / LTP */}
                      <td className={'mono ' + (row.isItmCE ? 'itm-cell' : '')} style={{ borderRight: '1px solid var(--line)' }}>
                        {chainMode === 'scalp' ? (
                          <div className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
                            <button
                              className="fast-scalp-btn buy"
                              onClick={() => handleFastScalp(row.strike, 'CE')}
                              title={`Instant buy ${scalpLots} lots CE`}
                            >
                              BUY CE ₹{fmt(row.call.ltp)}
                            </button>
                          </div>
                        ) : (
                          <div className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
                            <button className="btn sm buy" onClick={() => openTicket(`${underlying} ${row.strike} CE`, 'BUY', { price: row.call.ltp })}>
                              B ₹{fmt(row.call.ltp)}
                            </button>
                            <button className="btn sm sell" onClick={() => openTicket(`${underlying} ${row.strike} CE`, 'SELL', { price: row.call.ltp })}>
                              S
                            </button>
                          </div>
                        )}
                      </td>

                      {/* Strike Column */}
                      <td style={{
                        textAlign: 'center',
                        fontWeight: row.isAtm ? 700 : 600,
                        background: row.isAtm ? 'var(--acc)' : 'var(--s3)',
                        color: row.isAtm ? '#fff' : 'inherit',
                      }}>
                        {row.strike} {row.isAtm ? <span style={{ fontSize: 9, display: 'block' }}>ATM</span> : ''}
                      </td>

                      {/* Put Action / LTP */}
                      <td className={'mono ' + (row.isItmPE ? 'itm-cell' : '')} style={{ borderLeft: '1px solid var(--line)' }}>
                        {chainMode === 'scalp' ? (
                          <div className="row" style={{ gap: 4, justifyContent: 'flex-start' }}>
                            <button
                              className="fast-scalp-btn sell"
                              onClick={() => handleFastScalp(row.strike, 'PE')}
                              title={`Instant buy ${scalpLots} lots PE`}
                            >
                              BUY PE ₹{fmt(row.put.ltp)}
                            </button>
                          </div>
                        ) : (
                          <div className="row" style={{ gap: 4, justifyContent: 'flex-start' }}>
                            <button className="btn sm buy" onClick={() => openTicket(`${underlying} ${row.strike} PE`, 'BUY', { price: row.put.ltp })}>
                              B ₹{fmt(row.put.ltp)}
                            </button>
                            <button className="btn sm sell" onClick={() => openTicket(`${underlying} ${row.strike} PE`, 'SELL', { price: row.put.ltp })}>
                              S
                            </button>
                          </div>
                        )}
                      </td>

                      {/* Standard Columns Put */}
                      {chainMode === 'standard' && <td className={'mono sm ' + (row.isItmPE ? 'itm-cell' : '')}>{fmt(row.put.bid)} / {fmt(row.put.ask)}</td>}
                      {chainMode === 'standard' && (chainMatrix === 'greeks' || chainMatrix === 'all') && <td className={'mono sm ' + (row.isItmPE ? 'itm-cell' : '')}>{row.put.delta.toFixed(2)}</td>}
                      {chainMode === 'standard' && (chainMatrix === 'greeks' || chainMatrix === 'all') && <td className={'mono sm ' + (row.isItmPE ? 'itm-cell' : '')}>{row.put.theta.toFixed(1)}</td>}
                      {chainMode === 'standard' && (chainMatrix === 'greeks' || chainMatrix === 'all') && <td className={'mono sm ' + (row.isItmPE ? 'itm-cell' : '')}>{row.put.iv}%</td>}
                      {chainMode === 'standard' && (chainMatrix === 'price' || chainMatrix === 'all') && (
                        <td className={'mono sm ' + (row.isItmPE ? 'itm-cell' : '') + ' ' + cl(row.put.oiChg)}>
                          {sg(row.put.oiChg)}
                        </td>
                      )}
                      {chainMode === 'standard' && (chainMatrix === 'price' || chainMatrix === 'all') && (
                        <td className={'mono sm ' + (row.isItmPE ? 'itm-cell' : '')}>
                          <div style={{ position: 'relative' }}>
                            <span style={{ position: 'relative', zIndex: 1 }}>{fmt(row.put.oi, 0)}</span>
                            <div style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: `${(row.put.oi / maxPutOi) * 100}%`, background: 'var(--dn)', opacity: 0.15 }} />
                          </div>
                        </td>
                      )}

                      {/* Basket Mode Checkbox Put */}
                      {chainMode === 'basket' && (
                        <td style={{ textAlign: 'center' }}>
                          <button
                            className={'btn sm ' + (isPutLeg ? 'pri' : '')}
                            style={{ padding: '2px 6px', fontSize: 11 }}
                            onClick={() => toggleBasketLeg(row.strike, 'PE', 'BUY', row.put.ltp)}
                          >
                            {isPutLeg ? <FiCheckSquare /> : <FiSquare />} +PE
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* If Basket Strategy Mode is active, show Payoff diagram and Strategy Summary right below! */}
          {chainMode === 'basket' && (
            <div style={{ padding: 16, borderTop: '1px solid var(--line)', background: 'var(--s1)' }}>
              <div className="grid g2c">
                <Card title={`Active Strategy Legs (${legs.length})`}>
                  <table className="tbl" style={{ marginBottom: 12 }}>
                    <thead>
                      <tr>
                        <th className="l">Leg</th>
                        <th>Action</th>
                        <th>Strike</th>
                        <th>Type</th>
                        <th>Premium</th>
                        <th>Lots</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {legs.map((leg, idx) => (
                        <tr key={leg.id}>
                          <td className="l"><b>Leg {idx + 1}</b></td>
                          <td>
                            <button
                              className={'tag sm ' + (leg.action === 'BUY' ? 'buy' : 'sell')}
                              style={{ cursor: 'pointer', border: 'none' }}
                              onClick={() => {
                                const next = legs.map((l) => l.id === leg.id ? { ...l, action: l.action === 'BUY' ? 'SELL' : 'BUY' } : l);
                                setLegs(next);
                              }}
                            >
                              {leg.action} (Toggle)
                            </button>
                          </td>
                          <td className="mono">₹{leg.strike}</td>
                          <td><b>{leg.type}</b></td>
                          <td className="mono">₹{leg.premium}</td>
                          <td className="mono">{leg.qty} ({leg.qty * lotSize})</td>
                          <td>
                            {legs.length > 1 && (
                              <button
                                className="iconbtn sm"
                                onClick={() => setLegs(legs.filter((l) => l.id !== leg.id))}
                              >
                                <FiTrash2 />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <div className="kv2" style={{ marginBottom: 12 }}>
                    <div>
                      <small>Net Premium</small>
                      <b className={'mono ' + (netDebitCredit >= 0 ? 'up' : 'dn')}>
                        {netDebitCredit >= 0 ? `Credit +₹${fmt(netDebitCredit)}` : `Debit -₹${fmt(Math.abs(netDebitCredit))}`}
                      </b>
                    </div>
                    <div>
                      <small>Margin Requirement</small>
                      <b className="mono">₹{inr(lotSize * 95)}</b>
                    </div>
                    <div>
                      <small>Breakeven</small>
                      <b className="mono">₹{(spot + 45).toFixed(1)}</b>
                    </div>
                    <div>
                      <small>Max Risk</small>
                      <b className="mono dn">Defined Capped</b>
                    </div>
                  </div>

                  <button
                    className="btn big pri"
                    style={{ width: '100%' }}
                    onClick={handleExecuteStrategy}
                  >
                    <FiZap /> Execute All {legs.length} Strategy Legs (Paper Basket)
                  </button>
                </Card>

                <Card title="Interactive Expiry Payoff Curve">
                  <PayoffCanvas legs={legs} spot={spot} lotSize={lotSize} />
                  <div className="row between sm mut" style={{ marginTop: 8 }}>
                    <span>Green = Profit Zone at Expiry</span>
                    <span>Red = Loss Zone</span>
                    <span>Dashed = Current Spot</span>
                  </div>
                </Card>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* 2. FUTURES DESK VIEW */}
      {tab === 'futures' && (
        <div className="grid g2">
          <Card title={`${underlying} Futures Contract Details`}>
            <div className="kv2" style={{ marginBottom: 16 }}>
              <div><small>Underlying Spot</small><b className="mono">₹{fmt(spot)}</b></div>
              <div><small>Futures Near Month</small><b className="mono up">₹{fmt(spot + currentSpec.futPrem)}</b></div>
              <div><small>Basis (Premium)</small><b className="mono up">+{fmt(currentSpec.futPrem)} ({pc((currentSpec.futPrem / spot) * 100)})</b></div>
              <div><small>Contract Lot Size</small><b className="mono">{lotSize} Units</b></div>
              <div><small>Estimated Margin</small><b className="mono">₹{inr(spot * lotSize * 0.12)} (12% SPAN)</b></div>
              <div><small>Contract Value</small><b className="mono">₹{inr(spot * lotSize)}</b></div>
            </div>

            <div className="row" style={{ gap: 10 }}>
              <button
                className="btn big buy grow"
                onClick={() => openTicket(`${underlying} FUT`, 'BUY', { price: spot + currentSpec.futPrem })}
              >
                BUY FUT (1 Lot) @ ₹{fmt(spot + currentSpec.futPrem)}
              </button>

              <button
                className="btn big sell grow"
                onClick={() => openTicket(`${underlying} FUT`, 'SELL', { price: spot + currentSpec.futPrem })}
              >
                SELL FUT (1 Lot) @ ₹{fmt(spot + currentSpec.futPrem)}
              </button>
            </div>
          </Card>

          <Card title="Open Positions in Derivatives">
            {Object.keys(S.positions).filter((k) => k.includes('FUT') || k.includes('CE') || k.includes('PE')).length > 0 ? (
              <div className="scroll">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th className="l">Instrument</th>
                      <th>Qty</th>
                      <th>Avg</th>
                      <th>LTP</th>
                      <th>P&L</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(S.positions)
                      .filter(([k]) => k.includes('FUT') || k.includes('CE') || k.includes('PE'))
                      .map(([k, p]) => (
                        <tr key={k}>
                          <td className="l"><b>{p.id}</b></td>
                          <td className="mono">{p.qty}</td>
                          <td className="mono">₹{fmt(p.avg)}</td>
                          <td className="mono">₹{fmt(M[p.id]?.ltp || p.avg)}</td>
                          <td className={'mono ' + cl((M[p.id]?.ltp || p.avg) - p.avg)}>{sg(((M[p.id]?.ltp || p.avg) - p.avg) * p.qty)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty">No open derivative positions. Use the Option Chain or Futures buttons above to place orders.</div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
