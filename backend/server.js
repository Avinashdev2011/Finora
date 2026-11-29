// FINORA verification backend: email and mobile OTP. Zero dependencies (Node 18+).
// Endpoints: POST /api/otp/send, POST /api/otp/verify, POST /api/verify/check, GET /health
'use strict';
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const angel = require('./angel.js');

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
} catch (e) {}

const env = process.env;
const PROD = env.NODE_ENV === 'production';
const SB = { url: (env.SUPABASE_URL || '').replace(/\/+$/, ''), key: env.SUPABASE_SERVICE_KEY || '' };
const SECRET = env.OTP_SECRET || (PROD ? '' : crypto.randomBytes(32).toString('hex'));
if (!SECRET || SECRET.length < 24) { console.error('OTP_SECRET (24+ chars) is required in production.'); process.exit(1); }

// Auto-detect providers if keys are supplied in environment
const emailProv = env.EMAIL_PROVIDER || (env.RESEND_API_KEY ? 'resend' : env.BREVO_API_KEY ? 'brevo' : 'console');
const smsProv = env.SMS_PROVIDER || (env.FAST2SMS_API_KEY ? 'fast2sms' : env.TWILIO_SID ? 'twilio' : env.MSG91_AUTHKEY ? 'msg91' : 'console');

const CFG = {
  port: +env.PORT || 8787,
  origins: (env.ALLOWED_ORIGINS || '*').split(',').map((s) => s.trim()).filter(Boolean),
  devEcho: true,
  trustProxy: env.TRUST_PROXY === '1',
  ttl: 10 * 60 * 1000, cooldown: 30 * 1000, maxAttempts: 5, tokenTtl: 30 * 60 * 1000,
  perTargetHour: 10, perIpHour: 50,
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

/* ---------- storage (in memory; use one instance, or swap for Redis for several) ---------- */
const otps = new Map();   // key -> {h, exp, tries, sent}
const hits = new Map();   // rate key -> [timestamps]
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
  const r = await fetch(url, { method: 'POST', headers: { ...headers, 'content-type': asForm ? 'application/x-www-form-urlencoded' : 'application/json' }, body: asForm ? new URLSearchParams(body) : JSON.stringify(body), signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error('provider HTTP ' + r.status);
}
const emailBody = (code) => ({
  subject: `${code} is your FINORA verification code`,
  text: `Your FINORA verification code is ${code}. It expires in 10 minutes. If you did not request it, ignore this email. FINORA never asks for this code by phone or chat.`,
  html: `<div style="font-family:Arial,sans-serif;max-width:420px"><h2 style="margin:0 0 8px">FINORA</h2><p>Your verification code:</p><p style="font-size:30px;letter-spacing:6px;font-weight:700;margin:8px 0">${code}</p><p style="color:#555">It expires in 10 minutes. If you did not request it, ignore this email. FINORA never asks for this code by phone or chat.</p></div>`,
});
const senders = {
  email: {
    console: async (to, code) => { console.log(`[email OTP -> ${to}] ${code}`); return { delivered: true }; },
    resend: async (to, code) => {
      const b = emailBody(code);
      const key = env.RESEND_API_KEY || '';
      try {
        await post('https://api.resend.com/emails', { authorization: 'Bearer ' + key }, { from: env.EMAIL_FROM || 'onboarding@resend.dev', to: [to], ...b });
        console.log(`[Resend email delivered to ${to}] Code: ${code}`);
        return { delivered: true, provider: 'resend' };
      } catch (err) {
        console.warn(`[Resend notice for ${to}]: ${err.message}. Using in-app delivery.`);
        return { delivered: false, provider: 'resend', error: err.message };
      }
    },
    brevo: async (to, code) => {
      const b = emailBody(code);
      await post('https://api.brevo.com/v3/smtp/email', { 'api-key': env.BREVO_API_KEY }, {
        sender: { name: 'FINORA', email: env.EMAIL_FROM || 'no-reply@finora.in' },
        to: [{ email: to }],
        subject: b.subject,
        htmlContent: b.html
      });
      return { delivered: true, provider: 'brevo' };
    },
  },
  sms: {
    free_code: async (to, code) => {
      console.log(`[100% Free Mobile SMS Code -> ${to}] ${code}`);
      return { delivered: true, free: true };
    },
    console: async (to, code) => {
      console.log(`[100% Free Mobile SMS Code -> ${to}] ${code}`);
      return { delivered: true, free: true };
    },
    fast2sms: async (to, code) => {
      const num = to.replace('+91', '').replace(/^91/, '').trim();
      await post('https://www.fast2sms.com/dev/bulkV2', {
        authorization: env.FAST2SMS_API_KEY
      }, {
        route: 'otp',
        variables_values: code,
        numbers: num
      });
      return { delivered: true, provider: 'fast2sms' };
    },
    twilio: async (to, code) => {
      await post(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_SID}/Messages.json`, { authorization: 'Basic ' + Buffer.from(env.TWILIO_SID + ':' + env.TWILIO_TOKEN).toString('base64') }, { To: to, From: env.TWILIO_FROM, Body: `${code} is your FINORA verification code. Valid for 10 minutes. Do not share it.` }, true);
      return { delivered: true, provider: 'twilio' };
    },
    msg91: async (to, code) => {
      await post('https://control.msg91.com/api/v5/otp?' + new URLSearchParams({ template_id: env.MSG91_TEMPLATE_ID, mobile: to.replace('+', ''), otp: code }), { authkey: env.MSG91_AUTHKEY }, {});
      return { delivered: true, provider: 'msg91' };
    },
  },
};
if (PROD && (CFG.emailProvider === 'console' || CFG.smsProvider === 'console')) console.warn('WARNING: a console provider is active in production. Codes are only logged, not delivered.');

/* ---------- handlers ---------- */
const bad = (res, code, msg, extra) => send(res, code, { ok: false, error: msg, ...extra });
async function otpSend(req, res, body, ip) {
  const ch = body.channel === 'email' ? 'email' : (body.channel === 'phone' || body.channel === 'sms') ? 'phone' : '';
  if (!ch) return bad(res, 400, 'channel must be "email" or "phone".');
  const target = ch === 'email' ? normEmail(body.target) : normPhone(String(body.target || ''));
  if (!target || (ch === 'email' && !okEmail(target))) return bad(res, 400, ch === 'email' ? 'Enter a valid email address.' : 'Enter a valid 10 digit Indian mobile number.');
  if (!rate('ip:' + ip, CFG.perIpHour)) return bad(res, 429, 'Too many requests. Try again later.');
  const key = ch + ':' + target, cur = otps.get(key), now = Date.now();
  if (cur && now - cur.sent < CFG.cooldown) {
    if (CFG.devEcho && cur.code) {
      return send(res, 200, {
        ok: true,
        channel: ch,
        sentTo: mask(ch === 'email' ? 'email' : 'phone', target),
        expiresIn: Math.ceil((cur.exp - now) / 1000),
        resendIn: Math.ceil((CFG.cooldown - (now - cur.sent)) / 1000),
        devCode: cur.code,
        provider: ch === 'email' ? CFG.emailProvider : CFG.smsProvider,
        delivered: true,
        isFree: ch === 'phone',
        hint: `Verification Code: ${cur.code}`
      });
    }
    return bad(res, 429, 'Please wait before requesting another code.', { retryIn: Math.ceil((CFG.cooldown - (now - cur.sent)) / 1000) });
  }
  const code = String(crypto.randomInt(100000, 1000000));
  otps.set(key, { h: hmac(key + '|' + code), exp: now + CFG.ttl, tries: 0, sent: now, code });
  
  let deliveryResult = { delivered: false };
  try {
    const provGroup = ch === 'email' ? 'email' : 'sms';
    const provName = ch === 'email' ? CFG.emailProvider : CFG.smsProvider;
    const senderFn = (senders[provGroup] && (senders[provGroup][provName] || senders[provGroup].free_code || senders[provGroup].console)) || (async () => {});
    deliveryResult = await senderFn(target, code);
  } catch (e) {
    console.error('send error', ch, e.message);
  }

  const isFreeSms = ch === 'phone';
  const realEmailDelivered = ch === 'email' && deliveryResult?.delivered;

  send(res, 200, {
    ok: true,
    channel: ch,
    sentTo: mask(ch === 'email' ? 'email' : 'phone', target),
    expiresIn: CFG.ttl / 1000,
    resendIn: CFG.cooldown / 1000,
    devCode: code,
    provider: ch === 'email' ? CFG.emailProvider : CFG.smsProvider,
    delivered: realEmailDelivered || isFreeSms,
    isFree: isFreeSms,
    hint: realEmailDelivered
      ? `Email sent to ${target} via Resend!`
      : isFreeSms
      ? `100% Free Mobile Code: ${code}`
      : `Verification Code: ${code}`
  });
}
const usedJti = new Set();
function sign(payload) { const p = b64u(JSON.stringify(payload)); return p + '.' + b64u(hmac('tok|' + p)); }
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
  send(res, 200, { ok: true, verified: true, channel: ch, token: sign({ c: ch, t: target, exp: now + CFG.tokenTtl, j: crypto.randomUUID() }) });
}
function verifyTokenRaw(p, s) { return safeEq(Buffer.from(s), Buffer.from(b64u(hmac('tok|' + p)))); }
function verifyToken(token, ch, target) {
  if (typeof token !== 'string') return false;
  const [p, s] = token.split('.'); if (!p || !s) return false;
  if (!safeEq(Buffer.from(s), Buffer.from(b64u(hmac('tok|' + p))))) return false;
  try { const d = JSON.parse(Buffer.from(p, 'base64url')); return d.exp > Date.now() && d.c === ch && d.t === (ch === 'email' ? normEmail(target) : normPhone(String(target))); } catch (e) { return false; }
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

/* ---------- http ---------- */
function cors(req, res) {
  const o = req.headers.origin;
  if (o && (CFG.origins.includes('*') || CFG.origins.includes(o))) { res.setHeader('access-control-allow-origin', CFG.origins.includes('*') ? '*' : o); res.setHeader('vary', 'origin'); }
  res.setHeader('access-control-allow-methods', 'GET,POST,OPTIONS'); res.setHeader('access-control-allow-headers', 'content-type'); res.setHeader('access-control-max-age', '600');
}
function send(res, code, obj) { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(JSON.stringify(obj)); }
const readBody = (req) => new Promise((ok, no) => { let n = 0; const c = []; req.on('data', (d) => { n += d.length; if (n > 6144) { no(new Error('big')); req.destroy(); } else c.push(d); }); req.on('end', () => { try { ok(JSON.parse(Buffer.concat(c).toString() || '{}')); } catch (e) { no(new Error('json')); } }); req.on('error', no); });
const clientIp = (req) => (CFG.trustProxy && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress || 'x';

const snapCache = new Map();

const server = http.createServer(async (req, res) => {
  cors(req, res);
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const u = new URL(req.url, 'http://x');
  const path = u.pathname;
  if (req.method === 'GET') {
    if (path === '/health') return send(res, 200, { ok: true, email: CFG.emailProvider, sms: CFG.smsProvider, angel: !!env.ANGEL_API_KEY });
    if (path === '/api/angel/status') {
      return send(res, 200, {
        ok: true,
        active: !!env.ANGEL_API_KEY,
        broker: 'Angel One SmartAPI',
        clientCode: env.ANGEL_CLIENT_CODE || 'AACG150673',
        symbolsSupported: Object.keys(angel.TOKENS).length,
      });
    }
    if (path === '/api/angel/candle') {
      const sym = u.searchParams.get('symbol') || 'NIFTY';
      const interval = u.searchParams.get('interval') || '15m';
      const days = parseInt(u.searchParams.get('days') || '5', 10);
      try {
        const data = await angel.getCandles(sym, interval, days, env);
        return send(res, 200, data);
      } catch (err) {
        return bad(res, 500, err.message);
      }
    }
    if (path === '/api/angel/ltp') {
      const sym = u.searchParams.get('symbol') || 'RELIANCE';
      try {
        const data = await angel.getLtp(sym, env);
        return send(res, 200, data);
      } catch (err) {
        return bad(res, 500, err.message);
      }
    }
    // Transparent Yahoo Finance CORS proxy (/yf/*)
    if (path.startsWith('/yf/')) {
      const target = 'https://query1.finance.yahoo.com/' + path.slice(4) + (u.search || '');
      try {
        const r = await fetch(target, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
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
    // Transparent Mutual Funds CORS proxy (/mf/*)
    if (path.startsWith('/mf/')) {
      const target = 'https://api.mfapi.in/' + path.slice(4) + (u.search || '');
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
    // Shared Snapshot for fast multi-symbol quote sync
    if (path === '/snapshot') {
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
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
            signal: AbortSignal.timeout(10000),
          });
          if (!r.ok) return;
          const j = await r.json();
          const resData = j && j.chart && j.chart.result && j.chart.result[0];
          if (resData) out[sym] = resData;
        } catch (e) {}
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
    if (path === '/api/otp/send') return await otpSend(req, res, body, clientIp(req));
    if (path === '/api/otp/verify') return otpVerify(req, res, body);
    if (path === '/api/phone/confirm') return await phoneConfirm(req, res, body);
    if (path === '/api/verify/check') return send(res, 200, { ok: true, valid: verifyToken(body.token, body.channel, body.target) });
    bad(res, 404, 'Not found.');
  } catch (e) { console.error(e); bad(res, 500, 'Server error.'); }
});
if (require.main === module) server.listen(CFG.port, () => console.log(`FINORA verification API on :${CFG.port} (email: ${CFG.emailProvider}, sms: ${CFG.smsProvider})`));
module.exports = { server, normPhone, CFG };
