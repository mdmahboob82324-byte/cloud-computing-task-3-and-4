const app = require('./app');
const config = require('./config');
const db = require('./db');

const server = app.listen(config.port, () => console.log(`Bus pass API listening on :${config.port}`));

// Graceful shutdown: lets autoscaling remove servers without dropping requests
function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  server.close(async () => {
    await db.pool.end();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
