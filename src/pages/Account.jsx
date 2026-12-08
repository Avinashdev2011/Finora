import { useEffect, useState, useMemo } from 'react';
import {
  FiUser, FiShield, FiCheckCircle, FiMail, FiPhone, FiDollarSign,
  FiSliders, FiActivity, FiLogOut, FiArrowLeft, FiDownload,
  FiGlobe, FiLayers, FiSun, FiMoon, FiFileText, FiTrendingUp,
  FiCalendar, FiAward
} from 'react-icons/fi';
import {
  useLive, getS, equity, available, blocked, dayPnl, unreal,
  syncServerWallet, mutate, notify, exportData, exportTradesCSV
} from '../lib/engine.js';
import { applyTheme } from '../components/Shell.jsx';
import {
  useAuth, logout, sendEmailOtp, sendPhoneOtp, updateAccountContact
} from '../lib/auth.js';
import { go } from '../lib/router.jsx';
import { inr, sg, dt } from '../lib/util.js';
import { PLANS, TOPUP_AMOUNT, TOPUP_COST_INR, getUserPlanInfo } from '../lib/plans.js';

export default function Account() {
  useLive();
  const S = getS();
  const user = useAuth();

  // 'overview' | 'trades' | 'pnl' | 'statements' | 'plans' | 'profile'
  const [view, setView] = useState('overview');
  const [range, setRange] = useState('month');
  const [groupBy, setGroupBy] = useState('date');
  const [billing, setBilling] = useState('monthly');

  // Contact OTP update state
  const [otpChannel, setOtpChannel] = useState('');
  const [otpTarget, setOtpTarget] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpErr, setOtpErr] = useState('');

  // Secure Payment Checkout Modal state
  const [payModal, setPayModal] = useState(null);
  const [payStep, setPayStep] = useState('details'); // 'details' | 'verify'
  const [payMethod, setPayMethod] = useState('phonepe');
  const [payInput, setPayInput] = useState('trader@okaxis');
  const [payUtr, setPayUtr] = useState('');
  const [payBusy, setPayBusy] = useState(false);
  const [payErr, setPayErr] = useState('');

  useEffect(() => {
    if (user?.email) syncServerWallet(user.email);
  }, [user?.email]);

  const trades = S.trades || [];
  const ledger = S.ledger || [];

  const filteredTrades = useMemo(() => {
    const now = Date.now();
    const days = range === 'week' ? 7 : range === '15d' ? 15 : range === 'month' ? 30 : range === '3m' ? 90 : 365;
    const cutoff = now - days * 86400000;
    return trades.filter((t) => (t.ts || 0) >= cutoff);
  }, [trades, range]);

  const tradeStats = useMemo(() => {
    let totalCharges = 0;
    let totalRealized = 0;
    filteredTrades.forEach((t) => {
      totalCharges += Number(t.charges || 0);
      totalRealized += Number(t.realized || 0);
    });
    return {
      count: filteredTrades.length,
      brokerage: 0,
      charges: totalCharges,
      realized: totalRealized,
      netRealized: totalRealized - totalCharges,
    };
  }, [filteredTrades]);

  if (!user) {
    return (
      <div style={{ minHeight: '100vh', background: '#000000', color: '#FFFFFF', display: 'grid', placeItems: 'center', padding: 24 }}>
        <div style={{ background: '#111318', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12, padding: 28, textAlign: 'center', maxWidth: 380, width: '100%' }}>
          <h2 style={{ margin: '0 0 8px' }}>Sign In Required</h2>
          <p style={{ fontSize: 13, color: '#94A3B8', marginBottom: 18 }}>Sign in to view your Fiona Account, Reports, and P&amp;L statements.</p>
          <button className="btn pri" style={{ width: '100%', justifyContent: 'center' }} onClick={() => go('/login')}>
            Go to Sign In
          </button>
        </div>
      </div>
    );
  }

  const name = user.name || 'Trader';
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'TR';
  const eq = equity();
  const avail = available();
  const blk = blocked();
  const day = dayPnl();
  const unr = unreal();
  const planInfo = getUserPlanInfo(user, S);

  const openTopupCheckout = () => {
    setPayErr('');
    setPayBusy(false);
    setPayModal({
      kind: 'topup',
      title: 'Virtual Capital Top-Up (+₹5,00,000)',
      amountInr: TOPUP_COST_INR,
    });
  };

  const openPlanCheckout = (pl) => {
    if (pl.id === planInfo.planId) return;
    if (pl.id === 'free') {
      mutate((st) => { st.planId = 'free'; });
      notify('Switched active plan to Starter Free', 'ok');
      return;
    }
    const amt = pl.id === 'pro'
      ? (billing === 'annual' ? 1999 : 299)
      : (billing === 'annual' ? 3499 : 499);
    setPayErr('');
    setPayBusy(false);
    setPayModal({
      kind: 'plan',
      planId: pl.id,
      title: `${pl.name} (${billing === 'annual' ? 'Annual' : 'Monthly'})`,
      amountInr: amt,
    });
  };

  const handleProceedToVerify = async () => {
    const v = payInput.trim();
    if (payMethod === 'upi' && !v.includes('@')) {
      setPayErr('Enter a valid UPI ID (e.g. name@okaxis)');
      return;
    }
    if (payMethod === 'card' && v.replace(/\s+/g, '').length < 12) {
      setPayErr('Enter a valid 16-digit card number');
      return;
    }
    if (!v) {
      setPayErr('Please enter payment details');
      return;
    }
    setPayBusy(true);
    setPayErr('');
    try {
      const res = await fetch('/api/payment/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountInr: payModal.amountInr,
          kind: payModal.kind,
          planId: payModal.planId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.order?.orderId) {
        setPayErr(data?.error || 'Could not create payment order. Try again.');
        setPayBusy(false);
        return;
      }
      if (data.redirectUrl) {
        window.location.href = data.redirectUrl;
        return;
      }
      setPayModal((prev) => (prev ? { ...prev, orderId: data.order.orderId } : prev));
      setPayUtr('');
      setPayStep('verify');
    } catch (err) {
      setPayErr('Payment gateway unreachable. Please try again.');
    } finally {
      setPayBusy(false);
    }
  };

  const handleConfirmPayment = async () => {
    const utr = payUtr.trim().toUpperCase();
    if (!/^[A-Z0-9]{8,24}$/.test(utr)) {
      setPayErr('Enter a valid 8–24 character UTR / Transaction Reference ID after completing payment');
      return;
    }
    setPayBusy(true);
    setPayErr('');
    try {
      const res = await fetch('/api/payment/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: payModal.orderId,
          utr,
          method: payMethod,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setPayErr(data?.error || 'Payment verification failed.');
        setPayBusy(false);
        return;
      }
      const txnId = data.txnId || utr;
      if (payModal.kind === 'topup') {
        mutate((st) => {
          st.cash = (st.cash || 0) + TOPUP_AMOUNT;
          st.ledger = st.ledger || [];
          st.ledger.unshift({
            ts: Date.now(),
            type: 'TOPUP',
            note: `Virtual Top-Up (+${inr(TOPUP_AMOUNT)}) · Paid ₹${payModal.amountInr} (UTR: ${txnId})`,
            amt: TOPUP_AMOUNT,
            bal: st.cash,
          });
        });
        notify(`Payment ₹${payModal.amountInr} verified (UTR: ${txnId}). Added +${inr(TOPUP_AMOUNT)} virtual capital!`, 'ok');
      } else {
        mutate((st) => {
          st.planId = payModal.planId;
          st.ledger = st.ledger || [];
          st.ledger.unshift({
            ts: Date.now(),
            type: 'PLAN',
            note: `${payModal.title} · Paid ₹${payModal.amountInr} (UTR: ${txnId})`,
            amt: 0,
            bal: st.cash || 0,
          });
        });
        notify(`Payment ₹${payModal.amountInr} verified (UTR: ${txnId}). Plan upgraded!`, 'ok');
      }
      setPayStep('details');
      setPayUtr('');
      setPayModal(null);
    } catch (err) {
      setPayErr('Payment verification failed. Please try again.');
    } finally {
      setPayBusy(false);
    }
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setOtpErr('');
    setOtpBusy(true);
    try {
      const fn = otpChannel === 'email' ? sendEmailOtp : sendPhoneOtp;
      const r = await fn(otpTarget.trim());
      if (r?.ok) notify(`Verification code sent to ${otpTarget}`, 'ok');
      else setOtpErr(r?.msg || 'Failed to send code');
    } catch {
      setOtpErr('Could not send OTP');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setOtpErr('');
    setOtpBusy(true);
    try {
      const r = await updateAccountContact({ channel: otpChannel, target: otpTarget.trim(), code: otpCode.trim() });
      if (r?.ok) {
        notify(`${otpChannel === 'email' ? 'Email' : 'Phone'} updated & verified`, 'ok');
        setOtpChannel('');
        setOtpCode('');
      } else {
        setOtpErr(r?.msg || 'Invalid verification code');
      }
    } catch {
      setOtpErr('Verification failed');
    } finally {
      setOtpBusy(false);
    }
  };

  const cardStyle = {
    background: '#111318',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    padding: 18,
    minWidth: 0,
    boxSizing: 'border-box',
  };

  return (
    <div style={{ minHeight: '100vh', width: '100%', background: '#000000', color: '#FFFFFF', fontFamily: 'var(--font-text, Inter, sans-serif)', overflowX: 'clip' }}>
      {/* Top Angel-One-Style Header Bar */}
      <header style={{
        background: '#0A0C10', borderBottom: '1px solid rgba(255,255,255,0.1)',
        padding: '12px clamp(14px, 3vw, 32px)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <button type="button" className="btn ghost sm" onClick={() => go('/dashboard')}>
            <FiArrowLeft size={14} /> Dashboard
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 34, height: 34, borderRadius: 8, background: '#6E52FA', color: '#FFFFFF',
              display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 13,
            }}>{initials}</div>
            <div>
              <div style={{ fontSize: 14.5, fontWeight: 700 }}>{name}</div>
              <div style={{ fontSize: 11.5, color: '#94A3B8' }}>
                {planInfo.isTrialActive ? `14-Day Pro Trial · ${planInfo.trialDaysLeft}d left` : planInfo.displayPlan.name}
              </div>
            </div>
          </div>
        </div>

        {/* Sub-view Quick Navigation (Matching Angel One Top Tabs) */}
        <nav style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {[
            ['overview', 'Account'],
            ['trades', 'Trades & Charges'],
            ['pnl', 'Profit & Loss'],
            ['statements', 'Statements'],
            ['plans', 'Plans'],
            ['profile', 'Profile'],
          ].map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              style={{
                background: 'transparent', border: 'none', cursor: 'pointer', fontFamily: 'inherit',
                padding: '8px 10px', fontSize: 13, fontWeight: view === id ? 700 : 500,
                color: view === id ? '#FFFFFF' : '#94A3B8',
                borderBottom: view === id ? '2px solid #6E52FA' : '2px solid transparent',
                whiteSpace: 'nowrap',
              }}
            >
              {lbl}
            </button>
          ))}
          <button type="button" className="btn ghost sm" style={{ color: '#F23645' }} onClick={() => { logout(); go('/welcome'); }}>
            <FiLogOut size={13} /> Sign Out
          </button>
        </nav>
      </header>

      <main style={{ width: '100%', maxWidth: 1380, margin: '0 auto', padding: '22px clamp(14px, 3vw, 32px) 56px', boxSizing: 'border-box' }}>

        {/* VIEW 1: ACCOUNT OVERVIEW (Matches Angel One Account Hub) */}
        {view === 'overview' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            {/* Balance & Margin Banner */}
            <div style={{ ...cardStyle, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
              <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 12, color: '#94A3B8' }}>Net Account Equity</div>
                  <div className="mono" style={{ fontSize: 26, fontWeight: 800, color: '#FFFFFF' }}>{inr(eq)}</div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: '#94A3B8' }}>Available Margin</div>
                  <div className="mono" style={{ fontSize: 20, fontWeight: 700, color: '#089981' }}>{inr(avail)}</div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: '#94A3B8' }}>Blocked Margin</div>
                  <div className="mono" style={{ fontSize: 18, fontWeight: 700, color: '#FFFFFF' }}>{inr(blk)}</div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: '#94A3B8' }}>Day&apos;s P&amp;L</div>
                  <div className="mono" style={{ fontSize: 18, fontWeight: 700, color: day >= 0 ? '#089981' : '#F23645' }}>{sg(day)}</div>
                </div>
              </div>
              <button type="button" className="btn pri" onClick={openTopupCheckout}>
                + Increase Capital (+₹5,00,000 · ₹{TOPUP_COST_INR})
              </button>
            </div>

            {/* Reports Section (4 Horizontal Cards) */}
            <section>
              <h2 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 12px' }}>Reports</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
                {[
                  ['trades', 'Trades & Charges', FiFileText, '#6E52FA'],
                  ['statements', 'Statements', FiActivity, '#6E52FA'],
                  ['pnl', 'Profit & Loss', FiTrendingUp, '#089981'],
                  ['download', 'Download Reports', FiDownload, '#6E52FA'],
                ].map(([id, title, Icon, col]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      if (id === 'download') { exportTradesCSV(); notify('Trade report CSV downloaded', 'ok'); }
                      else setView(id);
                    }}
                    style={{
                      ...cardStyle, display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer',
                      textAlign: 'left', color: '#FFFFFF', fontFamily: 'inherit',
                    }}
                  >
                    <span style={{
                      width: 34, height: 34, borderRadius: '50%', background: 'rgba(110,82,250,0.16)',
                      color: col, display: 'grid', placeItems: 'center', flexShrink: 0,
                    }}>
                      <Icon size={16} />
                    </span>
                    <span style={{ fontSize: 14, fontWeight: 600 }}>{title}</span>
                  </button>
                ))}
              </div>
            </section>

            {/* Margin, Plans & Incentives (3 Horizontal Feature Cards) */}
            <section>
              <h2 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 12px' }}>Margin &amp; Subscription</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
                <div style={{ ...cardStyle, cursor: 'pointer' }} onClick={openTopupCheckout}>
                  <div style={{ fontSize: 14.5, fontWeight: 700, marginBottom: 4 }}>Add Virtual Margin (+₹5,00,000)</div>
                  <div style={{ fontSize: 12.5, color: '#94A3B8' }}>Top up your paper trading balance anytime for ₹50</div>
                </div>
                <div style={{ ...cardStyle, cursor: 'pointer', borderColor: 'rgba(110,82,250,0.45)' }} onClick={() => setView('plans')}>
                  <div style={{ fontSize: 14.5, fontWeight: 700, marginBottom: 4, color: '#6E52FA' }}>
                    {planInfo.isTrialActive ? `Pro Trial (${planInfo.trialDaysLeft}d left)` : planInfo.displayPlan.name}
                  </div>
                  <div style={{ fontSize: 12.5, color: '#94A3B8' }}>View Starter Free, Pro Trader &amp; Quant Desk plans</div>
                </div>
                <div style={{ ...cardStyle, cursor: 'pointer' }} onClick={() => setView('profile')}>
                  <div style={{ fontSize: 14.5, fontWeight: 700, marginBottom: 4 }}>Verified Identity &amp; Security</div>
                  <div style={{ fontSize: 12.5, color: '#089981' }}>Email &amp; Mobile OTP Verified</div>
                </div>
              </div>
            </section>

            {/* Quick Settings */}
            <section>
              <h2 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 12px' }}>Quick Settings</h2>
              <div style={{ ...cardStyle, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>Appearance Preference</div>
                    <div style={{ fontSize: 12, color: '#94A3B8' }}>Choose your terminal theme</div>
                  </div>
                  <div className="to-seg">
                    {[['dark', 'Dark', FiMoon], ['light', 'Light', FiSun]].map(([th, lbl, Icon]) => (
                      <button
                        key={th}
                        type="button"
                        className={(S.theme || 'dark') === th ? 'active' : ''}
                        onClick={() => { mutate((st) => { st.theme = th; }); applyTheme(th); notify(`Theme set to ${lbl}`, 'ok'); }}
                      >
                        <Icon size={13} /> {lbl}
                      </button>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>Export Portfolio Backup</div>
                    <div style={{ fontSize: 12, color: '#94A3B8' }}>Download JSON state or Tradebook CSV</div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="btn ghost sm" onClick={() => { exportData(); notify('JSON exported', 'ok'); }}>JSON</button>
                    <button type="button" className="btn ghost sm" onClick={() => { exportTradesCSV(); notify('CSV exported', 'ok'); }}>CSV</button>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* VIEW 2: TRADES AND CHARGES (Matches Angel One Trades & Charges Detail View) */}
        {view === 'trades' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <h1 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 8px' }}>Trades and Charges Details</h1>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 12, color: '#94A3B8', marginRight: 4 }}>Date Range:</span>
                  {[['week', 'Week'], ['15d', '15 Days'], ['month', 'Month'], ['3m', '3 Months'], ['year', 'Year']].map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      className={'btn sm ' + (range === k ? 'pri' : 'ghost')}
                      onClick={() => setRange(k)}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
              <button type="button" className="btn ghost sm" onClick={() => { exportTradesCSV(); notify('Trade history downloaded', 'ok'); }}>
                <FiDownload size={13} /> DOWNLOAD TRADE HISTORY
              </button>
            </div>

            <div style={{ ...cardStyle, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16 }}>
              <div>
                <div style={{ fontSize: 12, color: '#94A3B8' }}>Total Trades</div>
                <div className="mono" style={{ fontSize: 20, fontWeight: 800, marginTop: 4 }}>{tradeStats.count}</div>
              </div>
              <div>
                <div style={{ fontSize: 12, color: '#94A3B8' }}>Total Brokerage (Paper)</div>
                <div className="mono" style={{ fontSize: 20, fontWeight: 800, color: '#089981', marginTop: 4 }}>₹0.00</div>
              </div>
              <div>
                <div style={{ fontSize: 12, color: '#94A3B8' }}>Total Charges</div>
                <div className="mono" style={{ fontSize: 20, fontWeight: 800, marginTop: 4 }}>₹{tradeStats.charges.toFixed(2)}</div>
              </div>
            </div>

            <div style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                <span style={{ fontSize: 13, color: '#94A3B8' }}>Trades &amp; Charges Summary ({filteredTrades.length} executions)</span>
                <div className="to-seg">
                  <button type="button" className={groupBy === 'date' ? 'active' : ''} onClick={() => setGroupBy('date')}>Date-Wise View</button>
                  <button type="button" className={groupBy === 'scrip' ? 'active' : ''} onClick={() => setGroupBy('scrip')}>Scrip-Wise View</button>
                </div>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table className="tbl" style={{ width: '100%' }}>
                  <thead>
                    <tr>
                      <th>Time / Date</th>
                      <th>Symbol</th>
                      <th>Side</th>
                      <th className="r">Qty</th>
                      <th className="r">Price</th>
                      <th className="r">Charges</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTrades.slice(0, 20).map((t) => (
                      <tr key={t.id}>
                        <td className="mut mono">{dt(t.ts)}</td>
                        <td><b>{t.iid}</b></td>
                        <td><span className={'tag ' + (t.side === 'BUY' ? 'buy' : 'sell')}>{t.side}</span></td>
                        <td className="r mono">{t.qty}</td>
                        <td className="r mono">₹{Number(t.price || 0).toFixed(2)}</td>
                        <td className="r mono">₹{Number(t.charges || 0).toFixed(2)}</td>
                      </tr>
                    ))}
                    {!filteredTrades.length && (
                      <tr><td colSpan={6} style={{ textAlign: 'center', padding: 24, color: '#94A3B8' }}>No trades executed in this date range.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* VIEW 3: PROFIT AND LOSS (Matches Angel One P&L Detail View) */}
        {view === 'pnl' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <h1 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 8px' }}>Profit and Loss Details</h1>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 12, color: '#94A3B8', marginRight: 4 }}>Date Range:</span>
                  {[['week', 'Week'], ['15d', '15 Days'], ['month', 'Month'], ['3m', '3 Months'], ['year', 'Year']].map(([k, lbl]) => (
                    <button key={k} type="button" className={'btn sm ' + (range === k ? 'pri' : 'ghost')} onClick={() => setRange(k)}>{lbl}</button>
                  ))}
                </div>
              </div>
              <button type="button" className="btn ghost sm" onClick={() => { exportTradesCSV(); notify('P&L statement downloaded', 'ok'); }}>
                <FiDownload size={13} /> DOWNLOAD P&amp;L STATEMENT
              </button>
            </div>

            <div style={{ ...cardStyle, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16 }}>
              <div>
                <div style={{ fontSize: 12, color: '#94A3B8' }}>Realized P/L</div>
                <div className="mono" style={{ fontSize: 20, fontWeight: 800, color: tradeStats.realized >= 0 ? '#089981' : '#F23645', marginTop: 4 }}>
                  {sg(tradeStats.realized)}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 12, color: '#94A3B8' }}>Total Charges</div>
                <div className="mono" style={{ fontSize: 20, fontWeight: 800, marginTop: 4 }}>₹{tradeStats.charges.toFixed(2)}</div>
              </div>
              <div>
                <div style={{ fontSize: 12, color: '#94A3B8' }}>Net Realized P/L</div>
                <div className="mono" style={{ fontSize: 20, fontWeight: 800, color: tradeStats.netRealized >= 0 ? '#089981' : '#F23645', marginTop: 4 }}>
                  {sg(tradeStats.netRealized)}
                </div>
              </div>
            </div>

            <div style={cardStyle}>
              <div style={{ fontSize: 13, color: '#94A3B8', marginBottom: 12 }}>Realized Trade P&amp;L Breakdown</div>
              <div style={{ overflowX: 'auto' }}>
                <table className="tbl" style={{ width: '100%' }}>
                  <thead>
                    <tr>
                      <th>Instrument</th>
                      <th className="r">Qty</th>
                      <th className="r">Realized P/L</th>
                      <th className="r">Charges</th>
                      <th className="r">Net P/L</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTrades.slice(0, 20).map((t) => {
                      const net = Number(t.realized || 0) - Number(t.charges || 0);
                      return (
                        <tr key={t.id}>
                          <td><b>{t.iid}</b></td>
                          <td className="r mono">{t.qty}</td>
                          <td className="r mono" style={{ color: (t.realized || 0) >= 0 ? '#089981' : '#F23645' }}>{sg(t.realized || 0)}</td>
                          <td className="r mono">₹{Number(t.charges || 0).toFixed(2)}</td>
                          <td className="r mono" style={{ color: net >= 0 ? '#089981' : '#F23645' }}>{sg(net)}</td>
                        </tr>
                      );
                    })}
                    {!filteredTrades.length && (
                      <tr><td colSpan={5} style={{ textAlign: 'center', padding: 24, color: '#94A3B8' }}>No closed trades in this period.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* VIEW 4: STATEMENTS / LEDGER */}
        {view === 'statements' && (
          <div style={cardStyle}>
            <h1 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 12px' }}>Statement - Ledger</h1>
            <div style={{ overflowX: 'auto' }}>
              <table className="tbl" style={{ width: '100%' }}>
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Type</th>
                    <th>Note</th>
                    <th className="r">Amount</th>
                    <th className="r">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.slice(0, 20).map((row, idx) => (
                    <tr key={idx}>
                      <td className="mut mono">{dt(row.ts)}</td>
                      <td><span className="acct-ledger-tag">{row.type}</span></td>
                      <td>{row.note}</td>
                      <td className={'r mono ' + (row.amt >= 0 ? 'up' : 'dn')}>{sg(row.amt)}</td>
                      <td className="r mono">{inr(row.bal)}</td>
                    </tr>
                  ))}
                  {!ledger.length && (
                    <tr><td colSpan={5} style={{ textAlign: 'center', padding: 24, color: '#94A3B8' }}>No ledger entries yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* VIEW 5: PLANS */}
        {view === 'plans' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
              <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>Subscription Plans</h1>
              <div className="to-seg">
                <button type="button" className={billing === 'monthly' ? 'active' : ''} onClick={() => setBilling('monthly')}>Monthly</button>
                <button type="button" className={billing === 'annual' ? 'active' : ''} onClick={() => setBilling('annual')}>Annual (Save 44%)</button>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
              {[
                { pl: PLANS.free, price: '₹0', period: '/ forever', features: ['₹5,00,000 Virtual Capital', '14-day Pro trial on signup', '1 Chart · 3 Indicators'] },
                { pl: PLANS.pro, featured: true, price: billing === 'annual' ? '₹1,999' : '₹299', period: billing === 'annual' ? '/ year' : '/ month', features: ['₹25,00,000 Virtual Capital', '4-Chart Split · 123+ Studies', 'Option Greeks & Backtester'] },
                { pl: PLANS.quant, price: billing === 'annual' ? '₹3,499' : '₹499', period: billing === 'annual' ? '/ year' : '/ month', features: ['₹50,00,000 Virtual Capital', '8-Chart Matrix Terminal', 'Python SDK & Webhooks'] },
              ].map(({ pl, featured, price, period, features }) => {
                const isCurrent = planInfo.planId === pl.id;
                return (
                  <div key={pl.id} style={{ ...cardStyle, borderColor: isCurrent || featured ? '#6E52FA' : 'rgba(255,255,255,0.1)', display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: 16 }}>{pl.name}</strong>
                      {featured && <span style={{ fontSize: 10.5, fontWeight: 700, padding: '3px 9px', borderRadius: 9999, background: '#6E52FA', color: '#FFFFFF' }}>POPULAR</span>}
                    </div>
                    <div className="mono" style={{ fontSize: 28, fontWeight: 800 }}>{price} <span style={{ fontSize: 13, color: '#94A3B8', fontWeight: 500 }}>{period}</span></div>
                    <button type="button" className={'btn ' + (featured || isCurrent ? 'pri' : 'ghost')} disabled={isCurrent} onClick={() => openPlanCheckout(pl)}>
                      {isCurrent ? 'Current Plan' : `Select ${pl.name}`}
                    </button>
                    {features.map((f) => (
                      <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#E2E8F0' }}>
                        <FiCheckCircle size={13} style={{ color: '#6E52FA', flexShrink: 0 }} /> {f}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* VIEW 6: PROFILE & CONTACT VERIFICATION */}
        {view === 'profile' && (
          <div style={{ ...cardStyle, maxWidth: 720 }}>
            <h1 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 16px' }}>Verified Profile &amp; Contacts</h1>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, padding: 12, background: '#000000', borderRadius: 10, border: '1px solid rgba(255,255,255,0.08)' }}>
                <div>
                  <div style={{ fontSize: 11.5, color: '#94A3B8' }}>Email</div>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{user.email || 'Not linked'}</div>
                </div>
                <button type="button" className="btn ghost sm" onClick={() => { setOtpChannel(otpChannel === 'email' ? '' : 'email'); setOtpTarget(user.email || ''); setOtpErr(''); }}>
                  {otpChannel === 'email' ? 'Cancel' : 'Change Email'}
                </button>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, padding: 12, background: '#000000', borderRadius: 10, border: '1px solid rgba(255,255,255,0.08)' }}>
                <div>
                  <div style={{ fontSize: 11.5, color: '#94A3B8' }}>Mobile</div>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{user.phone ? `+91 ${user.phone}` : 'Not linked'}</div>
                </div>
                <button type="button" className="btn ghost sm" onClick={() => { setOtpChannel(otpChannel === 'phone' ? '' : 'phone'); setOtpTarget(user.phone || ''); setOtpErr(''); }}>
                  {otpChannel === 'phone' ? 'Cancel' : 'Change Phone'}
                </button>
              </div>
            </div>
            {otpChannel && (
              <div style={{ marginTop: 14, padding: 14, background: '#000000', borderRadius: 10, border: '1px solid rgba(110,82,250,0.4)' }}>
                <form onSubmit={handleSendOtp} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                  <input className="inp" style={{ flex: 1, minWidth: 180 }} value={otpTarget} onChange={(e) => setOtpTarget(e.target.value)} />
                  <button type="submit" className="btn pri sm" disabled={otpBusy}>Send OTP</button>
                </form>
                <form onSubmit={handleVerifyOtp} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input className="inp" style={{ flex: 1, minWidth: 140 }} placeholder="6-digit OTP" value={otpCode} onChange={(e) => setOtpCode(e.target.value)} />
                  <button type="submit" className="btn pri sm" disabled={otpBusy}>Verify</button>
                </form>
                {otpErr && <div style={{ color: '#F23645', fontSize: 12, marginTop: 8 }}>{otpErr}</div>}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Secure Payment Checkout Modal */}
      {payModal && (
        <div
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0, 0, 0, 0.78)',
            backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center',
            justifyContent: 'center', zIndex: 1200, padding: 16,
          }}
          onClick={() => { if (!payBusy) { setPayStep('details'); setPayUtr(''); setPayErr(''); setPayModal(null); } }}
        >
          <div style={{ ...cardStyle, width: '100%', maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
                <FiShield size={15} style={{ color: '#6E52FA' }} />
                <span>Fiona Secure Checkout</span>
              </div>
              <button type="button" className="btn ghost sm" disabled={payBusy} onClick={() => { setPayStep('details'); setPayUtr(''); setPayErr(''); setPayModal(null); }}>Close</button>
            </div>
            <div style={{
              background: 'rgba(110,82,250,0.12)', border: '1px solid rgba(110,82,250,0.3)',
              borderRadius: 10, padding: '12px 14px', marginBottom: 14,
              display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10,
            }}>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>{payModal.title}</div>
                <div style={{ fontSize: 11.5, color: '#94A3B8' }}>
                  {payStep === 'details' ? 'Step 1 of 2 · Enter payment method' : 'Step 2 of 2 · Verify completed payment'}
                </div>
              </div>
              <div className="mono" style={{ fontSize: 20, fontWeight: 800, color: '#6E52FA' }}>₹{payModal.amountInr}</div>
            </div>

            {payStep === 'details' ? (
              <>
                <div className="to-seg" style={{ marginBottom: 12, width: '100%' }}>
                  {[['phonepe', 'PhonePe'], ['upi', 'UPI'], ['card', 'Card'], ['nb', 'NetBanking']].map(([m, lbl]) => (
                    <button
                      key={m}
                      type="button"
                      className={payMethod === m ? 'active' : ''}
                      style={{ flex: 1 }}
                      onClick={() => {
                        setPayMethod(m);
                        setPayErr('');
                        setPayInput(m === 'upi' ? 'trader@okaxis' : m === 'card' ? '4532 8910 2345 6789' : 'HDFC Bank');
                      }}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: 12, marginBottom: 6, color: '#94A3B8' }}>
                    {payMethod === 'upi' ? 'Enter UPI ID (GPay / PhonePe / Paytm)' : payMethod === 'card' ? 'Debit / Credit Card Number' : 'Select Bank'}
                  </label>
                  <input
                    type="text"
                    className="inp"
                    style={{ width: '100%', boxSizing: 'border-box' }}
                    value={payInput}
                    disabled={payBusy}
                    onChange={(e) => { setPayInput(e.target.value); setPayErr(''); }}
                  />
                  {payErr && <div style={{ color: '#F23645', fontSize: 12, marginTop: 6 }}>{payErr}</div>}
                </div>
                <button
                  type="button"
                  className="btn pri"
                  style={{ width: '100%', justifyContent: 'center' }}
                  disabled={payBusy}
                  onClick={handleProceedToVerify}
                >
                  Proceed to Pay ₹{payModal.amountInr}.00
                </button>
              </>
            ) : (
              <>
                <div style={{
                  background: '#080808', border: '1px solid #222', borderRadius: 10,
                  padding: '12px 14px', marginBottom: 14, fontSize: 12, color: '#94A3B8', lineHeight: 1.5,
                }}>
                  <div>Payment request sent to <strong style={{ color: '#FFFFFF' }}>{payInput}</strong> ({payMethod.toUpperCase()}).</div>
                  <div style={{ marginTop: 4 }}>Complete the ₹{payModal.amountInr}.00 payment in your app, then enter the <strong style={{ color: '#FFFFFF' }}>UTR / Transaction Reference ID</strong> below to credit your account.</div>
                </div>
                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: 12, marginBottom: 6, color: '#94A3B8' }}>
                    UTR / Transaction Reference ID
                  </label>
                  <input
                    type="text"
                    className="inp mono"
                    placeholder="e.g. 432198765432"
                    style={{ width: '100%', boxSizing: 'border-box' }}
                    value={payUtr}
                    disabled={payBusy}
                    onChange={(e) => { setPayUtr(e.target.value); setPayErr(''); }}
                  />
                  {payErr && <div style={{ color: '#F23645', fontSize: 12, marginTop: 6 }}>{payErr}</div>}
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    className="btn ghost"
                    style={{ flex: 1, justifyContent: 'center' }}
                    disabled={payBusy}
                    onClick={() => { setPayStep('details'); setPayErr(''); }}
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    className="btn pri"
                    style={{ flex: 2, justifyContent: 'center' }}
                    disabled={payBusy || payUtr.trim().length < 8}
                    onClick={handleConfirmPayment}
                  >
                    {payBusy ? 'Verifying UTR...' : `Verify & Credit ₹${payModal.amountInr}`}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
