import { useEffect, useState } from 'react';
import {
  useLive, inst, bid, ask, px, charges, marginDelta, validate,
  placeOrder, available, notify, toastErr, isOpenFor, closedMsg, LOT_SIZES
} from '../lib/engine.js';
import { fmt, inr } from '../lib/util.js';
import { setUI, openGTT } from '../lib/ui.js';
import { go } from '../lib/router.jsx';
import { M, META } from '../lib/market.js';
import { Seg, Pills, Field } from './ui.jsx';
import { FiLayers, FiTrendingUp, FiExternalLink, FiHelpCircle } from 'react-icons/fi';

function parseInstrumentId(id) {
  if (!id) return { base: 'NIFTY', seg: 'EQ', strike: null, optType: 'CE' };
  if (id.endsWith(' FUT')) {
    return { base: id.replace(/ FUT$/, '').trim(), seg: 'FUT', strike: null, optType: 'CE' };
  }
  const m = id.match(/^([A-Za-z0-9]+)\s+(\d+(?:\.\d+)?)\s+(CE|PE)$/);
  if (m) {
    return { base: m[1], seg: 'OPT', strike: +m[2], optType: m[3] };
  }
  return { base: id, seg: 'EQ', strike: null, optType: 'CE' };
}

export default function Ticket({ iid: id0, side: side0 = 'BUY', price: price0 = '', type: type0 = 'MARKET', onDone, onClose }) {
  useLive();

  const parsed = parseInstrumentId(id0);
  const baseSym = parsed.base;
  const isIndex = baseSym === 'NIFTY' || baseSym === 'BANKNIFTY' || baseSym === 'FINNIFTY' || baseSym === 'SENSEX';
  const initialSeg = parsed.seg === 'EQ' && isIndex ? 'FUT' : parsed.seg;

  const [activeSeg, setActiveSeg] = useState(initialSeg); // 'EQ' | 'FUT' | 'OPT'
  const [optType, setOptType] = useState(parsed.optType || 'CE'); // 'CE' | 'PE'
  const [optStrike, setOptStrike] = useState(parsed.strike || null);
  const [side, setSide] = useState(side0);
  const [product, setProduct] = useState('INTRADAY'); // 'INTRADAY' (MIS) | 'DELIVERY' (CNC) / 'NRML'
  const [type, setType] = useState(type0 || 'MARKET');
  const [qty, setQty] = useState('1');
  const [price, setPrice] = useState(price0 ? String(price0) : '');
  const [trig, setTrig] = useState('');
  const [stage, setStage] = useState('form');
  const [res, setRes] = useState(null);

  // Derive spot price of underlying
  const spotPrice = M[baseSym]?.ltp || 100;
  const step = baseSym === 'NIFTY' ? 50 : baseSym === 'BANKNIFTY' ? 100 : baseSym === 'FINNIFTY' ? 50 : spotPrice > 2000 ? 50 : spotPrice > 500 ? 20 : 10;
  const atmStrike = Math.round(spotPrice / step) * step;

  // Selected strike defaults to ATM
  const currentStrike = optStrike || atmStrike;

  // Strikes list around spot for dropdown
  const strikesList = [-3, -2, -1, 0, 1, 2, 3].map((off) => atmStrike + off * step);

  // Compute current instrument ID from segment state
  let currentIid = baseSym;
  if (activeSeg === 'FUT') {
    currentIid = `${baseSym} FUT`;
  } else if (activeSeg === 'OPT') {
    currentIid = `${baseSym} ${currentStrike} ${optType}`;
  } else {
    currentIid = baseSym;
  }

  const i = inst(currentIid);

  // Keep state in sync with prop changes and format initial price cleanly
  useEffect(() => {
    const p = parseInstrumentId(id0);
    const isIdx = p.base === 'NIFTY' || p.base === 'BANKNIFTY' || p.base === 'FINNIFTY' || p.base === 'SENSEX';
    const seg = p.seg === 'EQ' && isIdx ? 'FUT' : p.seg;
    setActiveSeg(seg);
    if (p.strike) setOptStrike(p.strike);
    if (p.optType) setOptType(p.optType);
    const numP = Number(price0);
    setPrice(price0 && Number.isFinite(numP) && numP > 0 ? numP.toFixed(numP < 100 ? 3 : 2) : '');
    setType(type0 || 'MARKET');
    setTrig('');
    setStage('form');
  }, [id0, price0, type0]);

  useEffect(() => setSide(side0), [side0]);

  if (!i) return <div className="empty">Unknown instrument ({currentIid}).</div>;

  const isEq = i.kind === 'EQ';
  const lotSize = i.lot || 1;
  const numLots = Math.max(1, parseInt(qty, 10) || 1);
  const units = isEq ? (parseInt(qty, 10) || 1) : numLots * lotSize;

  // Effective product: for derivatives, non-intraday is NRML (carryforward)
  const effectiveProduct = isEq ? product : (product === 'INTRADAY' ? 'INTRADAY' : 'NRML');

  const p = type === 'MARKET' ? px(i, side) : +price || i.ltp() || 0;
  const ch = p > 0 ? charges(i, side, units, p, effectiveProduct).total : 0;
  const mg = p > 0 ? marginDelta(i, side, units, p, effectiveProduct) : 0;
  const dec = i.ltp() < 100 ? 3 : 2;

  const problem = () =>
    validate(i, side, units, p, effectiveProduct) ||
    ((type === 'SL' || type === 'SL-L') && !(+trig > 0) ? 'Enter a trigger price.' : null) ||
    ((type === 'LIMIT' || type === 'SL-L') && !(+price > 0) ? 'Enter a limit price.' : null);

  // Sync limit price cleanly whenever switching Segment, Strike, or Call/Put
  const syncPriceForTarget = (targetIid) => {
    const nxt = inst(targetIid);
    if (!nxt) return;
    const nxtP = nxt.ltp();
    if (nxtP > 0) {
      setPrice(nxtP.toFixed(nxtP < 100 ? 3 : 2));
    } else {
      setPrice('');
    }
  };

  const handleSegSwitch = (newSeg) => {
    setActiveSeg(newSeg);
    const strk = optStrike || atmStrike;
    if (newSeg === 'OPT' && !optStrike) setOptStrike(strk);
    const targetIid = newSeg === 'FUT' ? `${baseSym} FUT` : newSeg === 'OPT' ? `${baseSym} ${strk} ${optType}` : baseSym;
    syncPriceForTarget(targetIid);
  };

  /* ------------------ STAGE: ORDER RESULT ------------------ */
  if (stage === 'done') {
    const r = res, o = r?.order;
    return (
      <div className="tk">
        <div className="sum">
          <div className="row between">
            <b>{r.ok ? 'Order Executed' : 'Order Rejected'}</b>
            <span className={'tag ' + (o && o.status === 'EXECUTED' ? 'buy' : 'sell')}>
              {o ? o.status : 'REJECTED'}
            </span>
          </div>
          <div><span>Order ID</span><span className="mono">#{o ? o.id : '-'}</span></div>
          <div><span>Instrument</span><b>{i.label}</b></div>
          <div><span>Product</span><span className="mono">{effectiveProduct}</span></div>
          <div><span>Quantity</span><span className="mono">{units} units {!isEq && `(${numLots} lot${numLots > 1 ? 's' : ''})`}</span></div>
          <div><span>Fill Price</span><span className="mono">₹{fmt(o?.fill || p, dec)}</span></div>
          <div><span>Result</span><span className="wrap">{r.msg}</span></div>
        </div>
        <div className="row">
          <button className="btn" onClick={() => { setStage('form'); setRes(null); }}>Place Another Order</button>
          {onClose && <button className="btn pri" onClick={onClose}>Close</button>}
        </div>
      </div>
    );
  }

  /* ------------------ STAGE: REVIEW ------------------ */
  if (stage === 'review') {
    return (
      <div className="tk">
        <h3>Review {side} Order</h3>
        <div className="sum">
          <div><span>Side</span><span className={side === 'BUY' ? 'up' : 'dn'}><b>{side}</b></span></div>
          <div><span>Instrument</span><b>{i.label}</b></div>
          <div><span>Product</span><b>{effectiveProduct === 'INTRADAY' ? 'Intraday (MIS)' : isEq ? 'Delivery (CNC)' : 'Carryforward (NRML)'}</b></div>
          <div><span>Order Type</span><span className="mono">{type}</span></div>
          <div><span>Quantity</span><span className="mono">{units} units {!isEq && `(${numLots} lot${numLots > 1 ? 's' : ''})`}</span></div>
          <div><span>Price</span><span className="mono">{type === 'MARKET' ? `Market (~₹${fmt(p, dec)})` : `₹${fmt(p, dec)}`}</span></div>
          {type.startsWith('SL') && <div><span>Trigger Price</span><span className="mono">₹{fmt(+trig, dec)}</span></div>}
          <div><span>Order Value</span><span className="mono">{inr(units * p)}</span></div>
          <div>
            <span>{effectiveProduct === 'DELIVERY' && side === 'BUY' ? 'Funds Needed (100% Cash)' : 'Margin Needed'}</span>
            <b className="mono up">{inr(Math.max(0, mg))}</b>
          </div>
          <div><span>Brokerage &amp; Taxes (est)</span><span className="mono">{inr(ch)}</span></div>
        </div>
        <div className="row">
          <button className="btn" onClick={() => setStage('form')}>Edit</button>
          <button
            className={'btn grow ' + (side === 'BUY' ? 'buy' : 'sell')}
            onClick={() => {
              const r = placeOrder({
                iid: currentIid,
                side,
                qty: numLots,
                product: effectiveProduct,
                type,
                price: +price || 0,
                trig: +trig || 0,
              });
              setRes(r);
              setStage('done');
              r.ok ? notify(r.msg, 'ok') : toastErr(r.msg);
              onDone && onDone(r);
            }}
          >
            Confirm {side} · Paper Trade
          </button>
        </div>
      </div>
    );
  }

  /* ------------------ STAGE: ORDER FORM ------------------ */
  return (
    <div className="tk">
      {/* 1. Header: Instrument info & Live Price */}
      <div className="tk-hdr-card">
        <div className="tk-hdr-left">
          <div className="tk-hdr-sym">
            <b>{i.label}</b>
            <span className="tk-ex-badge">{i.ex}</span>
          </div>
          <div className="mut sm tk-hdr-name">{i.name}</div>
        </div>
        <div className="mono right">
          <div className="tk-hdr-ltp">₹{fmt(i.ltp(), dec)}</div>
          <div className="mut sm">Bid ₹{fmt(bid(i), dec)} &middot; Ask ₹{fmt(ask(i), dec)}</div>
        </div>
      </div>

      {!isOpenFor(i) && <div className="banner">{closedMsg(i)}</div>}

      {/* 2. Segment Switcher (Equity vs Futures vs Options) */}
      <div>
        <div className="mut sm" style={{ marginBottom: 4 }}>Segment</div>
        <div className="tk-seg-tabs">
          <button
            type="button"
            className={'tk-seg-btn ' + (activeSeg === 'EQ' ? 'on' : '')}
            disabled={isIndex}
            onClick={() => handleSegSwitch('EQ')}
            title={isIndex ? 'Indices cannot be traded directly in cash' : (i.kind === 'COM' ? 'MCX Commodity Contract' : 'Cash / Equity shares')}
          >
            {isIndex ? 'Spot (Index)' : i.kind === 'COM' ? 'Commodity (MCX)' : 'Cash / Equity'}
          </button>

          <button
            type="button"
            className={'tk-seg-btn ' + (activeSeg === 'FUT' ? 'on' : '')}
            onClick={() => handleSegSwitch('FUT')}
          >
            Futures (FUT)
          </button>

          <button
            type="button"
            className={'tk-seg-btn ' + (activeSeg === 'OPT' ? 'on' : '')}
            onClick={() => handleSegSwitch('OPT')}
          >
            Options (F&O)
          </button>
        </div>
      </div>

      {/* 2b. Options Specific Controls (Strike & CE/PE) */}
      {activeSeg === 'OPT' && (
        <div className="fno-box">
          <div className="row between sm">
            <b>Options Contract Selector</b>
            <button
              type="button"
              className="btn sm ghost"
              onClick={() => { onClose && onClose(); go('/options'); }}
              style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '2px 8px' }}
            >
              Option Chain <FiExternalLink />
            </button>
          </div>

          <div className="row" style={{ gap: 8 }}>
            <div style={{ flex: 1 }}>
              <div className="mut sm" style={{ marginBottom: 4 }}>Option Type</div>
              <div className="tk-seg-tabs">
                <button
                  type="button"
                  className={'tk-seg-btn ' + (optType === 'CE' ? 'on buy' : '')}
                  onClick={() => {
                    setOptType('CE');
                    syncPriceForTarget(`${baseSym} ${currentStrike} CE`);
                  }}
                >
                  Call (CE)
                </button>
                <button
                  type="button"
                  className={'tk-seg-btn ' + (optType === 'PE' ? 'on sell' : '')}
                  onClick={() => {
                    setOptType('PE');
                    syncPriceForTarget(`${baseSym} ${currentStrike} PE`);
                  }}
                >
                  Put (PE)
                </button>
              </div>
            </div>

            <div style={{ flex: 1.4 }}>
              <div className="mut sm" style={{ marginBottom: 4 }}>Strike Price</div>
              <select
                className="input mono"
                value={currentStrike}
                onChange={(e) => {
                  const stk = +e.target.value;
                  setOptStrike(stk);
                  syncPriceForTarget(`${baseSym} ${stk} ${optType}`);
                }}
                style={{ width: '100%', height: 34, fontSize: 13 }}
              >
                {strikesList.map((stk) => (
                  <option key={stk} value={stk}>
                    ₹{stk} {stk === atmStrike ? '(ATM)' : stk > atmStrike ? '(OTM)' : '(ITM)'}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* 3. Side Selector: BUY (Green) vs SELL (Red) */}
      <Seg
        label="Order Action"
        value={side}
        onChange={setSide}
        options={[['BUY', 'BUY', 'b'], ['SELL', 'SELL', 's']]}
      />

      {/* 4. Product Type Selector (Zerodha Kite & Angel One style MIS vs CNC / NRML) */}
      <div>
        <div className="row between sm" style={{ marginBottom: 4 }}>
          <span className="mut">Product Type</span>
          <span className="mut sm">
            {isEq ? (product === 'INTRADAY' ? 'Intraday 5x Margin' : 'Cash Delivery') : (product === 'INTRADAY' ? 'Day Trade' : 'Carry Forward')}
          </span>
        </div>

        <div className="product-cards">
          {/* INTRADAY (MIS) */}
          <div
            className={'product-card ' + (product === 'INTRADAY' ? 'active' : '')}
            onClick={() => setProduct('INTRADAY')}
          >
            <div className="product-card-top">
              <span className="product-card-name">Intraday (MIS)</span>
              <span className="product-card-badge">{isEq ? '5x Margin' : 'Day Trade'}</span>
            </div>
            <div className="product-card-sub">
              Auto square-off before 3:15 PM · Lower margin requirement
            </div>
          </div>

          {/* DELIVERY (CNC) / CARRYFORWARD (NRML) */}
          <div
            className={'product-card ' + (product !== 'INTRADAY' ? 'active' : '')}
            onClick={() => setProduct(isEq ? 'DELIVERY' : 'NRML')}
          >
            <div className="product-card-top">
              <span className="product-card-name">
                {isEq ? 'Delivery (CNC)' : 'Carryforward (NRML)'}
              </span>
              <span className="product-card-badge">
                {isEq ? '1x Cash' : 'Hold Overnight'}
              </span>
            </div>
            <div className="product-card-sub">
              {isEq
                ? 'Hold in Demat account · Longterm / Swing trading'
                : 'Carry overnight position until contract expiry'}
            </div>
          </div>
        </div>
      </div>

      {/* 5. Order Type Pills: MARKET | LIMIT | SL | SL-L */}
      <Pills
        label="Order Type"
        value={type}
        onChange={setType}
        options={[
          ['MARKET', 'Market'],
          ['LIMIT', 'Limit'],
          ['SL', 'Stop-loss (SL-M)'],
          ['SL-L', 'SL-Limit (SL)'],
        ]}
      />

      {/* 6. Quantity & Price Inputs */}
      <div className={'tk-fields' + (type.startsWith('SL') ? ' has-sl' : '')}>
        <Field label={isEq ? 'Quantity (Shares)' : `Lots (1 lot = ${lotSize})`}>
          <input
            className="mono"
            inputMode="numeric"
            value={qty}
            onChange={(e) => setQty(e.target.value.replace(/\D/g, '') || '1')}
          />
        </Field>

        <Field label="Price (₹)">
          <input
            className="mono"
            inputMode="decimal"
            disabled={type === 'MARKET' || type === 'SL'}
            placeholder={type === 'MARKET' ? 'Market' : fmt(i.ltp(), dec)}
            value={type === 'MARKET' || type === 'SL' ? '' : price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </Field>

        {type.startsWith('SL') && (
          <Field label="Trigger (₹)">
            <input
              className="mono"
              inputMode="decimal"
              placeholder={fmt(i.ltp(), dec)}
              value={trig}
              onChange={(e) => setTrig(e.target.value)}
            />
          </Field>
        )}
      </div>

      {/* Units counter badge */}
      {!isEq && (
        <div className="tk-lot-meta">
          <span className="mut sm">Total Contract Size</span>
          <b className="mono sm">{units} units ({numLots} lot{numLots > 1 ? 's' : ''} &times; {lotSize})</b>
        </div>
      )}

      {/* 7. Summary & Margin Requirement */}
      <div className="sum">
        <div>
          <span>Order Value</span>
          <span className="mono">{inr(units * p)}</span>
        </div>
        <div>
          <span>
            {effectiveProduct === 'DELIVERY' && side === 'BUY'
              ? 'Funds Needed (100% Cash)'
              : effectiveProduct === 'INTRADAY'
              ? 'Margin Needed (MIS 5x)'
              : 'Margin Needed (NRML)'}
          </span>
          <b className="mono up">{inr(Math.max(0, mg))}</b>
        </div>
        <div>
          <span>Available Cash</span>
          <span className="mono">{inr(available())}</span>
        </div>
        <div>
          <span>Brokerage &amp; Taxes (est)</span>
          <span className="mono">{inr(ch)}</span>
        </div>
      </div>

      {/* 8. Action Buttons */}
      <button
        className={'btn big ' + (side === 'BUY' ? 'buy' : 'sell')}
        onClick={() => {
          const e = problem();
          if (e) {
            toastErr(e);
            return;
          }
          setStage('review');
        }}
      >
        Review {side} Order · {effectiveProduct}
      </button>

      <div className="row between sm">
        <button type="button" className="btn ghost sm" onClick={() => openGTT(currentIid, side)}>
          Create GTT Trigger Instead
        </button>
        <span className="mut sm">Paper Trading Engine</span>
      </div>
    </div>
  );
}

export { setUI };
