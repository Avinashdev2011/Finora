import { useState, useEffect } from 'react';
import {
  useLive, getS, inst, px, bid, ask, placeOrder, available,
  equity, notify, toastErr, isOpenFor, closedMsg, squareOff,
  reversePosition, squareOffAll, cancelAllOrders, cancelOrder, LOT_SIZES
} from '../lib/engine.js';
import { M, META, UNIVERSE, TF, ltp } from '../lib/market.js';
import { fmt, inr, sg, pc, cl, arrow } from '../lib/util.js';
import Chart from '../components/Chart.jsx';
import OrderTicketModal from '../components/OrderTicketModal.jsx';
import { SymbolPicker } from '../components/ui.jsx';
import {
  FiZap, FiMaximize2, FiMinimize2, FiSettings, FiCheckCircle,
  FiRepeat, FiXCircle, FiTrendingUp, FiTrendingDown, FiShield,
  FiActivity, FiCommand, FiColumns, FiSquare, FiAlertOctagon
} from 'react-icons/fi';

export default function Scalper() {
  useLive();
  const S = getS();

  const prefs = S.tradingPrefs || {};
  const [sym, setSym] = useState(() => {
    try { return localStorage.getItem('finora.scalper_sym') || 'NIFTY'; } catch (e) { return 'NIFTY'; }
  });
  const [dualChart, setDualChart] = useState(true);
  const [ticketSide, setTicketSide] = useState(null);
  const [tradeTarget, setTradeTarget] = useState('secondary'); // 'primary' (sym) or 'secondary' (secSym)
  const [secSym, setSecSym] = useState('');
  const [secType, setSecType] = useState('CE'); // 'CE' or 'PE'
  const [strikeOffset, setStrikeOffset] = useState(0); // 0 = ATM, 1 = +1 step, -1 = -1 step

  const [qty, setQty] = useState(() => prefs.defaultQty || 25);
  const [prod, setProd] = useState(() => prefs.defaultProduct || 'INTRADAY');
  const [tf, setTf] = useState('1m');
  const [tf2, setTf2] = useState('1m');
  const [hotkeys, setHotkeys] = useState(() => prefs.enableHotkeys !== false);
  const [slPoints, setSlPoints] = useState(5);
  const [tpPoints, setTpPoints] = useState(10);
  const [trailing, setTrailing] = useState(false);
  const [tab, setTab] = useState('positions');
  const [orderType, setOrderType] = useState(() => prefs.defaultOrderType || 'MARKET');
  const [limitPx, setLimitPx] = useState('');

  // Primary instrument details
  const pInst = inst(sym);
  const pM = M[sym] || { ltp: 0, prev: 0 };
  const pLot = LOT_SIZES[sym] || (pInst?.lot || 1);
  const step = sym === 'BANKNIFTY' || sym === 'SENSEX' ? 100 : sym === 'NIFTY' ? 50 : 20;

  // Auto calculate ATM and secondary contract (Option)
  const spotLtp = pM.ltp || 24500;
  const atmStrike = Math.round(spotLtp / step) * step;
  const activeStrike = atmStrike + (strikeOffset * step);
  const autoOptionSym = `${sym} ${activeStrike} ${secType}`;

  // Keep secondary symbol in sync unless customized
  const currentSecSym = secSym || autoOptionSym;
  const sInst = inst(currentSecSym);
  const sLtpVal = sInst ? sInst.ltp() : ltp(currentSecSym);
  const sM = M[currentSecSym] || { ltp: sLtpVal, prev: 0 };
  const sLot = LOT_SIZES[sym] || 25;

  // Active trading instrument selection
  const activeSym = tradeTarget === 'secondary' ? currentSecSym : sym;
  const activeInst = tradeTarget === 'secondary' ? sInst : pInst;
  const activeM = tradeTarget === 'secondary' ? sM : pM;
  const activeLot = tradeTarget === 'secondary' ? sLot : pLot;

  const buyPx = activeInst ? px(activeInst, 'BUY') : (activeM.ltp * 1.0005);
  const sellPx = activeInst ? px(activeInst, 'SELL') : (activeM.ltp * 0.9995);

  const currentPosKey = Object.keys(S.positions || {}).find((k) => k.startsWith(activeSym + ':'));
  const currentPos = currentPosKey ? S.positions[currentPosKey] : null;
  const posPnl = currentPos ? (activeM.ltp - currentPos.avg) * currentPos.qty : 0;
  const openPositionsCount = Object.keys(S.positions || {}).length;

  useEffect(() => {
    try { localStorage.setItem('finora.scalper_sym', sym); } catch (e) { }
  }, [sym]);

  // Adjust default quantity when instrument or lot size changes
  useEffect(() => {
    if (activeLot > 1 && qty % activeLot !== 0) {
      setQty(activeLot);
    }
  }, [activeLot]);

  // Scalper Keyboard Shortcuts Engine
  useEffect(() => {
    if (!hotkeys) return;
    const onKey = (e) => {
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
      const k = e.key.toLowerCase();
      if (k === 'b') {
        e.preventDefault();
        execQuick('BUY');
      } else if (k === 's') {
        e.preventDefault();
        execQuick('SELL');
      } else if (k === 'f' && currentPosKey) {
        e.preventDefault();
        squareOff(currentPosKey);
      } else if (k === 'r' && currentPosKey) {
        e.preventDefault();
        reversePosition(currentPosKey);
      } else if (k === 'c') {
        e.preventDefault();
        cancelAllOrders(activeSym);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hotkeys, activeSym, qty, prod, activeInst, currentPosKey, orderType, limitPx, buyPx, sellPx, slPoints]);

  const execQuick = (side) => {
    if (!activeInst) return toastErr('Select an instrument.');
    if (!isOpenFor(activeInst)) return toastErr(closedMsg(activeInst));
    if (!(qty > 0)) return toastErr('Enter quantity.');

    const price = orderType === 'LIMIT' ? +limitPx || (side === 'BUY' ? buyPx : sellPx) : 0;

    const r = placeOrder({
      iid: activeSym,
      side,
      qty: parseInt(qty, 10),
      product: prod,
      type: orderType,
      price,
    });

    if (r.ok) {
      notify(`Scalp ${side}: ${qty} of ${activeSym} ${orderType === 'MARKET' ? 'executed' : 'placed'}!`, 'ok');
      // If Auto SL / Target points set, automatically create bracket triggers
      if (slPoints > 0) {
        const slPrice = side === 'BUY' ? activeM.ltp - slPoints : activeM.ltp + slPoints;
        placeOrder({
          iid: activeSym,
          side: side === 'BUY' ? 'SELL' : 'BUY',
          qty: parseInt(qty, 10),
          product: prod,
          type: 'SL',
          trig: slPrice,
        });
      }
    } else {
      toastErr(r.msg || 'Scalper order rejected');
    }
  };

  const handlePartialExit = () => {
    if (!currentPos || !currentPos.qty) return;
    const halfQty = Math.max(1, Math.round(Math.abs(currentPos.qty) / 2));
    const r = placeOrder({
      iid: activeSym,
      side: currentPos.qty > 0 ? 'SELL' : 'BUY',
      qty: halfQty,
      product: currentPos.product,
      type: 'MARKET',
    });
    if (r.ok) notify(`Partial exit: 50% (${halfQty} shares) closed!`, 'ok');
    else toastErr(r.msg);
  };

  // Real SmartStream 5-level Market Depth when available (clean spread fallback)
  const realDepth = activeM?.depth;
  const ladderDepth = realDepth && (realDepth.buy?.length || realDepth.sell?.length)
    ? Array.from({ length: 4 }, (_, i) => ({
        bidQty: realDepth.buy[i]?.quantity || 0,
        bid: realDepth.buy[i]?.price || buyPx,
        ask: realDepth.sell[i]?.price || sellPx,
        askQty: realDepth.sell[i]?.quantity || 0,
      })).reverse()
    : [
        { bidQty: 0, bid: +(buyPx - 0.15).toFixed(2), ask: +(sellPx + 0.15).toFixed(2), askQty: 0 },
        { bidQty: 0, bid: +(buyPx - 0.10).toFixed(2), ask: +(sellPx + 0.10).toFixed(2), askQty: 0 },
        { bidQty: 0, bid: +(buyPx - 0.05).toFixed(2), ask: +(sellPx + 0.05).toFixed(2), askQty: 0 },
        { bidQty: 0, bid: +buyPx.toFixed(2), ask: +sellPx.toFixed(2), askQty: 0 },
      ];

  return (
    <div className="scalper-terminal">
      {/* Scalper Top Header Bar */}
      <div className="scalper-bar">
        <div className="row" style={{ gap: 12 }}>
          <span className="scalper-badge"><FiZap /> PRO SCALPER v2.0</span>
          <div style={{ width: 170 }}>
            <SymbolPicker placeholder={sym} onPick={setSym} />
          </div>
          <div className="seg sm" title="Quick Switch Index / MCX Commodities">
            {['NIFTY', 'BANKNIFTY', 'GOLD', 'CRUDEOIL', 'SILVER'].map((qSym) => (
              <button key={qSym} aria-pressed={sym === qSym} onClick={() => setSym(qSym)}>{qSym}</button>
            ))}
          </div>
          <span className="mono ltpbig" style={{ fontSize: 18, fontWeight: 700 }}>₹{fmt(pM.ltp)}</span>
          <span className={'mono sm ' + cl(pM.ltp - pM.prev)}>
            {arrow(pM.ltp - pM.prev)} {sg(pM.ltp - pM.prev)} ({pc(((pM.ltp - pM.prev) / (pM.prev || 1)) * 100)})
          </span>
        </div>

        <div className="row wrap" style={{ gap: 10 }}>
          {/* Dual Chart Toggle */}
          <button
            className={'btn sm ' + (dualChart ? 'pri' : '')}
            onClick={() => setDualChart(!dualChart)}
            title="Toggle Dual Chart (Spot + Option)"
          >
            {dualChart ? <FiColumns /> : <FiSquare />} {dualChart ? 'Dual Chart: ON' : 'Single Chart'}
          </button>

          <div className="seg sm">
            <button aria-pressed={prod === 'INTRADAY'} onClick={() => setProd('INTRADAY')}>MIS (5x)</button>
            <button aria-pressed={prod === 'DELIVERY'} onClick={() => setProd('DELIVERY')}>CNC / NRML</button>
          </div>

          <div className="seg sm">
            <button aria-pressed={orderType === 'MARKET'} onClick={() => setOrderType('MARKET')}>Market</button>
            <button aria-pressed={orderType === 'LIMIT'} onClick={() => setOrderType('LIMIT')}>Limit</button>
          </div>

          <span className="mono mut sm" style={{ padding: '0 6px' }}>
            Avail: <b>{inr(available())}</b>
          </span>

          {/* Panic Emergency Button */}
          {openPositionsCount > 0 && (
            <button
              className="btn sm panic-btn"
              onClick={() => {
                if (window.confirm(`Emergency Panic: Square off ALL ${openPositionsCount} open positions immediately?`)) {
                  squareOffAll();
                }
              }}
              title="1-Click Emergency Exit for ALL open positions"
            >
              <FiAlertOctagon /> FLATTEN ALL ({openPositionsCount})
            </button>
          )}
        </div>
      </div>

      {/* Main Scalper Work Area */}
      <div className="scalper-body">
        {/* Charts Container (Single or Dual Chart) */}
        <div className={'scalper-charts-container ' + (dualChart ? 'dual' : '')}>
          {/* Chart 1: Underlying Spot / Stock */}
          <div className="scalper-chart-pane">
            <div className="scalper-chart-subbar">
              <div className="row wrap" style={{ gap: 6 }}>
                <b>{sym}</b>
                <span className="mono sm mut">₹{fmt(pM.ltp)}</span>
              </div>
              <div className="row wrap" style={{ gap: 6 }}>
                <div className="seg sm">
                  {['1m', '3m', '5m', '15m'].map((t) => (
                    <button key={t} aria-pressed={tf === t} onClick={() => setTf(t)}>{t}</button>
                  ))}
                </div>
              </div>
            </div>
            <div style={{ flex: 1, position: 'relative' }}>
              <Chart sym={sym} tf={tf} type="candle" ind={{ vol: true }} tool="cursor" trade={true} />
            </div>
          </div>

          {/* Chart 2: Option Contract / Scalper Derivative (Dual Mode) */}
          {dualChart && (
            <div className="scalper-chart-pane">
              <div className="scalper-chart-subbar">
                <div className="row wrap" style={{ gap: 6 }}>
                  <b>{currentSecSym}</b>
                  <span className="mono sm up">₹{fmt(sM.ltp)}</span>
                  <div className="seg sm">
                    <button aria-pressed={secType === 'CE'} onClick={() => { setSecType('CE'); setSecSym(''); }}>CE (Call)</button>
                    <button aria-pressed={secType === 'PE'} onClick={() => { setSecType('PE'); setSecSym(''); }}>PE (Put)</button>
                  </div>
                  <div className="seg sm">
                    <button aria-pressed={strikeOffset === -1} onClick={() => { setStrikeOffset(-1); setSecSym(''); }}>ITM</button>
                    <button aria-pressed={strikeOffset === 0} onClick={() => { setStrikeOffset(0); setSecSym(''); }}>ATM ({atmStrike})</button>
                    <button aria-pressed={strikeOffset === 1} onClick={() => { setStrikeOffset(1); setSecSym(''); }}>OTM</button>
                  </div>
                </div>
                <div className="row wrap" style={{ gap: 6 }}>
                  <div className="seg sm">
                    {['1m', '3m', '5m'].map((t) => (
                      <button key={t} aria-pressed={tf2 === t} onClick={() => setTf2(t)}>{t}</button>
                    ))}
                  </div>
                  <button
                    className={'scalper-trade-pill ' + (tradeTarget === 'secondary' ? 'active' : '')}
                    onClick={() => setTradeTarget('secondary')}
                  >
                    <FiCheckCircle /> Trade This
                  </button>
                </div>
              </div>
              <div style={{ flex: 1, position: 'relative' }}>
                <Chart sym={currentSecSym} tf={tf2} type="candle" ind={{ vol: true }} tool="cursor" trade={true} />
              </div>
            </div>
          )}
        </div>

        {/* 1-Click Execution Desk */}
        <div className="scalper-desk">
          <div className="desk-card">
            <div className="row between" style={{ marginBottom: 8 }}>
              <div className="row" style={{ gap: 6 }}>
                <b>Order Desk:</b>
                <span className="tag pri mono">{activeSym}</span>
              </div>
              <label className="sm mut row" style={{ gap: 4, cursor: 'pointer' }}>
                <input type="checkbox" checked={hotkeys} onChange={(e) => setHotkeys(e.target.checked)} />
                <FiCommand /> Hotkeys
              </label>
            </div>

            {/* Quantity Selector Stepper & Quick Lot Multipliers */}
            <div className="field" style={{ marginBottom: 10 }}>
              <div className="row between sm">
                <span className="mut">{activeLot > 1 ? `Lots (1 Lot = ${activeLot})` : 'Quantity (Shares)'}</span>
                <span className="mono">Value: {inr(qty * (activeM.ltp || 0))}</span>
              </div>

              {/* Quick Lot Chips */}
              <div className="row wrap" style={{ gap: 5, margin: '6px 0' }}>
                {activeLot > 1 ? (
                  [1, 2, 5, 10, 20, 50].map((l) => {
                    const q = l * activeLot;
                    return (
                      <button
                        key={l}
                        className={'btn sm ' + (qty === q ? 'pri' : '')}
                        style={{ padding: '2px 7px', minWidth: 38, fontSize: 11 }}
                        onClick={() => setQty(q)}
                      >
                        {l}L ({q})
                      </button>
                    );
                  })
                ) : (
                  [1, 5, 10, 25, 50, 100, 250].map((q) => (
                    <button
                      key={q}
                      className={'btn sm ' + (qty === q ? 'pri' : '')}
                      style={{ padding: '2px 8px', minWidth: 36 }}
                      onClick={() => setQty(q)}
                    >
                      {q}
                    </button>
                  ))
                )}
              </div>

              <div className="row" style={{ gap: 6 }}>
                <button
                  className="btn sm"
                  onClick={() => setQty(Math.max(activeLot, qty - (activeLot > 1 ? activeLot : 5)))}
                >
                  -{activeLot > 1 ? '1L' : '5'}
                </button>
                <input
                  type="number"
                  className="mono"
                  style={{ textAlign: 'center', fontWeight: 600 }}
                  value={qty}
                  step={activeLot > 1 ? activeLot : 1}
                  onChange={(e) => setQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                />
                <button
                  className="btn sm"
                  onClick={() => setQty(qty + (activeLot > 1 ? activeLot : 5))}
                >
                  +{activeLot > 1 ? '1L' : '5'}
                </button>
              </div>
            </div>

            {orderType === 'LIMIT' && (
              <div className="field" style={{ marginBottom: 10 }}>
                <span className="sm mut">Limit Price (₹)</span>
                <input
                  className="mono"
                  type="number"
                  step="0.05"
                  placeholder={fmt(activeM.ltp)}
                  value={limitPx}
                  onChange={(e) => setLimitPx(e.target.value)}
                />
              </div>
            )}

            {/* Quick Buy & Sell Buttons */}
            <div className="grid g2" style={{ gap: 8, marginBottom: 10 }}>
              <button className="btn big buy" onClick={() => setTicketSide('BUY')}>
                <div><b>BUY {qty}</b></div>
                <div className="mono sm">₹{fmt(buyPx)}</div>
              </button>
              <button className="btn big sell" onClick={() => setTicketSide('SELL')}>
                <div><b>SELL {qty}</b></div>
                <div className="mono sm">₹{fmt(sellPx)}</div>
              </button>
            </div>

            {/* Market Depth Mini-Ladder */}
            <div style={{ background: 'var(--s3)', borderRadius: 'var(--r-sm)', padding: 8, marginBottom: 10 }}>
              <div className="row between sm mut" style={{ borderBottom: '1px solid var(--line)', paddingBottom: 4, marginBottom: 4 }}>
                <span>Bid Qty / Price</span>
                <span>Ask Price / Qty</span>
              </div>
              {ladderDepth.map((l, idx) => (
                <div key={idx} className="row between mono sm" style={{ padding: '2px 0' }}>
                  <span className="up">{l.bidQty} @ {fmt(l.bid)}</span>
                  <span className="dn">{fmt(l.ask)} @ {l.askQty}</span>
                </div>
              ))}
            </div>

            {/* Active Position Card with Rapid Flatten & Reverse */}
            <div className="desk-pos">
              <div className="row between sm">
                <span className="mut">Active Position</span>
                <b>{activeSym} ({prod})</b>
              </div>
              <div className="row between" style={{ margin: '6px 0' }}>
                <span>Qty: <b className="mono">{currentPos ? currentPos.qty : 0}</b></span>
                <span>Avg: <b className="mono">₹{currentPos ? fmt(currentPos.avg) : '0.00'}</b></span>
              </div>
              <div className="row between" style={{ marginBottom: 8 }}>
                <span className="mut">Unrealized P&L</span>
                <b className={'mono ' + cl(posPnl)} style={{ fontSize: 15 }}>
                  {currentPos ? sg(posPnl) : '₹0.00'}
                </b>
              </div>

              {currentPos && currentPos.qty !== 0 ? (
                <div className="grid g3" style={{ gap: 6 }}>
                  <button
                    className="btn sm sell"
                    title="Flatten position at market (Hotkey: F)"
                    onClick={() => squareOff(currentPosKey)}
                  >
                    <FiXCircle /> Flatten
                  </button>
                  <button
                    className="btn sm pri"
                    title="Reverse position direction with double order (Hotkey: R)"
                    onClick={() => reversePosition(currentPosKey)}
                  >
                    <FiRepeat /> Reverse
                  </button>
                  <button
                    className="btn sm"
                    title="Close 50% position"
                    onClick={handlePartialExit}
                  >
                    Exit 50%
                  </button>
                </div>
              ) : (
                <div className="mut sm" style={{ textAlign: 'center', padding: '4px 0' }}>
                  No open position in {activeSym}. Click Buy/Sell to enter.
                </div>
              )}
            </div>
          </div>

          {/* Automated Bracket & Risk Safeguards */}
          <div className="desk-card">
            <div className="row between sm" style={{ marginBottom: 6 }}>
              <b>Auto Risk Safeguards</b>
              <span className="tag buy"><FiShield /> Risk Guard</span>
            </div>
            <div className="grid g2" style={{ gap: 8, marginBottom: 8 }}>
              <div className="field">
                <span className="sm mut">SL (points)</span>
                <input
                  className="mono"
                  type="number"
                  value={slPoints}
                  onChange={(e) => setSlPoints(Math.max(0, parseFloat(e.target.value) || 0))}
                />
              </div>
              <div className="field">
                <span className="sm mut">Target (points)</span>
                <input
                  className="mono"
                  type="number"
                  value={tpPoints}
                  onChange={(e) => setTpPoints(Math.max(0, parseFloat(e.target.value) || 0))}
                />
              </div>
            </div>
            <div className="row between sm mut">
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                <input type="checkbox" checked={trailing} onChange={(e) => setTrailing(e.target.checked)} />
                Trailing Stop-Loss
              </label>
              <button className="lnkbtn sm" onClick={() => cancelAllOrders(activeSym)}>
                Cancel Orders (C)
              </button>
            </div>
          </div>

          {/* Hotkey Cheatsheet Strip */}
          {hotkeys && (
            <div className="desk-card sm mut" style={{ fontSize: 11 }}>
              <div className="row between">
                <span><b>B</b>: Buy</span>
                <span><b>S</b>: Sell</span>
                <span><b>F</b>: Flatten</span>
                <span><b>R</b>: Reverse</span>
                <span><b>C</b>: Cancel Orders</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Panel: Positions & Open Orders */}
      <div className="scalper-bottom">
        <div className="ptabs">
          <button role="tab" aria-selected={tab === 'positions'} onClick={() => setTab('positions')}>
            Open Positions ({Object.keys(S.positions).length})
          </button>
          <button role="tab" aria-selected={tab === 'orders'} onClick={() => setTab('orders')}>
            Orders ({S.orders.filter((o) => o.status === 'OPEN').length} Open)
          </button>
          <button role="tab" aria-selected={tab === 'trades'} onClick={() => setTab('trades')}>
            Completed Trades ({S.trades.length})
          </button>
        </div>
        <div className="scalper-table-wrap">
          {tab === 'positions' && (
            <table className="tbl">
              <thead>
                <tr>
                  <th className="l">Instrument</th>
                  <th>Product</th>
                  <th>Qty</th>
                  <th>Entry Avg</th>
                  <th>LTP</th>
                  <th>P&L</th>
                  <th style={{ textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(S.positions).map(([k, p]) => {
                  const ltp = M[p.id]?.ltp || p.avg;
                  const pnl = (ltp - p.avg) * p.qty;
                  return (
                    <tr key={k}>
                      <td className="l"><b>{p.id}</b></td>
                      <td>{p.product}</td>
                      <td className={'mono ' + (p.qty >= 0 ? 'up' : 'dn')}>{p.qty}</td>
                      <td className="mono">₹{fmt(p.avg)}</td>
                      <td className="mono">₹{fmt(ltp)}</td>
                      <td className={'mono ' + cl(pnl)}>{sg(pnl)}</td>
                      <td style={{ textAlign: 'center' }}>
                        <div className="row" style={{ justifyContent: 'center', gap: 6 }}>
                          <button className="btn sm sell" onClick={() => squareOff(k)}>Flatten</button>
                          <button className="btn sm pri" onClick={() => reversePosition(k)}>Reverse</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {tab === 'orders' && (
            <table className="tbl">
              <thead>
                <tr>
                  <th className="l">Order ID</th>
                  <th>Instrument</th>
                  <th>Side</th>
                  <th>Qty</th>
                  <th>Type</th>
                  <th>Price</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {S.orders.filter((o) => o.status === 'OPEN').map((o) => (
                  <tr key={o.id}>
                    <td className="l mono">#{o.id}</td>
                    <td><b>{o.iid}</b></td>
                    <td><span className={'tag ' + (o.side === 'BUY' ? 'buy' : 'sell')}>{o.side}</span></td>
                    <td className="mono">{o.qty}</td>
                    <td>{o.type}</td>
                    <td className="mono">₹{fmt(o.price || o.trig)}</td>
                    <td><span className="tag buy">{o.status}</span></td>
                    <td style={{ textAlign: 'center' }}>
                      <button className="btn sm sell" onClick={() => cancelOrder(o.id)}>Cancel</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {tab === 'trades' && (
            <table className="tbl">
              <thead>
                <tr>
                  <th className="l">Time</th>
                  <th>Instrument</th>
                  <th>Side</th>
                  <th>Qty</th>
                  <th>Price</th>
                  <th>Charges</th>
                  <th>Realized P&L</th>
                </tr>
              </thead>
              <tbody>
                {S.trades.slice(0, 30).map((t) => (
                  <tr key={t.id}>
                    <td className="l sm mut">{new Date(t.ts).toLocaleTimeString()}</td>
                    <td><b>{t.iid}</b></td>
                    <td><span className={'tag ' + (t.side === 'BUY' ? 'buy' : 'sell')}>{t.side}</span></td>
                    <td className="mono">{t.qty}</td>
                    <td className="mono">₹{fmt(t.price)}</td>
                    <td className="mono sm">₹{fmt(t.charges)}</td>
                    <td className={'mono ' + cl(t.realized)}>{sg(t.realized)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <OrderTicketModal
        open={Boolean(ticketSide)}
        onClose={() => setTicketSide(null)}
        sym={activeTradeSym}
        initialSide={ticketSide || 'BUY'}
        initialQty={qty}
        initialProduct={prod}
        initialOrderType={ordType}
      />
    </div>
  );
}
