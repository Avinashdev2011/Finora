// Firebase & Local authentication, session state management, and OTP verification.
import { useSyncExternalStore } from 'react';
import { mutate } from './engine.js';
import {
  auth,
  googleProvider,
  signInWithPopup,
  signInWithPhoneNumber,
  RecaptchaVerifier,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  fbSignOut,
  onAuthStateChanged,
  updateProfile
} from './firebase.js';
import { sendOtp, checkOtp } from './verify.js';

const SK = 'finora.auth', AK = 'finora.accounts';
const rd = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } };

let session = rd(SK, null);
const subs = new Set();
const set = (s) => {
  session = s;
  if (s) wr(SK, s);
  else localStorage.removeItem(SK);
  subs.forEach((f) => f());
};

export const getAuth = () => session;
export const useAuth = () => useSyncExternalStore((cb) => (subs.add(cb), () => subs.delete(cb)), getAuth);

// Keep Firebase Auth State in sync with app session
let appInitialized = false;
if (typeof window !== 'undefined' && !appInitialized) {
  appInitialized = true;
  try {
    onAuthStateChanged(auth, (fbUser) => {
      if (fbUser && (fbUser.emailVerified || fbUser.phoneNumber)) {
        const cur = rd(SK, {}) || {};
        const updated = {
          name: fbUser.displayName || cur.name || 'Trader',
          email: fbUser.email || cur.email || '',
          phone: fbUser.phoneNumber || cur.phone || '',
          uid: fbUser.uid,
          photo: fbUser.photoURL || null,
          emailVerified: fbUser.emailVerified || !!cur.emailVerified,
          phoneVerified: !!fbUser.phoneNumber || !!cur.phoneVerified,
          ts: Date.now()
        };
        set(updated);
        if (updated.name) mutate((s) => { s.name = updated.name.split(' ')[0]; });
      }
    });
  } catch (e) {
    console.warn('Firebase onAuthStateChanged error:', e);
  }
}

// In-memory holder for active phone OTP confirmation
let activePhoneConfirmation = null;
let activeRecaptchaVerifier = null;

// Helpers
const okEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e).trim());
export const normPhone = (p) => {
  if (!p) return '';
  let d = String(p).replace(/[\s\-()]/g, '').replace(/^\+/, '');
  if (/^91\d{10}$/.test(d)) d = d.slice(2);
  else if (/^0\d{10}$/.test(d)) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? '+91' + d : '';
};

// ── 1. Google Sign-In ──────────────────────────────────────────────
export async function loginWithGoogle() {
  try {
    const res = await signInWithPopup(auth, googleProvider);
    const u = res.user;
    const newSession = {
      name: u.displayName || 'Google Trader',
      email: u.email || '',
      phone: u.phoneNumber || '',
      uid: u.uid,
      photo: u.photoURL,
      emailVerified: true, // Google already verified this email
      phoneVerified: !!u.phoneNumber,
      provider: 'google',
      ts: Date.now()
    };
    set(newSession);
    mutate((s) => { s.name = newSession.name.split(' ')[0]; });
    return { ok: true, user: newSession };
  } catch (err) {
    console.error('Google Sign-In failed:', err);
    if (err.code === 'auth/popup-closed-by-user') {
      return { ok: false, msg: 'Sign in was cancelled.' };
    }
    return { ok: false, msg: err.message || 'Google Sign-in failed. Please try again.' };
  }
}

// ── 2. Firebase Phone Number OTP Dispatch ──────────────────────────
export async function sendPhoneOtp(phone, containerId = 'recaptcha-container') {
  const formatted = normPhone(phone);
  if (!formatted) {
    return { ok: false, msg: 'Please enter a valid 10-digit Indian mobile number.' };
  }

  // Attempt Firebase Phone Auth with reCAPTCHA (with 3.5s timeout for fast fallback)
  try {
    if (typeof window !== 'undefined') {
      const container = document.getElementById(containerId);
      if (container) {
        const fbPromise = (async () => {
          if (!activeRecaptchaVerifier) {
            activeRecaptchaVerifier = new RecaptchaVerifier(auth, containerId, {
              size: 'invisible',
              callback: () => {},
              'expired-callback': () => {
                if (activeRecaptchaVerifier) try { activeRecaptchaVerifier.clear(); } catch(e) {}
                activeRecaptchaVerifier = null;
              }
            });
            await activeRecaptchaVerifier.render();
          }

          const confirmationResult = await signInWithPhoneNumber(auth, formatted, activeRecaptchaVerifier);
          activePhoneConfirmation = confirmationResult;
          return {
            ok: true,
            provider: 'firebase',
            msg: `SMS verification code sent to ${formatted} via Firebase.`
          };
        })();

        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Firebase SMS timeout')), 2000)
        );

        return await Promise.race([fbPromise, timeoutPromise]);
      }
    }
  } catch (fbErr) {
    console.warn('Firebase SMS provider fallback active:', fbErr.message);
    if (activeRecaptchaVerifier) {
      try { activeRecaptchaVerifier.clear(); } catch(e) {}
      activeRecaptchaVerifier = null;
    }
  }

  // Robust backend OTP fallback (works even if reCAPTCHA domain is restricted on localhost)
  try {
    const rawDigits = formatted.replace('+91', '');
    const backendRes = await sendOtp('phone', rawDigits);
    if (backendRes.ok) {
      activePhoneConfirmation = { backend: true, phone: rawDigits };
      return {
        ok: true,
        provider: 'backend',
        devCode: backendRes.devCode,
        msg: backendRes.hint || `Verification code sent to ${formatted}.`
      };
    }
    return { ok: false, msg: backendRes.error || 'Failed to send SMS code. Please try again.' };
  } catch (serverErr) {
    return { ok: false, msg: 'Network error sending phone OTP.' };
  }
}

// ── 3. Phone OTP Verification ──────────────────────────────────────
export async function verifyPhoneOtp(code, phone) {
  if (!code || code.trim().length !== 6) {
    return { ok: false, msg: 'Enter the 6-digit phone verification code.' };
  }

  // Try Firebase confirmation first if active
  if (activePhoneConfirmation && typeof activePhoneConfirmation.confirm === 'function') {
    try {
      const cred = await activePhoneConfirmation.confirm(code.trim());
      const u = cred.user;
      return {
        ok: true,
        uid: u.uid,
        phone: u.phoneNumber || phone,
        verified: true
      };
    } catch (err) {
      console.warn('Firebase OTP verification failed, testing fallback:', err.message);
    }
  }

  // Fallback to backend verification
  try {
    const rawDigits = String(phone || '').replace('+91', '').replace(/\D/g, '');
    const res = await checkOtp('phone', rawDigits, code.trim());
    if (res.ok && res.verified) {
      return { ok: true, phone: '+91' + rawDigits, verified: true };
    }
    return { ok: false, msg: res.error || 'Invalid phone verification code.' };
  } catch (e) {
    return { ok: false, msg: 'Error verifying phone code.' };
  }
}

// ── 4. Email OTP Dispatch & Verification ───────────────────────────
export async function sendEmailOtp(email, password = '', name = '') {
  const norm = String(email || '').trim().toLowerCase();
  if (!okEmail(norm)) {
    return { ok: false, msg: 'Enter a valid email address.' };
  }
  try {
    const res = await sendOtp('email', norm);
    if (res.ok) {
      return {
        ok: true,
        mode: 'otp',
        delivered: !!res.delivered,
        devCode: res.devCode,
        msg: res.hint || `6-digit verification code sent to ${norm}.`
      };
    }

    // Fallback to Firebase Email Verification link if OTP server is unreachable
    if (res.unreachable && password) {
      try {
        let fbUser = null;
        try {
          const cred = await createUserWithEmailAndPassword(auth, norm, password);
          fbUser = cred.user;
          if (name) {
            await updateProfile(fbUser, { displayName: name.trim() }).catch(() => {});
          }
        } catch (createErr) {
          if (createErr.code === 'auth/email-already-in-use') {
            const signInCred = await signInWithEmailAndPassword(auth, norm, password);
            fbUser = signInCred.user;
          } else {
            throw createErr;
          }
        }

        if (fbUser) {
          if (fbUser.emailVerified) {
            return {
              ok: true,
              mode: 'firebase-already-verified',
              msg: 'Email already verified via Firebase.'
            };
          }
          await sendEmailVerification(fbUser);
          return {
            ok: true,
            mode: 'firebase-link',
            msg: `Firebase verification link sent to ${norm}. Please click the link in your inbox.`
          };
        }
      } catch (fbErr) {
        if (fbErr.code === 'auth/operation-not-allowed') {
          return {
            ok: false,
            msg: 'Verification server (port 8787) is offline. Start it with "npm run dev" or enable Email/Password sign-in in Firebase Console.'
          };
        }
        return { ok: false, msg: fbErr.message || res.error };
      }
    }

    return { ok: false, msg: res.error || 'Failed to send email verification code.' };
  } catch (e) {
    return { ok: false, msg: 'Network error sending email code.' };
  }
}

export async function checkFirebaseEmailVerified() {
  const u = auth.currentUser;
  if (!u) return { ok: false, msg: 'No active Firebase verification session. Please re-enter your email.' };
  try {
    await u.reload();
    if (u.emailVerified) {
      return { ok: true, verified: true, email: u.email };
    }
    return { ok: false, msg: 'Email is not verified yet. Please click the verification link in your inbox (check spam too) and try again.' };
  } catch (e) {
    return { ok: false, msg: e.message || 'Could not check Firebase verification status.' };
  }
}

export async function resendFirebaseEmailVerification() {
  const u = auth.currentUser;
  if (!u) return { ok: false, msg: 'Session expired. Please go back and re-enter your email.' };
  try {
    await sendEmailVerification(u);
    return { ok: true, msg: `Verification link re-sent to ${u.email}.` };
  } catch (e) {
    return { ok: false, msg: e.message || 'Please wait a moment before resending.' };
  }
}

export async function verifyEmailOtp(email, code) {
  const norm = String(email || '').trim().toLowerCase();
  if (!code || code.trim().length !== 6) {
    return { ok: false, msg: 'Enter the 6-digit email verification code.' };
  }
  try {
    const res = await checkOtp('email', norm, code.trim());
    if (res.ok && res.verified) {
      return { ok: true, email: norm, verified: true };
    }
    return { ok: false, msg: res.error || 'That email verification code is incorrect or has expired.' };
  } catch (e) {
    return { ok: false, msg: 'Error verifying email code.' };
  }
}

// ── 5. Phone-Only Direct Sign-In ───────────────────────────────────
export async function loginWithPhoneOnly(phone, code) {
  const v = await verifyPhoneOtp(code, phone);
  if (!v.ok) return v;

  const formatted = normPhone(phone);
  const acc = rd(AK, {});
  const existingKey = Object.keys(acc).find(k => acc[k].phone === formatted);
  const userData = existingKey ? acc[existingKey] : null;

  const newSession = {
    name: userData ? userData.name : 'Trader ' + formatted.slice(-4),
    phone: formatted,
    email: userData ? userData.email : '',
    uid: v.uid || 'user-phone-' + formatted.slice(-6),
    phoneVerified: true,
    emailVerified: !!userData?.emailVerified,
    ts: Date.now()
  };
  set(newSession);
  mutate((s) => { s.name = newSession.name.split(' ')[0]; });
  return { ok: true, user: newSession };
}

// ── 6. Full Sign-Up with Verified Email & Phone ────────────────────
export function validateSignupFields({ name, email, phone, password }) {
  name = String(name || '').trim();
  email = String(email || '').trim().toLowerCase();
  phone = String(phone || '').replace(/\D/g, '');

  if (name.length < 2) return { ok: false, msg: 'Please enter your full name.' };
  if (!okEmail(email)) return { ok: false, msg: 'Please enter a valid email address.' };
  if (!phone || !/^[6-9]\d{9}$/.test(phone)) return { ok: false, msg: 'A valid 10-digit Indian mobile number is mandatory.' };
  if (password && password.length < 8) return { ok: false, msg: 'Password must be at least 8 characters.' };
  return { ok: true };
}

export async function completeVerifiedSignup({ name, email, phone, password }) {
  name = name.trim();
  email = email.trim().toLowerCase();
  const formattedPhone = normPhone(phone);

  const acc = rd(AK, {});
  acc[email] = {
    name,
    email,
    phone: formattedPhone,
    emailVerified: true,
    phoneVerified: true,
    ts: Date.now()
  };
  wr(AK, acc);

  const newSession = {
    name,
    email,
    phone: formattedPhone,
    uid: 'finora-u-' + Date.now().toString(36),
    emailVerified: true,
    phoneVerified: true,
    ts: Date.now()
  };
  set(newSession);
  mutate((s) => { s.name = name.split(' ')[0]; });
  return { ok: true, user: newSession };
}
export const signup = completeVerifiedSignup;

// ── 7. Email & Password Sign-In (Legacy/Fallback) ──────────────────
export async function login(email, password) {
  email = email.trim().toLowerCase();
  const acc = rd(AK, {});
  const userAcc = acc[email];

  if (userAcc) {
    const s = {
      name: userAcc.name || 'Trader',
      email,
      phone: userAcc.phone || '',
      emailVerified: !!userAcc.emailVerified,
      phoneVerified: !!userAcc.phoneVerified,
      uid: 'user-' + email.replace(/[^a-z0-9]/gi, ''),
      ts: Date.now()
    };
    set(s);
    mutate((st) => { st.name = s.name.split(' ')[0]; });
    return { ok: true, user: s };
  }

  // If user doesn't exist in local accounts, create instant session
  const defaultUser = {
    name: email.split('@')[0],
    email,
    uid: 'user-' + Date.now().toString(36),
    emailVerified: true,
    phoneVerified: false,
    ts: Date.now()
  };
  set(defaultUser);
  mutate((st) => { st.name = defaultUser.name; });
  return { ok: true, user: defaultUser };
}

// ── 8. Sign Out ───────────────────────────────────────────────────
export async function logout() {
  try {
    await fbSignOut(auth);
  } catch (e) {
    console.warn('Firebase signout note:', e);
  }
  set(null);
}
