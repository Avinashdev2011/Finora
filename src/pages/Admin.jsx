import { useEffect, useState } from 'react';
import { FiShield, FiKey, FiPlus, FiRefreshCw, FiArrowLeft, FiUsers } from 'react-icons/fi';
import { useLive, resetAccount, syncServerWallet, notify, START } from '../lib/engine.js';
import { useAuth } from '../lib/auth.js';
import { go } from '../lib/router.jsx';
import { inr, dt } from '../lib/util.js';

export default function Admin() {
  useLive();
  const user = useAuth() || {};
  const [adminKey, setAdminKey] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [users, setUsers] = useState([]);
  const [target, setTarget] = useState(user.email || '__all__');
  const [amt, setAmt] = useState('100000');
  const [busy, setBusy] = useState(false);

  const loadUsers = async (key = adminKey) => {
    const r = await fetch('/api/admin/users', { headers: { 'x-admin-key': key }, cache: 'no-store' });
    if (!r.ok) return false;
    const j = await r.json();
    if (j && j.ok) setUsers(j.users || []);
    return true;
  };

  useEffect(() => {
    if (unlocked) loadUsers(adminKey);
  }, [unlocked]);

  const handleUnlock = async (e) => {
    e.preventDefault();
    if (!adminKey.trim()) return notify('Enter Administrator Passkey', 'bad');
    setBusy(true);
    try {
      const r = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-admin-key': adminKey.trim() },
        body: JSON.stringify({}),
      });
      const j = await r.json();
      if (!r.ok || !j.ok) {
        notify(j.error || 'Invalid Administrator Passkey', 'bad');
        setUnlocked(false);
      } else {
        setUnlocked(true);
        await loadUsers(adminKey.trim());
        notify('Administrator Desk unlocked', 'ok');
      }
    } catch (err) {
      notify('Admin backend unreachable', 'bad');
    } finally {
      setBusy(false);
    }
  };

  const handleCredit = async (val) => {
    const num = Number(val);
    if (!(num > 0)) return notify('Enter a valid amount', 'bad');
    setBusy(true);
    try {
      const tgt = target || '__all__';
      const r = await fetch('/api/admin/funds/add', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-admin-key': adminKey.trim() },
        body: JSON.stringify({ targetEmail: tgt, amount: num, note: 'Admin fund allocation' }),
      });
      const j = await r.json();
      if (!r.ok || !j.ok) {
        notify(j.error || 'Failed to add funds', 'bad');
      } else {
        await loadUsers(adminKey.trim());
        await syncServerWallet(user.email || '');
        notify(`Admin credited ${inr(num)} to ${tgt === '__all__' ? 'All Accounts' : tgt}`, 'ok');
      }
    } catch (err) {
      notify('Could not reach admin endpoint', 'bad');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (tgt = '__all__') => {
    setBusy(true);
    try {
      const r = await fetch('/api/admin/users/reset', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-admin-key': adminKey.trim() },
        body: JSON.stringify({ targetEmail: tgt }),
      });
      const j = await r.json();
      if (r.ok && j.ok) {
        if (tgt === '__all__' || !user.email || tgt.toLowerCase() === String(user.email).toLowerCase()) {
          resetAccount(START, j.resetEpoch);
        }
        await loadUsers(adminKey.trim());
        notify(tgt === '__all__' ? 'All user accounts reset to ₹10,00,000' : `Reset ${tgt} to ₹10,00,000`, 'ok');
      } else {
        notify(j.error || 'Reset failed', 'bad');
      }
    } catch (err) {
      notify('Could not reach admin reset endpoint', 'bad');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="acct-page">
      <div className="acct-top-bar">
        <div className="acct-top-left">
          <button className="to-btn-outline" onClick={() => go('/account')}>
            <FiArrowLeft size={14} /> <span>Back to Account</span>
          </button>
          <div>
            <h1 className="acct-title">Administrator Console</h1>
            <p className="acct-sub">Authorized user fund allocation and account reset controls</p>
          </div>
        </div>
      </div>

      <section className="acct-card" style={{ maxWidth: 720 }}>
        <div className="acct-card-hd">
          <div className="acct-card-title">
            <FiShield size={15} />
            <span>Admin Capital &amp; Account Reset Desk</span>
          </div>
          <span className={'acct-badge-role ' + (unlocked ? 'ok' : '')}>
            {unlocked ? 'Admin Verified' : 'Locked'}
          </span>
        </div>

        {!unlocked ? (
          <form className="acct-admin-unlock" onSubmit={handleUnlock}>
            <input
              type="password"
              placeholder="Enter Admin Passkey"
              value={adminKey}
              onChange={(e) => setAdminKey(e.target.value)}
              aria-label="Admin Passkey"
            />
            <button type="submit" className="to-btn-primary sm" disabled={busy}>
              <FiKey size={12} /> {busy ? 'Verifying...' : 'Unlock Admin Desk'}
            </button>
          </form>
        ) : (
          <div className="acct-admin-body">
            <div className="acct-admin-row">
              <select value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Target User Account">
                <option value="__all__">All User Accounts</option>
                {user.email && <option value={user.email}>Current ({user.email})</option>}
                {users.filter((u) => u.email && u.email !== user.email).map((u) => (
                  <option key={u.uid || u.email} value={u.email}>{u.name} ({u.email})</option>
                ))}
              </select>
              <input
                type="number"
                className="mono"
                min="1"
                max="100000000"
                value={amt}
                onChange={(e) => setAmt(e.target.value)}
                aria-label="Admin Add Funds Amount"
              />
              <button type="button" className="to-btn-buy sm" disabled={busy} onClick={() => handleCredit(amt)}>
                <FiPlus size={13} /> Admin Add Funds
              </button>
            </div>

            <div className="acct-quick-pills">
              {[50000, 100000, 500000, 1000000].map((v) => (
                <button key={v} type="button" className="to-pill-btn" disabled={busy} onClick={() => handleCredit(v)}>
                  +{inr(v)}
                </button>
              ))}
              <button
                type="button"
                className="to-btn-danger sm"
                disabled={busy}
                onClick={() => handleReset('__all__')}
                aria-label="Admin Reset All User Accounts"
              >
                <FiRefreshCw size={12} /> Reset All User Accounts
              </button>
            </div>

            {users.length > 0 && (
              <div className="acct-ledger-wrap" style={{ marginTop: 10 }}>
                <div className="row sm mut" style={{ marginBottom: 6 }}>
                  <FiUsers size={12} /> Registered Accounts ({users.length})
                </div>
                <table className="acct-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th className="r">Admin Added</th>
                      <th>Joined</th>
                      <th className="r">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.uid || u.email}>
                        <td><b>{u.name}</b></td>
                        <td className="mono">{u.email}</td>
                        <td className="r mono up">{inr(u.adminAdded || 0)}</td>
                        <td className="mut mono">{u.createdAt ? dt(u.createdAt) : '—'}</td>
                        <td className="r">
                          <button type="button" className="to-btn-outline sm" onClick={() => handleReset(u.email)}>
                            Reset ₹10L
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
