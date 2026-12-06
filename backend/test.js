// Run: node backend/test.js  (starts the server in dev mode with DEV_ECHO and checks the flow)
process.env.DEV_ECHO = '1'; process.env.PORT = '0'; process.env.SMS_PROVIDER = 'free_code';
const { server } = require('./server.js'); const assert = require('assert');
const fs = require('fs'); const path = require('path');
server.listen(0, async () => {
  const base = 'http://127.0.0.1:' + server.address().port;
  const call = async (p, b) => { const r = await fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); return [r.status, await r.json()]; };
  const usersFile = path.join(__dirname, 'users.json');
  const origUsersRaw = fs.existsSync(usersFile) ? fs.readFileSync(usersFile, 'utf8') : null;
  try {
    const hRes = await fetch(base + '/health');
    assert.equal(hRes.status, 200);
    const hJson = await hRes.json();
    assert.equal(hJson.ok, true);
    assert.equal(hJson.freeEmail, true);
    assert.equal(hJson.freeSms, true);

    let [s, j] = await call('/api/otp/send', { channel: 'email', target: 'A@B.com' }); assert.equal(s, 200); const code = j.devCode; assert(/^\d{6}$/.test(code)); assert.equal(j.sentTo, 'a***@b.com'); assert.equal(j.isFree, true);
    [s, j] = await call('/api/otp/send', { channel: 'email', target: 'a@b.com' }); assert.equal(s, 429, 'cooldown');
    [s, j] = await call('/api/otp/verify', { channel: 'email', target: 'a@b.com', code: code === '000000' ? '111111' : '000000' }); assert.equal(s, 400); assert.equal(j.attemptsLeft, 4);
    [s, j] = await call('/api/otp/verify', { channel: 'email', target: 'a@b.com', code }); assert.equal(s, 200); assert(j.token);
    const tok = j.token;
    [s, j] = await call('/api/verify/check', { token: tok, channel: 'email', target: 'a@b.com' }); assert.equal(j.valid, true);
    [s, j] = await call('/api/verify/check', { token: tok, channel: 'email', target: 'x@b.com' }); assert.equal(j.valid, false);
    [s, j] = await call('/api/verify/check', { token: tok.slice(0, -2) + 'xx', channel: 'email', target: 'a@b.com' }); assert.equal(j.valid, false);
    [s, j] = await call('/api/otp/verify', { channel: 'email', target: 'a@b.com', code }); assert.equal(s, 400, 'code is single use');
    [s, j] = await call('/api/otp/send', { channel: 'phone', target: '98765 43210' }); assert.equal(s, 200); assert.equal(j.sentTo, '+91******10'); assert.equal(j.isFree, true);
    const pc = j.devCode; for (let i = 0; i < 5; i++) await call('/api/otp/verify', { channel: 'phone', target: '9876543210', code: pc === '123456' ? '654321' : '123456' });
    [s, j] = await call('/api/otp/verify', { channel: 'phone', target: '9876543210', code: pc }); assert.equal(s, 429, 'locked after 5 wrong tries');
    [s, j] = await call('/api/otp/send', { channel: 'phone', target: '1234567890' }); assert.equal(s, 400);
    [s, j] = await call('/api/otp/send', { channel: 'sms', target: 'x' }); assert.equal(s, 400);

    // Full free Email OTP + Mobile OTP Signup, Login & Update Contact flow
    const testEmail = 'free.otp.test@example.com';
    const testPhone = '9876543219';
    [s, j] = await call('/api/otp/send', { channel: 'email', target: testEmail }); assert.equal(s, 200);
    const [vs1, vj1] = await call('/api/otp/verify', { channel: 'email', target: testEmail, code: j.devCode }); assert.equal(vs1, 200);
    [s, j] = await call('/api/otp/send', { channel: 'phone', target: testPhone }); assert.equal(s, 200);
    const [vs2, vj2] = await call('/api/otp/verify', { channel: 'phone', target: testPhone, code: j.devCode }); assert.equal(vs2, 200);
    [s, j] = await call('/api/auth/register', {
      name: 'Free Tester',
      email: testEmail,
      phone: testPhone,
      password: 'Password123',
      emailToken: vj1.token,
      phoneToken: vj2.token,
    });
    assert.equal(s, 201);
    assert.equal(j.user.emailVerified, true);
    assert.equal(j.user.phoneVerified, true);
    const sessTok = j.sessionToken;

    [s, j] = await call('/api/otp/send', { channel: 'phone', target: '9876543218' }); assert.equal(s, 200);
    const [vs3, vj3] = await call('/api/otp/verify', { channel: 'phone', target: '9876543218', code: j.devCode }); assert.equal(vs3, 200);
    [s, j] = await call('/api/auth/update-contact', { sessionToken: sessTok, channel: 'phone', target: '9876543218', token: vj3.token });
    assert.equal(s, 200);
    assert.equal(j.user.phone, '+919876543218');

    // Phone.Email SSRF & host validation checks
    [s, j] = await call('/api/otp/phone-email', { userJsonUrl: 'http://user.phone.email/test.json' });
    assert.equal(s, 400);
    [s, j] = await call('/api/otp/phone-email', { userJsonUrl: 'https://evil.example.com/test.json' });
    assert.equal(s, 400);

    // Angel One SmartAPI Endpoint Tests
    const getStatus = await fetch(base + '/api/angel/status');
    assert.equal(getStatus.status, 200);
    assert.equal(getStatus.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(getStatus.headers.get('x-frame-options'), 'DENY');
    const statusJson = await getStatus.json();
    assert.equal(statusJson.ok, true);
    assert.equal(statusJson.clientCode, 'AACG150673');
    assert(statusJson.symbolsSupported >= 50);

    // Security & Bug Detection Regression Suite
    const adminNoKey = await fetch(base + '/api/admin/users');
    assert.equal(adminNoKey.status, 403, 'Unauthenticated admin users list must return 403');
    [s, j] = await call('/api/admin/funds/add', { targetEmail: 'test@fiona.in', amount: 100000 });
    assert.equal(s, 403, 'Unauthenticated admin fund credit must return 403');
    [s, j] = await call('/api/angel/config', { clientCode: 'X' });
    assert.equal(s, 401, 'Unauthenticated angel config must return 401');
    [s, j] = await call('/api/history/5y/download', { symbol: 'NIFTY' });
    assert.equal(s, 401, 'Unauthenticated 5Y archive sync must return 401');

    // SSRF & traversal defense on /yf and /mf proxies
    const yfSsrf = await fetch(base + '/yf/..@evil.com/secret');
    assert.equal(yfSsrf.status, 400, 'SSRF/traversal on /yf proxy must be blocked with 400');
    const mfSsrf = await fetch(base + '/mf/119551%40evil.com');
    assert.equal(mfSsrf.status, 400, 'Encoded @/SSRF on /mf proxy must be blocked with 400');

    // Enumeration-resistant login error normalization
    [s, j] = await call('/api/auth/login', { email: 'nonexistent.user@example.com', password: 'WrongPassword1' });
    assert.equal(s, 401);
    assert.equal(j.error, 'Invalid email or password.');

    console.log('all backend, security and Angel One tests passed');
  } finally {
    if (origUsersRaw !== null) fs.writeFileSync(usersFile, origUsersRaw, 'utf8');
    else if (fs.existsSync(usersFile)) fs.unlinkSync(usersFile);
    server.close();
  }
});
