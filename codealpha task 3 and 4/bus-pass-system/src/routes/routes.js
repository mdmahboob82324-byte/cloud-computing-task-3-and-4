const router = require('express').Router();
const db = require('../db');
const wrap = require('../middleware/wrap');

// Public: list routes with current official prices
router.get('/', wrap(async (req, res) => {
  const { rows } = await db.query(`
    SELECT r.id, r.origin, r.destination,
           json_agg(json_build_object('passType', p.pass_type, 'priceMinor', p.price_minor)
                    ORDER BY p.price_minor) AS prices
    FROM bus_routes r
    JOIN pass_prices p ON p.route_id = r.id AND p.active
    GROUP BY r.id ORDER BY r.id`);
  res.json(rows);
}));

module.exports = router;
