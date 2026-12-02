require('dotenv').config();

for (const key of ['DATABASE_URL', 'JWT_SECRET', 'QR_SECRET']) {
  if (!process.env[key]) throw new Error(`Missing required env variable: ${key}`);
}

module.exports = {
  port: Number(process.env.PORT) || 3000,
  databaseUrl: process.env.DATABASE_URL,
  dbSsl: process.env.DB_SSL === 'true',
  jwtSecret: process.env.JWT_SECRET,
  qrSecret: process.env.QR_SECRET,
  qrTtlSeconds: Number(process.env.QR_TTL_SECONDS) || 60,
};
