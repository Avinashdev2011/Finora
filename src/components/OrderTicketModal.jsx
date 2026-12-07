import { useState, useEffect } from 'react';
import { FiX, FiAlertCircle, FiCheckCircle } from 'react-icons/fi';
import { available, px, placeOrder, notify, toastErr } from '../lib/engine.js';
import { META } from '../lib/market.js';
import { fmt, inr } from '../lib/util.js';
import { go } from '../lib/router.jsx';

export default function OrderTicketModal({
  open,
  onClose,
  sym,
  initialSide = 'BUY',
  initialQty = 1,
  initialProduct = 'MIS',
  initialOrderType = 'MARKET',
}) {
  const [side, setSide] = useState(initialSide);
  const [tab, setTab] = useState('regular'); // regular | sl | gtt
  const [product, setProduct] = useState(initialProduct); // MIS | NRML
  const [qty, setQty] = useState(initialQty);
  const [limitMode, setLimitMode] = useState(initialOrderType === 'LIMIT');
  const [price, setPrice] = useState(0);
  const [triggerPx, setTriggerPx] = useState(0);

  const m = META[sym] || {};
  const ltp = px(sym) || m.ltp || 0;

  useEffect(() => {
    if (open) {
      setSide(initialSide);
      setQty(Math.max(1, initialQty));
      setProduct(initialProduct);
      setLimitMode(initialOrderType === 'LIMIT');
      setPrice(Number(ltp.toFixed(2)));
      setTriggerPx(Number((ltp * (initialSide === 'BUY' ? 0.99 : 1.01)).toFixed(2)));
    }
  }, [open, sym, initialSide, initialQty, initialProduct, initialOrderType, ltp]);

  if (!open || !sym) return null;

  const isBuy = side === 'BUY';
  const accent = isBuy ? '#089981' : '#F23645';
  const effPrice = limitMode ? (Number(price) || ltp) : ltp;
  const leverage = product === 'MIS' ? 5 : 1;
  const marginReq = (effPrice * (Number(qty) || 0)) / leverage;
  const avail = available();
  const insufficient = marginReq > avail;

  const handleSubmit = (e) => {
    e.preventDefault();
    try {
      placeOrder({
        sym,
        side,
        qty: Number(qty),
        product,
        type: tab === 'sl' ? 'SL' : (limitMode ? 'LIMIT' : 'MARKET'),
        price: limitMode ? Number(price) : undefined,
        sl: tab === 'sl' ? Number(triggerPx) : undefined,
      });
      notify(`${side} ${qty} ${sym} order placed`, 'ok');
      onClose();
    } catch (err) {
      toastErr(err);
    }
  };

  return (
    <div
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0, 0, 0, 0.72)',
        backdropFilter: 'blur(3px)', display: 'grid', placeItems: 'center',
        zIndex: 1300, padding: 14,
      }}
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%', maxWidth: 520, background: '#09090B', color: '#FAFAFA',
          border: '1px solid #27272A', borderRadius: 12, overflow: 'hidden',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.65)',
        }}
      >
        {/* Top Colored Header Strip */}
        <div style={{
          background: isBuy ? 'rgba(8, 153, 129, 0.16)' : 'rgba(242, 54, 69, 0.16)',
          borderBottom: '1px solid #27272A', padding: '12px 16px',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10,
        }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 800 }}>{sym}</div>
            <div className="mono" style={{ fontSize: 12, color: '#A1A1AA' }}>
              {m.ex || 'NSE'} &nbsp;·&nbsp; LTP: <strong style={{ color: accent }}>₹{fmt(ltp)}</strong>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{
              display: 'inline-flex', border: '1px solid #27272A', borderRadius: 8, overflow: 'hidden', background: '#000',
            }}>
              {['BUY', 'SELL'].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSide(s)}
                  style={{
                    padding: '5px 11px', border: 'none', cursor: 'pointer', fontWeight: 800, fontSize: 12,
                    background: side === s ? (s === 'BUY' ? '#089981' : '#F23645') : 'transparent',
                    color: side === s ? '#FFFFFF' : '#94A3B8',
                  }}
                >
                  {s[0]}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close order ticket"
              style={{
                width: 30, height: 30, borderRadius: 8, border: '1px solid #27272A',
                background: '#000', color: '#FAFAFA', display: 'grid', placeItems: 'center', cursor: 'pointer',
              }}
            >
              <FiX size={15} />
            </button>
          </div>
        </div>

        {/* Order Mode Tabs */}
        <div style={{ display: 'flex', gap: 18, padding: '0 16px', borderBottom: '1px solid #1F1F23' }}>
          {[['regular', 'Regular'], ['sl', 'Stop Loss'], ['gtt', 'GTT']].map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              style={{
                background: 'none', border: 'none', padding: '10px 2px', cursor: 'pointer', fontSize: 13, fontWeight: 600,
                color: tab === k ? accent : '#94A3B8',
                borderBottom: tab === k ? `2px solid ${accent}` : '2px solid transparent',
              }}
            >
              {lbl}
            </button>
          ))}
        </div>

        {/* Form Body */}
        <div style={{ padding: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: 12, marginBottom: 14 }}>
            <div>
              <label style={{ display: 'block', fontSize: 11.5, color: '#94A3B8', marginBottom: 6 }}>Product Type</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', border: '1px solid #27272A', borderRadius: 8, overflow: 'hidden' }}>
                {[['MIS', 'INT (5x)'], ['NRML', 'DEL']].map(([p, lbl]) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setProduct(p)}
                    style={{
                      padding: '8px 6px', border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 700,
                      background: product === p ? 'rgba(110, 82, 250, 0.16)' : '#000',
                      color: product === p ? '#FAFAFA' : '#94A3B8',
                    }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 11.5, color: '#94A3B8', marginBottom: 6 }}>Quantity</label>
              <input
                type="number"
                min={1}
                className="inp mono"
                style={{ width: '100%', boxSizing: 'border-box', background: '#000', border: '1px solid #27272A', color: '#fff', padding: '7px 10px', borderRadius: 8 }}
                value={qty}
                onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 11.5, color: '#94A3B8', marginBottom: 6 }}>
                Price ({limitMode ? 'Limit' : 'Market'})
              </label>
              <input
                type="number"
                step="0.05"
                disabled={!limitMode}
                className="inp mono"
                style={{ width: '100%', boxSizing: 'border-box', background: '#000', border: '1px solid #27272A', color: limitMode ? '#fff' : '#71717A', padding: '7px 10px', borderRadius: 8 }}
                value={limitMode ? price : Number(ltp.toFixed(2))}
                onChange={(e) => setPrice(e.target.value)}
              />
              <div style={{ display: 'flex', gap: 10, marginTop: 6, fontSize: 11.5 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer', color: limitMode ? accent : '#94A3B8' }}>
                  <input type="radio" checked={limitMode} onChange={() => setLimitMode(true)} /> Limit
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer', color: !limitMode ? accent : '#94A3B8' }}>
                  <input type="radio" checked={!limitMode} onChange={() => setLimitMode(false)} /> Market
                </label>
              </div>
            </div>
          </div>

          {tab === 'sl' && (
            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: 11.5, color: '#94A3B8', marginBottom: 6 }}>Stop-Loss Trigger Price</label>
              <input
                type="number"
                step="0.05"
                className="inp mono"
                style={{ width: '100%', boxSizing: 'border-box', background: '#000', border: '1px solid #27272A', color: '#fff', padding: '8px 10px', borderRadius: 8 }}
                value={triggerPx}
                onChange={(e) => setTriggerPx(e.target.value)}
              />
            </div>
          )}

          {/* Insufficient Margin Alert */}
          {insufficient && (
            <div style={{
              background: 'rgba(245, 158, 11, 0.12)', border: '1px solid rgba(245, 158, 11, 0.35)',
              borderRadius: 10, padding: '10px 12px', marginBottom: 14,
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
                <FiAlertCircle size={16} style={{ color: '#F59E0B', flexShrink: 0 }} />
                <div>
                  <div style={{ fontWeight: 700, color: '#F59E0B' }}>Insufficient margin!</div>
                  <div style={{ color: '#E4E4E7' }}>Need {inr(marginReq - avail)} more to place order.</div>
                </div>
              </div>
              <button
                type="button"
                className="btn pri sm"
                onClick={() => { onClose(); go('/account'); }}
              >
                ADD FUNDS
              </button>
            </div>
          )}

          {/* Footer Margin + Submit */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12,
            borderTop: '1px solid #1F1F23', paddingTop: 14,
          }}>
            <div style={{ display: 'flex', gap: 18, fontSize: 12 }}>
              <div>
                <div style={{ color: '#94A3B8' }}>Available</div>
                <div className="mono" style={{ fontWeight: 700 }}>{inr(avail)}</div>
              </div>
              <div>
                <div style={{ color: '#94A3B8' }}>Margin Required</div>
                <div className="mono" style={{ fontWeight: 700 }}>{inr(marginReq)}</div>
              </div>
            </div>

            <button
              type="submit"
              disabled={insufficient}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '10px 22px', borderRadius: 8, border: 'none', cursor: insufficient ? 'not-allowed' : 'pointer',
                background: accent, color: '#FFFFFF', fontWeight: 800, fontSize: 13.5, opacity: insufficient ? 0.5 : 1,
              }}
            >
              <FiCheckCircle size={15} />
              {isBuy ? `BUY ${qty}` : `SELL ${qty}`}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
