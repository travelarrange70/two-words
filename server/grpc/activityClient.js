const path = require('path');
const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const algorithmicEngine = require('../services/algorithmicEngine');

const PROTO_PATH = path.join(__dirname, '..', '..', 'proto', 'twowords_pipeline.proto');

class ActivityPipelineClient {
  constructor(options = {}) {
    this.grpcTarget = options.pyGrpcTarget || '127.0.0.1:50051';
    this.httpUrl = options.pyHttpUrl || 'http://127.0.0.1:8010';
    this.presenceCache = options.presenceCache || null;
    this.client = null;
    this.lastTransport = 'algorithmic-local';
  }

  _ensureGrpcClient() {
    if (this.client) return this.client;
    try {
      const packageDef = protoLoader.loadSync(PROTO_PATH, {
        keepCase: true,
        longs: String,
        enums: String,
        defaults: true,
        oneofs: true,
      });
      const proto = grpc.loadPackageDefinition(packageDef);
      const ServiceCtor = proto.twowords.pipeline.v1.TwoWordsPipelineService;
      this.client = new ServiceCtor(this.grpcTarget, grpc.credentials.createInsecure());
    } catch (err) {
      console.warn('[ActivityClient] Failed to load gRPC proto:', err.message);
      this.client = null;
    }
    return this.client;
  }

  _grpcGenerateLocal(wordA, wordB, lat, lng, radiusM) {
    return new Promise((resolve, reject) => {
      const client = this._ensureGrpcClient();
      if (!client) return reject(new Error('gRPC client unavailable'));
      const timeoutMs = Number(process.env.PY_GRPC_TIMEOUT_MS) || 15000;
      const deadline = new Date(Date.now() + timeoutMs);
      client.GenerateLocalActivities(
        { word_a: wordA, word_b: wordB, lat, lng, radius_m: radiusM },
        { deadline },
        (err, response) => {
          if (err) return reject(err);
          resolve(response);
        }
      );
    });
  }

  async _httpGenerateLocal(wordA, wordB, lat, lng, radiusM) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    try {
      const res = await fetch(`${this.httpUrl.replace(/\/$/, '')}/api/geo-activities`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word_a: wordA, word_b: wordB, lat, lng, radius_m: radiusM }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`FastAPI HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async getLocalActivities({ wordA, wordB, lat, lng, radiusM = 1500 }) {
    const wA = String(wordA || 'crimson').trim().toLowerCase() || 'crimson';
    const wB = String(wordB || 'tide').trim().toLowerCase() || 'tide';
    const cacheKey = `activities:${wA}:${wB}:${lat.toFixed(3)}:${lng.toFixed(3)}:${Math.round(radiusM)}`;

    if (this.presenceCache) {
      const cached = await this.presenceCache.getCachedJson(cacheKey);
      if (cached) return { ...cached, cached: true };
    }

    // 1. Primary: gRPC to Python TwoWordsPipelineService (SpatialPoiDB + ConceptNet + Embeddings)
    try {
      const grpcResp = await this._grpcGenerateLocal(wA, wB, lat, lng, radiusM);
      if (Array.isArray(grpcResp?.activities) && grpcResp.activities.length > 0) {
        this.lastTransport = 'grpc';
        const formatted = {
          success: true,
          source: `grpc:${grpcResp.source || 'python_pipeline'}`,
          word_a: wA,
          word_b: wB,
          activities: grpcResp.activities.map((a, idx) => ({
            id: a.activity_id || `quest-${wA}-${wB}-${idx + 1}`,
            title: a.title,
            activity: a.title,
            venue: a.poi_name || 'Nearby Anchor',
            poi_name: a.poi_name || 'Nearby Anchor',
            category: a.poi_category || 'exploration',
            lat: a.lat,
            lon: a.lng,
            lng: a.lng,
            distance_m: Math.round(a.distance_m || 120),
            score: Number((a.score || 0.85).toFixed(3)),
            reward_doubloons: 25,
            next_mutations: a.next_mutations || [],
          })),
          matches: [],
        };
        await this.presenceCache?.setCachedJson(cacheKey, formatted, 120);
        return formatted;
      }
    } catch (_) {
      // Fall through to HTTP FastAPI or local algorithmic engine
    }

    // 2. Secondary: FastAPI HTTP bridge
    try {
      const pyJson = await this._httpGenerateLocal(wA, wB, lat, lng, radiusM);
      if (Array.isArray(pyJson?.activities) && pyJson.activities.length > 0) {
        this.lastTransport = 'fastapi-http';
        const formatted = {
          success: true,
          source: 'fastapi:geo-activities',
          word_a: wA,
          word_b: wB,
          activities: pyJson.activities.map((a, idx) => ({
            id: `quest-${wA}-${wB}-${idx + 1}`,
            title: a.activity,
            activity: a.activity,
            venue: a.poi_name || 'Nearby Anchor',
            poi_name: a.poi_name || 'Nearby Anchor',
            category: a.poi_category || 'exploration',
            lat: a.lat,
            lon: a.lng,
            lng: a.lng,
            distance_m: Math.round(a.distance_m || 120),
            score: Number((a.total_score || 0.85).toFixed(3)),
            reward_doubloons: 25,
          })),
          matches: [],
        };
        await this.presenceCache?.setCachedJson(cacheKey, formatted, 120);
        return formatted;
      }
    } catch (_) {
      // Fall through to Node algorithmicEngine
    }

    // 3. Deterministic Algorithmic Engine fallback (real TF-IDF/Bayesian/Box-Muller spatial world)
    this.lastTransport = 'algorithmic-local';
    const generated = algorithmicEngine.generateAlgorithmicWorld({
      word1: wA,
      word2: wB,
      densityMultiplier: 1.0,
      lat,
      lon: lng,
    });
    const worldNodes = generated?.world?.nodes || [];
    const themeName = generated?.world?.theme?.name || `${wA} ${wB}`;
    const wordAnalysis = generated?.algorithm?.wordAnalysis || {};
    const activities = worldNodes.slice(0, 6).map((node, idx) => {
      const distM = Math.round(algorithmicEngine.haversineM(lat, lng, node.lat, node.lon));
      return {
        id: node.id || `quest-${wA}-${wB}-${idx + 1}`,
        title: node.name,
        activity: `${node.name} (${themeName})`,
        venue: node.zoneLabel || (node.type ? `${node.type.toUpperCase()} Sector` : 'Harbor Sector'),
        description: `Algorithmic ${themeName} expedition (${Math.round((wordAnalysis.cosineSimilarity ?? 0.7) * 100)}% resonance).`,
        category: node.type || 'exploration',
        lat: node.lat,
        lon: node.lon,
        lng: node.lon,
        distance_m: distM,
        score: Number(Math.max(0.55, Math.min(0.99, (node.xpValue || 75) / 100)).toFixed(3)),
        reward_doubloons: 25,
      };
    });

    const result = {
      success: true,
      source: 'algorithmic-engine',
      word_a: wA,
      word_b: wB,
      analysis: wordAnalysis,
      activities,
      matches: [],
    };
    await this.presenceCache?.setCachedJson(cacheKey, result, 60);
    return result;
  }

  close() {
    if (this.client) {
      this.client.close();
      this.client = null;
    }
  }
}

module.exports = {
  ActivityPipelineClient,
};
