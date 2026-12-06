import { useEffect, useState } from 'react';
import {
  FiUser, FiShield, FiCheckCircle, FiMail, FiPhone, FiDollarSign,
  FiSliders, FiActivity, FiLogOut, FiArrowLeft, FiDownload,
  FiGlobe, FiLayers, FiSun, FiMoon, FiCheck, FiArrowRight
} from 'react-icons/fi';
import {
  useLive, getS, equity, available, blocked, dayPnl, unreal, holdMV, mfValue,
  syncServerWallet, mutate, notify, exportData, exportTradesCSV
} from '../lib/engine.js';
import { M } from '../lib/market.js';
import { applyTheme } from '../components/Shell.jsx';
import {
  useAuth, logout, sendEmailOtp, sendPhoneOtp, updateAccountContact
} from '../lib/auth.js';
import { go } from '../lib/router.jsx';
import { inr, sg, cl, dt } from '../lib/util.js';
import { PLANS, TOPUP_AMOUNT, TOPUP_COST_INR, getUserPlanInfo } from '../lib/plans.js';

const TABS = [
  { id: 'profile', label: 'Profile', Icon: FiUser },
  { id: 'funds', label: 'Virtual Funds', Icon: FiDollarSign },
  { id: 'plans', label: 'Plans & Billing', Icon: FiLayers },
  { id: 'prefs', label: 'Preferences', Icon: FiSliders },
  { id: 'ledger', label: 'Activity Ledger', Icon: FiActivity },
];

export default function Account() {
  useLive();
  const S = getS();
  const user = useAuth();

  const [tab, setTab] = useState('profile');
  const [billing, setBilling] = useState('monthly');

  // Contact OTP update state
  const [otpChannel, setOtpChannel] = useState('');
  const [otpTarget, setOtpTarget] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpErr, setOtpErr] = useState('');

  // Secure Payment Checkout Modal state
  const [payModal, setPayModal] = useState(null);
  const [payMethod, setPayMethod] = useState('upi');
  const [payInput, setPayInput] = useState('trader@okaxis');
  const [payBusy, setPayBusy] = useState(false);
  const [payErr, setPayErr] = useState('');

  useEffect(() => {
    if (user?.email) syncServerWallet(user.email);
  }, [user?.email]);

  if (!user) {
    return (
      <div style={{ minHeight: '100vh', background: '#0B0D12', color: '#F8FAFC', display: 'grid', placeItems: 'center', padding: 24 }}>
        <div style={{ background: '#12151E', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: 28, textAlign: 'center', maxWidth: 380, width: '100%' }}>
          <h2 style={{ margin: '0 0 8px' }}>Sign In Required</h2>
          <p className="mut sm" style={{ marginBottom: 18 }}>Please sign in to access your Fiona profile &amp; workspace settings.</p>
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
  const holdingsVal = holdMV();
  const mfVal = mfValue();
  const planInfo = getUserPlanInfo(user, S);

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

  const handleConfirmPayment = () => {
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
    setTimeout(() => {
      const txnId = 'PAY_' + Date.now().toString(36).toUpperCase();
      if (payModal.kind === 'topup') {
        mutate((st) => {
          st.cash = (st.cash || 0) + TOPUP_AMOUNT;
          st.ledger = st.ledger || [];
          st.ledger.unshift({
            ts: Date.now(),
            type: 'TOPUP',
            note: `Virtual Top-Up (+${inr(TOPUP_AMOUNT)}) · Paid ₹${payModal.amountInr} (${txnId})`,
            amt: TOPUP_AMOUNT,
            bal: st.cash,
          });
        });
        notify(`Payment ₹${payModal.amountInr} verified (${txnId}). Added +${inr(TOPUP_AMOUNT)} virtual capital!`, 'ok');
      } else {
        mutate((st) => {
          st.planId = payModal.planId;
          st.ledger = st.ledger || [];
          st.ledger.unshift({
            ts: Date.now(),
            type: 'PLAN',
            note: `${payModal.title} · Paid ₹${payModal.amountInr} (${txnId})`,
            amt: 0,
            bal: st.cash || 0,
          });
        });
        notify(`Payment ₹${payModal.amountInr} verified (${txnId}). Plan upgraded!`, 'ok');
      }
      setPayBusy(false);
      setPayModal(null);
    }, 850);
  };

  return (
    <div className="acct-shell" style={{ minHeight: '100vh', width: '100%', background: '#0B0D12', color: '#F8FAFC', fontFamily: 'var(--font-text, Inter, sans-serif)', display: 'flex', flexDirection: 'column' }}>
      <div className="acct-layout" style={{ display: 'flex', flex: 1, width: '100%', margin: 0, flexWrap: 'wrap' }}>

        {/* Left SaaS Sidebar (Matches Reference Images) */}
        <aside style={{
          width: 248, flex: '0 0 248px', background: '#0F1117',
          borderRight: '1px solid rgba(255,255,255,0.08)', padding: '20px 14px',
          display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 20,
          boxSizing: 'border-box',
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 8px', marginBottom: 18 }}>
              <div style={{
                width: 34, height: 34, borderRadius: 10, background: '#6E52FA', color: '#fff',
                display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 14, flexShrink: 0,
              }}>F</div>
              <div>
                <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.2 }}>Fiona Desk</div>
                <div style={{ fontSize: 11, color: '#94A3B8' }}>
                  {planInfo.isTrialActive ? `Pro Trial · ${planInfo.trialDaysLeft}d left` : planInfo.displayPlan.name}
                </div>
              </div>
            </div>

            <div style={{ fontSize: 10.5, fontWeight: 700, color: '#64748B', letterSpacing: '0.08em', padding: '0 10px 8px' }}>
              ACCOUNT SETTINGS
            </div>
            <nav style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {TABS.map(({ id, label, Icon }) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 10, width: '100%', textAlign: 'left',
                      padding: '9px 12px', borderRadius: 10, border: 'none', cursor: 'pointer', fontFamily: 'inherit',
                      background: active ? '#1A1E2B' : 'transparent',
                      color: active ? '#FFFFFF' : '#94A3B8',
                      fontSize: 13.5, fontWeight: active ? 600 : 500, whiteSpace: 'nowrap',
                    }}
                  >
                    <Icon size={15} style={{ color: active ? '#6E52FA' : 'currentColor', flexShrink: 0 }} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>

            <div style={{ fontSize: 10.5, fontWeight: 700, color: '#64748B', letterSpacing: '0.08em', padding: '18px 10px 8px' }}>
              SHORTCUTS
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <button type="button" className="btn ghost sm" style={{ justifyContent: 'flex-start', border: 'none' }} onClick={() => go('/dashboard')}>
                <FiArrowLeft size={14} /> Back to Workstation
              </button>
              <button type="button" className="btn ghost sm" style={{ justifyContent: 'flex-start', border: 'none' }} onClick={() => go('/')}>
                <FiGlobe size={14} /> Public Website
              </button>
            </div>
          </div>

          <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
              <div style={{
                width: 32, height: 32, borderRadius: 9999, background: '#6E52FA', color: '#fff',
                display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 12, flexShrink: 0,
              }}>{initials}</div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 12.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</div>
                <div style={{ fontSize: 11, color: '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.email || ''}</div>
              </div>
            </div>
            <button type="button" className="btn ghost sm" title="Sign Out" style={{ color: '#f87171', padding: '6px 8px' }} onClick={() => { logout(); go('/welcome'); }}>
              <FiLogOut size={14} />
            </button>
          </div>
        </aside>

        {/* Main Full-Width Content Area */}
        <main style={{ flex: '1 1 560px', minWidth: 0, padding: '26px clamp(16px, 3vw, 36px) 56px', boxSizing: 'border-box' }}>

        {/* TAB 1: PROFILE */}
        {tab === 'profile' && (
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 4px' }}>Profile</h1>
            <p style={{ fontSize: 13.5, color: '#94A3B8', margin: '0 0 24px' }}>
              Manage your verified identity, contact channels, and account status.
            </p>

            {/* Profile Photo Row */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
              <div style={{
                width: 56, height: 56, borderRadius: 14, background: '#6E52FA', color: '#fff',
                display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 20, flexShrink: 0,
              }}>{initials}</div>
              <div>
                <div style={{ fontSize: 14, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span>{name}</span>
                  <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 9999, background: 'rgba(8,153,129,0.14)', color: '#10b981', fontWeight: 700 }}>
                    <FiShield size={11} style={{ verticalAlign: 'middle', marginRight: 4 }} />Verified
                  </span>
                </div>
                <div style={{ fontSize: 12, color: '#64748B', marginTop: 3 }}>UID: {user.uid || 'fiona-session'} · {user.provider || 'Email + Mobile OTP'}</div>
              </div>
            </div>

            {/* Clean Dark SaaS Fields */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16, marginBottom: 18 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#94A3B8', marginBottom: 6 }}>Full Name</label>
                <input
                  readOnly
                  value={name}
                  style={{
                    width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 10,
                    background: '#12151E', border: '1px solid rgba(255,255,255,0.1)', color: '#F8FAFC', fontSize: 13.5,
                  }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#94A3B8', marginBottom: 6 }}>Active Plan</label>
                <input
                  readOnly
                  value={planInfo.isTrialActive ? `14-Day Pro Trial (${planInfo.trialDaysLeft}d left)` : planInfo.displayPlan.name}
                  style={{
                    width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 10,
                    background: '#12151E', border: '1px solid rgba(255,255,255,0.1)', color: '#A78BFA', fontWeight: 600, fontSize: 13.5,
                  }}
                />
              </div>
            </div>

            {/* Email & Phone Rows */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 20 }}>
              <div style={{ background: '#12151E', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <FiMail size={15} style={{ color: '#94A3B8' }} />
                  <div>
                    <div style={{ fontSize: 11.5, color: '#64748B' }}>Email Address</div>
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>{user.email || 'Not linked'}</div>
                  </div>
                </div>
                <button type="button" className="btn ghost sm" onClick={() => { setOtpChannel(otpChannel === 'email' ? '' : 'email'); setOtpTarget(user.email || ''); setOtpErr(''); }}>
                  {otpChannel === 'email' ? 'Cancel' : 'Change Email'}
                </button>
              </div>

              <div style={{ background: '#12151E', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <FiPhone size={15} style={{ color: '#94A3B8' }} />
                  <div>
                    <div style={{ fontSize: 11.5, color: '#64748B' }}>Mobile Number</div>
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>{user.phone ? `+91 ${user.phone}` : 'Not linked'}</div>
                  </div>
                </div>
                <button type="button" className="btn ghost sm" onClick={() => { setOtpChannel(otpChannel === 'phone' ? '' : 'phone'); setOtpTarget(user.phone || ''); setOtpErr(''); }}>
                  {otpChannel === 'phone' ? 'Cancel' : 'Change Phone'}
                </button>
              </div>
            </div>

            {otpChannel && (
              <div style={{ background: '#12151E', border: '1px solid rgba(110,82,250,0.35)', borderRadius: 12, padding: 16 }}>
                <form onSubmit={handleSendOtp} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                  <input
                    className="inp"
                    style={{ flex: 1, minWidth: 180 }}
                    placeholder={otpChannel === 'email' ? 'new@email.com' : '10-digit mobile'}
                    value={otpTarget}
                    onChange={(e) => setOtpTarget(e.target.value)}
                  />
                  <button type="submit" className="btn pri sm" disabled={otpBusy}>Send OTP</button>
                </form>
                <form onSubmit={handleVerifyOtp} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input
                    className="inp"
                    style={{ flex: 1, minWidth: 140 }}
                    placeholder="Enter 6-digit OTP"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                  />
                  <button type="submit" className="btn pri sm" disabled={otpBusy}>Verify &amp; Save</button>
                </form>
                {otpErr && <div style={{ color: '#f87171', fontSize: 12, marginTop: 8 }}>{otpErr}</div>}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: VIRTUAL FUNDS */}
        {tab === 'funds' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, marginBottom: 22 }}>
              <div>
                <h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 4px' }}>Virtual Funds &amp; Margin</h1>
                <p style={{ fontSize: 13.5, color: '#94A3B8', margin: 0 }}>Real-time paper balance, margin utilization, and instant capital top-up.</p>
              </div>
              <button type="button" className="btn pri" onClick={openTopupCheckout}>
                + Increase Capital (+₹5,00,000 · ₹{TOPUP_COST_INR})
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
              {[
                ['Net Account Equity', inr(eq), '#6E52FA'],
                ['Available Margin', inr(avail), '#10b981'],
                ['Blocked Margin', inr(blk), '#F8FAFC'],
                ["Day's P&L", sg(day), day >= 0 ? '#10b981' : '#f87171'],
                ['Unrealized P&L', sg(unr), unr >= 0 ? '#10b981' : '#f87171'],
                ['Realized P&L', sg(S.realized || 0), (S.realized || 0) >= 0 ? '#10b981' : '#f87171'],
                ['Equity Holdings', inr(holdingsVal), '#F8FAFC'],
                ['Mutual Funds', inr(mfVal), '#F8FAFC'],
              ].map(([lbl, val, col]) => (
                <div key={lbl} style={{ background: '#12151E', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 18 }}>
                  <div style={{ fontSize: 12, color: '#94A3B8', marginBottom: 6 }}>{lbl}</div>
                  <div className="mono" style={{ fontSize: 20, fontWeight: 800, color: col }}>{val}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: PLANS & BILLING (Matching Reference 3-Column Dark Plan Layout) */}
        {tab === 'plans' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16, marginBottom: 24 }}>
              <div>
                <h1 style={{ fontSize: 24, fontWeight: 700, margin: '0 0 6px' }}>Choose the Perfect Plan for You</h1>
                <p style={{ fontSize: 13.5, color: '#94A3B8', margin: 0 }}>
                  Every account starts with a 14-day Pro trial. Upgrade or switch plans anytime.
                </p>
              </div>
              <div style={{ display: 'inline-flex', background: '#12151E', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 10, padding: 4 }}>
                {[['monthly', 'Monthly'], ['annual', 'Annually (Save 44%)']].map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setBilling(k)}
                    style={{
                      padding: '7px 14px', borderRadius: 8, border: 'none', cursor: 'pointer', fontFamily: 'inherit',
                      background: billing === k ? '#6E52FA' : 'transparent',
                      color: billing === k ? '#fff' : '#94A3B8', fontSize: 12.5, fontWeight: 600,
                    }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 18 }}>
              {[
                {
                  pl: PLANS.free,
                  price: '₹0',
                  period: '/ forever',
                  desc: 'Practice NSE & BSE price action with zero fees.',
                  features: ['₹10,00,000 Virtual Capital', '14-day Pro trial on signup', '1 Chart · 3 Indicators', '25 Watchlist · 5 Alerts', '3 Replays / month'],
                },
                {
                  pl: PLANS.pro,
                  featured: true,
                  price: billing === 'annual' ? '₹1,999' : '₹299',
                  period: billing === 'annual' ? '/ year' : '/ month',
                  desc: 'Full F&O Greeks, 4-chart split & strategy backtester.',
                  features: ['₹25,00,000 Virtual Capital', '4-Chart Split · 123+ Studies', 'Option Chain + Live Greeks', 'Unlimited 5Y Bar Replay', 'Strategy Backtester & CSV'],
                },
                {
                  pl: PLANS.quant,
                  price: billing === 'annual' ? '₹3,499' : '₹499',
                  period: billing === 'annual' ? '/ year' : '/ month',
                  desc: 'Institutional 8-chart matrix, custom formulas & API.',
                  features: ['₹50,00,000 Virtual Capital', '8-Chart Matrix Terminal', 'Python SDK & Webhooks', 'Custom Formula Studio', 'Host Battles (50 Traders)'],
                },
              ].map(({ pl, featured, price, period, desc, features }) => {
                const isCurrent = planInfo.planId === pl.id;
                return (
                  <div
                    key={pl.id}
                    style={{
                      background: featured ? 'linear-gradient(180deg, rgba(110,82,250,0.16) 0%, #12151E 55%)' : '#12151E',
                      border: isCurrent || featured ? '1px solid #6E52FA' : '1px solid rgba(255,255,255,0.08)',
                      borderRadius: 16, padding: 24, display: 'flex', flexDirection: 'column', gap: 16,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 16, fontWeight: 700 }}>{pl.name}</span>
                      {featured && <span style={{ fontSize: 10.5, fontWeight: 700, padding: '3px 9px', borderRadius: 9999, background: '#6E52FA', color: '#fff' }}>POPULAR</span>}
                    </div>
                    <p style={{ fontSize: 13, color: '#94A3B8', margin: 0, minHeight: 36 }}>{desc}</p>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                      <span className="mono" style={{ fontSize: 32, fontWeight: 800 }}>{price}</span>
                      <span style={{ fontSize: 13, color: '#94A3B8' }}>{period}</span>
                    </div>
                    <button
                      type="button"
                      className={'btn ' + (featured || isCurrent ? 'pri' : 'ghost')}
                      style={{ width: '100%', justifyContent: 'center' }}
                      disabled={isCurrent}
                      onClick={() => openPlanCheckout(pl)}
                    >
                      {isCurrent ? 'Current Plan' : `Select ${pl.name}`}
                    </button>
                    <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 9 }}>
                      <div style={{ fontSize: 11.5, fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Plan Limits</div>
                      {features.map((f) => (
                        <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#E2E8F0' }}>
                          <FiCheckCircle size={13} style={{ color: '#6E52FA', flexShrink: 0 }} />
                          <span>{f}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: PREFERENCES */}
        {tab === 'prefs' && (
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 4px' }}>Preferences</h1>
            <p style={{ fontSize: 13.5, color: '#94A3B8', margin: '0 0 22px' }}>Customize your workstation appearance and export backups.</p>
            <div style={{ background: '#12151E', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 20, display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>Workstation Theme</div>
                  <div style={{ fontSize: 12, color: '#94A3B8' }}>Switch between Obsidian Dark and Crisp Light</div>
                </div>
                <div className="to-seg">
                  {[['dark', 'Dark', FiMoon], ['light', 'Light', FiSun]].map(([th, lbl, Icon]) => (
                    <button
                      key={th}
                      type="button"
                      className={(S.theme || 'dark') === th ? 'active' : ''}
                      onClick={() => {
                        mutate((st) => { st.theme = th; });
                        applyTheme(th);
                        notify(`Theme set to ${lbl}`, 'ok');
                      }}
                    >
                      <Icon size={13} /> {lbl}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>Backup Portfolio Data</div>
                  <div style={{ fontSize: 12, color: '#94A3B8' }}>Download complete JSON state or trade history CSV</div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn ghost sm" onClick={() => { exportData(); notify('JSON backup downloaded', 'ok'); }}>Export JSON</button>
                  <button type="button" className="btn ghost sm" onClick={() => { exportTradesCSV(); notify('CSV exported', 'ok'); }}>Export CSV</button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: ACTIVITY LEDGER */}
        {tab === 'ledger' && (
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 4px' }}>Activity Ledger</h1>
            <p style={{ fontSize: 13.5, color: '#94A3B8', margin: '0 0 20px' }}>Recent virtual capital top-ups, plan activations, and settlements.</p>
            <div style={{ background: '#12151E', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, overflowX: 'auto' }}>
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
                  {(S.ledger || []).slice(0, 12).map((row, idx) => (
                    <tr key={idx}>
                      <td className="mut mono">{dt(row.ts)}</td>
                      <td><span className="acct-ledger-tag">{row.type}</span></td>
                      <td>{row.note}</td>
                      <td className={'r mono ' + (row.amt >= 0 ? 'up' : 'dn')}>{sg(row.amt)}</td>
                      <td className="r mono">{inr(row.bal)}</td>
                    </tr>
                  ))}
                  {!(S.ledger || []).length && (
                    <tr><td colSpan={5} style={{ textAlign: 'center', padding: 24, color: '#64748B' }}>No ledger activity yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
        </main>
      </div>

      {/* Secure Payment Checkout Modal */}
      {payModal && (
        <div
          style={{
            position: 'fixed', inset: 0, background: 'rgba(6, 8, 13, 0.78)',
            backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center',
            justifyContent: 'center', zIndex: 1200, padding: 16,
          }}
          onClick={() => { if (!payBusy) setPayModal(null); }}
        >
          <div
            style={{ width: '100%', maxWidth: 420, background: '#12151E', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 16, padding: 22 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
                <FiShield size={15} style={{ color: '#6E52FA' }} />
                <span>Fiona Secure Checkout</span>
              </div>
              <button type="button" className="btn ghost sm" disabled={payBusy} onClick={() => setPayModal(null)}>Close</button>
            </div>

            <div style={{
              background: 'rgba(110,82,250,0.12)', border: '1px solid rgba(110,82,250,0.28)',
              borderRadius: 12, padding: '12px 14px', marginBottom: 14,
              display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10,
            }}>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>{payModal.title}</div>
                <div style={{ fontSize: 11.5, color: '#94A3B8' }}>Instant activation after payment</div>
              </div>
              <div className="mono" style={{ fontSize: 20, fontWeight: 800, color: '#A78BFA' }}>₹{payModal.amountInr}</div>
            </div>

            <div className="to-seg" style={{ marginBottom: 12, width: '100%' }}>
              {[['upi', 'UPI'], ['card', 'Card'], ['nb', 'NetBanking']].map(([m, lbl]) => (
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
              {payErr && <div style={{ color: '#f87171', fontSize: 12, marginTop: 6 }}>{payErr}</div>}
            </div>

            <button
              type="button"
              className="btn pri"
              style={{ width: '100%', justifyContent: 'center' }}
              disabled={payBusy}
              onClick={handleConfirmPayment}
            >
              {payBusy ? `Verifying ₹${payModal.amountInr} payment...` : `Pay ₹${payModal.amountInr}.00 Securely`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
