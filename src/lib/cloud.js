// Minimal Supabase client (Auth + REST) with no dependencies. Active only when a project URL and anon key are configured
// in public/config.js (window.FINORA_FEED.supabase = { url, anon }) or in localStorage (finora.sb.url / finora.sb.key).
// The anon key is public by design. Safety comes from row-level security in backend/supabase/schema.sql.
const SK = 'finora.sb';
const conf = () => {
  try { const f = (window.FINORA_FEED && window.FINORA_FEED.supabase) || {}; const url = localStorage.getItem('finora.sb.url') || f.url || '', key = localStorage.getItem('finora.sb.key') || f.anon || ''; return url && key ? { url: url.replace(/\/+$/, ''), key } : null; }
  catch (e) { return null; }
};
export const cloudEnabled = () => !!conf();
const rd = () => { try { return JSON.parse(localStorage.getItem(SK)); } catch (e) { return null; } };
const wr = (v) => { try { v ? localStorage.setItem(SK, JSON.stringify(v)) : localStorage.removeItem(SK); } catch (e) { /* ignore */ } };
let tok = rd();   // { access, refresh, exp, user:{id,email,confirmed} }
export const hasSession = () => !!(tok && tok.refresh);
export const sessionUser = () => (tok && tok.user) || null;
export const accessToken = () => (tok && tok.access) || '';
const errText = (j, st) => (j && (j.msg || j.error_description || j.message || (typeof j.error === 'string' ? j.error : ''))) || 'Request failed (' + st + ').';

async function raw(path, { method = 'GET', body, auth = true, headers = {}, ms = 15000 } = {}) {
  const c = conf(); if (!c) throw new Error('Cloud is not configured.');
  const h = { apikey: c.key, 'content-type': 'application/json', ...headers };
  h.authorization = 'Bearer ' + (auth && tok ? tok.access : c.key);
  let r; try { r = await fetch(c.url + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(ms) }); }
  catch (e) { return { ok: false, status: 0, error: 'Could not reach the server. Check your connection and try again.', data: null }; }
  let data = null; try { const t = await r.text(); data = t ? JSON.parse(t) : null; } catch (e) { /* non-JSON */ }
  return { ok: r.ok, status: r.status, error: r.ok ? '' : errText(data, r.status), data, code: data && (data.error_code || data.code) };
}
function setTok(d) {
  if (!d || !d.access_token) return false;
  tok = { access: d.access_token, refresh: d.refresh_token, exp: Date.now() + (d.expires_in || 3600) * 1000, user: { id: d.user.id, email: d.user.email, confirmed: !!d.user.email_confirmed_at, name: (d.user.user_metadata && d.user.user_metadata.name) || '' } };
  wr(tok); return true;
}
let refreshing = null;
async function fresh() {                       // make sure the access token is valid for at least a minute
  if (!tok) return false;
  if (tok.exp - Date.now() > 60000) return true;
  if (!refreshing) refreshing = raw('/auth/v1/token?grant_type=refresh_token', { method: 'POST', auth: false, body: { refresh_token: tok.refresh } }).then((r) => { refreshing = null; if (r.ok && setTok(r.data)) return true; if (r.status === 400 || r.status === 401 || r.status === 403) { tok = null; wr(null); } return false; });
  return refreshing;
}
const authed = async (path, o) => { await fresh(); return raw(path, o); };

/* ----- auth ----- */
export const slots = async () => { const r = await raw('/rest/v1/rpc/signup_slots', { method: 'POST', auth: false, body: {} }); return r.ok && r.data ? r.data : null; };
export const signUp = (email, password, name) => raw('/auth/v1/signup', { method: 'POST', auth: false, body: { email, password, data: { name } } });
export const resendCode = (email) => raw('/auth/v1/resend', { method: 'POST', auth: false, body: { type: 'signup', email } });
export async function verifyEmail(email, token) { const r = await raw('/auth/v1/verify', { method: 'POST', auth: false, body: { type: 'signup', email, token } }); if (r.ok) setTok(r.data); return r; }
export async function signIn(email, password) { const r = await raw('/auth/v1/token?grant_type=password', { method: 'POST', auth: false, body: { email, password } }); if (r.ok) setTok(r.data); return r; }
export const requestReset = (email) => raw('/auth/v1/recover', { method: 'POST', auth: false, body: { email } });
export async function finishReset(email, token, password) {
  const v = await raw('/auth/v1/verify', { method: 'POST', auth: false, body: { type: 'recovery', email, token } });
  if (!v.ok) return v; setTok(v.data);
  const u = await authed('/auth/v1/user', { method: 'PUT', body: { password } });
  return u;
}
export async function signOut() { if (tok) { await raw('/auth/v1/logout', { method: 'POST' }).catch(() => {}); } tok = null; wr(null); }
export async function refreshUser() { const r = await authed('/auth/v1/user'); if (r.ok && r.data && tok) { tok.user = { ...tok.user, confirmed: !!r.data.email_confirmed_at }; wr(tok); } return r; }

/* ----- data ----- */
export async function getProfile() { const r = await authed('/rest/v1/profiles?select=name,phone,phone_verified&limit=1'); return r.ok && r.data && r.data[0] ? r.data[0] : null; }
export async function setName(name) { return authed('/rest/v1/profiles?id=eq.' + tok.user.id, { method: 'PATCH', body: { name }, headers: { prefer: 'return=minimal' } }); }
export async function getState() {
  const r = await authed('/rest/v1/account_state?select=state,rev,updated_at&limit=1');
  if (!r.ok) return { ok: false, error: r.error, status: r.status };
  return { ok: true, row: r.data && r.data[0] ? r.data[0] : null };
}
// Optimistic concurrency: only writes if the stored revision still equals the one this device last saw.
export async function putState(state, rev) {
  if (!rev) {
    const r = await authed('/rest/v1/account_state', { method: 'POST', body: { user_id: tok.user.id, state, rev: 1 }, headers: { prefer: 'return=representation' } });
    if (r.ok && r.data && r.data[0]) return { ok: true, rev: r.data[0].rev };
    return { ok: false, conflict: r.status === 409, error: r.error };
  }
  const r = await authed('/rest/v1/account_state?user_id=eq.' + tok.user.id + '&rev=eq.' + rev, { method: 'PATCH', body: { state, rev: rev + 1 }, headers: { prefer: 'return=representation' } });
  if (!r.ok) return { ok: false, error: r.error };
  if (!r.data || !r.data.length) return { ok: false, conflict: true };
  return { ok: true, rev: r.data[0].rev };
}
