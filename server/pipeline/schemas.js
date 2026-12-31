const { z } = require('zod');

const fleetMessageSchema = z.object({
  senderId: z.string().min(1).max(64).default('p3'),
  senderName: z.string().min(1).max(64).default('Captain Dread'),
  targetId: z.string().max(64).nullable().optional(),
  targetName: z.string().max(64).optional(),
  text: z.string().trim().min(1).max(200),
  type: z.enum(['parley', 'taunt', 'alliance', 'heist_alert']).default('parley'),
});

const fleetLootSchema = z.object({
  playerId: z.string().max(64).optional(),
  thiefId: z.string().max(64).optional(),
  victimName: z.string().max(64).optional(),
  itemId: z.string().max(64).optional(),
  valueDoubloons: z.union([z.number(), z.string()]).optional(),
});

const gpsCalibrateSchema = z.object({
  lat: z.any().optional(),
  lon: z.any().optional(),
  latitude: z.any().optional(),
  longitude: z.any().optional(),
  accuracy: z.any().optional(),
  heading: z.any().optional(),
  altitude: z.any().optional(),
  city: z.string().max(120).optional(),
  ambition: z.string().max(120).optional(),
  matchLat: z.any().optional(),
  matchLon: z.any().optional(),
  matchName: z.string().max(64).optional(),
  matchAvatar: z.string().max(16).optional(),
});

const ambitionSchema = z.object({
  entry: z.object({
    word1: z.string().default(''),
    word2: z.string().default(''),
    ambition: z.string().min(1),
    createdAt: z.string().optional(),
  }),
});

const mmoPacketSchema = z.object({
  type: z.enum(['state', 'ability', 'interact']),
  playerId: z.string().min(1).max(64),
  zoneId: z.string().min(1).max(64),
  timestamp: z.number().finite(),
  payload: z.record(z.string(), z.unknown()),
});

const stageSchemas = {
  'fleet.message': fleetMessageSchema,
  'fleet.loot': fleetLootSchema,
  'gps.calibrate': gpsCalibrateSchema,
  'world.ambition': ambitionSchema,
  'mmo.packet': mmoPacketSchema,
};

function validateStagePayload(stageType, rawPayload) {
  const schema = stageSchemas[stageType];
  if (!schema) return { ok: true, data: rawPayload };
  const parsed = schema.safeParse(rawPayload);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues.map((i) => `${i.path.join('.') || 'root'}: ${i.message}`).join('; '),
    };
  }
  return { ok: true, data: parsed.data };
}

module.exports = {
  validateStagePayload,
  fleetMessageSchema,
  fleetLootSchema,
  gpsCalibrateSchema,
  ambitionSchema,
  mmoPacketSchema,
};
