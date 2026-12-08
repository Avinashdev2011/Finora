// Firebase & Backend authentication, session state management, and strict dual-OTP verification.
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
import {
  sendOtp,
  checkOtp,
  getVerifyHealth,
  registerAccount,
  loginAccount,
  loginWithPhoneAccount,
  loginWithGoogleAccount,
  updateVerifiedContact
} from './verify.js';

const SK = 'finora.auth';
const rd = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } };

let session = rd(SK, null);
// Never restore an unverified session into authenticated state
if (session && (!session.emailVerified || !session.phoneVerified)) {
  session = null;
  try { localStorage.removeItem(SK); } catch (e) {}
}

const subs = new Set();
const set = (s) => {
  session = s;
  if (s) wr(SK, s);
  else try { localStorage.removeItem(SK); } catch (e) {}
  subs.forEach((f) => f());
};

export const getAuth = () => session;
export const useAuth = () => useSyncExternalStore((cb) => (subs.add(cb), () => subs.delete(cb)), getAuth);

// Keep Firebase Auth State in sync ONLY when both email and phone are verified
let appInitialized = false;
if (typeof window !== 'undefined' && !appInitialized) {
  appInitialized = true;
  try {
    onAuthStateChanged(auth, (fbUser) => {
      if (fbUser && fbUser.emailVerified && fbUser.phoneNumber) {
        const cur = rd(SK, {}) || {};
        const updated = {
          name: fbUser.displayName || cur.name || 'Trader',
          email: fbUser.email || cur.email || '',
          phone: fbUser.phoneNumber || cur.phone || '',
          uid: fbUser.uid,
          photo: fbUser.photoURL || null,
          emailVerified: true,
          phoneVerified: true,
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

// In-memory holders for active phone OTP confirmation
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

// ── 1. Google Sign-In (Checks backend for verified mobile) ───────────
export async function loginWithGoogle() {
  try {
    const res = await signInWithPopup(auth, googleProvider);
    const u = res.user;
    const idToken = await u.getIdToken();

    const backendRes = await loginWithGoogleAccount({ firebaseIdToken: idToken });
    if (backendRes.ok && backendRes.user) {
      const userObj = {
        ...backendRes.user,
        photo: u.photoURL || null,
        sessionToken: backendRes.sessionToken,
        ts: Date.now()
      };
      set(userObj);
      mutate((s) => { s.name = userObj.name.split(' ')[0]; });
      return { ok: true, user: userObj };
    }

    if (backendRes.needsPhoneVerification) {
      // Do NOT create session until mandatory mobile OTP verification finishes
      return {
        ok: true,
        needsPhoneVerification: true,
        firebaseGoogleIdToken: idToken,
        user: {
          name: backendRes.name || u.displayName || 'Trader',
          email: backendRes.email || u.email || '',
          emailVerified: true,
          phoneVerified: false
        }
      };
    }

    return { ok: false, msg: backendRes.error || 'Google sign-in verification failed.' };
  } catch (err) {
    console.error('Google Sign-In failed:', err);
    if (err.code === 'auth/popup-closed-by-user') {
      return { ok: false, msg: 'Sign in was cancelled.' };
    }
    return { ok: false, msg: err.message || 'Google Sign-in failed. Please try again.' };
  }
}

function mapFirebasePhoneError(fbErr) {
  const code = String(fbErr?.code || '');
  const msg = String(fbErr?.message || '');
  if (code === 'auth/operation-not-allowed' || /OPERATION_NOT_ALLOWED/i.test(msg)) {
    return 'Firebase Phone Authentication (India +91 SMS) is not enabled in Firebase Console yet. Enable Authentication -> Sign-in method -> Phone and allow India (+91) under SMS Region Policy.';
  }
  if (code === 'auth/billing-not-enabled' || /BILLING_NOT_ENABLED/i.test(msg)) {
    return 'Firebase requires Blaze billing enabled on project fiona-7432f to deliver live SMS OTPs.';
  }
  if (code === 'auth/captcha-check-failed' || code === 'auth/invalid-app-credential') {
    return 'Firebase reCAPTCHA check failed. Ensure this domain is listed in Firebase Authorized Domains and try again.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many SMS OTP attempts. Please wait a bit before trying again.';
  }
  if (code === 'auth/invalid-phone-number') {
    return 'Please enter a valid 10-digit Indian mobile number.';
  }
  return msg || 'Could not send SMS verification code via Firebase.';
}

// ── 2. Firebase Phone Number OTP Dispatch (Direct SMS to Mobile) ───
export async function sendPhoneOtp(phone, containerId = 'recaptcha-container') {
  const formatted = normPhone(phone);
  if (!formatted) {
    return { ok: false, msg: 'Please enter a valid 10-digit Indian mobile number.' };
  }

  let fbFailure = null;
  try {
    if (typeof window !== 'undefined') {
      const container = document.getElementById(containerId);
      if (container) {
        if (activeRecaptchaVerifier && container.childElementCount === 0) {
          try { activeRecaptchaVerifier.clear(); } catch (e) {}
          activeRecaptchaVerifier = null;
        }
        const fbPromise = (async () => {
          if (!activeRecaptchaVerifier) {
            container.innerHTML = '';
            activeRecaptchaVerifier = new RecaptchaVerifier(auth, containerId, {
              size: 'invisible',
              callback: () => {},
              'expired-callback': () => {
                if (activeRecaptchaVerifier) try { activeRecaptchaVerifier.clear(); } catch (e) {}
                activeRecaptchaVerifier = null;
              }
            });
            await Promise.race([
              activeRecaptchaVerifier.render(),
              new Promise((_, reject) => setTimeout(() => reject(new Error('reCAPTCHA load timed out.')), 12000))
            ]);
          }

          const confirmationResult = await Promise.race([
            signInWithPhoneNumber(auth, formatted, activeRecaptchaVerifier),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Firebase SMS request timed out.')), 60000))
          ]);
          activePhoneConfirmation = confirmationResult;
          return {
            ok: true,
            provider: 'firebase',
            msg: `6-digit SMS verification code sent to ${formatted} via Firebase.`
          };
        })();

        return await fbPromise;
      }
    }
  } catch (fbErr) {
    fbFailure = fbErr;
    console.warn('Firebase Phone Auth note:', fbErr?.code || fbErr?.message);
    if (activeRecaptchaVerifier) {
      try { activeRecaptchaVerifier.clear(); } catch (e) {}
      activeRecaptchaVerifier = null;
    }
  }

  // Only fall back to backend SMS gateway if a real carrier gateway (Fast2SMS/Twilio/MSG91) is configured
  try {
    const health = await getVerifyHealth();
    const realCarrier = health.ok && ['fast2sms', 'twilio', 'msg91'].includes(String(health.sms || ''));
    if (realCarrier) {
      const rawDigits = formatted.replace('+91', '');
      const backendRes = await sendOtp('phone', rawDigits);
      if (backendRes.ok) {
        activePhoneConfirmation = { backend: true, phone: rawDigits };
        return {
          ok: true,
          provider: backendRes.provider,
          msg: `6-digit SMS verification code sent to ${formatted}.`
        };
      }
      return { ok: false, msg: backendRes.error || 'Failed to send SMS code.' };
    }
  } catch (e) { /* ignore carrier check error */ }

  return { ok: false, msg: mapFirebasePhoneError(fbFailure) };
}

// ── 3. Phone OTP Verification ──────────────────────────────────────
export async function verifyPhoneOtp(code, phone) {
  if (!code || code.trim().length !== 6) {
    return { ok: false, msg: 'Enter the 6-digit phone verification code.' };
  }

  // Try Firebase SMS confirmation first if active
  if (activePhoneConfirmation && typeof activePhoneConfirmation.confirm === 'function') {
    try {
      const cred = await activePhoneConfirmation.confirm(code.trim());
      const u = cred.user;
      const firebasePhoneIdToken = await u.getIdToken();
      return {
        ok: true,
        uid: u.uid,
        phone: u.phoneNumber || normPhone(phone),
        firebasePhoneIdToken,
        verified: true
      };
    } catch (err) {
      return { ok: false, msg: 'Invalid or expired Firebase SMS code. Please try again.' };
    }
  }

  // Backend OTP verification -> returns signed HMAC phoneToken
  try {
    const rawDigits = String(phone || '').replace('+91', '').replace(/\D/g, '');
    const res = await checkOtp('phone', rawDigits, code.trim());
    if (res.ok && res.verified && res.token) {
      return {
        ok: true,
        phone: '+91' + rawDigits,
        phoneToken: res.token,
        verified: true
      };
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
        provider: res.provider,
        isFree: !!res.isFree,
        delivered: !!res.delivered,
        devCode: res.devCode || '',
        previewUrl: res.previewUrl || '',
        msg: res.hint || `6-digit verification code sent to ${norm}.`
      };
    }

    // Fallback to Firebase Email Verification link ONLY if backend server is unreachable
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
            const firebaseEmailIdToken = await fbUser.getIdToken();
            return {
              ok: true,
              mode: 'firebase-already-verified',
              firebaseEmailIdToken,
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
            msg: res?.error || 'Email OTP service is unavailable. Check Vercel environment variables (EMAIL_PROVIDER, BREVO_API_KEY).'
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
      const firebaseEmailIdToken = await u.getIdToken(true);
      return { ok: true, verified: true, email: u.email, firebaseEmailIdToken };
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
    if (res.ok && res.verified && res.token) {
      return { ok: true, email: norm, emailToken: res.token, verified: true };
    }
    return { ok: false, msg: res.error || 'That email verification code is incorrect or has expired.' };
  } catch (e) {
    return { ok: false, msg: 'Error verifying email code.' };
  }
}

// ── 5. Phone-Only Direct Sign-In (Requires already registered verified account) ──
export async function completePhoneEmailLogin(phone, phoneToken) {
  const formatted = normPhone(phone);
  if (!formatted || !phoneToken) return { ok: false, msg: 'Invalid Phone.Email verification proof.' };
  const res = await loginWithPhoneAccount({ phone: formatted, phoneToken });
  if (res.ok && res.user) {
    const s = { ...res.user, sessionToken: res.sessionToken, ts: Date.now() };
    set(s);
    mutate((st) => { st.name = s.name.split(' ')[0]; });
    return { ok: true, user: s };
  }
  return {
    ok: false,
    needSignup: !!res.needSignup,
    msg: res.error || 'No verified account found for this mobile number. Please sign up first.'
  };
}

export async function loginWithPhoneOnly(phone, code) {
  const v = await verifyPhoneOtp(code, phone);
  if (!v.ok) return v;

  const formatted = normPhone(phone);
  const res = await loginWithPhoneAccount({
    phone: formatted,
    phoneToken: v.phoneToken,
    firebasePhoneIdToken: v.firebasePhoneIdToken
  });

  if (res.ok && res.user) {
    const s = { ...res.user, sessionToken: res.sessionToken, ts: Date.now() };
    set(s);
    mutate((st) => { st.name = s.name.split(' ')[0]; });
    return { ok: true, user: s };
  }
  return {
    ok: false,
    needSignup: !!res.needSignup,
    msg: res.error || 'No verified account found for this mobile number. Please sign up first.'
  };
}

// ── 6. Full Sign-Up (Backend-Enforced: Cannot create account unless BOTH Email & Mobile verified) ──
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

export async function completeVerifiedSignup({
  name,
  email,
  phone,
  password,
  emailToken,
  firebaseEmailIdToken,
  phoneToken,
  firebasePhoneIdToken,
  firebaseGoogleIdToken
}) {
  const formattedPhone = normPhone(phone);
  if (!formattedPhone) {
    return { ok: false, msg: 'A valid 10-digit Indian mobile number is mandatory.' };
  }

  let res;
  if (firebaseGoogleIdToken) {
    res = await loginWithGoogleAccount({
      firebaseIdToken: firebaseGoogleIdToken,
      phone: formattedPhone,
      phoneToken,
      firebasePhoneIdToken
    });
  } else {
    res = await registerAccount({
      name: String(name || '').trim(),
      email: String(email || '').trim().toLowerCase(),
      phone: formattedPhone,
      password,
      emailToken,
      firebaseEmailIdToken,
      phoneToken,
      firebasePhoneIdToken
    });
  }

  if (res.ok && res.user && res.user.emailVerified && res.user.phoneVerified) {
    const newSession = {
      ...res.user,
      sessionToken: res.sessionToken,
      ts: Date.now()
    };
    set(newSession);
    mutate((s) => { s.name = newSession.name.split(' ')[0]; });
    return { ok: true, user: newSession };
  }

  return {
    ok: false,
    msg: res.error || 'Account cannot be created until both email and mobile number are verified.'
  };
}
export const signup = completeVerifiedSignup;

// ── 7. Email & Password Sign-In (Backend Verified Accounts Only) ───
export async function login(email, password) {
  email = String(email || '').trim().toLowerCase();
  if (!email || !password) return { ok: false, msg: 'Enter both email and password.' };

  const res = await loginAccount({ email, password });
  if (res.ok && res.user) {
    const s = { ...res.user, sessionToken: res.sessionToken, ts: Date.now() };
    set(s);
    mutate((st) => { st.name = s.name.split(' ')[0]; });
    return { ok: true, user: s };
  }
  return { ok: false, msg: res.error || 'Invalid email or password.' };
}

// ── 8. Update / Re-verify Account Email or Phone ──────────────────
export async function updateAccountContact({ channel, target, code }) {
  const ch = channel === 'email' ? 'email' : 'phone';
  const cleanCode = String(code || '').trim();
  if (!/^\d{6}$/.test(cleanCode)) {
    return { ok: false, msg: 'Enter the 6-digit verification code.' };
  }
  const normalizedTarget = ch === 'email'
    ? String(target || '').trim().toLowerCase()
    : normPhone(target);
  if (!normalizedTarget) {
    return { ok: false, msg: ch === 'email' ? 'Enter a valid email address.' : 'Enter a valid 10-digit Indian mobile number.' };
  }

  let proofPayload = {};
  if (ch === 'phone') {
    const pv = await verifyPhoneOtp(cleanCode, normalizedTarget);
    if (!pv.ok) return { ok: false, msg: pv.msg || 'Invalid or expired SMS code.' };
    if (pv.firebasePhoneIdToken) proofPayload.firebasePhoneIdToken = pv.firebasePhoneIdToken;
    if (pv.phoneToken) proofPayload.token = pv.phoneToken;
  } else {
    const ver = await checkOtp('email', normalizedTarget, cleanCode);
    if (!ver.ok || !ver.token) {
      return { ok: false, msg: ver.error || 'Invalid or expired verification code.' };
    }
    proofPayload.token = ver.token;
  }

  const curSession = getAuth();
  if (curSession && curSession.sessionToken) {
    const res = await updateVerifiedContact({
      sessionToken: curSession.sessionToken,
      channel: ch,
      target: normalizedTarget,
      ...proofPayload
    });
    if (!res.ok) {
      return { ok: false, msg: res.error || 'Could not update verified contact.' };
    }
    if (res.user) {
      if (!getAuth()) return { ok: false, msg: 'Signed out before update completed.' };
      const nextSession = { ...curSession, ...res.user, sessionToken: res.sessionToken || curSession.sessionToken, ts: Date.now() };
      set(nextSession);
      return { ok: true, user: nextSession };
    }
  }

  if (!getAuth()) return { ok: false, msg: 'Signed out before update completed.' };
  // Local fallback if session lacked a backend token (e.g. Firebase-only restored session)
  const nextSession = {
    ...(curSession || {}),
    ...(ch === 'email' ? { email: normalizedTarget, emailVerified: true } : { phone: normalizedTarget, phoneVerified: true }),
    ts: Date.now()
  };
  set(nextSession);
  return { ok: true, user: nextSession };
}

export async function completePhoneEmailAccountUpdate(phone, phoneToken) {
  const formatted = normPhone(phone);
  const curSession = getAuth();
  if (!formatted || !phoneToken || !curSession?.sessionToken) {
    return { ok: false, msg: 'Could not bind verified phone number.' };
  }
  const res = await updateVerifiedContact({
    sessionToken: curSession.sessionToken,
    channel: 'phone',
    target: formatted,
    token: phoneToken
  });
  if (!res.ok) return { ok: false, msg: res.error || 'Could not update verified mobile number.' };
  if (res.user && getAuth()) {
    const nextSession = { ...curSession, ...res.user, sessionToken: res.sessionToken || curSession.sessionToken, ts: Date.now() };
    set(nextSession);
    return { ok: true, user: nextSession };
  }
  return { ok: false, msg: 'Session ended before update completed.' };
}

// ── 9. Sign Out ───────────────────────────────────────────────────
export async function logout() {
  set(null);
  try {
    await fbSignOut(auth);
  } catch (e) {
    console.warn('Firebase signout note:', e);
  }
}
