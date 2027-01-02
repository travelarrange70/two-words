const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

function loadEnvFiles() {
  const loadFile = (envPath, { skipKeys = [] } = {}) => {
    try {
      if (!fs.existsSync(envPath)) return;
      const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const idx = line.indexOf('=');
        if (idx <= 0) continue;
        const key = line.slice(0, idx).trim();
        const val = line.slice(idx + 1).trim();
        if (key && !skipKeys.includes(key) && !process.env[key]) {
          process.env[key] = val;
        }
      }
    } catch (_) {
      // Ignore unreadable optional .env file
    }
  };

  loadFile(path.join(__dirname, '..', '.env'));
  loadFile(path.join(__dirname, '..', '..', '.env'), { skipKeys: ['PORT'] });
}

function parseOriginSet(extraOriginsRaw) {
  const allowed = new Set([
    'http://localhost:3001',
    'https://localhost:3443',
    'http://localhost:5173',
    'https://localhost:5173',
    'http://localhost:8000',
    'https://localhost:8000',
    'http://127.0.0.1:3001',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:8000',
  ]);
  if (extraOriginsRaw) {
    for (const part of String(extraOriginsRaw).split(',')) {
      const origin = part.trim();
      if (origin) allowed.add(origin);
    }
  }
  return allowed;
}

function getConfig(overrides = {}) {
  loadEnvFiles();
  const port = Number(overrides.port ?? process.env.PORT ?? 3001);
  const portSsl = Number(overrides.portSsl ?? process.env.PORT_SSL ?? 3443);
  const instanceId =
    process.env.INSTANCE_ID ||
    `${os.hostname()}-${process.pid}-${crypto.randomBytes(2).toString('hex')}`;

  return {
    nodeEnv: process.env.NODE_ENV || 'development',
    isDev: (process.env.NODE_ENV || 'development') !== 'production',
    port: Number.isFinite(port) ? port : 3001,
    portSsl: Number.isFinite(portSsl) ? portSsl : 3443,
    enableHttps:
      overrides.enableHttps ??
      (process.env.ENABLE_HTTPS === 'true' && process.env.DISABLE_HTTPS !== '1'),
    instanceId,
    redisUrl: process.env.REDIS_URL || '',
    databaseUrl: process.env.DATABASE_URL || '',
    pyGrpcTarget: process.env.PY_GRPC_TARGET || '127.0.0.1:50051',
    pyHttpUrl: process.env.PY_HTTP_URL || 'http://127.0.0.1:8010',
    wsHeartbeatMs: Number(process.env.WS_HEARTBEAT_MS) || 30000,
    wsSnapshotTickMs: Number(process.env.WS_SNAPSHOT_TICK_MS) || 200,
    engageCooldownMs: Number(process.env.ENGAGE_COOLDOWN_MS) || 250,
    stripeSecretKey: process.env.STRIPE_SECRET_KEY || '',
    stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
    googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || '',
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    appUrl: process.env.APP_URL || '',
    allowedOrigins: parseOriginSet(process.env.PUBLIC_ORIGINS),
  };
}

module.exports = {
  loadEnvFiles,
  getConfig,
};
