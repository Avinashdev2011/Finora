import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { startEngine, getS } from './lib/engine.js';
import { applyTheme } from './components/Shell.jsx';

applyTheme(getS().theme);
startEngine();
createRoot(document.getElementById('root')).render(<App />);

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const isLocalDev = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (isLocalDev) {
    navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister())).catch(() => {});
    if (window.caches) caches.keys().then((ks) => ks.forEach((k) => caches.delete(k))).catch(() => {});
  } else {
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
}
