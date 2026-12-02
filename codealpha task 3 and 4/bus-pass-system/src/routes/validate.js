const router = require('express').Router();
const { z } = require('zod');
const db = require('../db');
const config = require('../config');
const { requireAuth, requireRole } = require('../middleware/auth');
const wrap = require('../middleware/wrap');
const qr = require('../utils/qr');

// Conductor scans the passenger's QR token.
router.post('/', requireAuth, requireRole('conductor'), wrap(async (req, res) => {
  const { token } = z.object({ token: z.string().max(500) }).parse(req.body);

  const data = qr.verify(token, config.qrSecret);
  if (!data) return res.status(400).json({ valid: false, reason: 'INVALID_SIGNATURE' });
  if (data.exp < Math.floor(Date.now() / 1000)) return res.status(400).json({ valid: false, reason: 'QR_EXPIRED' });

  const { rows } = await db.query(
    `SELECT p.*, r.origin, r.destination FROM passes p JOIN bus_routes r ON r.id = p.route_id WHERE p.id = $1`,
    [data.pid]
  );
  const p = rows[0];
  if (!p) return res.status(404).json({ valid: false, reason: 'PASS_NOT_FOUND' });

  const now = new Date();
  if (p.status !== 'ACTIVE' || now < p.valid_from || now > p.valid_to) {
    return res.status(409).json({ valid: false, reason: 'PASS_NOT_VALID' });
  }

  try {
    await db.query('INSERT INTO pass_scans (pass_id, nonce, scanned_by) VALUES ($1, $2, $3)', [p.id, data.n, req.user.id]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ valid: false, reason: 'QR_ALREADY_USED' });
    throw err;
  }
  res.json({ valid: true, pass: { id: p.id, type: p.pass_type, route: `${p.origin} → ${p.destination}`, validTo: p.valid_to } });
}));

module.exports = router;
