/**
 * pirateServer.js - Unified TwoWords Backend Entry Point (HTTP + WS Fleet/Main)
 * Delegates to server/unifiedServer.js so all routes, WebSockets, gRPC,
 * message broker, and persistence layers run in a single coherent server.
 */
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { startUnifiedServer } = require('./unifiedServer');

startUnifiedServer({
  enableHttps: process.env.ENABLE_HTTPS === 'true',
}).catch((err) => {
  console.error('[pirateServer] Fatal startup error:', err);
  process.exit(1);
});
