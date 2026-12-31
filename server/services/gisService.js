/**
 * gisService.js - Spatial & Building Footprint Service
 */
const fs = require('fs');
const path = require('path');

let cachedRaw = null;

function loadBuildingFootprints() {
  if (cachedRaw) return cachedRaw;
  const jsonPath = path.join(__dirname, '..', 'oakland_buildings.json');
  try {
    if (fs.existsSync(jsonPath)) {
      cachedRaw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      const count = Array.isArray(cachedRaw)
        ? cachedRaw.length
        : (cachedRaw.features ? cachedRaw.features.length : 0);
      console.log('[GIS] Loaded ' + count + ' cached building footprints');
      return cachedRaw;
    }
  } catch (err) {
    console.error('[GIS] Error reading oakland_buildings.json:', err.message);
  }
  return [];
}

function getCachedOaklandBuildings() {
  const data = loadBuildingFootprints();
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.features)) {
    return data.features
      .map((f, idx) => {
        const coords = f?.geometry?.coordinates;
        if (!Array.isArray(coords) || coords.length < 2) return null;
        return {
          id: f.id || idx + 1,
          name: f.properties?.name || `Building #${idx + 1}`,
          type: f.properties?.building || 'yes',
          lat: Number(coords[1]),
          lon: Number(coords[0]),
          height: Number(f.properties?.height) || 14,
          levels: Number(f.properties?.levels) || 4,
        };
      })
      .filter(Boolean);
  }
  return [];
}

module.exports = {
  loadBuildingFootprints,
  getCachedOaklandBuildings,
};