/**
 * Firebase Phone Auth helper (Spark / Free Tier: 10,000 SMS/month).
 * Reads config from window.__FIREBASE_CONFIG__ or localStorage('fiona.firebase.config').
 * All mobile OTP requests are still subject to backend 60s cooldown,
 * max 2 distinct numbers/24h, and max 5 requests/24h per IP.
 */

export function getFirebaseConfig() {
  if (typeof window !== 'undefined' && window.__FIREBASE_CONFIG__?.apiKey) {
    return window.__FIREBASE_CONFIG__;
  }
  try {
    const raw = localStorage.getItem('fiona.firebase.config');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.apiKey && parsed?.authDomain && parsed?.projectId) return parsed;
    }
  } catch (e) {}
  return null;
}

export function isFirebasePhoneConfigured() {
  return Boolean(getFirebaseConfig());
}

export async function verifyFirebasePhoneToken(idToken, phone) {
  const res = await fetch('/api/auth/verify-firebase-phone', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken, phone }),
  });
  return res.json();
}
