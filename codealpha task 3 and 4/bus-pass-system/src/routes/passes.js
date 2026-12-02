const router = require('express').Router();
const crypto = require('crypto');
const { z } = require('zod');
const db = require('../db');
const config = require('../config');
const { requireAuth } = require('../middleware/auth');
const wrap = require('../middleware/wrap');
const { httpError } = wrap;
const { PASS_TYPES, validityWindow, audit } = require('../utils/pricing');
const qr = require('../utils/qr');

const createSchema = z.object({
  routeId: z.coerce.number().int().positive(),
  passType: z.enum(Object.keys(PASS_TYPES)),
});

// 1) Create a pending pass. Price is read from the DB, never from the client.
//    Idempotency-Key header makes retries / double-clicks safe (no duplicate pass, no double charge).
router.post('/', requireAuth, wrap(async (req, res) => {
  const key = req.get('Idempotency-Key');
  if (!key || key.length < 8 || key.length > 100) {
    throw httpError(400, 'Idempotency-Key header (8-100 chars) is required');
  }
  const { routeId, passType } = createSchema.parse(req.body);

  const pass = await db.tx(async (c) => {
    const price = await c.query(
      'SELECT price_minor FROM pass_prices WHERE route_id = $1 AND pass_type = $2 AND active',
      [routeId, passType]
    );
    if (!price.rowCount) throw httpError(404, 'Pass not available for this route');

    const ins = await c.query(
      `INSERT INTO passes (user_id, route_id, pass_type, price_minor, idempotency_key)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id, idempotency_key) DO NOTHING RETURNING *`,
      [req.user.id, routeId, passType, price.rows[0].price_minor, key]
    );
    if (ins.rowCount) {
      await audit(c, req.user.id, ins.rows[0].id, 'PASS_CREATED', { price_minor: price.rows[0].price_minor });
      return ins.rows[0];
    }
    const existing = await c.query('SELECT * FROM passes WHERE user_id = $1 AND idempotency_key = $2', [req.user.id, key]);
    return existing.rows[0];
  });
  res.status(201).json(pass);
}));

// 2) Pay + activate. Row is locked (FOR UPDATE) so two parallel requests cannot activate twice.
//    Replace the TODO with Razorpay/Stripe + webhook confirmation in production.
router.post('/:id/pay', requireAuth, wrap(async (req, res) => {
  const pass = await db.tx(async (c) => {
    const { rows } = await c.query('SELECT * FROM passes WHERE id = $1 AND user_id = $2 FOR UPDATE', [req.params.id, req.user.id]);
    const p = rows[0];
    if (!p) throw httpError(404, 'Pass not found');
    if (p.status === 'ACTIVE') return p; // idempotent
    if (p.status !== 'PENDING') throw httpError(409, `Pass is ${p.status}`);

    // TODO: charge p.price_minor via payment gateway and confirm via webhook
    const { from, to } = validityWindow(p.pass_type, new Date());
    const ref = 'PAY-' + crypto.randomBytes(8).toString('hex');
    const upd = await c.query(
      `UPDATE passes SET status = 'ACTIVE', valid_from = $2, valid_to = $3, payment_ref = $4
       WHERE id = $1 RETURNING *`,
      [p.id, from, to, ref]
    );
    await audit(c, req.user.id, p.id, 'PASS_ACTIVATED', { payment_ref: ref });
    return upd.rows[0];
  });
  res.json(pass);
}));

// 3) Passes live in the cloud DB: lost phone / reinstall = nothing lost, just log in again.
router.get('/', requireAuth, wrap(async (req, res) => {
  const { rows } = await db.query(
    `SELECT p.*, r.origin, r.destination FROM passes p JOIN bus_routes r ON r.id = p.route_id
     WHERE p.user_id = $1 ORDER BY p.created_at DESC LIMIT 100`,
    [req.user.id]
  );
  res.json(rows);
}));

// 4) Short-lived signed QR token (default 60s). Show this as a QR code in the app.
router.get('/:id/qr', requireAuth, wrap(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM passes WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
  const p = rows[0];
  if (!p) throw httpError(404, 'Pass not found');
  if (p.status !== 'ACTIVE' || new Date(p.valid_to) < new Date()) throw httpError(409, 'Pass is not active');

  const exp = Math.floor(Date.now() / 1000) + config.qrTtlSeconds;
  const token = qr.sign({ pid: p.id, n: crypto.randomBytes(8).toString('hex'), exp }, config.qrSecret);
  res.json({ token, expiresInSeconds: config.qrTtlSeconds });
}));

module.exports = router;
