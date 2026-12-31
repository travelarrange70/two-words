/**
 * server.js - Unified TwoWords Backend Entry Point (HTTP + HTTPS + Dual WS)
 * Delegates to server/unifiedServer.js while preserving HTTPS (:3443) for LAN AR.
 */
const { startUnifiedServer } = require('./unifiedServer');

process.on('uncaughtException', (err) => {
  console.warn('[Server Warning] Caught unhandled exception:', err.message);
});
process.on('unhandledRejection', (reason) => {
  console.warn('[Server Warning] Caught unhandled rejection:', reason);
});

startUnifiedServer({
  enableHttps: process.env.DISABLE_HTTPS !== '1',
}).catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});
