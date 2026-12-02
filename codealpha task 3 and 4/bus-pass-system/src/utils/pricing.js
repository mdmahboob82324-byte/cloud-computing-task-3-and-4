// Prices live ONLY in the database (pass_prices table). The client never sends a price.
const PASS_TYPES = { DAILY: 1, WEEKLY: 7, MONTHLY: 30 }; // validity in days

function validityWindow(passType, start = new Date()) {
  const days = PASS_TYPES[passType];
  if (!days) throw new Error(`Unknown pass type: ${passType}`);
  return { from: start, to: new Date(start.getTime() + days * 24 * 60 * 60 * 1000) };
}

async function audit(client, userId, passId, action, details = {}) {
  await client.query(
    'INSERT INTO audit_log (user_id, pass_id, action, details) VALUES ($1, $2, $3, $4)',
    [userId, passId, action, JSON.stringify(details)]
  );
}

module.exports = { PASS_TYPES, validityWindow, audit };
