import { useState, useEffect, useCallback } from 'react';
import {
  FiShield, FiUsers, FiDollarSign, FiActivity, FiLogOut, FiRefreshCw,
  FiSearch, FiCheckCircle, FiAlertTriangle, FiLock, FiPlusCircle,
  FiRotateCcw, FiServer, FiDatabase, FiMail, FiSmartphone
} from 'react-icons/fi';
import FionaLogo from '../components/FionaLogo.jsx';
import { inr } from '../lib/util.js';
import { notify, toastErr } from '../lib/engine.js';

const ADMIN_SESSION_KEY = 'fiona.admin.session.v1';

export default function Admin() {
  const [adminKey, setAdminKey] = useState(() => {
    try { return sessionStorage.getItem(ADMIN_SESSION_KEY) || ''; } catch { return ''; }
  });
  const [adminEmail, setAdminEmail] = useState('admin@fiona.in');
  const [passInput, setPassInput] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authErr, setAuthErr] = useState('');

  const [tab, setTab] = useState('overview'); // 'overview' | 'users' | 'funds' | 'system'
  const [users, setUsers] = useState([]);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');

  // Capital allocation form
  const [targetEmail, setTargetEmail] = useState('__all__');
  const [amount, setAmount] = useState('500000');
  const [note, setNote] = useState('Admin capital allocation');
  const [actionBusy, setActionBusy] = useState(false);

  const loadData = useCallback(async (keyToUse) => {
    const k = keyToUse || adminKey;
    if (!k) return;
    setLoading(true);
    try {
      const [uRes, hRes] = await Promise.all([
        fetch('/api/admin/users', { headers: { 'x-admin-key': k } }),
        fetch('/health').catch(() => null),
      ]);
      if (uRes.status === 401 || uRes.status === 403) {
        setAdminKey('');
        try { sessionStorage.removeItem(ADMIN_SESSION_KEY); } catch {}
        setAuthErr('Admin session expired or invalid passkey.');
        return;
      }
      const uData = await uRes.json();
      if (uData?.ok) setUsers(uData.users || []);
      if (hRes && hRes.ok) {
        const hData = await hRes.json();
        setHealth(hData);
      }
    } catch (err) {
      toastErr('Failed to load admin data: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, [adminKey]);

  useEffect(() => {
    if (adminKey) loadData(adminKey);
  }, [adminKey, loadData]);

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    if (!passInput.trim()) {
      setAuthErr('Enter the Administrator Passkey.');
      return;
    }
    setAuthBusy(true);
    setAuthErr('');
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-key': passInput.trim() },
        body: JSON.stringify({ email: adminEmail.trim(), passkey: passInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setAuthErr(data?.error || 'Invalid Administrator credentials.');
        setAuthBusy(false);
        return;
      }
      const k = passInput.trim();
      try { sessionStorage.setItem(ADMIN_SESSION_KEY, k); } catch {}
      setAdminKey(k);
      setPassInput('');
      notify('Signed in to Fiona Administrator Console.', 'ok');
    } catch (err) {
      setAuthErr('Cannot reach verification server (:8787).');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = () => {
    try { sessionStorage.removeItem(ADMIN_SESSION_KEY); } catch {}
    setAdminKey('');
    setUsers([]);
  };

  const handleAddFunds = async (tgt = targetEmail, amtVal = amount, customNote = note) => {
    const amt = Number(amtVal);
    if (!(amt > 0) || amt > 1e8) {
      toastErr('Enter an amount between ₹1 and ₹10,00,00,000.');
      return;
    }
    setActionBusy(true);
    try {
      const res = await fetch('/api/admin/funds/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-key': adminKey },
        body: JSON.stringify({ targetEmail: tgt, amount: amt, note: customNote }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        toastErr(data?.error || 'Failed to allocate funds.');
        return;
      }
      notify(`Allocated +${inr(amt)} to ${tgt === '__all__' ? 'All Users' : tgt}`, 'ok');
      loadData();
    } catch (err) {
      toastErr('Network error: ' + err.message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleSetPlan = async (email, planId) => {
    setActionBusy(true);
    try {
      const res = await fetch('/api/admin/users/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-key': adminKey },
        body: JSON.stringify({ targetEmail: email, planId }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        toastErr(data?.error || 'Failed to update plan.');
        return;
      }
      notify(`Updated ${email} to ${planId.toUpperCase()} plan`, 'ok');
      loadData();
    } catch (err) {
      toastErr('Network error: ' + err.message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleReset = async (tgt = targetEmail) => {
    setActionBusy(true);
    try {
      const res = await fetch('/api/admin/users/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-key': adminKey },
        body: JSON.stringify({ targetEmail: tgt }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        toastErr(data?.error || 'Failed to reset account(s).');
        return;
      }
      notify(tgt === '__all__' ? 'All user accounts reset to ₹5,00,000' : `Reset ${tgt} to ₹5,00,000`, 'ok');
      loadData();
    } catch (err) {
      toastErr('Network error: ' + err.message);
    } finally {
      setActionBusy(false);
    }
  };

  // ── Standalone Admin Login Gate ───────────────────────────────────────────
  if (!adminKey) {
    return (
      <div style={{
        minHeight: '100vh', background: '#000000', color: '#FFFFFF',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
      }}>
        <div style={{
          width: '100%', maxWidth: 420, background: '#0A0A0A',
          border: '1px solid #222222', borderRadius: 14, padding: '28px 26px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <FionaLogo size={30} showText={true} textColor="#FFFFFF" />
            <span style={{
              fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 999,
              background: 'rgba(110,82,250,0.16)', color: '#6E52FA', border: '1px solid rgba(110,82,250,0.4)',
            }}>
              ADMIN CONSOLE
            </span>
          </div>

          <h1 style={{ fontSize: 20, fontWeight: 700, margin: '0 0 6px' }}>Administrator Sign In</h1>
          <p style={{ fontSize: 12.5, color: '#94A3B8', margin: '0 0 20px', lineHeight: 1.5 }}>
            Restricted institutional access. Sign in with your separate Administrator credentials.
          </p>

          <form onSubmit={handleAdminLogin}>
            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: 12, color: '#94A3B8', marginBottom: 6 }}>
                Admin Email
              </label>
              <input
                type="email"
                className="inp"
                style={{ width: '100%', boxSizing: 'border-box', background: '#000000', color: '#FFFFFF', border: '1px solid #2A2A2A' }}
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                required
              />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: 12, color: '#94A3B8', marginBottom: 6 }}>
                Administrator Passkey
              </label>
              <input
                type="password"
                className="inp mono"
                placeholder="Enter ADMIN_PASSKEY"
                style={{ width: '100%', boxSizing: 'border-box', background: '#000000', color: '#FFFFFF', border: '1px solid #2A2A2A' }}
                value={passInput}
                onChange={(e) => { setPassInput(e.target.value); setAuthErr(''); }}
                autoFocus
                required
              />
            </div>

            {authErr && (
              <div style={{
                background: 'rgba(242,54,69,0.12)', border: '1px solid rgba(242,54,69,0.4)',
                color: '#F23645', fontSize: 12, padding: '8px 10px', borderRadius: 8, marginBottom: 14,
              }}>
                {authErr}
              </div>
            )}

            <button
              type="submit"
              className="btn pri"
              style={{ width: '100%', justifyContent: 'center', height: 42, fontWeight: 700 }}
              disabled={authBusy}
            >
              <FiLock size={14} />
              <span>{authBusy ? 'Authenticating...' : 'Access Admin Console'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  const filteredUsers = users.filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(u.name || '').toLowerCase().includes(q) ||
      String(u.email || '').toLowerCase().includes(q) ||
      String(u.phone || '').toLowerCase().includes(q)
    );
  });

  const verifiedEmailCount = users.filter((u) => u.emailVerified).length;
  const verifiedPhoneCount = users.filter((u) => u.phoneVerified).length;

  const cardStyle = {
    background: '#FFFFFF',
    border: '1px solid rgba(0,0,0,0.1)',
    borderRadius: 12,
    padding: 18,
    color: '#000000',
  };

  return (
    <div style={{ minHeight: '100vh', background: '#FFFFFF', color: '#000000', display: 'flex', flexDirection: 'column' }}>
      {/* Top Bar */}
      <header style={{
        height: 58, borderBottom: '1px solid rgba(0,0,0,0.1)', background: '#FFFFFF', color: '#000000',
        padding: '0 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <FionaLogo size={26} showText={true} textColor="#000000" />
          <span style={{
            fontSize: 11, fontWeight: 700, padding: '3px 9px', borderRadius: 6,
            background: 'rgba(110,82,250,0.16)', color: '#6E52FA', border: '1px solid rgba(110,82,250,0.35)',
          }}>
            ENTERPRISE ADMIN
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{
            fontSize: 11.5, padding: '4px 10px', borderRadius: 999,
            background: 'rgba(8,153,129,0.14)', color: '#089981', border: '1px solid rgba(8,153,129,0.35)',
            display: 'inline-flex', alignItems: 'center', gap: 6,
          }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#089981' }} />
            API :8787 Online
          </span>
          <button type="button" className="btn ghost sm" onClick={() => loadData()} disabled={loading}>
            <FiRefreshCw size={13} />
            <span>{loading ? 'Syncing...' : 'Refresh'}</span>
          </button>
          <button type="button" className="btn ghost sm" style={{ color: '#F23645' }} onClick={handleLogout}>
            <FiLogOut size={13} />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Layout */}
      <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
        {/* Left Sidebar (Dark Institutional Sidebar) */}
        <aside style={{
          width: 220, borderRight: '1px solid rgba(0,0,0,0.1)', background: '#000000', color: '#FFFFFF',
          padding: '16px 12px', display: 'flex', flexDirection: 'column', gap: 6,
        }}>
          {[
            ['overview', 'Overview', FiActivity],
            ['users', 'Users & Accounts', FiUsers],
            ['subscriptions', 'Subscription Center', FiShield],
            ['funds', 'Capital & Resets', FiDollarSign],
            ['system', 'System Health', FiServer],
          ].map(([id, label, Icon]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px',
                  borderRadius: 8, border: 'none', cursor: 'pointer', textAlign: 'left',
                  fontSize: 13, fontWeight: active ? 700 : 500,
                  background: active ? 'rgba(110,82,250,0.16)' : 'transparent',
                  color: active ? '#FFFFFF' : '#94A3B8',
                  borderLeft: active ? '3px solid #6E52FA' : '3px solid transparent',
                }}
              >
                <Icon size={15} style={{ color: active ? '#6E52FA' : '#94A3B8' }} />
                <span>{label}</span>
              </button>
            );
          })}
        </aside>

        {/* Workspace */}
        <main style={{ flex: 1, padding: 24, overflowY: 'auto' }}>
          {tab === 'overview' && (
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 16px' }}>Platform Overview</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14, marginBottom: 22 }}>
                <div style={cardStyle}>
                  <div style={{ fontSize: 12, color: '#94A3B8', marginBottom: 6 }}>Registered Users</div>
                  <div className="mono" style={{ fontSize: 26, fontWeight: 800 }}>{users.length}</div>
                </div>
                <div style={cardStyle}>
                  <div style={{ fontSize: 12, color: '#94A3B8', marginBottom: 6 }}>Email Verified</div>
                  <div className="mono" style={{ fontSize: 26, fontWeight: 800, color: '#089981' }}>{verifiedEmailCount}</div>
                </div>
                <div style={cardStyle}>
                  <div style={{ fontSize: 12, color: '#94A3B8', marginBottom: 6 }}>Mobile Verified</div>
                  <div className="mono" style={{ fontSize: 26, fontWeight: 800, color: '#6E52FA' }}>{verifiedPhoneCount}</div>
                </div>
                <div style={cardStyle}>
                  <div style={{ fontSize: 12, color: '#94A3B8', marginBottom: 6 }}>Default Trial Capital</div>
                  <div className="mono" style={{ fontSize: 24, fontWeight: 800, color: '#F59E0B' }}>₹5,00,000</div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 14 }}>
                <div style={cardStyle}>
                  <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 8 }}>Quick Capital Allocation</div>
                  <p style={{ fontSize: 12.5, color: '#94A3B8', margin: '0 0 14px' }}>
                    Credit virtual capital to all active accounts or a specific trader.
                  </p>
                  <button type="button" className="btn pri sm" onClick={() => setTab('funds')}>
                    <FiPlusCircle size={14} /> Open Capital Controls
                  </button>
                </div>
                <div style={cardStyle}>
                  <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 8 }}>Cloud & Messaging Providers</div>
                  <div style={{ fontSize: 12.5, color: '#94A3B8', lineHeight: 1.7 }}>
                    <div>Email OTP: <strong style={{ color: '#FFFFFF' }}>{health?.providers?.email || 'brevo'}</strong></div>
                    <div>Database Sync: <strong style={{ color: '#089981' }}>Cloud Firestore (fiona-7432f)</strong></div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'users' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, gap: 12, flexWrap: 'wrap' }}>
                <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>Users & Accounts ({filteredUsers.length})</h2>
                <div style={{ position: 'relative', width: 280 }}>
                  <FiSearch size={14} style={{ position: 'absolute', left: 10, top: 11, color: '#94A3B8' }} />
                  <input
                    type="text"
                    className="inp"
                    placeholder="Search name, email, phone..."
                    style={{ width: '100%', paddingLeft: 32, boxSizing: 'border-box', background: '#0A0A0A', border: '1px solid #222' }}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ ...cardStyle, padding: 0, overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #1E1E1E', color: '#94A3B8', textAlign: 'left' }}>
                      <th style={{ padding: '12px 14px' }}>Trader</th>
                      <th style={{ padding: '12px 14px' }}>Mobile</th>
                      <th style={{ padding: '12px 14px' }}>Verification</th>
                      <th style={{ padding: '12px 14px', textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={4} style={{ padding: 24, textAlign: 'center', color: '#94A3B8' }}>
                          No users found.
                        </td>
                      </tr>
                    ) : filteredUsers.map((u) => (
                      <tr key={u.email} style={{ borderBottom: '1px solid #141414' }}>
                        <td style={{ padding: '12px 14px' }}>
                          <div style={{ fontWeight: 700 }}>{u.name || 'Trader'}</div>
                          <div style={{ fontSize: 11.5, color: '#94A3B8' }}>{u.email}</div>
                        </td>
                        <td className="mono" style={{ padding: '12px 14px', fontSize: 12.5 }}>{u.phone || '—'}</td>
                        <td style={{ padding: '12px 14px' }}>
                          <span style={{
                            fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 6, marginRight: 6,
                            background: u.emailVerified ? 'rgba(8,153,129,0.14)' : 'rgba(242,54,69,0.14)',
                            color: u.emailVerified ? '#089981' : '#F23645',
                          }}>
                            {u.emailVerified ? 'Email Verified' : 'Email Unverified'}
                          </span>
                          <span style={{
                            fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 6,
                            background: u.phoneVerified ? 'rgba(110,82,250,0.14)' : 'rgba(245,158,11,0.14)',
                            color: u.phoneVerified ? '#6E52FA' : '#F59E0B',
                          }}>
                            {u.phoneVerified ? 'Phone Verified' : 'Phone Added'}
                          </span>
                        </td>
                        <td style={{ padding: '12px 14px', textAlign: 'right' }}>
                          <button
                            type="button"
                            className="btn ghost sm"
                            style={{ color: '#089981', marginRight: 6 }}
                            disabled={actionBusy}
                            onClick={() => handleAddFunds(u.email, 500000, 'Admin +₹5L top-up')}
                          >
                            +₹5L
                          </button>
                          <button
                            type="button"
                            className="btn ghost sm"
                            style={{ color: '#F23645' }}
                            disabled={actionBusy}
                            onClick={() => handleReset(u.email)}
                          >
                            Reset
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'subscriptions' && (() => {
            const freeCount = users.filter((u) => !u.planId || u.planId === 'free').length;
            const proCount = users.filter((u) => u.planId === 'pro').length;
            const quantCount = users.filter((u) => u.planId === 'quant').length;
            const estMrr = proCount * 299 + quantCount * 499;
            return (
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 16px' }}>Subscription Center</h2>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14, marginBottom: 20 }}>
                  <div style={cardStyle}>
                    <div style={{ fontSize: 12, color: '#94A3B8', marginBottom: 6 }}>Starter Free (₹0)</div>
                    <div className="mono" style={{ fontSize: 24, fontWeight: 800 }}>{freeCount}</div>
                  </div>
                  <div style={cardStyle}>
                    <div style={{ fontSize: 12, color: '#94A3B8', marginBottom: 6 }}>Pro Trader (₹299/mo)</div>
                    <div className="mono" style={{ fontSize: 24, fontWeight: 800, color: '#6E52FA' }}>{proCount}</div>
                  </div>
                  <div style={cardStyle}>
                    <div style={{ fontSize: 12, color: '#94A3B8', marginBottom: 6 }}>Quant Desk (₹499/mo)</div>
                    <div className="mono" style={{ fontSize: 24, fontWeight: 800, color: '#F59E0B' }}>{quantCount}</div>
                  </div>
                  <div style={cardStyle}>
                    <div style={{ fontSize: 12, color: '#94A3B8', marginBottom: 6 }}>Estimated MRR</div>
                    <div className="mono" style={{ fontSize: 24, fontWeight: 800, color: '#089981' }}>{inr(estMrr)}</div>
                  </div>
                </div>

                <div style={{ ...cardStyle, padding: 0, overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid #1E1E1E', color: '#94A3B8', textAlign: 'left' }}>
                        <th style={{ padding: '12px 14px' }}>Subscriber</th>
                        <th style={{ padding: '12px 14px' }}>Current Plan</th>
                        <th style={{ padding: '12px 14px', textAlign: 'right' }}>Assign Plan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((u) => {
                        const p = u.planId || 'free';
                        return (
                          <tr key={u.email} style={{ borderBottom: '1px solid #141414' }}>
                            <td style={{ padding: '12px 14px' }}>
                              <div style={{ fontWeight: 700 }}>{u.name || 'Trader'}</div>
                              <div style={{ fontSize: 11.5, color: '#94A3B8' }}>{u.email}</div>
                            </td>
                            <td style={{ padding: '12px 14px' }}>
                              <span style={{
                                fontSize: 11, fontWeight: 700, padding: '3px 9px', borderRadius: 6,
                                background: p === 'quant' ? 'rgba(245,158,11,0.16)' : p === 'pro' ? 'rgba(110,82,250,0.16)' : 'rgba(255,255,255,0.08)',
                                color: p === 'quant' ? '#F59E0B' : p === 'pro' ? '#6E52FA' : '#FFFFFF',
                              }}>
                                {p === 'quant' ? 'Quant Desk' : p === 'pro' ? 'Pro Trader' : 'Starter Free'}
                              </span>
                            </td>
                            <td style={{ padding: '12px 14px', textAlign: 'right' }}>
                              {['free', 'pro', 'quant'].map((pid) => (
                                <button
                                  key={pid}
                                  type="button"
                                  className="btn ghost sm"
                                  disabled={actionBusy || p === pid}
                                  style={{
                                    marginLeft: 6,
                                    color: p === pid ? '#089981' : '#FFFFFF',
                                    opacity: p === pid ? 0.6 : 1,
                                  }}
                                  onClick={() => handleSetPlan(u.email, pid)}
                                >
                                  {pid.toUpperCase()}
                                </button>
                              ))}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          {tab === 'funds' && (
            <div style={{ maxWidth: 640 }}>
              <h2 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 16px' }}>Capital Allocation & Account Resets</h2>
              <div style={cardStyle}>
                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: 12, color: '#94A3B8', marginBottom: 6 }}>Target Account</label>
                  <select
                    className="inp"
                    style={{ width: '100%', background: '#000000', color: '#FFFFFF', border: '1px solid #2A2A2A' }}
                    value={targetEmail}
                    onChange={(e) => setTargetEmail(e.target.value)}
                  >
                    <option value="__all__">All Users (__all__)</option>
                    {users.map((u) => (
                      <option key={u.email} value={u.email}>{u.name} ({u.email})</option>
                    ))}
                  </select>
                </div>

                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: 12, color: '#94A3B8', marginBottom: 6 }}>Amount (INR)</label>
                  <input
                    type="number"
                    className="inp mono"
                    style={{ width: '100%', boxSizing: 'border-box', background: '#000000', color: '#FFFFFF', border: '1px solid #2A2A2A' }}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                    {[50000, 100000, 500000, 1000000].map((v) => (
                      <button key={v} type="button" className="btn ghost sm" onClick={() => setAmount(String(v))}>
                        {inr(v)}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: 'block', fontSize: 12, color: '#94A3B8', marginBottom: 6 }}>Ledger Note</label>
                  <input
                    type="text"
                    className="inp"
                    style={{ width: '100%', boxSizing: 'border-box', background: '#000000', color: '#FFFFFF', border: '1px solid #2A2A2A' }}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </div>

                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="button" className="btn pri" disabled={actionBusy} onClick={() => handleAddFunds()}>
                    <FiPlusCircle size={14} /> Allocate Capital
                  </button>
                  <button type="button" className="btn ghost" style={{ color: '#F23645' }} disabled={actionBusy} onClick={() => handleReset()}>
                    <FiRotateCcw size={14} /> Reset to ₹5,00,000
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'system' && (
            <div style={{ maxWidth: 680 }}>
              <h2 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 16px' }}>System Health & Integrations</h2>
              <div style={{ display: 'grid', gap: 12 }}>
                <div style={cardStyle}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, marginBottom: 6 }}>
                    <FiMail size={15} style={{ color: '#6E52FA' }} /> Email OTP Engine
                  </div>
                  <div style={{ fontSize: 13, color: '#94A3B8' }}>
                    Active Provider: <strong style={{ color: '#FFFFFF' }}>{health?.providers?.email || 'brevo'}</strong> (fionapapertrade@gmail.com)
                  </div>
                </div>
                <div style={cardStyle}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, marginBottom: 6 }}>
                    <FiDatabase size={15} style={{ color: '#089981' }} /> Cloud Firestore Sync
                  </div>
                  <div style={{ fontSize: 13, color: '#94A3B8' }}>
                    Project: <strong style={{ color: '#FFFFFF' }}>fiona-7432f</strong> · Collections: <code>users</code>, <code>wallets</code>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
