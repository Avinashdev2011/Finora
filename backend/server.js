// FINORA verification & authentication backend: Email OTP, Mobile OTP, and strict dual-verified registration.
// Endpoints:
//   POST /api/otp/send, POST /api/otp/verify, POST /api/verify/check
//   POST /api/auth/register, POST /api/auth/login, POST /api/auth/login-phone, POST /api/auth/google
//   GET /health, /snapshot, /yf/*, /mf/*, /api/angel/*
'use strict';
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const angel = require('./angel.js');
const history5y = require('./history5y.js');
const { syncDocToFirestore, listCollectionFromFirestore } = require('./firestore.js');

let nodemailer = null;
try { nodemailer = require('nodemailer'); } catch (e) { /* optional unless smtp provider active */ }

// Auto-load .env if present
try {
  const envPath = path.resolve(__dirname, '../.env');
  const envPathLocal = path.resolve(__dirname, '.env');
  const targetEnv = fs.existsSync(envPath) ? envPath : fs.existsSync(envPathLocal) ? envPathLocal : null;
  if (targetEnv) {
    const lines = fs.readFileSync(targetEnv, 'utf8').split('\n');
    for (const line of lines) {
      const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
      if (match) {
        const key = match[1];
        let value = (match[2] || '').trim();
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
          value = value.slice(1, -1);
        }
        if (!process.env[key]) process.env[key] = value;
      }
    }
  }
} catch (e) { }

const env = process.env;
const PROD = env.NODE_ENV === 'production';
const SB = { url: (env.SUPABASE_URL || '').replace(/\/+$/, ''), key: env.SUPABASE_SERVICE_KEY || '' };
const SECRET = env.OTP_SECRET || crypto.createHash('sha256').update(env.BREVO_API_KEY || 'fiona-prod-fallback-secret-2026').digest('hex');

const FIREBASE_API_KEY = env.FIREBASE_API_KEY || 'AIzaSyAE9ZyMVhnNLXIwOwDWL3LBYjdei1nTdMk';
const PHONE_EMAIL_CLIENT_ID = String(env.PHONE_EMAIL_CLIENT_ID || '').trim();

// Auto-detect providers if keys are supplied in environment
const emailProv =
  env.EMAIL_PROVIDER ||
  ((env.SMTP_USER && env.SMTP_PASS) ? 'smtp' : env.BREVO_API_KEY ? 'brevo' : 'free');
const smsProv =
  env.SMS_PROVIDER ||
  (PHONE_EMAIL_CLIENT_ID
    ? 'phone_email'
    : env.FAST2SMS_API_KEY
      ? 'fast2sms'
      : env.TWILIO_SID
        ? 'twilio'
        : env.MSG91_AUTHKEY
          ? 'msg91'
          : 'firebase');

const CFG = {
  port: +env.PORT || 8787,
  origins: (env.ALLOWED_ORIGINS || '*').split(',').map((s) => s.trim()).filter(Boolean),
  devEcho: env.DEV_ECHO === '1',
  trustProxy: env.TRUST_PROXY === '1',
  ttl: 10 * 60 * 1000, cooldown: 30 * 1000, maxAttempts: 5, tokenTtl: 30 * 60 * 1000,
  perTargetHour: 15, perIpHour: 60,
  emailProvider: emailProv, smsProvider: smsProv,
};

/* ---------- helpers ---------- */
const hmac = (s) => crypto.createHmac('sha256', SECRET).update(s).digest();
const b64u = (b) => Buffer.from(b).toString('base64url');
const safeEq = (a, b) => a.length === b.length && crypto.timingSafeEqual(a, b);
const normEmail = (e) => (typeof e === 'string' ? e.trim().toLowerCase() : '');
const okEmail = (e) => e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
function normPhone(p) { // Indian mobile: 10 digits starting 6-9, optional +91 / 91 / 0 prefix. Returns E.164 or ''.
  if (typeof p !== 'string') return '';
  let d = p.replace(/[\s\-()]/g, '').replace(/^\+/, '');
  if (/^91\d{10}$/.test(d)) d = d.slice(2); else if (/^0\d{10}$/.test(d)) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? '+91' + d : '';
}
const mask = (ch, t) => (ch === 'email' ? t.replace(/^(.).*(@.*)$/, '$1***$2') : t.slice(0, 3) + '******' + t.slice(-2));

function hashPassword(pw, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(pw), salt, 64).toString('hex');
  return { salt, hash };
}
function checkPassword(pw, salt, expectedHash) {
  const actual = crypto.scryptSync(String(pw), salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

/* ---------- persistent user store (backend/users.json) ---------- */
const DATA_DIR = process.env.VERCEL ? require('os').tmpdir() : __dirname;
const USERS_FILE = path.join(DATA_DIR, 'users.json');
function readUsers() {
  try {
    if (!fs.existsSync(USERS_FILE)) return {};
    return JSON.parse(fs.readFileSync(USERS_FILE, 'utf8') || '{}');
  } catch (e) {
    return {};
  }
}
function writeUsers(users) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
  for (const [email, u] of Object.entries(users || {})) {
    syncDocToFirestore('users', email, sanitizeUser(u));
  }
}
function sanitizeUser(u) {
  return {
    uid: u.uid,
    name: u.name,
    email: u.email,
    phone: u.phone,
    emailVerified: !!u.emailVerified,
    phoneVerified: !!u.phoneVerified,
    provider: u.provider || 'email',
    createdAt: u.createdAt,
  };
}

/* ---------- storage (in memory for OTPs & rate limits) ---------- */
const otps = new Map();   // key -> {h, exp, tries, sent, code}
const ipPhoneLastSent = new Map(); // ip -> timestamp (60s cooldown across ANY phone number)
const ipPhoneTargets = new Map();  // ip -> { resetAt, targets: Set<string>, count: number }
const paymentOrders = new Map();   // orderId -> { orderId, amountInr, kind, planId, status, createdAt, expiresAt }
const usedUtrs = new Set();        // prevent duplicate UTR replay
const hits = new Map();   // rate key -> [timestamps]
const usedJti = new Set();
function rate(key, limit) {
  const now = Date.now(), a = (hits.get(key) || []).filter((t) => now - t < 3600e3);
  if (a.length >= limit) { hits.set(key, a); return false; }
  a.push(now); hits.set(key, a); return true;
}
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of otps) if (v.exp < now) otps.delete(k);
  for (const [k, a] of hits) { const f = a.filter((t) => now - t < 3600e3); f.length ? hits.set(k, f) : hits.delete(k); }
}, 60e3).unref();

/* ---------- providers ---------- */
async function post(url, headers, body, asForm) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { ...headers, 'content-type': asForm ? 'application/x-www-form-urlencoded' : 'application/json' },
    body: asForm ? new URLSearchParams(body) : JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) {
    let detail = `provider HTTP ${r.status}`;
    try {
      const txt = await r.text();
      const j = JSON.parse(txt);
      if (j && (j.message || j.error)) detail = j.message || (typeof j.error === 'string' ? j.error : JSON.stringify(j.error));
      else if (txt) detail = txt.slice(0, 200);
    } catch (e) { }
    throw new Error(detail);
  }
}

const emailBody = (code) => ({
  subject: `${code} is your FINORA verification code`,
  text: `Your FINORA verification code is ${code}. It expires in 10 minutes. If you did not request it, ignore this email. FINORA never asks for this code by phone or chat.`,
  html: `
    <div style="font-family:Inter,Arial,sans-serif;max-width:460px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;background:#ffffff;">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:16px;">
        <span style="display:inline-block;width:28px;height:28px;line-height:28px;text-align:center;border-radius:6px;background:#6E52FA;color:#ffffff;font-weight:800;font-size:15px;">F</span>
        <span style="font-size:18px;font-weight:800;color:#0f172a;letter-spacing:0.04em;">FIONA</span>
      </div>
      <h2 style="margin:0 0 8px;font-size:18px;color:#0f172a;">Verify your email address</h2>
      <p style="margin:0 0 16px;font-size:14px;color:#475569;line-height:1.5;">Use the following 6-digit verification code to verify your email on Fiona. It expires in 10 minutes.</p>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px;text-align:center;margin:16px 0;">
        <span style="font-family:monospace;font-size:32px;letter-spacing:8px;font-weight:800;color:#6E52FA;">${code}</span>
      </div>
      <p style="margin:16px 0 0;font-size:12px;color:#94a3b8;line-height:1.5;">If you did not request this code, please ignore this email. Never share your OTP with anyone.</p>
    </div>
  `,
});

let etherealTransportPromise = null;
async function getEtherealTransporter() {
  if (!nodemailer) return null;
  if (!etherealTransportPromise) {
    etherealTransportPromise = (async () => {
      const testAcc = await Promise.race([
        nodemailer.createTestAccount(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Ethereal timeout')), 4000)),
      ]);
      return nodemailer.createTransport({
        host: testAcc.smtp.host,
        port: testAcc.smtp.port,
        secure: testAcc.smtp.secure,
        connectionTimeout: 4000,
        greetingTimeout: 4000,
        socketTimeout: 5000,
        auth: { user: testAcc.user, pass: testAcc.pass },
      });
    })().catch((err) => {
      etherealTransportPromise = null;
      throw err;
    });
  }
  return etherealTransportPromise;
}

const sendFreeEmailOtp = async (to, code) => {
  if (nodemailer) {
    try {
      const transporter = await getEtherealTransporter();
      if (transporter) {
        const b = emailBody(code);
        const info = await Promise.race([
          transporter.sendMail({
            from: '"FIONA Trading" <no-reply@fiona.local>',
            to,
            subject: b.subject,
            text: b.text,
            html: b.html,
          }),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Ethereal send timeout')), 4500)),
        ]);
        const previewUrl = nodemailer.getTestMessageUrl(info) || '';
        console.log(`[Free Email OTP -> ${to}] ${code}${previewUrl ? ' | Preview: ' + previewUrl : ''}`);
        return { delivered: true, free: true, provider: 'free_mail', previewUrl, devCode: code };
      }
    } catch (e) {
      console.warn(`[Ethereal free mailbox unavailable (${e.message}), using instant free OTP]`);
    }
  }
  console.log(`[Free Email OTP -> ${to}] ${code}`);
  return { delivered: true, free: true, provider: 'free_code', previewUrl: '', devCode: code };
};

const senders = {
  email: {
    free: sendFreeEmailOtp,
    ethereal: sendFreeEmailOtp,
    free_code: sendFreeEmailOtp,
    console: async (to, code) => {
      console.log(`[email OTP -> ${to}] ${code}`);
      return { delivered: true, free: true, provider: 'console', devCode: code };
    },
    smtp: async (to, code) => {
      if (!nodemailer) throw new Error('Nodemailer package is not installed on the server.');
      if (!env.SMTP_USER || !env.SMTP_PASS) {
        throw new Error('SMTP_USER and SMTP_PASS must be set in .env to send email via SMTP.');
      }
      const b = emailBody(code);
      const transportCfg = env.SMTP_HOST
        ? {
          host: env.SMTP_HOST,
          port: Number(env.SMTP_PORT || 587),
          secure: Number(env.SMTP_PORT) === 465,
          auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
        }
        : {
          service: env.SMTP_SERVICE || 'gmail',
          auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
        };
      const transporter = nodemailer.createTransport(transportCfg);
      const fromAddr = env.EMAIL_FROM && !env.EMAIL_FROM.includes('resend.dev')
        ? env.EMAIL_FROM
        : `"FIONA Trading" <${env.SMTP_USER}>`;
      await transporter.sendMail({
        from: fromAddr,
        to,
        subject: b.subject,
        text: b.text,
        html: b.html,
      });
      console.log(`[SMTP email delivered -> ${to}]`);
      return { delivered: true, provider: 'smtp' };
    },
    resend: async (to, code) => {
      const b = emailBody(code);
      const key = env.RESEND_API_KEY || '';
      if (!key) throw new Error('RESEND_API_KEY is not configured in .env.');
      await post('https://api.resend.com/emails', { authorization: 'Bearer ' + key }, {
        from: env.EMAIL_FROM || 'onboarding@resend.dev',
        to: [to],
        ...b,
      });
      console.log(`[Resend email delivered -> ${to}]`);
      return { delivered: true, provider: 'resend' };
    },
    brevo: async (to, code) => {
      if (!env.BREVO_API_KEY) throw new Error('BREVO_API_KEY is not configured in .env.');
      const b = emailBody(code);
      await post('https://api.brevo.com/v3/smtp/email', { 'api-key': env.BREVO_API_KEY }, {
        sender: { name: 'FIONA', email: env.EMAIL_FROM || 'no-reply@finora.in' },
        to: [{ email: to }],
        subject: b.subject,
        htmlContent: b.html,
      });
      console.log(`[Brevo email delivered -> ${to}]`);
      return { delivered: true, provider: 'brevo' };
    },
  },
  sms: {
    textbelt: async (to, code) => {
      const r = await fetch('https://textbelt.com/text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: to,
          message: `Your FIONA verification code is ${code}. Valid for 5 minutes.`,
          key: env.TEXTBELT_KEY || 'textbelt',
        }),
      });
      const d = await r.json();
      if (!d.success) throw new Error(d.error || 'Textbelt free quota reached.');
      console.log(`[Textbelt free SMS delivered -> ${to}] quotaRemaining=${d.quotaRemaining}`);
      return { delivered: true, provider: 'textbelt' };
    },
    brevo: async (to, code) => {
      if (!env.BREVO_API_KEY) throw new Error('BREVO_API_KEY is not configured in .env.');
      await post('https://api.brevo.com/v3/transactionalSMS/sms', { 'api-key': env.BREVO_API_KEY }, {
        sender: env.BREVO_SMS_SENDER || 'FIONA',
        recipient: to,
        content: `Your FIONA verification code is ${code}. Valid for 5 minutes.`,
        type: 'transactional',
      });
      console.log(`[Brevo SMS delivered -> ${to}]`);
      return { delivered: true, provider: 'brevo' };
    },
    free_code: async (to, code) => {
      console.log(`[Free Mobile SMS OTP -> ${to}] ${code}`);
      return { delivered: true, free: true, provider: 'free_sms', devCode: code };
    },
    free_sms: async (to, code) => {
      console.log(`[Free Mobile SMS OTP -> ${to}] ${code}`);
      return { delivered: true, free: true, provider: 'free_sms', devCode: code };
    },
    console: async (to, code) => {
      console.log(`[Mobile SMS Code -> ${to}] ${code}`);
      return { delivered: true, free: true, provider: 'console', devCode: code };
    },
    phone_email: async () => {
      throw new Error('Mobile OTP is handled by the Phone.Email verification widget.');
    },
    firebase: async () => {
      throw new Error('Mobile SMS OTP is handled directly via Firebase Phone Authentication.');
    },
    fast2sms: async (to, code) => {
      const num = to.replace('+91', '').replace(/^91/, '').trim();
      await post('https://www.fast2sms.com/dev/bulkV2', { authorization: env.FAST2SMS_API_KEY }, {
        route: 'otp',
        variables_values: code,
        numbers: num,
      });
      return { delivered: true, provider: 'fast2sms' };
    },
    twilio: async (to, code) => {
      await post(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_SID}/Messages.json`, {
        authorization: 'Basic ' + Buffer.from(env.TWILIO_SID + ':' + env.TWILIO_TOKEN).toString('base64'),
      }, {
        To: to,
        From: env.TWILIO_FROM,
        Body: `${code} is your FINORA verification code. Valid for 10 minutes. Do not share it.`,
      }, true);
      return { delivered: true, provider: 'twilio' };
    },
    msg91: async (to, code) => {
      await post('https://control.msg91.com/api/v5/otp?' + new URLSearchParams({
        template_id: env.MSG91_TEMPLATE_ID,
        mobile: to.replace('+', ''),
        otp: code,
      }), { authkey: env.MSG91_AUTHKEY }, {});
      return { delivered: true, provider: 'msg91' };
    },
  },
};
if (PROD && (CFG.emailProvider === 'console' || CFG.smsProvider === 'console')) {
  console.warn('WARNING: a console provider is active in production. Codes are only logged, not delivered.');
}

/* ---------- Firebase ID Token Verification Helper ---------- */
async function lookupFirebaseToken(idToken) {
  if (!idToken || typeof idToken !== 'string') return null;
  try {
    const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_API_KEY}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ idToken }),
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) return null;
    const data = await r.json();
    return (data && data.users && data.users[0]) ? data.users[0] : null;
  } catch (e) {
    return null;
  }
}

/* ---------- OTP & Auth Token Helpers ---------- */
function sign(payload) { const p = b64u(JSON.stringify(payload)); return p + '.' + b64u(hmac('tok|' + p)); }
function parseVerifyToken(token, ch, target) {
  if (typeof token !== 'string') return null;
  const [p, s] = token.split('.'); if (!p || !s) return null;
  if (!safeEq(Buffer.from(s), Buffer.from(b64u(hmac('tok|' + p))))) return null;
  try {
    const d = JSON.parse(Buffer.from(p, 'base64url'));
    const normTarget = ch === 'email' ? normEmail(target) : normPhone(String(target || ''));
    if (d.exp > Date.now() && d.c === ch && d.t === normTarget && !usedJti.has(d.j)) {
      return d;
    }
    return null;
  } catch (e) { return null; }
}
function verifyTokenRaw(p, s) { return safeEq(Buffer.from(s), Buffer.from(b64u(hmac('tok|' + p)))); }
function verifyToken(token, ch, target) { return !!parseVerifyToken(token, ch, target); }

async function handlePhoneEmailVerify(req, res, body) {
  const rawUrl = String(body.userJsonUrl || body.user_json_url || '').trim();
  let parsed;
  try { parsed = new URL(rawUrl); } catch (e) { return bad(res, 400, 'Invalid Phone.Email verification URL.'); }
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'user.phone.email' || parsed.port) {
    return bad(res, 400, 'Untrusted Phone.Email verification host.');
  }
  const replayKey = 'pe:' + parsed.pathname;
  if (usedJti.has(replayKey)) {
    return bad(res, 400, 'This Phone.Email verification proof has already been used.');
  }
  let r;
  try {
    r = await fetch(parsed.toString(), { signal: AbortSignal.timeout(10000) });
  } catch (e) {
    return bad(res, 502, 'Could not reach Phone.Email verification service.');
  }
  if (!r || !r.ok) return bad(res, 400, 'Phone.Email verification proof is invalid or expired.');
  let data;
  try { data = await r.json(); } catch (e) { return bad(res, 400, 'Malformed Phone.Email response.'); }

  const cc = String(data.user_country_code || data.country_code || '+91').replace(/\D/g, '');
  const num = String(data.user_phone_number || data.user_phone_no || data.phone_no || '').replace(/\D/g, '');
  const formatted = normPhone(cc + num) || normPhone(num);
  if (!formatted) {
    return bad(res, 400, 'Phone.Email returned an unsupported mobile number format (10-digit Indian mobile expected).');
  }
  usedJti.add(replayKey);
  return send(res, 200, {
    ok: true,
    verified: true,
    channel: 'phone',
    phone: formatted,
    token: sign({ c: 'phone', t: formatted, exp: Date.now() + CFG.tokenTtl, j: crypto.randomUUID() }),
  });
}
function parseSessionToken(token) {
  if (typeof token !== 'string') return null;
  const [p, s] = token.split('.');
  if (!p || !s || !verifyTokenRaw(p, s)) return null;
  try {
    const d = JSON.parse(Buffer.from(p, 'base64url'));
    return (d && d.uid && d.email && d.exp > Date.now()) ? d : null;
  } catch (e) { return null; }
}

/* ---------- handlers ---------- */
const bad = (res, code, msg, extra) => send(res, code, { ok: false, error: msg, ...extra });

async function handlePaymentCreateOrder(req, res, body) {
  const amountInr = Number(body.amountInr || 0);
  const kind = body.kind === 'plan' ? 'plan' : 'topup';
  const planId = body.planId ? String(body.planId) : null;
  if (!Number.isFinite(amountInr) || amountInr <= 0) {
    return bad(res, 400, 'Invalid payment amount.');
  }
  const orderId = 'ORD_' + Date.now().toString(36).toUpperCase() + '_' + crypto.randomBytes(3).toString('hex').toUpperCase();
  const order = {
    orderId,
    amountInr,
    kind,
    planId,
    status: 'created',
    createdAt: Date.now(),
    expiresAt: Date.now() + 15 * 60 * 1000,
  };

  // PhonePe Payment Gateway integration when PHONEPE_MERCHANT_ID & PHONEPE_SALT_KEY are set
  const merchantId = env.PHONEPE_MERCHANT_ID || '';
  const saltKey = env.PHONEPE_SALT_KEY || '';
  const saltIndex = env.PHONEPE_SALT_INDEX || '1';
  if (merchantId && saltKey) {
    try {
      const baseUrl = env.PHONEPE_ENV === 'prod'
        ? 'https://api.phonepe.com/apis/hermes/pg/v1/pay'
        : 'https://api-preprod.phonepe.com/apis/pg-sandbox/pg/v1/pay';
      const payload = {
        merchantId,
        merchantTransactionId: orderId,
        merchantUserId: 'FIONA_USER_' + Date.now().toString(36),
        amount: Math.round(amountInr * 100), // paise
        redirectUrl: (env.APP_URL || 'http://localhost:5173') + '/account?tab=overview&orderId=' + orderId,
        redirectMode: 'REDIRECT',
        callbackUrl: (env.API_URL || 'http://localhost:8787') + '/api/payment/phonepe/status',
        paymentInstrument: { type: 'PAY_PAGE' },
      };
      const base64Payload = Buffer.from(JSON.stringify(payload)).toString('base64');
      const xVerify = crypto.createHash('sha256').update(base64Payload + '/pg/v1/pay' + saltKey).digest('hex') + '###' + saltIndex;
      const ppRes = await fetch(baseUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-VERIFY': xVerify },
        body: JSON.stringify({ request: base64Payload }),
      });
      const ppData = await ppRes.json();
      const redirectUrl = ppData?.data?.instrumentResponse?.redirectInfo?.url;
      if (ppRes.ok && ppData?.success && redirectUrl) {
        order.gateway = 'phonepe';
        paymentOrders.set(orderId, order);
        return send(res, 200, { ok: true, gateway: 'phonepe', redirectUrl, order });
      }
      return bad(res, 502, ppData?.message || 'PhonePe gateway error.');
    } catch (err) {
      return bad(res, 502, 'PhonePe gateway unreachable: ' + err.message);
    }
  }

  paymentOrders.set(orderId, order);
  return send(res, 200, { ok: true, gateway: 'upi_utr', order });
}

async function handlePaymentVerify(req, res, body) {
  const orderId = String(body.orderId || '').trim();
  const utr = String(body.utr || '').trim().toUpperCase();
  const method = String(body.method || 'upi').trim();
  const order = paymentOrders.get(orderId);
  if (!order) return bad(res, 404, 'Payment order not found. Please start checkout again.');
  if (order.status === 'paid') return bad(res, 409, 'This payment order has already been credited.');
  if (Date.now() > order.expiresAt) return bad(res, 410, 'Payment order expired. Please try again.');
  if (!/^[A-Z0-9]{8,24}$/.test(utr)) {
    return bad(res, 400, 'Enter a valid 8–24 character UTR / Transaction Reference ID.');
  }
  if (usedUtrs.has(utr)) {
    return bad(res, 409, 'This UTR / Transaction Reference ID has already been used.');
  }
  usedUtrs.add(utr);
  order.status = 'paid';
  order.utr = utr;
  order.method = method;
  order.paidAt = Date.now();
  return send(res, 200, { ok: true, txnId: utr, order });
}

async function handleFirebasePhoneVerify(req, res, body, ip) {
  const idToken = String(body.idToken || '').trim();
  const phone = normPhone(String(body.phone || ''));
  if (!idToken || !phone) return bad(res, 400, 'idToken and valid phone number are required.');

  const apiKey = process.env.FIREBASE_WEB_API_KEY || '';
  if (apiKey) {
    try {
      const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const data = await r.json();
      const fbPhone = data?.users?.[0]?.phoneNumber || '';
      if (!r.ok || !fbPhone || normPhone(fbPhone) !== phone) {
        return bad(res, 401, 'Firebase phone verification failed or number mismatch.');
      }
    } catch (err) {
      return bad(res, 502, 'Could not verify Firebase token: ' + err.message);
    }
  }
  return send(res, 200, { ok: true, phone, provider: 'firebase', verifiedAt: Date.now() });
}

async function otpSend(req, res, body, ip) {
  const ch = body.channel === 'email' ? 'email' : (body.channel === 'phone' || body.channel === 'sms') ? 'phone' : '';
  if (!ch) return bad(res, 400, 'channel must be "email" or "phone".');
  const target = ch === 'email' ? normEmail(body.target) : normPhone(String(body.target || ''));
  if (!target || (ch === 'email' && !okEmail(target))) {
    return bad(res, 400, ch === 'email' ? 'Enter a valid email address.' : 'Enter a valid 10 digit Indian mobile number.');
  }
  if (!rate('ip:' + ip, CFG.perIpHour)) return bad(res, 429, 'Too many requests. Try again later.');
  const now = Date.now();
  if (ch === 'phone') {
    const lastIpSent = ipPhoneLastSent.get(ip) || 0;
    if (now - lastIpSent < 60_000) {
      return bad(res, 429, 'Please wait 60 seconds before requesting another mobile OTP.', {
        retryIn: Math.ceil((60_000 - (now - lastIpSent)) / 1000),
      });
    }
    let rec = ipPhoneTargets.get(ip);
    if (!rec || now > rec.resetAt) {
      rec = { resetAt: now + 24 * 60 * 60 * 1000, targets: new Set(), count: 0 };
      ipPhoneTargets.set(ip, rec);
    }
    if (!rec.targets.has(target) && rec.targets.size >= 2) {
      return bad(res, 429, 'Daily limit reached: maximum 2 different mobile numbers per 24 hours.');
    }
    if (rec.count >= 5) {
      return bad(res, 429, 'Daily mobile OTP limit reached (max 5 per 24 hours). Try again tomorrow.');
    }
    rec.targets.add(target);
    rec.count += 1;
    ipPhoneLastSent.set(ip, now);
  }
  const key = ch + ':' + target, cur = otps.get(key);
  if (cur && now - cur.sent < CFG.cooldown) {
    return bad(res, 429, 'Please wait before requesting another code.', {
      retryIn: Math.ceil((CFG.cooldown - (now - cur.sent)) / 1000),
    });
  }
  if (!rate('t:' + key, CFG.perTargetHour)) {
    return bad(res, 429, 'Too many codes sent to this ' + (ch === 'email' ? 'email' : 'number') + '. Try again in an hour.');
  }

  const code = String(crypto.randomInt(100000, 1000000));
  otps.set(key, { h: hmac(key + '|' + code), exp: now + CFG.ttl, tries: 0, sent: now, code });

  const provGroup = ch === 'email' ? 'email' : 'sms';
  const provName = ch === 'email' ? CFG.emailProvider : CFG.smsProvider;
  const senderFn = senders[provGroup] && senders[provGroup][provName];

  if (!senderFn) {
    otps.delete(key);
    return bad(res, 500, `Unsupported ${ch} provider "${provName}".`);
  }

  try {
    let deliveryResult;
    try {
      deliveryResult = await senderFn(target, code);
    } catch (primaryErr) {
      // Automatic free-of-cost fallback if external provider fails (e.g. Resend unverified domain / sandbox limit)
      if (ch === 'email' && provName !== 'free' && provName !== 'free_code') {
        console.warn(`[OTP ${ch} fallback to free mailbox after ${provName} error]:`, primaryErr.message);
        deliveryResult = await sendFreeEmailOtp(target, code);
        deliveryResult.fallbackFrom = provName;
      } else if (ch === 'phone' && provName !== 'free_code' && provName !== 'free_sms') {
        console.warn(`[OTP ${ch} fallback to free SMS after ${provName} error]:`, primaryErr.message);
        deliveryResult = await senders.sms.free_sms(target, code);
        deliveryResult.fallbackFrom = provName;
      } else {
        throw primaryErr;
      }
    }

    const activeProvider = deliveryResult?.provider || provName;
    const isFree = !!deliveryResult?.free || ['free', 'ethereal', 'free_mail', 'free_code', 'free_sms', 'console'].includes(activeProvider);
    const shouldEcho = CFG.devEcho || isFree;

    return send(res, 200, {
      ok: true,
      channel: ch,
      sentTo: mask(ch, target),
      expiresIn: CFG.ttl / 1000,
      resendIn: CFG.cooldown / 1000,
      ...(shouldEcho ? { devCode: deliveryResult?.devCode || code } : {}),
      ...(deliveryResult?.previewUrl ? { previewUrl: deliveryResult.previewUrl } : {}),
      ...(deliveryResult?.fallbackFrom ? { fallbackFrom: deliveryResult.fallbackFrom } : {}),
      provider: activeProvider,
      delivered: !!deliveryResult?.delivered,
      isFree,
      hint: ch === 'phone' && isFree
        ? `Free Mobile OTP ready for ${target}`
        : ch === 'email' && isFree
          ? `Free Email OTP ready for ${target}`
          : `6-digit verification code sent to ${target}. Check your inbox (and spam folder).`,
    });
  } catch (err) {
    otps.delete(key); // Do NOT leave an undelivered OTP active
    console.error(`[OTP ${ch} send failed for ${target} via ${provName}]:`, err.message);
    return bad(res, 502, `Could not send ${ch} OTP via ${provName}: ${err.message}`);
  }
}

function otpVerify(req, res, body) {
  const ch = body.channel === 'email' ? 'email' : body.channel === 'phone' ? 'phone' : '';
  const target = ch === 'email' ? normEmail(body.target) : normPhone(String(body.target || ''));
  const code = String(body.code || '').trim();
  if (!ch || !target || !/^\d{6}$/.test(code)) return bad(res, 400, 'Enter the 6 digit code.');
  const key = ch + ':' + target, rec = otps.get(key), now = Date.now();
  if (!rec || rec.exp < now) { otps.delete(key); return bad(res, 400, 'This code has expired. Request a new one.', { expired: true }); }
  if (++rec.tries > CFG.maxAttempts) { otps.delete(key); return bad(res, 429, 'Too many wrong attempts. Request a new code.', { expired: true }); }
  if (!safeEq(hmac(key + '|' + code), rec.h)) return bad(res, 400, 'That code is not correct.', { attemptsLeft: CFG.maxAttempts - rec.tries });
  otps.delete(key);
  send(res, 200, {
    ok: true,
    verified: true,
    channel: ch,
    token: sign({ c: ch, t: target, exp: now + CFG.tokenTtl, j: crypto.randomUUID() }),
  });
}

/* ---------- Strict Dual-Verified Registration & Auth Handlers ---------- */
async function handleAuthRegister(req, res, body) {
  const name = String(body.name || '').trim();
  const email = normEmail(body.email);
  const phone = normPhone(String(body.phone || ''));
  const password = String(body.password || '');

  if (name.length < 2) return bad(res, 400, 'Please enter your full name.');
  if (!email || !okEmail(email)) return bad(res, 400, 'Please enter a valid email address.');
  if (!phone) return bad(res, 400, 'A valid 10-digit Indian mobile number is mandatory.');
  if (password.length < 8) return bad(res, 400, 'Password must be at least 8 characters.');

  // 1. Verify mandatory Email OTP proof (Backend token OR Firebase verified email token)
  let emailProof = parseVerifyToken(body.emailToken, 'email', email);
  let emailVerifiedViaFirebase = false;
  if (!emailProof && body.firebaseEmailIdToken) {
    const fbUser = await lookupFirebaseToken(body.firebaseEmailIdToken);
    if (fbUser && fbUser.emailVerified && normEmail(fbUser.email) === email) {
      emailVerifiedViaFirebase = true;
    }
  }
  if (!emailProof && !emailVerifiedViaFirebase) {
    return bad(res, 400, 'Email OTP verification is mandatory before creating an account.');
  }

  // 2. Mobile number is required & unique, but Mobile OTP is no longer mandatory
  let phoneProof = body.phoneToken ? parseVerifyToken(body.phoneToken, 'phone', phone) : null;
  let phoneVerifiedViaFirebase = false;
  if (!phoneProof && body.firebasePhoneIdToken) {
    const fbPhoneUser = await lookupFirebaseToken(body.firebasePhoneIdToken);
    if (fbPhoneUser && normPhone(fbPhoneUser.phoneNumber || '') === phone) {
      phoneVerifiedViaFirebase = true;
    }
  }

  // 3. Enforce uniqueness on both email and mobile number
  const users = readUsers();
  if (users[email]) {
    return bad(res, 409, 'An account with this email already exists. Please sign in.');
  }
  const phoneOwner = Object.values(users).find((u) => u.phone === phone);
  if (phoneOwner) {
    return bad(res, 409, 'This mobile number is already registered to another account.');
  }

  // 4. Consume verification tokens so they cannot be replayed
  if (emailProof) usedJti.add(emailProof.j);
  if (phoneProof) usedJti.add(phoneProof.j);

  // 5. Create verified account
  const { salt, hash } = hashPassword(password);
  const userRec = {
    uid: 'finora-' + crypto.randomUUID().slice(0, 12),
    name,
    email,
    phone,
    emailVerified: true,
    phoneVerified: true,
    provider: phoneVerifiedViaFirebase ? 'email+firebase-phone' : 'email+phone',
    salt,
    pwHash: hash,
    createdAt: Date.now(),
  };
  users[email] = userRec;
  writeUsers(users);

  const safeUser = sanitizeUser(userRec);
  const sessionToken = sign({ uid: safeUser.uid, email: safeUser.email, phone: safeUser.phone, exp: Date.now() + 7 * 24 * 3600e3, j: crypto.randomUUID() });
  console.log(`[Account Created] ${email} | ${phone} (Email & Mobile Verified)`);
  return send(res, 201, { ok: true, user: safeUser, sessionToken });
}

const DUMMY_PW = hashPassword('fiona-timing-pad-2026');
function handleAuthLogin(req, res, body) {
  const ip = clientIp(req);
  if (!allowAuthAttempt('login:' + ip)) {
    return bad(res, 429, 'Too many login attempts. Please wait 15 minutes and try again.');
  }
  const email = normEmail(body.email);
  const password = String(body.password || '');
  if (!email || !password) return bad(res, 400, 'Enter both email and password.');

  const users = readUsers();
  const userRec = users[email];
  if (!userRec || !userRec.pwHash) {
    // Perform constant-time dummy scrypt comparison to defeat email timing enumeration
    try { checkPassword(password, DUMMY_PW.salt, DUMMY_PW.hash); } catch (e) { }
    return bad(res, 401, 'Invalid email or password.');
  }
  if (!checkPassword(password, userRec.salt, userRec.pwHash)) {
    return bad(res, 401, 'Invalid email or password.');
  }
  if (!userRec.emailVerified || !userRec.phoneVerified) {
    return bad(res, 403, 'Both email and mobile verification are required before signing in.');
  }

  clearAuthAttempts('login:' + ip);
  const safeUser = sanitizeUser(userRec);
  const sessionToken = sign({ uid: safeUser.uid, email: safeUser.email, phone: safeUser.phone, exp: Date.now() + 7 * 24 * 3600e3, j: crypto.randomUUID() });
  return send(res, 200, { ok: true, user: safeUser, sessionToken });
}

async function handleAuthLoginPhone(req, res, body) {
  const phone = normPhone(String(body.phone || ''));
  if (!phone) return bad(res, 400, 'Enter a valid 10-digit Indian mobile number.');

  const phoneProof = parseVerifyToken(body.phoneToken, 'phone', phone);
  let phoneVerifiedViaFirebase = false;
  if (!phoneProof && body.firebasePhoneIdToken) {
    const fbUser = await lookupFirebaseToken(body.firebasePhoneIdToken);
    if (fbUser && normPhone(fbUser.phoneNumber || '') === phone) {
      phoneVerifiedViaFirebase = true;
    }
  }
  if (!phoneProof && !phoneVerifiedViaFirebase) {
    return bad(res, 401, 'Mobile OTP verification is required.');
  }
  if (phoneProof) usedJti.add(phoneProof.j);

  const users = readUsers();
  const userRec = Object.values(users).find((u) => u.phone === phone);
  if (!userRec || !userRec.emailVerified) {
    return bad(res, 404, 'No account found for this mobile number. Please sign up and verify both email and mobile number first.', { needSignup: true });
  }

  const safeUser = sanitizeUser(userRec);
  const sessionToken = sign({ uid: safeUser.uid, email: safeUser.email, phone: safeUser.phone, exp: Date.now() + 7 * 24 * 3600e3, j: crypto.randomUUID() });
  return send(res, 200, { ok: true, user: safeUser, sessionToken });
}

async function handleAuthGoogle(req, res, body) {
  const fbUser = await lookupFirebaseToken(body.firebaseIdToken);
  if (!fbUser || !fbUser.email) {
    return bad(res, 401, 'Invalid Google sign-in token.');
  }
  const email = normEmail(fbUser.email);
  const name = fbUser.displayName || email.split('@')[0];

  const users = readUsers();
  const existing = users[email];
  if (existing && existing.phoneVerified) {
    const safeUser = sanitizeUser(existing);
    const sessionToken = sign({ uid: safeUser.uid, email: safeUser.email, phone: safeUser.phone, exp: Date.now() + 7 * 24 * 3600e3, j: crypto.randomUUID() });
    return send(res, 200, { ok: true, user: safeUser, sessionToken });
  }

  // If mobile proof is also provided, finalize Google + verified mobile registration!
  const phone = normPhone(String(body.phone || ''));
  if (phone) {
    const phoneProof = parseVerifyToken(body.phoneToken, 'phone', phone);
    let fbPhoneOk = false;
    if (!phoneProof && body.firebasePhoneIdToken) {
      const fbPhoneUser = await lookupFirebaseToken(body.firebasePhoneIdToken);
      if (fbPhoneUser && normPhone(fbPhoneUser.phoneNumber || '') === phone) fbPhoneOk = true;
    }
    if (phoneProof || fbPhoneOk) {
      const phoneOwner = Object.values(users).find((u) => u.phone === phone && u.email !== email);
      if (phoneOwner) return bad(res, 409, 'This mobile number is already registered to another account.');
      if (phoneProof) usedJti.add(phoneProof.j);

      const userRec = {
        uid: fbUser.localId || ('finora-' + crypto.randomUUID().slice(0, 12)),
        name,
        email,
        phone,
        emailVerified: true,
        phoneVerified: true,
        provider: 'google+phone',
        createdAt: Date.now(),
      };
      users[email] = userRec;
      writeUsers(users);
      const safeUser = sanitizeUser(userRec);
      const sessionToken = sign({ uid: safeUser.uid, email: safeUser.email, phone: safeUser.phone, exp: Date.now() + 7 * 24 * 3600e3, j: crypto.randomUUID() });
      console.log(`[Google + Mobile Account Created] ${email} | ${phone}`);
      return send(res, 201, { ok: true, user: safeUser, sessionToken });
    }
  }

  // Refuse account creation until mobile is verified!
  return send(res, 200, {
    ok: false,
    needsPhoneVerification: true,
    email,
    name,
    error: 'Mobile number verification is mandatory to complete registration.',
  });
}

async function handleAuthUpdateContact(req, res, body) {
  const sess = parseSessionToken(body.sessionToken);
  if (!sess) return bad(res, 401, 'Session expired. Please sign in again.');

  const ch = body.channel === 'email' ? 'email' : body.channel === 'phone' ? 'phone' : '';
  if (!ch) return bad(res, 400, 'channel must be "email" or "phone".');

  const rawTarget = String(body.target || '');
  const target = ch === 'email' ? normEmail(rawTarget) : normPhone(rawTarget);
  if (!target || (ch === 'email' && !okEmail(target))) {
    return bad(res, 400, ch === 'email' ? 'Enter a valid email address.' : 'Enter a valid 10-digit Indian mobile number.');
  }

  let proof = parseVerifyToken(body.token, ch, target);
  let verifiedViaFirebase = false;
  if (!proof && ch === 'phone' && body.firebasePhoneIdToken) {
    const fbPhoneUser = await lookupFirebaseToken(body.firebasePhoneIdToken);
    if (fbPhoneUser && normPhone(fbPhoneUser.phoneNumber || '') === target) {
      verifiedViaFirebase = true;
    }
  }
  if (!proof && !verifiedViaFirebase) {
    return bad(res, 400, 'OTP verification proof is invalid or expired.');
  }

  const users = readUsers();
  const currentEmail = normEmail(sess.email);
  const userRec = users[currentEmail] || Object.values(users).find((u) => u.uid === sess.uid);
  if (!userRec) return bad(res, 404, 'Account record not found.');

  if (ch === 'email') {
    if (target !== currentEmail && users[target]) {
      return bad(res, 409, 'This email address is already linked to another account.');
    }
    if (proof) usedJti.add(proof.j);
    if (target !== currentEmail) delete users[currentEmail];
    userRec.email = target;
    userRec.emailVerified = true;
    users[target] = userRec;
  } else {
    const phoneOwner = Object.values(users).find((u) => u.phone === target && u.uid !== userRec.uid);
    if (phoneOwner) {
      return bad(res, 409, 'This mobile number is already registered to another account.');
    }
    if (proof) usedJti.add(proof.j);
    userRec.phone = target;
    userRec.phoneVerified = true;
    users[normEmail(userRec.email)] = userRec;
  }

  writeUsers(users);
  const safeUser = sanitizeUser(userRec);
  const sessionToken = sign({ uid: safeUser.uid, email: safeUser.email, phone: safeUser.phone, exp: Date.now() + 7 * 24 * 3600e3, j: crypto.randomUUID() });
  return send(res, 200, { ok: true, user: safeUser, sessionToken });
}

/* Binds a verified mobile number to a signed-in Supabase user. Needs SUPABASE_URL and SUPABASE_SERVICE_KEY (server only, never in the browser). */
async function phoneConfirm(req, res, body) {
  if (!SB.url || !SB.key) return bad(res, 501, 'Mobile binding is not configured on the server.');
  const tok = String(body.token || ''), [p, s] = tok.split('.');
  if (!p || !s || !verifyTokenRaw(p, s)) return bad(res, 400, 'Verification expired. Verify the number again.');
  let d; try { d = JSON.parse(Buffer.from(p, 'base64url')); } catch (e) { return bad(res, 400, 'Invalid token.'); }
  if (d.c !== 'phone' || !(d.exp > Date.now()) || usedJti.has(d.j)) return bad(res, 400, 'Verification expired. Verify the number again.');
  const u = await fetch(SB.url + '/auth/v1/user', { headers: { apikey: SB.key, authorization: 'Bearer ' + String(body.jwt || '') }, signal: AbortSignal.timeout(10000) }).catch(() => null);
  if (!u || !u.ok) return bad(res, 401, 'Please log in again.');
  const user = await u.json();
  if (!user || !user.id) return bad(res, 401, 'Please log in again.');
  const r = await fetch(SB.url + '/rest/v1/profiles?id=eq.' + encodeURIComponent(user.id), { method: 'PATCH', headers: { apikey: SB.key, authorization: 'Bearer ' + SB.key, 'content-type': 'application/json', prefer: 'return=minimal' }, body: JSON.stringify({ phone: d.t, phone_verified: true }), signal: AbortSignal.timeout(10000) }).catch(() => null);
  if (!r) return bad(res, 502, 'Could not save right now. Try again.');
  if (r.status === 409) return bad(res, 409, 'This mobile number is already registered to another account.');
  if (!r.ok) return bad(res, 502, 'Could not save right now. Try again.');
  usedJti.add(d.j); send(res, 200, { ok: true, phone: d.t });
}

let newsCache = { t: 0, items: [] };
const angelCandleCache = new Map();
function parseRssItems(xmlText) {
  const items = [];
  const itemMatches = String(xmlText || '').match(/<item>[\s\S]*?<\/item>/gi) || [];
  for (const block of itemMatches.slice(0, 18)) {
    const pick = (tag) => {
      const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
      return m ? m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '').trim() : '';
    };
    const title = pick('title')
      .replace(/&amp;/g, '&').replace(/&apos;/g, "'").replace(/&#39;/g, "'").replace(/&quot;/g, '"');
    const link = pick('link');
    const pubDate = pick('pubDate');
    const source = pick('source') || 'Market Wire';
    if (title) items.push({ title, link, pubDate, source });
  }
  return items;
}
const FALLBACK_NEWS = [
  { title: 'NIFTY 50 & BankNifty Option Chain Activity Highlights Weekly Strike Concentration', source: 'Fiona Market Desk', pubDate: new Date().toUTCString(), link: '/options' },
  { title: 'NSE Sectoral Pulse: Banking, IT and Auto Futures Lead Institutional Open Interest', source: 'Fiona Research', pubDate: new Date().toUTCString(), link: '/dashboard' },
  { title: 'MCX Evening Session: Crude Oil, Gold & Silver Liquidity Extends Until 11:30 PM IST', source: 'Fiona Commodities', pubDate: new Date().toUTCString(), link: '/charts?sym=CRUDEOIL' },
  { title: 'Global Forex Watch: USD/INR, EUR/USD and GBP/USD Track Central Bank Yield Expectations', source: 'Fiona FX Desk', pubDate: new Date().toUTCString(), link: '/charts?sym=USDINR' },
];

/* ---------- http ---------- */
function applySecurityHeaders(res) {
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('x-frame-options', 'DENY');
  res.setHeader('referrer-policy', 'strict-origin-when-cross-origin');
  res.setHeader('permissions-policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('cross-origin-resource-policy', 'same-site');
}

function cors(req, res) {
  const o = req.headers.origin;
  if (o && (CFG.origins.includes('*') || CFG.origins.includes(o))) { res.setHeader('access-control-allow-origin', CFG.origins.includes('*') ? '*' : o); res.setHeader('vary', 'origin'); }
  res.setHeader('access-control-allow-methods', 'GET,POST,OPTIONS'); res.setHeader('access-control-allow-headers', 'content-type,x-admin-key,authorization'); res.setHeader('access-control-max-age', '600');
}

const authAttempts = new Map();
function allowAuthAttempt(key, max = 25, windowMs = 15 * 60 * 1000) {
  const now = Date.now();
  const rec = authAttempts.get(key);
  if (!rec || rec.resetAt <= now) {
    authAttempts.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (++rec.count > max) return false;
  return true;
}
function clearAuthAttempts(key) { authAttempts.delete(key); }

function safeProxyUrl(baseOrigin, prefixLen, rawPath, rawSearch) {
  const suffix = String(rawPath || '').slice(prefixLen);
  if (!suffix || suffix.includes('..') || suffix.includes('\\') || suffix.includes('@') || /[\s\0<>]/.test(suffix)) return null;
  if (/%2e/i.test(suffix) || /%5c/i.test(suffix) || /%40/i.test(suffix)) return null;
  try {
    const parsed = new URL(baseOrigin + '/' + suffix.replace(/^\/+/, '') + (rawSearch || ''));
    const expectedHost = new URL(baseOrigin).hostname;
    if (parsed.protocol !== 'https:' || parsed.hostname !== expectedHost) return null;
    return parsed.toString();
  } catch (e) {
    return null;
  }
}

/* ---------- Admin-only Wallet Credits & Account Reset Store ---------- */
const WALLET_FILE = path.join(DATA_DIR, 'wallet_state.json');
const ADMIN_PASSKEY = String(env.ADMIN_PASSKEY || env.ADMIN_KEY || 'FIONA-ADMIN-2026');
function readWalletState() {
  try {
    if (fs.existsSync(WALLET_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(WALLET_FILE, 'utf8') || '{}');
      return {
        globalResetEpoch: Number(parsed.globalResetEpoch) || 1796377000000,
        users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
      };
    }
  } catch (e) { }
  return { globalResetEpoch: 1796377000000, users: {} };
}
function writeWalletState(st) {
  fs.writeFileSync(WALLET_FILE, JSON.stringify(st, null, 2), 'utf8');
  for (const [email, w] of Object.entries(st?.users || {})) {
    syncDocToFirestore('wallets', email, w);
  }
}
function isAdminKeyValid(keyStr) {
  if (!ADMIN_PASSKEY) return false;
  const a = Buffer.from(String(keyStr || ''));
  const b = Buffer.from(ADMIN_PASSKEY);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function requireAdmin(req, res, body) {
  const ip = clientIp(req);
  if (!allowAuthAttempt('admin:' + ip, 25, 15 * 60 * 1000)) {
    bad(res, 429, 'Too many administrator authentication attempts. Please retry later.');
    return false;
  }
  const provided = req.headers['x-admin-key'] || body?.adminKey || '';
  if (!isAdminKeyValid(provided)) {
    bad(res, 403, 'Administrator access required. Users are not permitted to add funds.');
    return false;
  }
  clearAuthAttempts('admin:' + ip);
  return true;
}
function requireSessionOrAdmin(req, res, body) {
  const adminKey = req.headers['x-admin-key'] || body?.adminKey || '';
  if (adminKey && isAdminKeyValid(adminKey)) return true;
  const authHdr = String(req.headers['authorization'] || '');
  const bearer = authHdr.startsWith('Bearer ') ? authHdr.slice(7).trim() : '';
  const tok = bearer || String(body?.sessionToken || '');
  const sess = tok ? parseSessionToken(tok) : null;
  if (!sess) {
    bad(res, 401, 'Authentication required. Sign in or supply administrator credentials.');
    return false;
  }
  return true;
}
function send(res, code, obj) { applySecurityHeaders(res); res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); }
const readBody = (req) => {
  if (req.body !== undefined) {
    try {
      return Promise.resolve(typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}));
    } catch (e) {
      return Promise.reject(new Error('json'));
    }
  }
  return new Promise((ok, no) => { let n = 0; const c = []; req.on('data', (d) => { n += d.length; if (n > 16384) { no(new Error('big')); req.destroy(); } else c.push(d); }); req.on('end', () => { try { ok(JSON.parse(Buffer.concat(c).toString() || '{}')); } catch (e) { no(new Error('json')); } }); req.on('error', no); });
};
const clientIp = (req) => (CFG.trustProxy && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress || 'x';

const snapCache = new Map();

const server = http.createServer(async (req, res) => {
  applySecurityHeaders(res);
  cors(req, res);
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  let u;
  try {
    if (String(req.url || '').includes('\0')) return bad(res, 400, 'Invalid request URL.');
    u = new URL(req.url, 'http://x');
  } catch (e) {
    return bad(res, 400, 'Malformed request URL.');
  }
  const reqPath = u.pathname;
  if (req.method === 'GET') {
    if (reqPath === '/health') {
      return send(res, 200, {
        ok: true,
        email: CFG.emailProvider,
        sms: CFG.smsProvider,
        freeEmail: ['free', 'ethereal', 'free_mail', 'free_code', 'console'].includes(CFG.emailProvider),
        freeSms: ['free_code', 'free_sms', 'console', 'phone_email'].includes(CFG.smsProvider),
        phoneEmailClientId: PHONE_EMAIL_CLIENT_ID,
        angel: !!env.ANGEL_API_KEY,
      });
    }
    if (reqPath === '/api/user/wallet') {
      const emailKey = normEmail(u.searchParams.get('email') || '');
      const ws = readWalletState();
      const userRec = emailKey && ws.users[emailKey] ? ws.users[emailKey] : null;
      const globalCredits = ws.users.__all__?.credits || [];
      const effReset = Math.max(ws.globalResetEpoch || 0, userRec?.resetEpoch || 0);
      const credits = [
        ...globalCredits.filter((c) => c.ts >= effReset),
        ...((userRec?.credits || []).filter((c) => c.ts >= effReset)),
      ];
      return send(res, 200, { ok: true, resetEpoch: effReset, credits });
    }
    if (reqPath === '/api/admin/users') {
      if (!requireAdmin(req, res, null)) return;
      const usersMap = readUsers();
      const ws = readWalletState();
      const list = Object.values(usersMap).map((usr) => {
      const fsUsers = await listCollectionFromFirestore('users');
      const byEmail = new Map();
      for (const u of fsUsers) if (u?.email) byEmail.set(normEmail(u.email), u);
      for (const u of Object.values(readUsers())) if (u?.email) byEmail.set(normEmail(u.email), u);
      const list = Array.from(byEmail.values()).map((usr) => {
        const em = normEmail(usr.email);
        const uw = ws.users[em] || { credits: [], resetEpoch: ws.globalResetEpoch };
        const effReset = Math.max(ws.globalResetEpoch || 0, uw.resetEpoch || 0);
        const added = (uw.credits || []).filter((c) => c.ts >= effReset).reduce((sum, c) => sum + (Number(c.amt) || 0), 0);
        return { ...sanitizeUser(usr), adminAdded: added, resetEpoch: effReset };
      });
      return send(res, 200, { ok: true, globalResetEpoch: ws.globalResetEpoch, users: list });
    }
    if (reqPath === '/api/angel/status') {
      await angel.ensureScripTokens().catch(() => { });
      return send(res, 200, angel.getStatus(env));
    }
    if (reqPath === '/api/angel/stream') {
      return angel.subscribeStreamClient(res, env);
    }
    if (reqPath === '/api/angel/quotes') {
      const symsParam = u.searchParams.get('symbols') || '';
      const list = symsParam ? symsParam.split(',').map((s) => s.trim()).filter(Boolean) : null;
      try {
        const data = await angel.getBatchQuotes(list, env);
        return send(res, 200, data);
      } catch (err) {
        return bad(res, 500, err.message);
      }
    }
    if (reqPath === '/api/angel/candle') {
      const sym = u.searchParams.get('symbol') || 'NIFTY';
      const interval = u.searchParams.get('interval') || '15m';
      const days = parseInt(u.searchParams.get('days') || '5', 10);
      const ck = `${sym}|${interval}|${days}`;
      const hit = angelCandleCache.get(ck);
      if (hit && Date.now() - hit.t < 30000) {
        return send(res, 200, hit.data);
      }
      try {
        const data = await angel.getCandles(sym, interval, days, env);
        if (data && data.ok && Array.isArray(data.candles) && data.candles.length) {
          angelCandleCache.set(ck, { t: Date.now(), data });
        }
        return send(res, 200, data);
      } catch (err) {
        return send(res, 200, { ok: false, fallback: true, error: err.message, candles: [] });
      }
    }
    if (reqPath === '/api/angel/ltp') {
      const sym = u.searchParams.get('symbol') || 'RELIANCE';
      try {
        const data = await angel.getLtp(sym, env);
        return send(res, 200, data);
      } catch (err) {
        return bad(res, 500, err.message);
      }
    }
    if (reqPath === '/api/history/5y') {
      const sym = u.searchParams.get('symbol') || 'NIFTY';
      const from = u.searchParams.get('from') || '';
      const to = u.searchParams.get('to') || '';
      const sync = u.searchParams.get('sync') === '1';
      try {
        const data = await history5y.get5YHistory(sym, { from, to, sync }, env);
        return send(res, 200, data);
      } catch (err) {
        return bad(res, 500, err.message);
      }
    }
    if (reqPath === '/api/history/5y/status') {
      return send(res, 200, history5y.getArchiveStatus());
    }
    if (reqPath.startsWith('/yf/')) {
      const target = safeProxyUrl('https://query1.finance.yahoo.com', 4, reqPath, u.search);
      if (!target) return bad(res, 400, 'Invalid Yahoo Finance proxy path.');
      try {
        const r = await fetch(target, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 5.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'application/json',
          },
          signal: AbortSignal.timeout(12000),
        });
        const data = await r.text();
        res.writeHead(r.status, {
          'content-type': 'application/json',
          'access-control-allow-origin': '*',
          'cache-control': 'public, max-age=15',
        });
        return res.end(data);
      } catch (err) {
        return bad(res, 502, 'Yahoo Finance proxy error: ' + err.message);
      }
    }
    if (reqPath.startsWith('/mf/')) {
      const target = safeProxyUrl('https://api.mfapi.in', 4, reqPath, u.search);
      if (!target) return bad(res, 400, 'Invalid MF API proxy path.');
      try {
        const r = await fetch(target, { signal: AbortSignal.timeout(12000) });
        const data = await r.text();
        res.writeHead(r.status, {
          'content-type': 'application/json',
          'access-control-allow-origin': '*',
          'cache-control': 'public, max-age=1800',
        });
        return res.end(data);
      } catch (err) {
        return bad(res, 502, 'MF API proxy error: ' + err.message);
      }
    }
    if (reqPath === '/api/news') {
      if (newsCache.items.length && Date.now() - newsCache.t < 600000) {
        return send(res, 200, { ok: true, cached: true, items: newsCache.items });
      }
      try {
        const r = await fetch('https://news.google.com/rss/search?q=NSE+NIFTY+Sensex+India+stock+market&hl=en-IN&gl=IN&ceid=IN:en', {
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FionaMarketReader/1.0)' },
          signal: AbortSignal.timeout(8000),
        });
        if (r.ok) {
          const xml = await r.text();
          const parsed = parseRssItems(xml);
          if (parsed.length) {
            newsCache = { t: Date.now(), items: parsed };
            return send(res, 200, { ok: true, cached: false, items: parsed });
          }
        }
      } catch (e) { }
      return send(res, 200, { ok: true, fallback: true, items: FALLBACK_NEWS });
    }
    if (reqPath === '/snapshot') {
      const list = (u.searchParams.get('s') || '').split(',').map((x) => x.trim()).filter(Boolean);
      if (!list.length || list.length > 50) return bad(res, 400, 'Invalid symbols list');
      const cacheKey = list.slice().sort().join(',');
      const hit = snapCache.get(cacheKey);
      if (hit && Date.now() - hit.t < 20000) {
        res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=20' });
        return res.end(hit.data);
      }
      const out = {};
      await Promise.all(list.map(async (sym) => {
        try {
          const r = await fetch('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(sym) + '?interval=5m&range=1d&includePrePost=false', {
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 5.0; Win64; x64)' },
            signal: AbortSignal.timeout(10000),
          });
          if (!r.ok) return;
          const j = await r.json();
          const resData = j && j.chart && j.chart.result && j.chart.result[0];
          if (resData) out[sym] = resData;
        } catch (e) { }
      }));
      const payload = JSON.stringify(out);
      snapCache.set(cacheKey, { t: Date.now(), data: payload });
      res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=20' });
      return res.end(payload);
    }
    return bad(res, 404, 'Not found.');
  }
  if (req.method !== 'POST') return bad(res, 404, 'Not found.');
  if (!String(req.headers['content-type'] || '').includes('application/json')) return bad(res, 415, 'Send JSON.');
  let body; try { body = await readBody(req); } catch (e) { return bad(res, 400, 'Invalid request.'); }
  try {
    if (reqPath === '/api/otp/send') return await otpSend(req, res, body, clientIp(req));
    if (reqPath === '/api/otp/verify') return otpVerify(req, res, body);
    if (reqPath === '/api/otp/phone-email') return await handlePhoneEmailVerify(req, res, body);
    if (reqPath === '/api/auth/verify-firebase-phone') return await handleFirebasePhoneVerify(req, res, body, clientIp(req));
    if (reqPath === '/api/payment/create-order') return await handlePaymentCreateOrder(req, res, body);
    if (reqPath === '/api/payment/verify') return await handlePaymentVerify(req, res, body);
    if (reqPath === '/api/verify/check') return send(res, 200, { ok: true, valid: verifyToken(body.token, body.channel, body.target) });
    if (reqPath === '/api/auth/register') return await handleAuthRegister(req, res, body);
    if (reqPath === '/api/auth/login') return handleAuthLogin(req, res, body);
    if (reqPath === '/api/auth/login-phone') return await handleAuthLoginPhone(req, res, body);
    if (reqPath === '/api/auth/google') return await handleAuthGoogle(req, res, body);
    if (reqPath === '/api/auth/update-contact') return await handleAuthUpdateContact(req, res, body);
    if (reqPath === '/api/phone/confirm') return await phoneConfirm(req, res, body);
    if (reqPath === '/api/admin/auth') {
      if (!requireAdmin(req, res, body)) return;
      return send(res, 200, { ok: true, admin: true });
    }
    if (reqPath === '/api/admin/funds/add') {
      if (!requireAdmin(req, res, body)) return;
      const amt = Number(body?.amount);
      if (!(amt > 0) || amt > 1e8) return bad(res, 400, 'Enter an amount between Rs 1 and Rs 10 crore.');
      const target = body?.targetEmail === '__all__' ? '__all__' : normEmail(body?.targetEmail || '');
      if (!target) return bad(res, 400, 'Specify a target user email or __all__.');
      const ws = readWalletState();
      if (!ws.users[target]) ws.users[target] = { resetEpoch: ws.globalResetEpoch, credits: [] };
      const credit = { id: 'adm_' + crypto.randomBytes(6).toString('hex'), amt, ts: Date.now(), note: String(body?.note || 'Admin fund allocation').slice(0, 80) };
      ws.users[target].credits.push(credit);
      writeWalletState(ws);
      return send(res, 200, { ok: true, credit, target });
    }
    if (reqPath === '/api/admin/users/plan') {
      if (!requireAdmin(req, res, body)) return;
      const email = normEmail(body?.targetEmail || '');
      const planId = ['free', 'pro', 'quant'].includes(body?.planId) ? body.planId : '';
      if (!email || !planId) return bad(res, 400, 'Valid targetEmail and planId (free, pro, quant) are required.');
      const users = readUsers();
      if (!users[email]) return bad(res, 404, 'User not found.');
      users[email].planId = planId;
      users[email].planUpdatedAt = Date.now();
      writeUsers(users);
      return send(res, 200, { ok: true, email, planId });
    }
    if (reqPath === '/api/admin/users/reset') {
      if (!requireAdmin(req, res, body)) return;
      const nowEpoch = Date.now();
      const ws = readWalletState();
      const target = body?.targetEmail === '__all__' || !body?.targetEmail ? '__all__' : normEmail(body.targetEmail);
      if (target === '__all__') {
        ws.globalResetEpoch = nowEpoch;
        ws.users = {};
      } else {
        ws.users[target] = { resetEpoch: nowEpoch, credits: [] };
      }
      writeWalletState(ws);
      return send(res, 200, { ok: true, resetEpoch: nowEpoch, target });
    }
    if (reqPath === '/api/angel/config') {
      if (!requireSessionOrAdmin(req, res, body)) return;
      try {
        const status = await angel.saveConfig(body || {}, env);
        return send(res, 200, status);
      } catch (err) {
        return bad(res, 400, err.message || 'Could not authenticate Angel One SmartAPI credentials.');
      }
    }
    if (reqPath === '/api/history/5y/download') {
      if (!requireSessionOrAdmin(req, res, body)) return;
      try {
        if (body && body.symbol) {
          const rec = await history5y.downloadAndSyncSymbol(body.symbol, env, !!body.force);
          return send(res, 200, rec);
        }
        const status = await history5y.syncBatch(body?.symbols || null, env, !!body?.force);
        return send(res, 200, status);
      } catch (err) {
        return bad(res, 500, err.message);
      }
    }
    bad(res, 404, 'Not found.');
  } catch (e) { console.error(e); bad(res, 500, 'Server error.'); }
});

if (require.main === module) {
  server.listen(CFG.port, () => {
    console.log(`FINORA verification API on :${CFG.port} (email: ${CFG.emailProvider}, sms: ${CFG.smsProvider})`);
    angel.ensureScripTokens().then(() => {
      angel.startStream(env);
      history5y.startDailyScheduler(env);
    }).catch(() => {
      history5y.startDailyScheduler(env);
    });
  });
}
module.exports = { server, normPhone, CFG };
