import { useEffect, useState } from 'react';
import {
  FiUser, FiShield, FiCheckCircle, FiMail, FiPhone, FiDollarSign,
  FiSliders, FiActivity, FiRefreshCw, FiLogOut, FiArrowLeft,
  FiDownload, FiGlobe, FiPlus, FiMinus, FiLayers, FiServer, FiSun, FiMoon, FiKey, FiLock
} from 'react-icons/fi';
import {
  useLive, getS, equity, available, blocked, dayPnl, unreal, holdMV, mfValue,
  withdrawFunds, resetAccount, syncServerWallet, mutate, notify, exportData, START
} from '../lib/engine.js';
import { feed, angelFeed, saveAngelConfig, M } from '../lib/market.js';
import { applyTheme } from '../components/Shell.jsx';
import { useAuth, logout } from '../lib/auth.js';
import { go } from '../lib/router.jsx';
import { inr, sg, cl, dt } from '../lib/util.js';

export default function Account() {
  useLive();
  const S = getS();
  const user = useAuth() || {};
  const [fundAmt, setFundAmt] = useState('100000');
  const [adminKey, setAdminKey] = useState('');
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [adminUsers, setAdminUsers] = useState([]);
  const [adminTarget, setAdminTarget] = useState(user.email || '__all__');
  const [adminAmt, setAdminAmt] = useState('100000');
  const [adminBusy, setAdminBusy] = useState(false);
  const [angelOpen, setAngelOpen] = useState(false);
  const [angelForm, setAngelForm] = useState({ apiKey: '', clientCode: angelFeed.clientCode || '', mpin: '', totpKey: '' });
  const [angelSaving, setAngelSaving] = useState(false);
  const [angelMsg, setAngelMsg] = useState('');

  useEffect(() => {
    syncServerWallet(user.email || '');
  }, [user.email]);

  const loadAdminUsers = async (keyOverride = adminKey) => {
    const r = await fetch('/api/admin/users', {
      headers: { 'x-admin-key': keyOverride },
      cache: 'no-store',
    });
    if (!r.ok) return false;
    const j = await r.json();
    if (j && j.ok) setAdminUsers(j.users || []);
    return true;
  };

  const handleUnlockAdmin = async (e) => {
    e.preventDefault();
    if (!adminKey.trim()) {
      notify('Enter Administrator Passkey', 'bad');
      return;
    }
    setAdminBusy(true);
    try {
      const r = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-admin-key': adminKey.trim() },
        body: JSON.stringify({}),
      });
      const j = await r.json();
      if (!r.ok || !j.ok) {
        notify(j.error || 'Invalid Administrator Passkey', 'bad');
        setAdminUnlocked(false);
      } else {
        setAdminUnlocked(true);
        await loadAdminUsers(adminKey.trim());
        notify('Administrator Desk unlocked', 'ok');
      }
    } catch (err) {
      notify('Admin server unreachable', 'bad');
    } finally {
      setAdminBusy(false);
    }
  };

  const handleAdminAddFunds = async (amt) => {
    if (!adminUnlocked) return;
    const num = Number(amt);
    if (!(num > 0)) {
      notify('Enter a valid amount', 'bad');
      return;
    }
    setAdminBusy(true);
    try {
      const target = adminTarget || '__all__';
      const r = await fetch('/api/admin/funds/add', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-admin-key': adminKey.trim() },
        body: JSON.stringify({ targetEmail: target, amount: num, note: 'Admin fund allocation' }),
      });
      const j = await r.json();
      if (!r.ok || !j.ok) {
        notify(j.error || 'Failed to credit funds', 'bad');
      } else {
        await loadAdminUsers(adminKey.trim());
        await syncServerWallet(user.email || '');
        notify(`Admin credited ${inr(num)} to ${target === '__all__' ? 'All Accounts' : target}`, 'ok');
      }
    } catch (err) {
      notify('Could not reach admin endpoint', 'bad');
    } finally {
      setAdminBusy(false);
    }
  };

  const handleAdminReset = async (target = '__all__') => {
    if (!adminUnlocked) return;
    setAdminBusy(true);
    try {
      const r = await fetch('/api/admin/users/reset', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-admin-key': adminKey.trim() },
        body: JSON.stringify({ targetEmail: target }),
      });
      const j = await r.json();
      if (r.ok && j.ok) {
        if (target === '__all__' || !user.email || target.toLowerCase() === String(user.email).toLowerCase()) {
          resetAccount(START, j.resetEpoch);
        }
        await loadAdminUsers(adminKey.trim());
        notify(target === '__all__' ? 'All user accounts reset to ₹10,00,000' : `Reset ${target} to ₹10,00,000`, 'ok');
      } else {
        notify(j.error || 'Reset failed', 'bad');
      }
    } catch (err) {
      notify('Could not reach admin reset endpoint', 'bad');
    } finally {
      setAdminBusy(false);
    }
  };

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

  const handleWithdraw = (amt) => {
    const r = withdrawFunds(Number(amt));
    if (!r.ok) notify(r.msg, 'bad');
  };

  const handleReset = () => {
    if (window.confirm('Reset your virtual trading capital back to ₹10,00,000 and clear open paper positions?')) {
      resetAccount(START);
      notify('Virtual account reset to ₹10,00,000', 'ok');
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
              <span className={'acct-pill ' + (user.emailVerified ? 'ok' : 'warn')}>
                <FiCheckCircle size={12} /> {user.emailVerified ? 'Verified' : 'Pending'}
              </span>
            </div>

            <div className="acct-verify-row">
              <div className="acct-verify-lbl">
                <FiPhone size={14} />
                <div>
                  <span className="acct-lbl-sm">Verified Mobile Number</span>
                  <strong className="acct-val-sm mono">{user.phone || 'Not linked'}</strong>
                </div>
              </div>
              <span className={'acct-pill ' + (user.phoneVerified ? 'ok' : 'warn')}>
                <FiCheckCircle size={12} /> {user.phoneVerified ? 'Verified' : 'Pending'}
              </span>
            </div>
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
            <button className="to-btn-outline sm" onClick={handleReset}>
              <FiRefreshCw size={12} /> Reset ₹10L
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

          {/* Fund Management Controls (User Withdraw Only; Deposits Restricted to Admin) */}
          <div className="acct-fund-controls">
            <div className="acct-admin-notice" role="status">
              <FiLock size={14} />
              <span>
                <strong>Admin-Controlled Deposits:</strong> Users cannot add funds directly. Only an authorized Administrator can allocate virtual capital to user accounts.
              </span>
            </div>
            <div className="acct-fund-input-group">
              <label htmlFor="acct-fund-amt">Withdraw Available Virtual Funds (₹)</label>
              <div className="acct-fund-row">
                <input
                  id="acct-fund-amt"
                  type="number"
                  className="mono"
                  min="1"
                  max="100000000"
                  value={fundAmt}
                  onChange={(e) => setFundAmt(e.target.value)}
                />
                <button className="to-btn-sell sm" onClick={() => handleWithdraw(fundAmt)}>
                  <FiMinus size={13} /> Withdraw
                </button>
              </div>
            </div>
          </div>

          {/* Administrator Capital & Account Reset Console */}
          <div className="acct-admin-desk">
            <div className="acct-card-hd" style={{ marginBottom: 8 }}>
              <div className="acct-card-title">
                <FiShield size={14} />
                <span>Admin Capital &amp; Account Control</span>
              </div>
              <span className={'acct-badge-role ' + (adminUnlocked ? 'ok' : '')}>
                {adminUnlocked ? 'Admin Verified' : 'Admin Only'}
              </span>
            </div>

            {!adminUnlocked ? (
              <form className="acct-admin-unlock" onSubmit={handleUnlockAdmin}>
                <input
                  type="password"
                  placeholder="Enter Admin Passkey"
                  value={adminKey}
                  onChange={(e) => setAdminKey(e.target.value)}
                  aria-label="Admin Passkey"
                />
                <button type="submit" className="to-btn-outline sm" disabled={adminBusy}>
                  <FiKey size={12} /> {adminBusy ? 'Verifying...' : 'Unlock Admin Desk'}
                </button>
              </form>
            ) : (
              <div className="acct-admin-body">
                <div className="acct-admin-row">
                  <select
                    value={adminTarget}
                    onChange={(e) => setAdminTarget(e.target.value)}
                    aria-label="Target User Account"
                  >
                    <option value="__all__">All User Accounts</option>
                    {user.email && <option value={user.email}>Current ({user.email})</option>}
                    {adminUsers.filter((u) => u.email && u.email !== user.email).map((u) => (
                      <option key={u.uid || u.email} value={u.email}>
                        {u.name} ({u.email})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    className="mono"
                    min="1"
                    max="100000000"
                    value={adminAmt}
                    onChange={(e) => setAdminAmt(e.target.value)}
                    aria-label="Admin Add Funds Amount"
                  />
                  <button
                    type="button"
                    className="to-btn-buy sm"
                    disabled={adminBusy}
                    onClick={() => handleAdminAddFunds(adminAmt)}
                  >
                    <FiPlus size={13} /> Admin Add Funds
                  </button>
                </div>

                <div className="acct-quick-pills">
                  {[50000, 100000, 500000].map((v) => (
                    <button key={v} type="button" className="to-pill-btn" disabled={adminBusy} onClick={() => handleAdminAddFunds(v)}>
                      +{inr(v)}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="to-btn-danger sm"
                    disabled={adminBusy}
                    onClick={() => handleAdminReset('__all__')}
                    aria-label="Admin Reset All User Accounts"
                  >
                    <FiRefreshCw size={12} /> Reset All User Accounts
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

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
                {['1m', '5m', '15m', '1h', '1D'].map((tf) => (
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
    </div>
  );
}
