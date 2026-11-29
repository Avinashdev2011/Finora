import { useEffect, useState } from 'react';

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

const read = () => {
  let h = location.hash || '';
  if (!h || h === '#' || h === '#/') return '/';

  // Strip all leading '#' characters
  while (h.startsWith('#')) {
    h = h.slice(1);
  }

  // Strip any nested '/#' or leading '/'
  if (h.startsWith('/#')) {
    h = h.slice(2);
  }

  // Strip query string for path resolution
  let path = h.split('?')[0] || '';
  while (path.startsWith('/')) {
    path = path.slice(1);
  }

  const clean = path.toLowerCase().trim();
  if (LANDING_SECTIONS.includes(clean)) {
    return '/';
  }

  return '/' + path;
};

export function useRoute() {
  const [p, setP] = useState(read);
  useEffect(() => {
    const f = () => setP(read());
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  const path = p.startsWith('/') ? p : '/' + p;
  return { path, parts: path.split('/').filter(Boolean) };
}

export const go = (p) => {
  if (!p || p === '/' || p === '') {
    location.hash = '#/';
    return;
  }
  let clean = p;
  while (clean.startsWith('#')) clean = clean.slice(1);
  if (!clean.startsWith('/')) clean = '/' + clean;
  location.hash = '#' + clean;
};

export const Link = ({ to, children, ...r }) => {
  let href = '#/';
  if (to && to !== '/' && to !== '') {
    let clean = to;
    while (clean.startsWith('#')) clean = clean.slice(1);
    if (!clean.startsWith('/')) clean = '/' + clean;
    href = '#' + clean;
  }
  return (
    <a href={href} {...r}>
      {children}
    </a>
  );
};
