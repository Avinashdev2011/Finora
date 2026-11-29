// Angel One SmartAPI Integration for FINORA (Market Data & Charts)
'use strict';
const crypto = require('crypto');

function base32Decode(str) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0, value = 0, output = [];
  for (let i = 0; i < str.length; i++) {
    const c = str.charAt(i).toUpperCase();
    const val = alphabet.indexOf(c);
    if (val === -1) continue;
    value = (value << 5) | val;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(output);
}

function getTOTP(secret) {
  if (!secret) return '';
  const key = base32Decode(secret.trim().replace(/\s+/g, ''));
  const epoch = Math.floor(Date.now() / 1000);
  const time = Math.floor(epoch / 30);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(time));
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1000000;
  return String(code).padStart(6, '0');
}

// Angel One NSE Symbol Tokens
const TOKENS = {
  'NIFTY': { ex: 'NSE', token: '99926000' },
  'BANKNIFTY': { ex: 'NSE', token: '99926009' },
  'FINNIFTY': { ex: 'NSE', token: '99926037' },
  'RELIANCE': { ex: 'NSE', token: '2885' },
  'TCS': { ex: 'NSE', token: '11536' },
  'INFY': { ex: 'NSE', token: '1594' },
  'HDFCBANK': { ex: 'NSE', token: '1333' },
  'ICICIBANK': { ex: 'NSE', token: '4963' },
  'SBIN': { ex: 'NSE', token: '3045' },
  'ITC': { ex: 'NSE', token: '1660' },
  'BHARTIARTL': { ex: 'NSE', token: '10604' },
  'LT': { ex: 'NSE', token: '11483' },
  'AXISBANK': { ex: 'NSE', token: '5900' },
  'KOTAKBANK': { ex: 'NSE', token: '1922' },
  'TATASTEEL': { ex: 'NSE', token: '3499' },
  'MARUTI': { ex: 'NSE', token: '10999' },
  'BAJFINANCE': { ex: 'NSE', token: '317' },
  'ASIANPAINT': { ex: 'NSE', token: '236' },
  'TITAN': { ex: 'NSE', token: '3506' },
  'WIPRO': { ex: 'NSE', token: '3787' },
  'HCLTECH': { ex: 'NSE', token: '7229' },
  'TECHM': { ex: 'NSE', token: '13538' },
  'ULTRACEMCO': { ex: 'NSE', token: '11532' },
  'POWERGRID': { ex: 'NSE', token: '14977' },
  'NTPC': { ex: 'NSE', token: '11630' },
  'ONGC': { ex: 'NSE', token: '2475' },
  'SUNPHARMA': { ex: 'NSE', token: '3351' },
  'JSWSTEEL': { ex: 'NSE', token: '11723' },
  'COALINDIA': { ex: 'NSE', token: '20374' },
  'M&M': { ex: 'NSE', token: '2031' },
  'CIPLA': { ex: 'NSE', token: '694' },
  'DRREDDY': { ex: 'NSE', token: '881' },
  'EICHERMOT': { ex: 'NSE', token: '910' },
  'HEROMOTOCO': { ex: 'NSE', token: '1348' },
  'HINDALCO': { ex: 'NSE', token: '1363' },
  'HINDUNILVR': { ex: 'NSE', token: '1394' },
  'GRASIM': { ex: 'NSE', token: '1232' },
  'ADANIENT': { ex: 'NSE', token: '25' },
  'ADANIPORTS': { ex: 'NSE', token: '15083' },
  'APOLLOHOSP': { ex: 'NSE', token: '157' },
  'DIVISLAB': { ex: 'NSE', token: '10940' },
  'NESTLEIND': { ex: 'NSE', token: '17963' },
  'BPCL': { ex: 'NSE', token: '526' },
  'BRITANNIA': { ex: 'NSE', token: '547' },
  'BAJAJFINSV': { ex: 'NSE', token: '16675' },
  'BAJAJ-AUTO': { ex: 'NSE', token: '16669' },
  'INDUSINDBK': { ex: 'NSE', token: '5258' },
  'NIFTYBEES': { ex: 'NSE', token: '10599' },
  'GOLDBEES': { ex: 'NSE', token: '14428' },
  'BANKBEES': { ex: 'NSE', token: '11915' },
  'ITBEES': { ex: 'NSE', token: '21614' },
  // MCX Commodities
  'GOLD': { ex: 'MCX', token: '254580' },
  'SILVER': { ex: 'MCX', token: '254600' },
  'CRUDEOIL': { ex: 'MCX', token: '254700' },
  'NATURALGAS': { ex: 'MCX', token: '254800' },
  'COPPER': { ex: 'MCX', token: '254900' },
  'ZINC': { ex: 'MCX', token: '255000' },
  'ALUMINIUM': { ex: 'MCX', token: '255100' },
};

const candleCache = new Map(); // key -> { timestamp, candles }
const CACHE_TTL_MS = 25 * 1000; // 25s live cache

let session = {
  jwtToken: null,
  refreshToken: null,
  feedToken: null,
  expiresAt: 0,
};

let loginPromise = null;
async function getValidToken(env) {
  if (session.jwtToken && Date.now() < session.expiresAt - 5 * 60 * 1000) {
    return session.jwtToken;
  }
  if (!loginPromise) {
    loginPromise = login(env).finally(() => {
      loginPromise = null;
    });
  }
  const s = await loginPromise;
  return s.jwtToken;
}

async function login(env) {
  const apiKey = env.ANGEL_API_KEY || '';
  const clientCode = env.ANGEL_CLIENT_CODE || '';
  const mpin = env.ANGEL_MPIN || '';
  const totpSecret = env.ANGEL_TOTP_KEY || '';

  if (!apiKey || !clientCode || !mpin || !totpSecret) {
    throw new Error('Angel One credentials missing in environment.');
  }

  const totp = getTOTP(totpSecret);
  const res = await fetch('https://apiconnect.angelone.in/rest/auth/angelbroking/user/v1/loginByPassword', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'X-UserType': 'USER',
      'X-SourceID': 'WEB',
      'X-ClientLocalIP': '152.58.7.219',
      'X-ClientPublicIP': '152.58.7.219',
      'X-MACAddress': 'fe80::1',
      'X-PrivateKey': apiKey,
    },
    body: JSON.stringify({
      clientcode: clientCode,
      password: mpin,
      totp: totp,
    }),
  });

  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch (e) {
    throw new Error('Angel One auth failed: ' + text.slice(0, 80));
  }
  if (!json.status || !json.data || !json.data.jwtToken) {
    throw new Error(json.message || 'Angel One login failed');
  }

  session = {
    jwtToken: json.data.jwtToken,
    refreshToken: json.data.refreshToken,
    feedToken: json.data.feedToken,
    expiresAt: Date.now() + 18 * 60 * 60 * 1000, // Valid for the trading day
  };
  console.log('[Angel One SmartAPI] Session authenticated successfully for', clientCode);
  return session;
}

const INTERVAL_MAP = {
  '1m': 'ONE_MINUTE',
  '3m': 'THREE_MINUTE',
  '5m': 'FIVE_MINUTE',
  '10m': 'TEN_MINUTE',
  '15m': 'FIFTEEN_MINUTE',
  '30m': 'THIRTY_MINUTE',
  '1h': 'ONE_HOUR',
  '60m': 'ONE_HOUR',
  '1D': 'ONE_DAY',
  'D': 'ONE_DAY',
};

function formatAngelDate(d) {
  const pad = (n) => String(n).padStart(2, '0');
  const y = d.getFullYear();
  const m = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hh = pad(d.getHours());
  const mm = pad(d.getMinutes());
  return `${y}-${m}-${day} ${hh}:${mm}`;
}

async function getCandles(symbol, interval, days = 5, env = process.env) {
  const upper = (symbol || '').toUpperCase().replace(/\.NS$/, '');
  const info = TOKENS[upper];
  if (!info) {
    throw new Error(`Symbol ${symbol} not mapped in Angel One token dictionary.`);
  }

  const angelInterval = INTERVAL_MAP[interval] || 'FIFTEEN_MINUTE';
  const cacheKey = `${upper}:${angelInterval}:${days}`;
  const cached = candleCache.get(cacheKey);
  const now = Date.now();

  // Return cached candles if fresh (< 25s)
  if (cached && now - cached.timestamp < CACHE_TTL_MS) {
    return {
      ok: true,
      symbol: upper,
      exchange: info.ex,
      token: info.token,
      interval: angelInterval,
      candles: cached.candles,
      cached: true,
    };
  }

  let jwt = await getValidToken(env);

  const toDate = new Date();
  const fromDate = new Date();
  fromDate.setDate(toDate.getDate() - Math.max(1, parseInt(days, 10) || 5));
  fromDate.setHours(9, 15, 0, 0);

  const body = {
    exchange: info.ex,
    symboltoken: info.token,
    interval: angelInterval,
    fromdate: formatAngelDate(fromDate),
    todate: formatAngelDate(toDate),
  };

  const executeRequest = async (token) => {
    return fetch('https://apiconnect.angelone.in/rest/secure/angelbroking/historical/v1/getCandleData', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-UserType': 'USER',
        'X-SourceID': 'WEB',
        'X-ClientLocalIP': '152.58.7.219',
        'X-ClientPublicIP': '152.58.7.219',
        'X-MACAddress': 'fe80::1',
        'X-PrivateKey': env.ANGEL_API_KEY || '',
        'Authorization': 'Bearer ' + token,
      },
      body: JSON.stringify(body),
    });
  };

  let res = await executeRequest(jwt);

  // If token expired or rejected, retry login once
  if (res.status === 401 || res.status === 403) {
    session.jwtToken = null;
    try {
      jwt = await getValidToken(env);
      res = await executeRequest(jwt);
    } catch (e) {
      if (cached && cached.candles && cached.candles.length) {
        return { ok: true, symbol: upper, exchange: info.ex, token: info.token, interval: angelInterval, candles: cached.candles, stale: true };
      }
      throw e;
    }
  }

  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch (e) {
    // If rate-limited or access denied, fallback to cached candles if available
    if (cached && cached.candles && cached.candles.length > 0) {
      console.warn(`[Angel One SmartAPI] Rate limit/non-JSON for ${upper}, returning cached data.`);
      return {
        ok: true,
        symbol: upper,
        exchange: info.ex,
        token: info.token,
        interval: angelInterval,
        candles: cached.candles,
        stale: true,
      };
    }
    throw new Error(`Angel One API notice (${res.status}): ${text.slice(0, 80)}`);
  }

  if (!json.status || !Array.isArray(json.data)) {
    if (cached && cached.candles && cached.candles.length > 0) {
      return {
        ok: true,
        symbol: upper,
        exchange: info.ex,
        token: info.token,
        interval: angelInterval,
        candles: cached.candles,
        stale: true,
      };
    }
    throw new Error(json.message || 'Failed to fetch candlestick data from Angel One');
  }

  // Convert to FINORA standard candle format: { t, o, h, l, c, v }
  const candles = json.data.map((c) => ({
    t: new Date(c[0]).getTime(),
    o: c[1],
    h: c[2],
    l: c[3],
    c: c[4],
    v: c[5] || 0,
  }));

  candleCache.set(cacheKey, { timestamp: now, candles });

  return {
    ok: true,
    symbol: upper,
    exchange: info.ex,
    token: info.token,
    interval: angelInterval,
    candles,
  };
}

function getTradingSymbol(sym, info) {
  if (sym === 'NIFTY') return 'Nifty 50';
  if (sym === 'BANKNIFTY') return 'Nifty Bank';
  if (sym === 'FINNIFTY') return 'Nifty Fin Service';
  if (info.ex === 'NSE') return sym + '-EQ';
  return sym;
}

const ltpCache = new Map();

async function getLtp(symbol, env = process.env) {
  const upper = (symbol || '').toUpperCase().replace(/\.NS$/, '');
  const info = TOKENS[upper];
  if (!info) {
    throw new Error(`Symbol ${symbol} not in Angel One token dictionary.`);
  }

  // Quick 600ms cache to allow fast multi-client polling without hitting rate limits
  const cached = ltpCache.get(upper);
  const now = Date.now();
  if (cached && now - cached.t < 600) {
    return cached.data;
  }

  let jwt = await getValidToken(env);
  const tradingsymbol = getTradingSymbol(upper, info);

  const doReq = async (token) => {
    return fetch('https://apiconnect.angelone.in/rest/secure/angelbroking/order/v1/getLtpData', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-UserType': 'USER',
        'X-SourceID': 'WEB',
        'X-ClientLocalIP': '152.58.7.219',
        'X-ClientPublicIP': '152.58.7.219',
        'X-MACAddress': 'fe80::1',
        'X-PrivateKey': env.ANGEL_API_KEY || '',
        'Authorization': 'Bearer ' + token,
      },
      body: JSON.stringify({
        exchange: info.ex,
        tradingsymbol,
        symboltoken: info.token,
      }),
    });
  };

  let res = await doReq(jwt);
  if (res.status === 401 || res.status === 403) {
    session.jwtToken = null;
    jwt = await getValidToken(env);
    res = await doReq(jwt);
  }

  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch (e) {
    if (cached) return cached.data;
    throw new Error('LTP parse error: ' + text.slice(0, 60));
  }
  if (!json.status || !json.data) {
    if (cached) return cached.data;
    throw new Error(json.message || 'LTP lookup failed');
  }

  const result = {
    ok: true,
    symbol: upper,
    exchange: info.ex,
    token: info.token,
    ltp: json.data.ltp,
    open: json.data.open,
    high: json.data.high,
    low: json.data.low,
    close: json.data.close,
    t: now,
  };
  ltpCache.set(upper, { t: now, data: result });
  return result;
}

module.exports = {
  login,
  getCandles,
  getLtp,
  TOKENS,
  getTOTP,
};
