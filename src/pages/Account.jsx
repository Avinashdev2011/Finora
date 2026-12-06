import { useEffect, useState } from 'react';
import {
  FiUser, FiShield, FiCheckCircle, FiMail, FiPhone, FiDollarSign,
  FiSliders, FiActivity, FiLogOut, FiArrowLeft,
  FiDownload, FiGlobe, FiLayers, FiServer, FiSun, FiMoon, FiKey
} from 'react-icons/fi';
import {
  useLive, getS, equity, available, blocked, dayPnl, unreal, holdMV, mfValue,
  syncServerWallet, mutate, notify, exportData, exportTradesCSV
} from '../lib/engine.js';
import { feed, angelFeed, saveAngelConfig, M } from '../lib/market.js';
import { applyTheme } from '../components/Shell.jsx';
import FreeOtpCard from '../components/FreeOtpCard.jsx';
import PhoneEmailButton from '../components/PhoneEmailButton.jsx';
import {
  useAuth,
  logout,
  sendEmailOtp,
  sendPhoneOtp,
  updateAccountContact,
  completePhoneEmailAccountUpdate
} from '../lib/auth.js';
import { getVerifyHealth } from '../lib/verify.js';
import { go } from '../lib/router.jsx';
import { inr, sg, cl, dt } from '../lib/util.js';
import { PLANS, TOPUP_AMOUNT, TOPUP_COST_INR, getUserPlanInfo } from '../lib/plans.js';

export default function Account() {
  useLive();
  const S = getS();
  const user = useAuth() || {};
  const [angelOpen, setAngelOpen] = useState(false);
  const [angelForm, setAngelForm] = useState({ apiKey: '', clientCode: angelFeed.clientCode || '', mpin: '', totpKey: '' });
  const [angelSaving, setAngelSaving] = useState(false);
  const [angelMsg, setAngelMsg] = useState('');
  const [payModal, setPayModal] = useState(null);
  const [payMethod, setPayMethod] = useState('upi');
  const [payInput, setPayInput] = useState('trader@okaxis');
  const [payBusy, setPayBusy] = useState(false);
  const [payErr, setPayErr] = useState('');

  // Inline Free OTP contact verification / update state
  const [otpChannel, setOtpChannel] = useState(''); // '' | 'email' | 'phone'
  const [otpTarget, setOtpTarget] = useState('');
  const [otpCodeInput, setOtpCodeInput] = useState('');
  const [otpSentMeta, setOtpSentMeta] = useState(null);
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpErr, setOtpErr] = useState('');
  const [phoneEmailClientId, setPhoneEmailClientId] = useState('');

  useEffect(() => {
    getVerifyHealth().then((h) => {
      if (h && h.phoneEmailClientId) setPhoneEmailClientId(String(h.phoneEmailClientId));
    }).catch(() => {});
  }, []);

  const openContactVerify = (ch) => {
    if (otpChannel === ch) {
      setOtpChannel('');
      setOtpSentMeta(null);
      setOtpErr('');
      return;
    }
    const preset = ch === 'email'
      ? (user.email || '')
      : String(user.phone || '').replace('+91', '').replace(/\D/g, '').slice(-10);
    setOtpChannel(ch);
    setOtpTarget(preset);
    setOtpCodeInput('');
    setOtpSentMeta(null);
    setOtpErr('');
  };

  const handleSendAccountOtp = async (e) => {
    e.preventDefault();
    setOtpBusy(true);
    setOtpErr('');
    try {
      const res = otpChannel === 'email'
        ? await sendEmailOtp(otpTarget)
        : await sendPhoneOtp(otpTarget, 'account-recaptcha-container');
      if (res.ok) {
        setOtpSentMeta({
          sent: true,
          code: otpChannel === 'email' ? (res.devCode || '') : '',
          previewUrl: otpChannel === 'email' ? (res.previewUrl || '') : '',
          target: otpChannel === 'email' ? otpTarget.trim().toLowerCase() : '+91 ' + otpTarget.replace(/\D/g, '').slice(-10)
        });
        notify(res.msg || 'Verification code sent', 'ok');
      } else {
        setOtpErr(res.msg || 'Could not dispatch OTP.');
      }
    } catch (err) {
      setOtpErr(err.message || 'Error sending OTP.');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleConfirmAccountOtp = async (e) => {
    e.preventDefault();
    setOtpBusy(true);
    setOtpErr('');
    try {
      const res = await updateAccountContact({ channel: otpChannel, target: otpTarget, code: otpCodeInput });
      if (res.ok) {
        notify(`${otpChannel === 'email' ? 'Email' : 'Mobile number'} verified successfully!`, 'ok');
        setOtpChannel('');
        setOtpSentMeta(null);
        setOtpCodeInput('');
      } else {
        setOtpErr(res.msg || 'Invalid or expired OTP.');
      }
    } catch (err) {
      setOtpErr(err.message || 'Verification failed.');
    } finally {
      setOtpBusy(false);
    }
  };

  useEffect(() => {
    syncServerWallet(user.email || '');
  }, [user.email]);

  const name = user.name || S.name || 'Trader';
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'TR';

  const eq = equity();
  const avail = available();
  const blk = blocked();
  const day = dayPnl();
  const unr = unreal();
  const holdingsVal = holdMV();
  const mfVal = mfValue();
  const prefs = S.tradingPrefs || {};

  const updatePref = (key, val) => {
    mutate((st) => {
      st.tradingPrefs = { ...(st.tradingPrefs || {}), [key]: val };
    });
    notify('Trading preference saved', 'ok');
  };

  const handleExportCSV = () => {
    try {
      const blob = new Blob([exportTradesCSV()], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fiona-trades-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      notify('Trade history CSV exported', 'ok');
    } catch (e) {
      notify('Could not export CSV', 'bad');
    }
  };

  const handleExport = () => {
    try {
      const blob = new Blob([exportData()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fiona-portfolio-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify('Portfolio data exported', 'ok');
    } catch (e) {
      notify('Could not export portfolio', 'bad');
    }
  };

  return (
    <div className="acct-page">
      <div id="account-recaptcha-container" style={{ position: 'fixed', bottom: 8, right: 8, zIndex: 50 }} />
      {/* Top Action Header */}
      <div className="acct-top-bar">
        <div className="acct-top-left">
          <button className="to-btn-outline" onClick={() => go('/dashboard')}>
            <FiArrowLeft size={14} />
            <span>Back to Workstation</span>
          </button>
          <div>
            <h1 className="acct-title">Account &amp; Profile</h1>
            <p className="acct-sub">Verified identity, virtual funds, trading preferences &amp; platform diagnostics</p>
          </div>
        </div>
        <div className="acct-top-actions">
          <button className="to-btn-outline" onClick={() => go('/')}>
            <FiGlobe size={14} />
            <span>Public Site</span>
          </button>
          <button className="to-btn-outline" onClick={handleExportCSV}>
            <FiDownload size={14} />
            <span>Export CSV</span>
          </button>
          <button className="to-btn-outline" onClick={handleExport}>
            <FiDownload size={14} />
            <span>Export JSON</span>
          </button>
          <button
            className="to-btn-danger"
            onClick={() => {
              logout();
              go('/welcome');
            }}
          >
            <FiLogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Main Responsive Grid */}
      <div className="acct-grid">
        {/* 1. Identity & Security Card */}
        <section className="acct-card acct-profile-card">
          <div className="acct-profile-hero">
            <div className="acct-avatar-lg">{initials}</div>
            <div className="acct-profile-meta">
              <div className="acct-name-row">
                <h2>{name}</h2>
                <span className="acct-badge-verified">
                  <FiShield size={12} /> Verified Account
                </span>
              </div>
              <div className="acct-uid mono">UID: {user.uid || 'fiona-session'}</div>
              <div className="acct-provider-tag">
                Auth Provider: <b>{user.provider || 'Email + Mobile OTP'}</b>
              </div>
            </div>
          </div>

          <div className="acct-verify-list">
            <div className="acct-verify-row">
              <div className="acct-verify-lbl">
                <FiMail size={14} />
                <div>
                  <span className="acct-lbl-sm">Primary Email Address</span>
                  <strong className="acct-val-sm">{user.email || 'Not linked'}</strong>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className={'acct-pill ' + (user.emailVerified ? 'ok' : 'warn')}>
                  <FiCheckCircle size={12} /> {user.emailVerified ? 'Verified' : 'Pending'}
                </span>
                <button
                  type="button"
                  className="to-btn-outline sm"
                  onClick={() => openContactVerify('email')}
                >
                  {otpChannel === 'email' ? 'Close' : user.emailVerified ? 'Change' : 'Verify Free'}
                </button>
              </div>
            </div>

            <div className="acct-verify-row">
              <div className="acct-verify-lbl">
                <FiPhone size={14} />
                <div>
                  <span className="acct-lbl-sm">Verified Mobile Number</span>
                  <strong className="acct-val-sm mono">{user.phone || 'Not linked'}</strong>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className={'acct-pill ' + (user.phoneVerified ? 'ok' : 'warn')}>
                  <FiCheckCircle size={12} /> {user.phoneVerified ? 'Verified' : 'Pending'}
                </span>
                <button
                  type="button"
                  className="to-btn-outline sm"
                  onClick={() => openContactVerify('phone')}
                >
                  {otpChannel === 'phone' ? 'Close' : user.phoneVerified ? 'Change' : 'Verify Free'}
                </button>
              </div>
            </div>

            {otpChannel && (
              <div className="acct-otp-inline">
                <div className="acct-otp-inline-hd">
                  <strong>
                    {otpChannel === 'email' ? 'Email OTP Verification' : 'Mobile SMS Verification'}
                  </strong>
                  <span className="free-otp-cost-pill">
                    {otpChannel === 'email' ? 'FREE · ₹0' : phoneEmailClientId ? 'Phone.Email Free' : 'Firebase SMS'}
                  </span>
                </div>
                {otpErr && <div className="acct-otp-err">{otpErr}</div>}

                {otpChannel === 'phone' && phoneEmailClientId ? (
                  <PhoneEmailButton
                    clientId={phoneEmailClientId}
                    onVerified={async ({ phone: verifiedPhone, phoneToken }) => {
                      setOtpBusy(true);
                      setOtpErr('');
                      const res = await completePhoneEmailAccountUpdate(verifiedPhone, phoneToken);
                      setOtpBusy(false);
                      if (res.ok) {
                        notify('Mobile number verified successfully!', 'ok');
                        setOtpChannel('');
                        setOtpSentMeta(null);
                      } else {
                        setOtpErr(res.msg || 'Could not update mobile number.');
                      }
                    }}
                    onError={(m) => setOtpErr(m)}
                  />
                ) : !otpSentMeta ? (
                  <form className="acct-otp-inline-form" onSubmit={handleSendAccountOtp}>
                    <input
                      type={otpChannel === 'email' ? 'email' : 'tel'}
                      required
                      maxLength={otpChannel === 'phone' ? 10 : 120}
                      placeholder={otpChannel === 'email' ? 'Enter email address' : '10-digit mobile number'}
                      value={otpTarget}
                      onChange={(e) => setOtpTarget(otpChannel === 'phone' ? e.target.value.replace(/\D/g, '') : e.target.value)}
                    />
                    <button type="submit" className="to-btn-primary sm" disabled={otpBusy}>
                      {otpBusy ? 'Sending...' : otpChannel === 'email' ? 'Send OTP' : 'Send SMS OTP'}
                    </button>
                  </form>
                ) : (
                  <form className="acct-otp-verify-wrap" onSubmit={handleConfirmAccountOtp}>
                    {otpChannel === 'email' && otpSentMeta.code && (
                      <FreeOtpCard
                        channel="email"
                        target={otpSentMeta.target}
                        code={otpSentMeta.code}
                        previewUrl={otpSentMeta.previewUrl}
                        onAutoFill={(c) => { setOtpCodeInput(c); setOtpErr(''); }}
                      />
                    )}
                    <div className="acct-otp-inline-form">
                      <input
                        type="text"
                        required
                        maxLength={6}
                        className="mono"
                        placeholder="Enter 6-digit OTP"
                        value={otpCodeInput}
                        onChange={(e) => setOtpCodeInput(e.target.value.replace(/\D/g, ''))}
                      />
                      <button type="submit" className="to-btn-primary sm" disabled={otpBusy || otpCodeInput.length !== 6}>
                        {otpBusy ? 'Verifying...' : 'Verify & Save'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* Market Connectivity & Angel One SmartAPI Gateway */}
          <div className="acct-status-strip">
            <div className="acct-status-item">
              <FiActivity size={13} />
              <span>Feed:</span>
              <b className={feed.status === 'ok' ? 'up' : 'mut'}>
                {angelFeed.wsState === 'connected' ? 'ZERO-DELAY WS' : feed.status === 'ok' ? 'LIVE QUOTES' : feed.status.toUpperCase()}
              </b>
            </div>
            <div className="acct-status-item">
              <FiServer size={13} />
              <span>Gateway:</span>
              <b className={angelFeed.status === 'active' ? 'up' : 'mut'}>
                {angelFeed.status === 'active'
                  ? `Angel SmartAPI (${angelFeed.clientCode || 'Connected'})`
                  : 'Not Configured'}
              </b>
            </div>
            <button
              type="button"
              className="to-btn-outline sm"
              onClick={() => setAngelOpen(!angelOpen)}
            >
              <FiKey size={12} /> {angelOpen ? 'Hide SmartAPI' : 'SmartAPI Config'}
            </button>
          </div>

          {angelOpen && (
            <form
              className="acct-angel-box"
              onSubmit={async (e) => {
                e.preventDefault();
                setAngelSaving(true);
                setAngelMsg('');
                try {
                  const res = await saveAngelConfig(angelForm);
                  setAngelMsg(`Connected (${res.clientCode}) · WebSocket: ${res.wsState}`);
                  setAngelForm((p) => ({ ...p, apiKey: '', mpin: '', totpKey: '' }));
                  notify('Angel One SmartAPI saved and live connected!', 'ok');
                } catch (err) {
                  setAngelMsg(err.message || 'Authentication failed');
                  notify(err.message || 'SmartAPI error', 'bad');
                } finally {
                  setAngelSaving(false);
                }
              }}
            >
              <div className="acct-angel-head">
                <strong>Angel One SmartAPI Credentials (Stored on Server)</strong>
                <span className="mut sm">API Key: {angelFeed.apiKeyMasked || 'Not set'} · MCX + NSE + BSE</span>
              </div>
              <div className="acct-angel-grid">
                <input
                  type="text"
                  placeholder="API Key (leave blank to keep stored)"
                  value={angelForm.apiKey}
                  onChange={(e) => setAngelForm({ ...angelForm, apiKey: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="Client Code (e.g. AACG150673)"
                  value={angelForm.clientCode}
                  onChange={(e) => setAngelForm({ ...angelForm, clientCode: e.target.value })}
                />
                <input
                  type="password"
                  placeholder="MPIN"
                  value={angelForm.mpin}
                  onChange={(e) => setAngelForm({ ...angelForm, mpin: e.target.value })}
                />
                <input
                  type="password"
                  placeholder="TOTP Secret Key"
                  value={angelForm.totpKey}
                  onChange={(e) => setAngelForm({ ...angelForm, totpKey: e.target.value })}
                />
              </div>
              <div className="acct-angel-foot">
                <button type="submit" className="to-btn-primary sm" disabled={angelSaving}>
                  {angelSaving ? 'Connecting...' : 'Store & Connect SmartAPI'}
                </button>
                {angelMsg && <span className="sm mut">{angelMsg}</span>}
              </div>
              {Object.keys(angelFeed.mcxContracts || {}).length > 0 && (
                <div className="acct-mcx-chips">
                  {Object.entries(angelFeed.mcxContracts).slice(0, 5).map(([sym, c]) => (
                    <span key={sym} className="acct-mcx-chip mono">
                      {sym}: {c.tsym} ({M[sym]?.ltp ? `₹${M[sym].ltp}` : 'Synced'})
                    </span>
                  ))}
                </div>
              )}
            </form>
          )}
        </section>

        {/* 2. Virtual Capital & Margin Card */}
        <section className="acct-card acct-funds-card">
          <div className="acct-card-hd">
            <div className="acct-card-title">
              <FiDollarSign size={15} />
              <span>Virtual Funds &amp; Margin Summary</span>
            </div>
            <button
              type="button"
              className="btn pri sm"
              onClick={() => {
                setPayErr('');
                setPayBusy(false);
                setPayModal({
                  kind: 'topup',
                  title: 'Virtual Capital Top-Up (+₹5,00,000)',
                  amountInr: TOPUP_COST_INR,
                });
              }}
            >
              + Increase Capital (+₹5,00,000 · ₹{TOPUP_COST_INR})
            </button>
          </div>

          <div className="acct-kpi-grid">
            <div className="acct-kpi">
              <span>Net Account Equity</span>
              <strong className="mono">{inr(eq)}</strong>
            </div>
            <div className="acct-kpi">
              <span>Available Margin</span>
              <strong className="mono up">{inr(avail)}</strong>
            </div>
            <div className="acct-kpi">
              <span>Blocked Margin</span>
              <strong className="mono">{inr(blk)}</strong>
            </div>
            <div className="acct-kpi">
              <span>Day&apos;s P&amp;L</span>
              <strong className={'mono ' + cl(day)}>{sg(day)}</strong>
            </div>
            <div className="acct-kpi">
              <span>Unrealized P&amp;L</span>
              <strong className={'mono ' + cl(unr)}>{sg(unr)}</strong>
            </div>
            <div className="acct-kpi">
              <span>Realized P&amp;L</span>
              <strong className={'mono ' + cl(S.realized)}>{sg(S.realized || 0)}</strong>
            </div>
            <div className="acct-kpi">
              <span>Equity Holdings</span>
              <strong className="mono">{inr(holdingsVal)}</strong>
            </div>
            <div className="acct-kpi">
              <span>Mutual Funds</span>
              <strong className="mono">{inr(mfVal)}</strong>
            </div>
          </div>
        </section>

        {/* 2b. Plan & Feature Limits Card */}
        {(() => {
          const planInfo = getUserPlanInfo(user, S);
          return (
            <section className="acct-card">
              <div className="acct-card-hd">
                <div className="acct-card-title">
                  <FiLayers size={15} />
                  <span>Active Plan &amp; Feature Limits</span>
                </div>
                <span className="pill" style={{ background: 'rgba(110, 82, 250, 0.14)', color: '#a78bfa' }}>
                  {planInfo.isTrialActive
                    ? `14-Day Free Pro Trial · ${planInfo.trialDaysLeft}d left`
                    : planInfo.displayPlan.name}
                </span>
              </div>

              <div className="acct-kpi-grid" style={{ marginBottom: 14 }}>
                <div className="acct-kpi">
                  <span>Multi-Chart Split</span>
                  <strong className="mono">{planInfo.limits.maxCharts}x Max</strong>
                </div>
                <div className="acct-kpi">
                  <span>Watchlist Limit</span>
                  <strong className="mono">{(S.watchlist || []).length} / {Number.isFinite(planInfo.limits.maxWatchlist) ? planInfo.limits.maxWatchlist : 'Unlimited'}</strong>
                </div>
                <div className="acct-kpi">
                  <span>Option Greeks</span>
                  <strong className={planInfo.limits.optionGreeks ? 'up' : 'mut'}>{planInfo.limits.optionGreeks ? 'Unlocked' : 'Pro Only'}</strong>
                </div>
                <div className="acct-kpi">
                  <span>Strategy Backtester</span>
                  <strong className={planInfo.limits.backtester ? 'up' : 'mut'}>{planInfo.limits.backtester ? 'Unlocked' : 'Pro Only'}</strong>
                </div>
              </div>

              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                {Object.values(PLANS).map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    className={'btn sm ' + (planInfo.planId === pl.id ? 'pri' : 'ghost')}
                    onClick={() => {
                      if (pl.id === planInfo.planId) return;
                      if (pl.id === 'free') {
                        mutate((st) => { st.planId = 'free'; });
                        notify('Switched active plan to Starter Free', 'ok');
                        return;
                      }
                      setPayErr('');
                      setPayBusy(false);
                      setPayModal({
                        kind: 'plan',
                        planId: pl.id,
                        title: `${pl.name} Plan Activation`,
                        amountInr: pl.id === 'pro' ? 299 : 499,
                      });
                    }}
                  >
                    {pl.name} ({pl.priceLabel})
                  </button>
                ))}
              </div>
            </section>
          );
        })()}

        {/* 3. Trading Preferences Card */}
        <section className="acct-card">
          <div className="acct-card-hd">
            <div className="acct-card-title">
              <FiSliders size={15} />
              <span>Workstation &amp; Order Preferences</span>
            </div>
          </div>

          <div className="acct-prefs-grid">
            <div className="acct-pref-item">
              <label>Workstation Theme</label>
              <div className="to-seg">
                {[
                  ['dark', 'Dark', FiMoon],
                  ['light', 'Light', FiSun],
                ].map(([th, lbl, Icon]) => (
                  <button
                    key={th}
                    className={(S.theme || 'dark') === th ? 'active' : ''}
                    onClick={() => {
                      mutate((st) => { st.theme = th; });
                      applyTheme(th);
                      notify(`Switched to ${lbl} theme`, 'ok');
                    }}
                  >
                    <Icon size={12} style={{ marginRight: 4, verticalAlign: '-1px' }} />
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="acct-pref-item">
              <label>Default Product Type</label>
              <div className="to-seg">
                {['INTRADAY', 'DELIVERY'].map((p) => (
                  <button
                    key={p}
                    className={prefs.defaultProduct === p ? 'active' : ''}
                    onClick={() => updatePref('defaultProduct', p)}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="acct-pref-item">
              <label>Default Order Type</label>
              <div className="to-seg">
                {['MARKET', 'LIMIT'].map((o) => (
                  <button
                    key={o}
                    className={prefs.defaultOrderType === o ? 'active' : ''}
                    onClick={() => updatePref('defaultOrderType', o)}
                  >
                    {o}
                  </button>
                ))}
              </div>
            </div>

            <div className="acct-pref-item">
              <label htmlFor="acct-def-qty">Default Order Quantity</label>
              <input
                id="acct-def-qty"
                type="number"
                className="mono"
                min="1"
                value={prefs.defaultQty || 1}
                onChange={(e) => updatePref('defaultQty', Math.max(1, parseInt(e.target.value, 10) || 1))}
              />
            </div>

            <div className="acct-pref-item">
              <label>Chart Timeframe Default</label>
              <div className="to-seg">
                {['1m', '2m', '3m', '5m', '15m', '1h', '1D'].map((tf) => (
                  <button
                    key={tf}
                    className={prefs.chartDefaultPeriod === tf ? 'active' : ''}
                    onClick={() => updatePref('chartDefaultPeriod', tf)}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="acct-toggles">
            <label className="acct-toggle-row">
              <span>
                <strong>Instant 1-Click Orders</strong>
                <small>Execute market orders directly from chart Buy/Sell pill without confirmation dialog</small>
              </span>
              <input
                type="checkbox"
                checked={!prefs.confirmOrders}
                onChange={(e) => updatePref('confirmOrders', !e.target.checked)}
              />
            </label>

            <label className="acct-toggle-row">
              <span>
                <strong>Keyboard Hotkeys (Shift+B / Shift+S / Ctrl+K)</strong>
                <small>Enable rapid execution and global search hotkeys across terminals</small>
              </span>
              <input
                type="checkbox"
                checked={prefs.enableHotkeys !== false}
                onChange={(e) => updatePref('enableHotkeys', e.target.checked)}
              />
            </label>
          </div>
        </section>

        {/* 4. Ledger & Quick Navigation Card */}
        <section className="acct-card">
          <div className="acct-card-hd">
            <div className="acct-card-title">
              <FiLayers size={15} />
              <span>Recent Virtual Funds Ledger</span>
            </div>
            <button className="to-btn-outline sm" onClick={() => go('/portfolio')}>
              View Full Portfolio
            </button>
          </div>

          <div className="acct-ledger-wrap">
            <table className="acct-table">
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
                {(S.ledger || []).slice(0, 7).map((row, idx) => (
                  <tr key={idx}>
                    <td className="mut mono">{dt(row.ts)}</td>
                    <td>
                      <span className="acct-ledger-tag">{row.type}</span>
                    </td>
                    <td>{row.note}</td>
                    <td className={'r mono ' + (row.amt >= 0 ? 'up' : 'dn')}>{sg(row.amt)}</td>
                    <td className="r mono">{inr(row.bal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Secure Payment Checkout Modal */}
      {payModal && (
        <div
          style={{
            position: 'fixed', inset: 0, background: 'rgba(10, 14, 23, 0.72)',
            backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center',
            justifyContent: 'center', zIndex: 1200, padding: 16,
          }}
          onClick={() => { if (!payBusy) setPayModal(null); }}
        >
          <div
            className="acct-card"
            style={{ width: '100%', maxWidth: 420, padding: 22, margin: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="acct-card-hd" style={{ marginBottom: 14 }}>
              <div className="acct-card-title">
                <FiShield size={15} />
                <span>Fiona Secure Checkout</span>
              </div>
              <button
                type="button"
                className="btn ghost sm"
                disabled={payBusy}
                onClick={() => setPayModal(null)}
              >
                Close
              </button>
            </div>

            <div style={{
              background: 'rgba(110, 82, 250, 0.1)', border: '1px solid rgba(110, 82, 250, 0.25)',
              borderRadius: 10, padding: '12px 14px', marginBottom: 14,
              display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10,
            }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{payModal.title}</div>
                <div className="mut sm">Instant activation after payment</div>
              </div>
              <div className="mono" style={{ fontSize: 20, fontWeight: 800, color: '#6E52FA' }}>
                ₹{payModal.amountInr}
              </div>
            </div>

            <div className="to-seg" style={{ marginBottom: 12, width: '100%' }}>
              {[
                ['upi', 'UPI'],
                ['card', 'Card'],
                ['nb', 'NetBanking'],
              ].map(([m, lbl]) => (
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
              <label style={{ display: 'block', fontSize: 12, marginBottom: 6, opacity: 0.8 }}>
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
              {payErr && <div style={{ color: '#ef4444', fontSize: 12, marginTop: 6 }}>{payErr}</div>}
            </div>

            <button
              type="button"
              className="btn pri"
              style={{ width: '100%', justifyContent: 'center' }}
              disabled={payBusy}
              onClick={() => {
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
              }}
            >
              {payBusy ? `Verifying ₹${payModal.amountInr} payment...` : `Pay ₹${payModal.amountInr}.00 Securely`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
