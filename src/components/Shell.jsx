import { useEffect, useRef, useState } from 'react';
import FionaLogo from './FionaLogo.jsx';
import {
  FiHome, FiBarChart2, FiActivity, FiZap, FiList, FiBriefcase,
  FiSearch, FiX, FiMenu, FiLayers, FiBell, FiChevronDown,
  FiUser, FiSliders, FiAlertOctagon, FiGlobe, FiSun, FiMoon, FiBookOpen, FiPlayCircle
} from 'react-icons/fi';
import { useLive, getS, mutate, available, dayPnl, getToasts, notify, squareOff } from '../lib/engine.js';
import { searchSyms, M, chg, chgp } from '../lib/market.js';
import { inr, fmt, sg, pc, cl, arrow } from '../lib/util.js';
import { useUI, setUI } from '../lib/ui.js';
import { Link, go, useRoute } from '../lib/router.jsx';
import { useAuth } from '../lib/auth.js';
import { Modal } from './ui.jsx';
import Ticket from './Ticket.jsx';

const ALL_NAV = [
  ['/dashboard', 'Home Dashboard', FiHome],
  ['/tradeone', 'TradeOne Workstation', FiActivity],
  ['/charts', 'Multi-Chart Terminal', FiBarChart2],
  ['/scalper', 'Pro Scalper', FiZap],
  ['/options', 'Option Chain', FiLayers],
  ['/backtest', 'Strategy Backtester', FiPlayCircle],
  ['/journal', 'Journal, Skill Score & Leaderboard', FiBookOpen],
  ['/news', 'Market News & Multi-Lang Learn', FiGlobe],
  ['/portfolio', 'Portfolio & Holdings', FiBriefcase],
  ['/orders', 'Order & Trade Book', FiList],
  ['/account', 'Account & Profile', FiUser],
];

const isActive = (path, k) => (path === k || path.startsWith(k + '/'));

/* ------------------------------------------------------------------ SEARCH PALETTE */
function Palette() {
  const [q, setQ] = useState('');
  const [hi, setHi] = useState(0);
  const [filter, setFilter] = useState('ALL');
  const ref = useRef();

  const [recents, setRecents] = useState(() => {
    try {
      const s = localStorage.getItem('finora.recent_search');
      return s ? JSON.parse(s) : ['NIFTY', 'BANKNIFTY', 'RELIANCE', 'GOLD', 'TATAMOTORS'];
    } catch (e) {
      return ['NIFTY', 'BANKNIFTY', 'RELIANCE', 'GOLD', 'TATAMOTORS'];
    }
  });

  useEffect(() => ref.current && ref.current.focus(), []);

  const saveRecent = (sym) => {
    try {
      const next = [sym, ...recents.filter((x) => x !== sym)].slice(0, 6);
      setRecents(next);
      localStorage.setItem('finora.recent_search', JSON.stringify(next));
    } catch (e) { }
  };

  const pages = (filter === 'ALL' || filter === 'PAGES')
    ? ALL_NAV.filter(([, n]) => q && n.toLowerCase().includes(q.toLowerCase())).map(([k, n]) => ({ t: 'page', k, n, s: 'Page' }))
    : [];

  const syms = (filter !== 'PAGES')
    ? searchSyms(q, 12)
      .filter((u) => filter === 'ALL' || (filter === 'EQ' && u.seg === 'EQ') || (filter === 'IDX' && u.seg === 'IDX') || (filter === 'COM' && u.seg === 'COM'))
      .map((u) => ({ t: 'sym', k: u.id, n: u.name, s: u.seg === 'COM' ? 'MCX' : 'NSE', seg: u.seg }))
    : [];

  const res = [...pages, ...syms];

  const pick = (r) => {
    setUI({ palette: false });
    if (r.t === 'page') {
      go(r.k);
    } else {
      saveRecent(r.k);
      go('/tradeone?sym=' + encodeURIComponent(r.k));
    }
  };

  return (
    <Modal title="Search Instruments & Tools" onClose={() => setUI({ palette: false })}>
      <div className="picker big">
        <FiSearch className="pi" />
        <input
          ref={ref}
          value={q}
          placeholder="Search stocks, indices, MCX, F&O (e.g. RELIANCE, GOLD, NIFTY)"
          aria-label="Search"
          onChange={(e) => { setQ(e.target.value); setHi(0); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(h + 1, res.length - 1)); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); }
            else if (e.key === 'Enter' && res[hi]) pick(res[hi]);
          }}
        />
      </div>

      <div className="row wrap" style={{ gap: 6, margin: '10px 0 6px' }}>
        {[['ALL', 'All'], ['EQ', 'NSE Stocks'], ['IDX', 'Indices'], ['COM', 'MCX Commodities'], ['PAGES', 'Pages']].map(([k, label]) => (
          <button
            key={k}
            className={'pill sm ' + (filter === k ? 'on' : '')}
            style={{ padding: '3px 10px', fontSize: 11 }}
            onClick={() => { setFilter(k); setHi(0); }}
          >
            {label}
          </button>
        ))}
      </div>

      {!q && (
        <div style={{ marginTop: 8 }}>
          <div className="mut sm" style={{ marginBottom: 6 }}>Recent Searches</div>
          <div className="row wrap" style={{ gap: 6 }}>
            {recents.map((s) => (
              <button
                key={s}
                className="btn sm"
                style={{ padding: '4px 10px' }}
                onClick={() => { setUI({ palette: false }); go('/tradeone?sym=' + encodeURIComponent(s)); }}
              >
                <b>{s}</b>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="results">
        {q && !res.length && <div className="empty">No matching instruments found.</div>}
        {res.map((r, i) => (
          <button
            key={r.t + r.k}
            className={i === hi ? 'on' : ''}
            onClick={() => pick(r)}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '9px 12px' }}
          >
            <span>
              <b>{r.k || r.n}</b>{' '}
              <span className="mut sm">{r.t === 'page' ? 'Page' : r.n}</span>
            </span>
            <span className="tag sm" style={{ fontSize: 10 }}>{r.s}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ SHELL */
export default function Shell({ children, fill }) {
  const [showWelcome, setShowWelcome] = useState(() => {
    try { return localStorage.getItem('fiona.welcome.pending') === '1'; } catch { return false; }
  });
  const dismissWelcome = () => {
    try {
      localStorage.removeItem('fiona.welcome.pending');
      localStorage.setItem('fiona.welcome.seen', '1');
    } catch {}
    setShowWelcome(false);
  };
  useLive();
  const S = getS();
  const ui = useUI();
  const user = useAuth() || {};
  const { path, query } = useRoute();

  const [toolsOpen, setToolsOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [benchOpen, setBenchOpen] = useState(false);
  const [mobMenuOpen, setMobMenuOpen] = useState(false);

  const toolsRef = useRef(null);
  const notifRef = useRef(null);
  const benchRef = useRef(null);

  const toasts = getToasts();
  const posCount = Object.keys(S.positions || {}).length;
  const recentNotifs = (S.notifs || []).slice(0, 6);

  const displayName = user.name || S.name || 'Trader';
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'TR';

  // Sync workstation theme attribute without removing it between dark/light transitions
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', S.theme || 'dark');
  }, [S.theme]);

  useEffect(() => {
    return () => {
      document.documentElement.removeAttribute('data-theme');
    };
  }, []);

  // Global search shortcuts (Ctrl+K, Ctrl+S, '/')
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'k' || e.key.toLowerCase() === 's')) {
        e.preventDefault();
        setUI({ palette: true });
      } else if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) {
        e.preventDefault();
        setUI({ palette: true });
      } else if (e.key === 'Escape') {
        setToolsOpen(false);
        setNotifOpen(false);
        setBenchOpen(false);
        setMobMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Close popovers on outside click
  useEffect(() => {
    const onClick = (e) => {
      if (toolsRef.current && !toolsRef.current.contains(e.target)) setToolsOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (benchRef.current && !benchRef.current.contains(e.target)) setBenchOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  // Scroll to top and close mobile menu on route change
  useEffect(() => {
    setMobMenuOpen(false);
    const mainEl = document.getElementById('main');
    if (mainEl) mainEl.scrollTop = 0;
  }, [path]);

  const pinnedBenchmarks = ['NIFTY', 'SENSEX', 'BANKNIFTY'];
  const extraBenchmarks = ['GOLD', 'SILVER', 'CRUDEOIL', 'USDINR'];

  return (
    <div className="to-shell">
      {/* ── Top Workstation Header Bar ──────────────────────────── */}
      <header className="to-topbar">
        {/* Left: Brand Emblem + Live Benchmark Indices */}
        <div className="to-top-left">
          <button
            className="to-mob-menu-btn"
            onClick={() => setMobMenuOpen(!mobMenuOpen)}
            aria-label="Toggle navigation menu"
          >
            {mobMenuOpen ? <FiX size={18} /> : <FiMenu size={18} />}
          </button>

          <Link to="/dashboard" className="to-brand" title="Fiona TradeOne Workstation">
            <FionaLogo size={28} showText={false} />
          </Link>

          <div className="to-indices" ref={benchRef}>
            {pinnedBenchmarks.map((k) => {
              const d = M[k] || { ltp: 0, prev: 0 };
              const delta = chg(k);
              const pct = chgp(k);
              const isUp = delta >= 0;
              return (
                <button
                  key={k}
                  className="to-idx-chip"
                  onClick={() => go('/tradeone?sym=' + k)}
                  title={`${k}: Click to load on chart`}
                >
                  <span className="to-idx-name">{k}</span>
                  <span className="to-idx-vals">
                    <span className={'mono ' + (isUp ? 'up' : 'dn')}>
                      {d.ltp > 0 ? fmt(d.ltp) : '—'}
                    </span>
                    <span className={'to-idx-delta mono ' + (isUp ? 'up' : 'dn')}>
                      {d.ltp > 0 ? `${sg(delta)} (${pc(pct)})` : ''}
                    </span>
                  </span>
                </button>
              );
            })}

            <button
              className="to-idx-more-btn"
              onClick={() => setBenchOpen(!benchOpen)}
              title="More Markets & Commodities"
              aria-label="More Benchmarks"
            >
              <FiChevronDown size={14} />
            </button>

            {benchOpen && (
              <div className="to-popover to-bench-pop">
                <div className="to-pop-title">Commodities &amp; Forex</div>
                {extraBenchmarks.map((k) => {
                  const d = M[k] || { ltp: 0, prev: 0 };
                  const delta = chg(k);
                  const pct = chgp(k);
                  return (
                    <button
                      key={k}
                      className="to-pop-row"
                      onClick={() => { setBenchOpen(false); go('/tradeone?sym=' + k); }}
                    >
                      <span className="bold">{k}</span>
                      <span className={'mono ' + (delta >= 0 ? 'up' : 'dn')}>
                        {d.ltp > 0 ? `${fmt(d.ltp)} (${pc(pct)})` : '—'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Center: Global Spotlight Search */}
        <div className="to-top-center">
          <button
            className="to-search-bar"
            onClick={() => setUI({ palette: true })}
            aria-label="Search for anything"
          >
            <FiSearch size={14} className="mut" />
            <span>Search for Anything</span>
            <kbd>Ctrl + K</kbd>
          </button>
        </div>

        {/* Right: Primary Workstation Nav + Alerts + User Account Page */}
        <div className="to-top-right">
          <nav className="to-nav-links" aria-label="Primary Workstation Navigation">
            <Link
              to="/dashboard"
              className={'to-nav-icon ' + (isActive(path, '/dashboard') ? 'active' : '')}
              title="Home Dashboard"
            >
              <FiHome size={15} />
            </Link>
            <Link
              to="/tradeone?view=overview"
              className={'to-nav-link ' + (isActive(path, '/tradeone') && query.get('view') === 'overview' ? 'active' : '')}
            >
              Markets
            </Link>
            <Link
              to="/tradeone"
              className={'to-nav-link ' + (isActive(path, '/tradeone') && query.get('view') !== 'overview' && query.get('dock') !== 'positions' ? 'active' : '')}
            >
              TradeOne
            </Link>
            <Link
              to="/portfolio"
              className={'to-nav-link ' + (isActive(path, '/portfolio') ? 'active' : '')}
            >
              Portfolio
            </Link>
            <Link
              to="/orders"
              className={'to-nav-link ' + (isActive(path, '/orders') ? 'active' : '')}
            >
              Orders
            </Link>
            <Link
              to="/tradeone?dock=positions"
              className={'to-nav-link ' + (isActive(path, '/tradeone') && query.get('dock') === 'positions' ? 'active' : '')}
            >
              Positions{posCount > 0 ? ` (${posCount})` : ''}
            </Link>

            {/* Tools Dropdown */}
            <div className="to-rel" ref={toolsRef}>
              <button
                className={'to-nav-link to-nav-dd ' + (isActive(path, '/scalper') || isActive(path, '/options') || isActive(path, '/charts') ? 'active' : '')}
                onClick={() => setToolsOpen(!toolsOpen)}
              >
                <span>Tools</span>
                <FiChevronDown size={13} />
              </button>
              {toolsOpen && (
                <div className="to-popover to-tools-pop">
                  <button className="to-pop-item" onClick={() => { setToolsOpen(false); go('/scalper'); }}>
                    <FiZap size={14} /> Pro Scalper Terminal
                  </button>
                  <button className="to-pop-item" onClick={() => { setToolsOpen(false); go('/options'); }}>
                    <FiLayers size={14} /> Option Chain &amp; Payoff
                  </button>
                  <button className="to-pop-item" onClick={() => { setToolsOpen(false); go('/charts'); }}>
                    <FiBarChart2 size={14} /> Multi-Chart Layout
                  </button>
                  <button className="to-pop-item" onClick={() => { setToolsOpen(false); go('/backtest'); }}>
                    <FiPlayCircle size={14} /> Strategy Backtester
                  </button>
                  <button className="to-pop-item" onClick={() => { setToolsOpen(false); go('/journal'); }}>
                    <FiBookOpen size={14} /> Journal &amp; Leaderboard
                  </button>
                  <button className="to-pop-item" onClick={() => { setToolsOpen(false); go('/news'); }}>
                    <FiGlobe size={14} /> News &amp; Academy (EN/हिं/ಕನ್ನಡ)
                  </button>
                  <div className="to-pop-sep" />
                  <button className="to-pop-item" onClick={() => { setToolsOpen(false); go('/account'); }}>
                    <FiSliders size={14} /> Funds &amp; Preferences
                  </button>
                  <button className="to-pop-item" onClick={() => { setToolsOpen(false); go('/'); }}>
                    <FiGlobe size={14} /> Public Website
                  </button>
                </div>
              )}
            </div>
          </nav>

          {/* Compact Margin Pill on wide screens */}
          <button
            className="to-margin-pill"
            onClick={() => go('/account')}
            title="Available Virtual Margin · Click to manage funds"
          >
            <span className="mono">{inr(available())}</span>
            <span className={'mono sm ' + cl(dayPnl())}>{sg(dayPnl())}</span>
          </button>

          {/* Panic Exit if active positions exist */}
          {posCount > 0 && (
            <button
              className="to-exit-all-btn"
              title="Flatten all active open positions at market"
              onClick={() => {
                if (window.confirm(`Square off ALL ${posCount} active positions immediately?`)) {
                  Object.keys(S.positions).forEach((k) => squareOff(k));
                  notify(`Flattened ${posCount} active positions.`, 'ok');
                }
              }}
            >
              <FiAlertOctagon size={13} /> Exit ({posCount})
            </button>
          )}

          {/* Theme Toggle (Dark / Light) */}
          <button
            className="to-icon-btn to-theme-btn"
            onClick={() => {
              const next = (S.theme || 'dark') === 'light' ? 'dark' : 'light';
              mutate((st) => { st.theme = next; });
              applyTheme(next);
            }}
            aria-label="Toggle Dark or Light Theme"
            title={(S.theme || 'dark') === 'light' ? 'Switch to Dark Theme' : 'Switch to Light Theme'}
          >
            {(S.theme || 'dark') === 'light' ? <FiMoon size={16} /> : <FiSun size={16} />}
          </button>

          {/* Notifications Bell */}
          <div className="to-rel" ref={notifRef}>
            <button
              className="to-icon-btn"
              onClick={() => setNotifOpen(!notifOpen)}
              aria-label="Notifications"
              title="Order & Alert Notifications"
            >
              <FiBell size={16} />
              {recentNotifs.length > 0 && <span className="to-bell-dot" />}
            </button>
            {notifOpen && (
              <div className="to-popover to-notif-pop">
                <div className="to-pop-title">Activity &amp; Alerts</div>
                {!recentNotifs.length ? (
                  <div className="to-pop-empty">No recent alerts or fills yet.</div>
                ) : (
                  recentNotifs.map((n, i) => (
                    <div key={i} className="to-notif-item">
                      <span>{n.msg || String(n)}</span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Right-Corner User Initials Avatar -> Opens Proper Full User Profile Page (/account) */}
          <button
            className={'to-user-avatar ' + (isActive(path, '/account') || isActive(path, '/profile') ? 'active' : '')}
            onClick={() => go('/account')}
            title={`${displayName} · Open Account, Funds & Settings`}
            aria-label="Open User Account Page"
          >
            {initials}
          </button>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobMenuOpen && (
        <div className="to-mob-drawer">
          <div className="to-mob-drawer-grid">
            <Link to="/dashboard" className="to-mob-link" onClick={() => setMobMenuOpen(false)}>
              <FiHome size={15} /> Home Dashboard
            </Link>
            <Link to="/tradeone" className="to-mob-link" onClick={() => setMobMenuOpen(false)}>
              <FiActivity size={15} /> TradeOne Workstation
            </Link>
            <Link to="/portfolio" className="to-mob-link" onClick={() => setMobMenuOpen(false)}>
              <FiBriefcase size={15} /> Portfolio &amp; Holdings
            </Link>
            <Link to="/orders" className="to-mob-link" onClick={() => setMobMenuOpen(false)}>
              <FiList size={15} /> Order &amp; Trade Book
            </Link>
            <Link to="/options" className="to-mob-link" onClick={() => setMobMenuOpen(false)}>
              <FiLayers size={15} /> Option Chain
            </Link>
            <Link to="/scalper" className="to-mob-link" onClick={() => setMobMenuOpen(false)}>
              <FiZap size={15} /> Pro Scalper
            </Link>
            <Link to="/charts" className="to-mob-link" onClick={() => setMobMenuOpen(false)}>
              <FiBarChart2 size={15} /> Multi-Chart Terminal
            </Link>
            <Link to="/backtest" className="to-mob-link" onClick={() => setMobMenuOpen(false)}>
              <FiPlayCircle size={15} /> Strategy Backtester
            </Link>
            <Link to="/journal" className="to-mob-link" onClick={() => setMobMenuOpen(false)}>
              <FiBookOpen size={15} /> Journal &amp; Leaderboard
            </Link>
            <Link to="/news" className="to-mob-link" onClick={() => setMobMenuOpen(false)}>
              <FiGlobe size={15} /> News &amp; Academy
            </Link>
            <Link to="/account" className="to-mob-link" onClick={() => setMobMenuOpen(false)}>
              <FiUser size={15} /> Account &amp; Profile ({initials})
            </Link>
          </div>
        </div>
      )}

      {/* ── Main Content Surface ───────────────────────────────── */}
      <main id="main" className={'to-main' + (fill ? ' fill' : '')}>
        {children}
      {showWelcome && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 2000, background: 'rgba(0,0,0,0.82)',
          backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
        }}>
          <div style={{
            width: '100%', maxWidth: 460, background: '#0A0A0A', border: '1px solid #222222',
            borderRadius: 16, padding: '28px 26px', color: '#FFFFFF', textAlign: 'center',
          }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
              <FionaLogo size={36} showText={true} textColor="#FFFFFF" />
            </div>
            <h2 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 8px' }}>Welcome to Fiona!</h2>
            <p style={{ fontSize: 13.5, color: '#94A3B8', margin: '0 0 20px', lineHeight: 1.5 }}>
              Your account is verified and ready. You have been credited with <strong style={{ color: '#089981' }}>₹5,00,000</strong> virtual capital and a <strong style={{ color: '#6E52FA' }}>14-Day Pro Trial</strong>.
            </p>
            <div style={{
              display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 22, textAlign: 'left',
            }}>
              <div style={{ background: '#000000', border: '1px solid #1E1E1E', borderRadius: 10, padding: 12 }}>
                <div style={{ fontSize: 11, color: '#94A3B8' }}>Virtual Capital</div>
                <div className="mono" style={{ fontSize: 16, fontWeight: 800, color: '#089981', marginTop: 2 }}>₹5,00,000</div>
              </div>
              <div style={{ background: '#000000', border: '1px solid #1E1E1E', borderRadius: 10, padding: 12 }}>
                <div style={{ fontSize: 11, color: '#94A3B8' }}>Active Trial</div>
                <div style={{ fontSize: 15, fontWeight: 700, color: '#6E52FA', marginTop: 2 }}>14-Day Pro</div>
              </div>
            </div>
            <button
              type="button"
              className="btn pri"
              style={{ width: '100%', justifyContent: 'center', height: 44, fontSize: 14, fontWeight: 700 }}
              onClick={dismissWelcome}
            >
              Start Trading →
            </button>
          </div>
        </div>
      )}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav className="to-bnav" aria-label="Mobile Navigation">
        <Link to="/dashboard" className={isActive(path, '/dashboard') ? 'on' : ''}>
          <FiHome size={16} /><span>Home</span>
        </Link>
        <Link to="/tradeone" className={isActive(path, '/tradeone') ? 'on' : ''}>
          <FiActivity size={16} /><span>TradeOne</span>
        </Link>
        <Link to="/options" className={isActive(path, '/options') ? 'on' : ''}>
          <FiLayers size={16} /><span>Options</span>
        </Link>
        <Link to="/orders" className={isActive(path, '/orders') ? 'on' : ''}>
          <FiList size={16} /><span>Orders</span>
        </Link>
        <Link to="/account" className={isActive(path, '/account') ? 'on' : ''}>
          <FiUser size={16} /><span>Account</span>
        </Link>
      </nav>

      {/* Global Search Palette */}
      {ui.palette && <Palette />}

      {/* Order Ticket Modal */}
      {ui.ticket && (
        <Modal title="Place Order Ticket" onClose={() => setUI({ ticket: null })}>
          <Ticket
            iid={ui.ticket.iid}
            side={ui.ticket.side}
            price={ui.ticket.price}
            type={ui.ticket.type}
            onClose={() => setUI({ ticket: null })}
          />
        </Modal>
      )}

      {/* Toast Notifications */}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => <div key={t.id} className={'toast ' + t.kind}>{t.msg}</div>)}
      </div>
    </div>
  );
}

export function applyTheme(t) {
  const r = document.documentElement;
  if (t === 'light' || t === 'dark') r.setAttribute('data-theme', t);
  else r.removeAttribute('data-theme');
}
