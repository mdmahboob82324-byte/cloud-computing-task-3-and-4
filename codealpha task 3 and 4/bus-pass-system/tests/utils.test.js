const test = require('node:test');
const assert = require('node:assert');
const qr = require('../src/utils/qr');
const { validityWindow } = require('../src/utils/pricing');

const SECRET = 'test-secret';

test('QR token: valid signature is accepted', () => {
  const token = qr.sign({ pid: 'abc', n: '1', exp: 9999999999 }, SECRET);
  assert.deepStrictEqual(qr.verify(token, SECRET), { pid: 'abc', n: '1', exp: 9999999999 });
});

test('QR token: tampered payload is rejected', () => {
  const token = qr.sign({ pid: 'abc', n: '1', exp: 1 }, SECRET);
  const [, sig] = token.split('.');
  const forged = Buffer.from(JSON.stringify({ pid: 'xyz', n: '1', exp: 9999999999 })).toString('base64url');
  assert.strictEqual(qr.verify(`${forged}.${sig}`, SECRET), null);
});

test('QR token: wrong secret is rejected', () => {
  const token = qr.sign({ pid: 'abc' }, SECRET);
  assert.strictEqual(qr.verify(token, 'other-secret'), null);
});

test('QR token: garbage input is rejected', () => {
  assert.strictEqual(qr.verify('not-a-token', SECRET), null);
  assert.strictEqual(qr.verify('', SECRET), null);
});

test('validityWindow: daily / weekly / monthly durations', () => {
  const start = new Date('2026-01-01T00:00:00Z');
  const day = 24 * 60 * 60 * 1000;
  assert.strictEqual(validityWindow('DAILY', start).to - start, 1 * day);
  assert.strictEqual(validityWindow('WEEKLY', start).to - start, 7 * day);
  assert.strictEqual(validityWindow('MONTHLY', start).to - start, 30 * day);
});

test('validityWindow: unknown pass type throws', () => {
  assert.throws(() => validityWindow('YEARLY'));
});
