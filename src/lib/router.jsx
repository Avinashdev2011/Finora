import { useEffect, useState } from 'react';

const NAV_EVENT = 'finora:navigate';

const LANDING_SECTIONS = [
  '',
  '/',
  'welcome',
  'home',
  'trending',
  'markets',
  'platform',
  'features',
  'academy',
  'pricing',
  'how',
  'faq',
  'opinion-desk',
  'active-traders',
  'investors-edge',
  'trading-suite',
  'suite',
];

function normalizeTarget(raw) {
  if (!raw || raw === '/' || raw === '#/' || raw === '#') return '/';
  let s = String(raw).trim();
  if (s.startsWith('/#')) {
    const rest = s.slice(2);
    if (!rest || rest === '/') return '/';
    if (rest.startsWith('/')) return rest;
    return '/#' + rest;
  }
  if (s.startsWith('#/')) s = s.slice(1);
  else if (s.startsWith('#')) return '/#' + s.slice(1);
  if (!s.startsWith('/')) s = '/' + s;
  return s;
}

// Convert legacy '#/' hash URLs into clean History API paths once on boot / hash navigation
function migrateLegacyHash() {
  if (typeof window === 'undefined') return;
  const h = window.location.hash || '';
  if (h.startsWith('#/')) {
    const clean = normalizeTarget(h);
    try {
      window.history.replaceState({}, '', clean);
    } catch (e) {}
  }
}

export function getQuery() {
  if (typeof window === 'undefined') return new URLSearchParams();
  if (window.location.search) return new URLSearchParams(window.location.search);
  const h = window.location.hash || '';
  const idx = h.indexOf('?');
  return idx !== -1 ? new URLSearchParams(h.slice(idx + 1)) : new URLSearchParams();
}

const read = () => {
  if (typeof window === 'undefined') return { path: '/', rawPath: '/', search: '', hash: '' };
  migrateLegacyHash();

  let pathname = window.location.pathname || '/';
  pathname = pathname.replace(/\/+$/, '') || '/';
  const rawPath = pathname;
  const search = window.location.search || '';
  const hash = window.location.hash || '';

  const seg = pathname.slice(1).toLowerCase().trim();
  const path = LANDING_SECTIONS.includes(seg) ? '/' : pathname;
  return { path, rawPath, search, hash };
};

export function useRoute() {
  const [state, setState] = useState(read);
  useEffect(() => {
    const update = () => setState(read());
    window.addEventListener('popstate', update);
    window.addEventListener('hashchange', update);
    window.addEventListener(NAV_EVENT, update);
    return () => {
      window.removeEventListener('popstate', update);
      window.removeEventListener('hashchange', update);
      window.removeEventListener(NAV_EVENT, update);
    };
  }, []);

  const path = state.path.startsWith('/') ? state.path : '/' + state.path;
  return {
    path,
    rawPath: state.rawPath,
    search: state.search,
    hash: state.hash,
    query: new URLSearchParams(state.search),
    parts: path.split('/').filter(Boolean),
  };
}

export const go = (p, { replace = false } = {}) => {
  if (typeof window === 'undefined') return;
  const next = normalizeTarget(p);
  const current = (window.location.pathname || '/') + (window.location.search || '') + (window.location.hash || '');
  if (next === current) {
    window.dispatchEvent(new Event(NAV_EVENT));
    return;
  }
  try {
    if (replace) window.history.replaceState({}, '', next);
    else window.history.pushState({}, '', next);
    const hashIdx = next.indexOf('#');
    if (hashIdx === -1) window.scrollTo(0, 0);
  } catch (e) {
    window.location.assign(next);
    return;
  }
  window.dispatchEvent(new Event(NAV_EVENT));
};

export const Link = ({ to, replace = false, onClick, children, ...rest }) => {
  const href = normalizeTarget(to);
  const handleClick = (e) => {
    if (onClick) onClick(e);
    if (
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      (rest.target && rest.target !== '_self')
    ) {
      return;
    }
    e.preventDefault();
    go(href, { replace });
  };
  return (
    <a href={href} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
};
