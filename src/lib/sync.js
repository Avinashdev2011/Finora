// Keeps the local portfolio and the cloud copy in step. The browser copy is the working copy (fast, works offline);
// the cloud copy is the durable one. Each upload carries a revision number so two devices cannot silently overwrite each other.
import { bindUser, unbindUser, replaceState, getS, cloudSnapshot, onPersist, notify } from './engine.js';
import * as cloud from './cloud.js';

const rk = (uid) => 'finora.rev.' + uid, dk = (uid) => 'finora.dirty.' + uid;
const lget = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lset = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* ignore */ } };
let uid = null, rev = 0, dirty = false, busy = false, timer = null, status = 'idle', lastSync = 0;
const subs = new Set();
export const syncInfo = () => ({ status, lastSync });
export const onSync = (f) => (subs.add(f), () => subs.delete(f));
const setStatus = (s) => { status = s; subs.forEach((f) => f()); };

export function attach(userId) {
  uid = userId; rev = +lget(rk(uid)) || 0; dirty = lget(dk(uid)) === '1';
  bindUser(uid);
  onPersist(() => { if (!uid) return; dirty = true; lset(dk(uid), '1'); });
  clearInterval(timer); timer = setInterval(() => { if (dirty && !document.hidden) push(); }, 15000);
  addEventListener('visibilitychange', () => { if (document.hidden && dirty) push(); });
  addEventListener('online', () => { if (dirty) push(); });
}
/* Called once after login: decide whether the cloud copy or this device's copy is newer. */
export async function pullOnLogin() {
  if (!uid) return;
  setStatus('syncing');
  const g = await cloud.getState();
  if (!g.ok) { setStatus('offline'); return; }
  if (!g.row) { dirty = true; await push(true); return; }                 // brand new account: upload the starting state
  if (dirty && rev === g.row.rev) { await push(); return; }                // only this device changed it
  const changed = rev !== 0 && rev !== g.row.rev;                          // another device saved since this one last synced
  if (replaceState(g.row.state)) { rev = g.row.rev; lset(rk(uid), String(rev)); dirty = false; lset(dk(uid), null); if (changed) notify('Your portfolio was updated from another device.', 'ok'); }
  lastSync = Date.now(); setStatus('ok');
}
export async function push(force) {
  if (!uid || busy || (!dirty && !force)) return; busy = true; setStatus('syncing');
  const r = await cloud.putState(cloudSnapshot(), rev);
  busy = false;
  if (r.ok) { rev = r.rev; lset(rk(uid), String(rev)); dirty = false; lset(dk(uid), null); lastSync = Date.now(); setStatus('ok'); return; }
  if (r.conflict) {                                                         // another device saved first: the cloud copy wins
    const g = await cloud.getState();
    if (g.ok && g.row && replaceState(g.row.state)) { rev = g.row.rev; lset(rk(uid), String(rev)); dirty = false; lset(dk(uid), null); notify('Another device saved changes first, so this screen now shows the latest portfolio.', ''); setStatus('ok'); return; }
  }
  setStatus('offline');
}
export async function detach() {
  if (uid && dirty) await push();
  clearInterval(timer); const u = uid; uid = null; rev = 0; dirty = false; setStatus('idle');
  unbindUser(true); if (u) { lset(rk(u), null); lset(dk(u), null); }
}
