const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const db = require('../db');
const config = require('../config');
const wrap = require('../middleware/wrap');

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email().max(120),
  password: z.string().min(8).max(100),
});
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });

const makeToken = (u) => jwt.sign({ id: u.id, role: u.role }, config.jwtSecret, { expiresIn: '2h' });

router.post('/register', wrap(async (req, res) => {
  const body = registerSchema.parse(req.body);
  const hash = await bcrypt.hash(body.password, 12);
  try {
    const { rows } = await db.query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, lower($2), $3) RETURNING id, name, email, role',
      [body.name, body.email, hash]
    );
    res.status(201).json({ user: rows[0], token: makeToken(rows[0]) });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Email already registered' });
    throw err;
  }
}));

router.post('/login', wrap(async (req, res) => {
  const body = loginSchema.parse(req.body);
  const { rows } = await db.query('SELECT * FROM users WHERE email = lower($1)', [body.email]);
  const user = rows[0];
  const ok = user && (await bcrypt.compare(body.password, user.password_hash));
  if (!ok) return res.status(401).json({ error: 'Invalid email or password' });
  res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role }, token: makeToken(user) });
}));

module.exports = router;
