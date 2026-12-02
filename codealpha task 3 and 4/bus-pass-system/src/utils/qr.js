// HMAC-signed, short-lived QR tokens. A screenshot or stolen token becomes useless
// after a few seconds, and each token can be scanned only once (nonce check in DB).
const crypto = require('crypto');

const hmac = (body, secret) => crypto.createHmac('sha256', secret).update(body).digest();

function sign(payload, secret) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${hmac(body, secret).toString('base64url')}`;
}

function verify(token, secret) {
  const [body, sig] = String(token).split('.');
  if (!body || !sig) return null;
  const expected = hmac(body, secret);
  const given = Buffer.from(sig, 'base64url');
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  try {
    return JSON.parse(Buffer.from(body, 'base64url').toString());
  } catch {
    return null;
  }
}

module.exports = { sign, verify };
