import { useEffect, useRef, useState } from 'react';
import {
  FiHome, FiBarChart2, FiActivity, FiZap, FiList, FiBriefcase,
  FiPieChart, FiDollarSign, FiSearch, FiMoon, FiSun, FiX, FiMenu,
  FiLayers, FiTrendingUp, FiAlertOctagon, FiBell, FiGlobe
} from 'react-icons/fi';
import { useLive, getS, mutate, available, dayPnl, getToasts, notify, squareOff } from '../lib/engine.js';
import { searchSyms, marketOpen, SESSIONS, M, chg, chgp, feed, angelFeed } from '../lib/market.js';
import { inr, dt, fmt, sg, pc, cl, arrow } from '../lib/util.js';
import { useUI, setUI } from '../lib/ui.js';
import { Link, go, useRoute } from '../lib/router.jsx';
import { useAuth, logout } from '../lib/auth.js';
import { Modal } from './ui.jsx';
import Ticket from './Ticket.jsx';

/* ------------------------------------------------------------------ NAV STRUCTURE */
export const SB_NAV = [
  {
    g: 'Trading Desk',
    items: [
      ['/dashboard', 'Dashboard', FiHome, 'Home'],
      ['/charts', 'Trading Terminal', FiActivity, 'Terminal'],
      ['/scalper', 'Pro Scalper', FiZap, 'Scalper'],
      ['/options', 'Option Chain', FiLayers, 'Options'],
    ],
  },
  {
    g: 'Portfolio & Book',
    items: [
      ['/orders', 'Order & Trade Book', FiList, 'Orders'],
      ['/portfolio', 'Portfolio & Holdings', FiBriefcase, 'Portfolio'],
    ],
  },
];

const ALL_NAV = SB_NAV.flatMap((g) => g.items);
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
      return s ? JSON.parse(s) : ['NIFTY', 'BANKNIFTY', 'RELIANCE', 'TCS', 'HDFCBANK'];
    } catch (e) {
      return ['NIFTY', 'BANKNIFTY', 'RELIANCE', 'TCS', 'HDFCBANK'];
    }
  });

  useEffect(() => ref.current && ref.current.focus(), []);

  const saveRecent = (sym) => {
    try {
      const next = [sym, ...recents.filter((x) => x !== sym)].slice(0, 6);
      setRecents(next);
      localStorage.setItem('finora.recent_search', JSON.stringify(next));
    } catch (e) {}
  };

  const pages = (filter === 'ALL' || filter === 'PAGES')
    ? ALL_NAV.filter(([, n]) => q && n.toLowerCase().includes(q.toLowerCase())).map(([k, n]) => ({ t: 'page', k, n, s: 'Navigation' }))
    : [];

  const syms = (filter !== 'PAGES')
    ? searchSyms(q, 10)
        .filter((u) => filter === 'ALL' || (filter === 'EQ' && u.seg === 'EQ') || (filter === 'IDX' && u.seg === 'IDX'))
        .map((u) => ({ t: 'sym', k: u.id, n: u.name, s: u.sec, seg: u.seg }))
    : [];

  const res = [...pages, ...syms];

  const pick = (r) => {
    setUI({ palette: false });
    if (r.t === 'page') {
      go(r.k);
    } else {
      saveRecent(r.k);
      go('/charts?sym=' + encodeURIComponent(r.k));
    }
  };

  return (
    <Modal title="Global Search & Quick Actions" onClose={() => setUI({ palette: false })}>
      <div className="picker big">
        <FiSearch className="pi" />
        <input
          ref={ref}
          value={q}
          placeholder="Search stocks, indices, F&O derivatives (e.g. NIFTY, RELIANCE, Scalper)"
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
        {[['ALL', 'All'], ['EQ', 'Stocks'], ['IDX', 'Indices'], ['PAGES', 'Pages']].map(([k, label]) => (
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
                onClick={() => { setUI({ palette: false }); go('/charts?sym=' + encodeURIComponent(s)); }}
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

/* ------------------------------------------------------------------ SIDEBAR */
function Sidebar({ open, path, onClose }) {
  return (
    <>
      <div className="sb-backdrop" onClick={onClose} />
      <nav className="sidebar" aria-label="Main navigation">
        <div className="sb-brand">
          <Link to="/dashboard" className="sb-brand-logo" aria-label="Fiona Home" onClick={onClose}>F</Link>
          <span className="sb-brand-name" aria-hidden="true">FIONA TRADING</span>
        </div>

        <div className="sb-nav">
          {SB_NAV.map(({ g, items }) => (
            <div key={g} className="sb-group">
              <div className="sb-group-label">{g}</div>
              {items.map(([href, label, Icon, short]) => (
                <Link
                  key={href}
                  to={href}
                  className={'sb-item' + (isActive(path, href) ? ' on' : '')}
                  onClick={onClose}
                  aria-current={isActive(path, href) ? 'page' : undefined}
                >
                  <Icon aria-hidden="true" />
                  <span className="sb-label">{label}</span>
                  <span className="sb-mini">{short || label.split(' ')[0]}</span>
                  <span className="sb-tip" aria-hidden="true">{label}</span>
                </Link>
              ))}
            </div>
          ))}
        </div>
      </nav>
    </>
  );
}

/* ------------------------------------------------------------------ SHELL */
export default function Shell({ children, fill, title }) {
  useLive();
  const S = getS(), ui = useUI(), { path } = useRoute();
  const [sbOpen, setSbOpen] = useState(() => {
    try {
      const saved = localStorage.getItem('finora.sb_open');
      return saved !== null ? saved === '1' : (window.innerWidth > 1200);
    } catch (e) {
      return false;
    }
  });
  const [acct, setAcct] = useState(false);
  const toasts = getToasts();
  const dark = document.documentElement.getAttribute('data-theme') ? document.documentElement.getAttribute('data-theme') === 'dark' : true;

  const toggleSidebar = () => {
    setSbOpen((prev) => {
      const next = !prev;
      try { localStorage.setItem('finora.sb_open', next ? '1' : '0'); } catch (e) {}
      return next;
    });
  };

  useEffect(() => {
    const k = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setUI({ palette: true }); }
      else if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); setUI({ palette: true }); }
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, []);

  useEffect(() => {
    const isMobile = window.matchMedia('(max-width: 1100px)').matches;
    if (isMobile) setSbOpen(false);
    document.getElementById('main') && (document.getElementById('main').scrollTop = 0);
  }, [path]);

  const toggleTheme = () => mutate((s) => {
    s.theme = dark ? 'light' : 'dark';
    applyTheme(s.theme);
  });

  const open = marketOpen('EQ');
  const posCount = Object.keys(S.positions || {}).length;

  return (
    <div className={'shell' + (sbOpen ? ' sb-open' : '')}>
      <Sidebar open={sbOpen} path={path} onClose={() => { const isMobile = window.matchMedia('(max-width: 1100px)').matches; if (isMobile) setSbOpen(false); }} />

      {/* Top Header */}
      <header className="top">
        <button className="sb-toggle" onClick={toggleSidebar} aria-label={sbOpen ? 'Collapse sidebar' : 'Expand sidebar'} aria-expanded={sbOpen}>
          <FiMenu />
        </button>

        <Link to="/dashboard" className="header-brand" aria-label="Fiona Home">
          <span className="sb-brand-logo">F</span>
          <span style={{ fontWeight: 800, letterSpacing: '.05em', color: '#fff' }}>FIONA</span>
        </Link>

        {/* Real-time Benchmark Tickers */}
        <div className="ticks" aria-label="Index prices">
          {['NIFTY', 'BANKNIFTY', 'SENSEX', 'CRUDEOIL'].filter((k) => M[k] && M[k].ok).map((k) => (
            <Link key={k} to={'/charts?sym=' + k} className="tickr" title={k + ' · Click to open chart'}>
              <b>{k}</b>
              <span className={'mono ' + cl(chgp(k))}>
                ₹{fmt(M[k].ltp)} <span className="hide-s">{arrow(chgp(k))} {sg(chg(k))} ({pc(chgp(k))})</span>
              </span>
            </Link>
          ))}
        </div>

        {/* Global Search */}
        <button className="searchbtn" onClick={() => setUI({ palette: true })} aria-label="Search">
          <FiSearch aria-hidden="true" />
          <span>Search stocks, F&O… <kbd style={{ opacity: .6, fontSize: 11, background: 'var(--s3)', padding: '2px 5px', borderRadius: 4 }}>Ctrl K</kbd></span>
        </button>

        <span className="grow" />

        {/* Real-time market feed live badge */}
        <span className="chip hide-s" title="Live streaming real-time exchange feed">
          <i className="dot on" />
          Live Market Feed
        </span>

        {/* 1-Click Flatten / Panic Exit All */}
        {posCount > 0 && (
          <button
            className="btn sm sell panic-btn"
            style={{ padding: '4px 10px', fontSize: 11, fontWeight: 700 }}
            title="Square off all active open positions immediately"
            onClick={() => {
              if (window.confirm(`Emergency Panic: Square off ALL ${posCount} positions immediately?`)) {
                const keys = Object.keys(S.positions);
                keys.forEach((k) => squareOff(k));
                notify(`Flattened ${keys.length} active positions at market!`, 'ok');
              }
            }}
          >
            <FiAlertOctagon /> Exit All ({posCount})
          </button>
        )}

        {/* Available margin & Day P&L */}
        <div className="bal" title="Available virtual trading margin and day's P&L">
          <small>Avail Margin · Day P&L</small>
          <div className="row" style={{ gap: 6 }}>
            <b className="mono">{inr(available())}</b>
            <span className={'mono sm ' + cl(dayPnl())}>{sg(dayPnl())}</span>
          </div>
        </div>

        {/* Theme toggle */}
        <button className="iconbtn" onClick={toggleTheme} aria-label="Toggle theme">
          {dark ? <FiSun /> : <FiMoon />}
        </button>

        {/* Account & Website Links */}
        <div className="menuwrap" style={{ position: 'relative' }}>
          <button
            className="avatar"
            style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--acc)', color: '#fff', fontWeight: 700, border: 'none', display: 'grid', placeItems: 'center' }}
            onClick={() => setAcct(!acct)}
            title="Account & Navigation Menu"
          >
            T
          </button>
          {acct && (
            <div
              className="menu"
              style={{ position: 'absolute', right: 0, top: 40, background: 'var(--s2)', border: '1px solid var(--line)', borderRadius: 8, padding: 8, minWidth: 160, zIndex: 100, boxShadow: '0 8px 24px rgba(0,0,0,0.5)' }}
              onMouseLeave={() => setAcct(false)}
            >
              <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px', color: 'var(--fg)', fontSize: 13 }} onClick={() => setAcct(false)}>
                <FiGlobe size={13} /> Welcome Page
              </Link>
              <Link to="/dashboard" style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px', color: 'var(--fg)', fontSize: 13 }} onClick={() => setAcct(false)}>
                <FiBarChart2 size={13} /> Trading Dashboard
              </Link>
              <div style={{ height: 1, background: 'var(--line)', margin: '4px 0' }} />
              <button
                className="lnkbtn sm dn"
                style={{ width: '100%', textAlign: 'left', padding: '6px 10px' }}
                onClick={() => {
                  logout();
                  setAcct(false);
                  go('/welcome');
                }}
              >
                Log Out
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Workspace */}
      <main id="main" className={'main' + (fill ? ' fill' : '')}>
        <div className="route">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="bnav" aria-label="Primary mobile">
        <Link to="/dashboard" className={isActive(path, '/dashboard') ? 'on' : ''}><FiHome /><span>Dashboard</span></Link>
        <Link to="/charts" className={isActive(path, '/charts') ? 'on' : ''}><FiActivity /><span>Terminal</span></Link>
        <Link to="/scalper" className={isActive(path, '/scalper') ? 'on' : ''}><FiZap /><span>Scalper</span></Link>
        <Link to="/options" className={isActive(path, '/options') ? 'on' : ''}><FiLayers /><span>Options</span></Link>
        <Link to="/orders" className={isActive(path, '/orders') ? 'on' : ''}><FiList /><span>Orders</span></Link>
      </nav>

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
