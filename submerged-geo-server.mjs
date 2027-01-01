import http from "node:http";
import crypto from "node:crypto";

const OVERPASS_URL = process.env.OVERPASS_URL || "https://overpass-api.de/api/interpreter";
const CACHE_TTL_MS = Number(process.env.GEO_CACHE_TTL_MS || 10 * 60 * 1000);
const MIN_RADIUS_M = 100;
const MAX_RADIUS_M = 2500;
const FETCH_TIMEOUT_MS = Number(process.env.OVERPASS_TIMEOUT_MS || 25000);

const spatialCache = new Map();

export function clampRadius(radius) {
  const n = Number(radius);
  if (!Number.isFinite(n)) return 500;
  return Math.min(MAX_RADIUS_M, Math.max(MIN_RADIUS_M, Math.round(n)));
}

export function buildSpatialCacheKey(lat, lon, radiusM, mode = "both") {
  const stepDeg = radiusM >= 1500 ? 0.005 : radiusM >= 600 ? 0.002 : 0.001;
  const qLat = (Math.round(lat / stepDeg) * stepDeg).toFixed(4);
  const qLon = (Math.round(lon / stepDeg) * stepDeg).toFixed(4);
  const raw = `v1|${mode}|r=${radiusM}|lat=${qLat}|lon=${qLon}`;
  return crypto.createHash("sha256").update(raw).digest("hex").slice(0, 24);
}

export function buildOverpassQuery(lat, lon, radiusM) {
  const activeHighways =
    "motorway|trunk|primary|secondary|tertiary|residential|unclassified|service|living_street";
  return [
    "[out:json][timeout:25];",
    "(",
    `  way["building"](around:${radiusM},${lat},${lon});`,
    `  relation["building"](around:${radiusM},${lat},${lon});`,
    `  way["highway"~"^(${activeHighways})$"]["highway"!~"^(construction|proposed|abandoned|disused|razed)$"]["construction"!~".*"](around:${radiusM},${lat},${lon});`,
    ");",
    "out body geom;",
  ].join("\n");
}

function toLocalEnu(lat, lon, originLat, originLon) {
  const metersPerLat = 111320;
  const metersPerLon = 111320 * Math.cos((originLat * Math.PI) / 180);
  return {
    x: (lon - originLon) * metersPerLon,
    z: (lat - originLat) * metersPerLat,
  };
}

export async function fetchSubmergedGeo({ lat, lon, radius, mode = "both", baseDepthM = 45 }) {
  const radiusM = clampRadius(radius);
  const cacheKey = buildSpatialCacheKey(lat, lon, radiusM, mode);
  const now = Date.now();
  const cached = spatialCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return { ...cached.payload, cacheKey, cacheHit: true };
  }

  const query = buildOverpassQuery(lat, lon, radiusM);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  let json;
  try {
    const res = await fetch(OVERPASS_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
        "User-Agent": "TwoWords-SubmergedGeo/1.0 (Node18+)",
      },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Overpass request failed: ${res.status} ${res.statusText}`);
    }
    json = await res.json();
  } finally {
    clearTimeout(timer);
  }

  const buildings = [];
  const streets = [];

  for (const el of json.elements || []) {
    const tags = el.tags || {};
    if (tags.highway && /^(construction|proposed|abandoned|disused|razed)$/i.test(tags.highway)) {
      continue;
    }
    const coords = Array.isArray(el.geometry)
      ? el.geometry.map((pt) => ({
          ...toLocalEnu(pt.lat, pt.lon, lat, lon),
          lat: pt.lat,
          lon: pt.lon,
        }))
      : [];
    if (coords.length === 0) continue;

    if (tags.building) {
      const levels = Number(tags["building:levels"]) || 2;
      const heightM = Math.max(6, levels * 3.2);
      buildings.push({
        id: `${el.type}/${el.id}`,
        name: tags.name || null,
        heightM,
        surfaceY: 0,
        seabedY: -baseDepthM,
        footprint: coords,
      });
    } else if (tags.highway) {
      streets.push({
        id: `${el.type}/${el.id}`,
        highway: tags.highway,
        name: tags.name || null,
        surfaceY: -0.25,
        seabedY: -baseDepthM + 0.15,
        points: coords,
      });
    }
  }

  const payload = {
    origin: { lat, lon },
    radiusM,
    mode,
    parity: {
      waterLevelY: 0,
      seabedY: -baseDepthM,
      manifestsOnBothPlanes: mode === "both" || mode === "submerged",
    },
    counts: { buildings: buildings.length, streets: streets.length },
    buildings,
    streets,
  };

  spatialCache.set(cacheKey, { expiresAt: now + CACHE_TTL_MS, payload });
  return { ...payload, cacheKey, cacheHit: false };
}

function parseCliQuery(argv) {
  const idx = argv.indexOf("--query");
  if (idx === -1 || !argv[idx + 1]) return null;
  const [latStr, lonStr, radStr] = argv[idx + 1].split(",");
  return {
    lat: Number(latStr),
    lon: Number(lonStr),
    radius: Number(radStr || 400),
  };
}

async function main() {
  const cli = parseCliQuery(process.argv.slice(2));
  if (cli) {
    const data = await fetchSubmergedGeo(cli);
    console.log(
      JSON.stringify(
        {
          cacheKey: data.cacheKey,
          cacheHit: data.cacheHit,
          counts: data.counts,
          parity: data.parity,
        },
        null,
        2
      )
    );
    return;
  }

  const port = Number(process.env.PORT || 3030);
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || "/", `http://localhost:${port}`);
    if (url.pathname !== "/api/submerged/geo") {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Not found" }));
      return;
    }

    const lat = Number(url.searchParams.get("lat"));
    const lon = Number(url.searchParams.get("lon"));
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "lat and lon are required" }));
      return;
    }

    const depth = Number(url.searchParams.get("depth"));
    try {
      const data = await fetchSubmergedGeo({
        lat,
        lon,
        radius: url.searchParams.get("radius") || 500,
        mode: url.searchParams.get("mode") || "both",
        baseDepthM: Number.isFinite(depth) ? depth : 45,
      });
      res.writeHead(200, {
        "Content-Type": "application/json",
        "X-Spatial-Cache-Key": data.cacheKey,
        "X-Spatial-Cache-Hit": String(data.cacheHit),
      });
      res.end(JSON.stringify(data));
    } catch (err) {
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }));
    }
  });

  server.listen(port, () => {
    console.log(`Submerged geo route listening on :${port}`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
