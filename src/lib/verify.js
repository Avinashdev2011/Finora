// Client for the FINORA verification backend (backend/server.js).
const isLocalHost = () =>
  typeof location !== 'undefined' &&
  (location.hostname === 'localhost' || location.hostname === '127.0.0.1');

const base = () => {
  try {
    const ls = localStorage.getItem('finora.api');
    if (ls) return ls.replace(/\/+$/, '');
    const cfgApi = (window.FINORA_FEED && window.FINORA_FEED.api) || '';
    if (cfgApi) {
      // Never direct remote browsers to localhost:8787
      if (!isLocalHost() && /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(cfgApi)) {
        return '';
      }
      return cfgApi.replace(/\/+$/, '');
    }
    return isLocalHost() ? 'http://localhost:8787' : '';
  } catch (e) {
    return '';
  }
};

export const verifyEnabled = () => !!base();

async function getJson(url) {
  const r = await fetch(url, { method: 'GET', signal: AbortSignal.timeout(4000) });
  return await r.json();
}

export async function getVerifyHealth() {
  const primaryBase = base();
  try {
    return await getJson(primaryBase + '/health');
  } catch (e) {
    if (primaryBase) {
      try { return await getJson('/health'); } catch (e2) {}
    }
    return { ok: false, unreachable: true };
  }
}

async function postJson(url, body) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000)
  });
  return await r.json();
}

async function call(path, body) {
  const primaryBase = base();
  try {
    return await postJson(primaryBase + path, body);
  } catch (e) {
    // Fallback to same-origin /api proxy (useful on LAN or dev server proxy)
    if (primaryBase) {
      try {
        const res = await postJson(path, body);
        if (res && typeof res.ok === 'boolean') return res;
      } catch (e2) { /* ignore fallback error */ }
    }
    return {
      ok: false,
      unreachable: true,
      error: 'Could not reach the verification server. Check your connection and try again.'
    };
  }
}

export const sendOtp = (channel, target) => call('/api/otp/send', { channel, target });
export const checkOtp = (channel, target, code) => call('/api/otp/verify', { channel, target, code });
export const verifyPhoneEmailUrl = (userJsonUrl) => call('/api/otp/phone-email', { userJsonUrl });
export const confirmPhone = (token, jwt) => call('/api/phone/confirm', { token, jwt });
export const registerAccount = (payload) => call('/api/auth/register', payload);
export const loginAccount = (payload) => call('/api/auth/login', payload);
export const loginWithPhoneAccount = (payload) => call('/api/auth/login-phone', payload);
export const loginWithGoogleAccount = (payload) => call('/api/auth/google', payload);
export const updateVerifiedContact = (payload) => call('/api/auth/update-contact', payload);
