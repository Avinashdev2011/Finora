// Local authentication and cloud session state management.
// Phase 2 replaces this with real backend auth (see backend/). Never reuse a real password here.
import { useSyncExternalStore } from 'react';
import { mutate } from './engine.js';
import * as cloud from './cloud.js';
import { attach, pullOnLogin, detach } from './sync.js';

const SK = 'finora.auth', AK = 'finora.accounts', LK = 'finora.last';
const rd = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } };
let session = rd(SK, null);
// Cloud mode: the session is only valid while Supabase holds a refresh token for it.
if (cloud.cloudEnabled()) {
  const u = cloud.sessionUser();
  if (u && cloud.hasSession()) { session = { name: (session && session.name) || u.name || 'Trader', email: u.email, uid: u.id, emailVerified: u.confirmed, phoneVerified: !!(session && session.phoneVerified), ts: Date.now() }; attach(u.id); pullOnLogin().then(refreshProfile); }
  else session = null;
}
const subs = new Set();
const set = (s) => { session = s; wr(SK, s); subs.forEach((f) => f()); };
export const getAuth = () => session;
export const cloudMode = () => cloud.cloudEnabled();
async function refreshProfile() {
  if (!session || !session.uid) return;
  const p = await cloud.getProfile(); if (!p) return;
  const u = cloud.sessionUser();
  set({ ...session, name: p.name || session.name, phone: p.phone || '', phoneVerified: !!p.phone_verified, emailVerified: u ? u.confirmed : session.emailVerified });
  if (p.name) mutate((s) => { s.name = p.name.split(' ')[0]; });
}
export const reloadProfile = refreshProfile;
async function startSession(label) {          // after Supabase accepted the login/verification
  const u = cloud.sessionUser();
  set({ name: u.name || label || 'Trader', email: u.email, uid: u.id, emailVerified: u.confirmed, phoneVerified: false, ts: Date.now() });
  attach(u.id); await pullOnLogin(); await refreshProfile();
}
const FULL = 'Registrations are closed: this practice app is limited to 50 users and every seat is taken.';
/* Step 1 of cloud signup: check seats, create the account (Supabase emails a 6 digit code). */
export async function startSignup({ name, email, phone, password }) {
  const v = validateSignup({ name, email, phone, password }, true); if (!v.ok) return v;
  email = email.trim().toLowerCase();
  const sl = await cloud.slots(); if (sl && sl.used >= sl.max) return { ok: false, full: true, msg: FULL };
  const r = await cloud.signUp(email, password, name.trim());
  if (!r.ok) {
    const again = await cloud.slots(); if (again && again.used >= again.max) return { ok: false, full: true, msg: FULL };
    if (/already|registered/i.test(r.error)) return { ok: false, msg: 'An account with this email already exists. Please log in.' };
    if (/rate|too many|seconds/i.test(r.error)) return { ok: false, msg: 'Too many attempts. Wait a minute and try again.' };
    return { ok: false, msg: r.status === 0 ? r.error : 'Could not create the account. ' + r.error };
  }
  if (r.data && r.data.user && Array.isArray(r.data.user.identities) && r.data.user.identities.length === 0) return { ok: false, msg: 'An account with this email already exists. Please log in.' };
  if (r.data && r.data.access_token) { cloud.signOut(); return { ok: false, msg: 'Email confirmation is switched off on the server. Ask the administrator to enable it.' }; }
  return { ok: true };
}
export const resendSignupCode = (email) => cloud.resendCode(email.trim().toLowerCase()).then((r) => ({ ok: r.ok, msg: r.error }));
export async function confirmSignup(email, code, name) {
  const r = await cloud.verifyEmail(email.trim().toLowerCase(), code.trim());
  if (!r.ok) return { ok: false, msg: /expired|invalid/i.test(r.error) ? 'That code is not correct or has expired.' : r.error };
  await startSession(name); return { ok: true };
}
export const requestPasswordReset = (email) => cloud.requestReset(email.trim().toLowerCase()).then((r) => ({ ok: r.ok || r.status === 429 ? r.ok : true, msg: r.ok ? '' : r.status === 429 ? 'Please wait a minute before asking again.' : '' }));
export async function completePasswordReset(email, code, password) {
  if (password.length < 8) return { ok: false, msg: 'Password must be at least 8 characters.' };
  const r = await cloud.finishReset(email.trim().toLowerCase(), code.trim(), password);
  if (!r.ok) return { ok: false, msg: /expired|invalid/i.test(r.error) ? 'That code is not correct or has expired.' : r.error };
  await startSession(); return { ok: true };
}
export const useAuth = () => useSyncExternalStore((cb) => (subs.add(cb), () => subs.delete(cb)), getAuth);

async function hashPw(pw, salt) {
  const data = new TextEncoder().encode(salt + ':' + pw);
  if (globalThis.crypto && crypto.subtle) { const d = await crypto.subtle.digest('SHA-256', data); return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join(''); }
  let h = 5381; for (const c of salt + pw) h = ((h << 5) + h + c.charCodeAt(0)) | 0; return 'x' + (h >>> 0).toString(16);
}
const okEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

export function validateSignup({ name, email, phone, password }, cloudCheck) {
  name = name.trim(); email = email.trim().toLowerCase();
  if (name.length < 2) return { ok: false, msg: 'Enter your full name.' };
  if (!okEmail(email)) return { ok: false, msg: 'Enter a valid email address.' };
  if (!phone || !/^[6-9]\d{9}$/.test(phone)) return { ok: false, msg: 'A valid 10-digit Indian mobile number is mandatory.' };
  if (password.length < 8) return { ok: false, msg: 'Password must be at least 8 characters.' };
  if (cloudCheck) return { ok: true };
  const acc = rd(AK, {});
  if (acc[email]) return { ok: false, msg: 'An account with this email already exists. Please log in.' };
  return { ok: true };
}
export async function signup({ name, email, phone, password, emailVerified = false, phoneVerified = false }) {
  const v = validateSignup({ name, email, phone, password }); if (!v.ok) return v;
  name = name.trim(); email = email.trim().toLowerCase();
  const acc = rd(AK, {});
  const salt = Math.random().toString(36).slice(2);
  acc[email] = { name, phone: phone || '', emailVerified, phoneVerified: !!phone && phoneVerified, salt, hash: await hashPw(password, salt), ts: Date.now() }; wr(AK, acc);
  set({ name, email, ts: Date.now(), emailVerified, phoneVerified: !!phone && phoneVerified }); mutate((s) => { s.name = name.split(' ')[0]; });
  return { ok: true };
}
export async function login(email, password) {
  email = email.trim().toLowerCase();
  if (cloud.cloudEnabled()) {
    const r = await cloud.signIn(email, password);
    if (!r.ok) return { ok: false, msg: r.status === 0 ? r.error : /confirm/i.test(r.error) ? 'Please confirm your email first. Use Sign up again to get a new code.' : 'Email or password is incorrect.' };
    await startSession(); return { ok: true };
  }
  const a = rd(AK, {})[email];
  if (!a || (await hashPw(password, a.salt)) !== a.hash) return { ok: false, msg: 'Email or password is incorrect.' };
  set({ name: a.name, email, ts: Date.now(), emailVerified: !!a.emailVerified, phoneVerified: !!a.phoneVerified }); mutate((s) => { s.name = a.name.split(' ')[0]; });
  return { ok: true };
}
export async function logout() { if (cloud.cloudEnabled()) { const out = detach(); set(null); await cloud.signOut(); await out; return; } set(null); }
export const saveLast = (p) => { try { sessionStorage.setItem(LK, p); localStorage.setItem(LK, p); } catch (e) { /* ignore */ } };
export const lastPage = () => { try { return localStorage.getItem(LK) || '/'; } catch (e) { return '/'; } };
