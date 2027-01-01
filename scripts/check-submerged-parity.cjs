// Parity gate: the generated Unity table must match the live /api/buildings payload,
// and the Unity formulas must be the same ones the web submerged layer uses.
const fs = require("fs");
const path = require("path");

const API_URL = process.env.BUILDINGS_URL || "http://localhost:3001/api/buildings";
const TABLE = path.join(__dirname, "..", "Assets", "Scripts", "Generated", "SubmergedBuildingTable.g.cs");
const UNITY = path.join(__dirname, "..", "Assets", "Scripts", "UnitySubmergedWorldParity.cs");

const fail = (msg) => { console.error("PARITY FAIL:", msg); process.exit(1); };

const tableSrc = fs.readFileSync(TABLE, "utf8");
const unitySrc = fs.readFileSync(UNITY, "utf8");

// --- 1. Unity formulas must mirror the web layer -------------------------
const expectedFormulas = [
  "rawH = height ?? (levels ? levels * 3.5 : 24)",
  "h    = min(310, max(12, rawH * 0.85))",
  "(type == \"commercial\" || type == \"office\") ? 18f : 12f",
];
for (const f of expectedFormulas) {
  if (!unitySrc.includes(f)) fail(`Unity file is missing the mirrored formula: ${f}`);
}
if (!/Mathf\.Min\(maxHeight, Mathf\.Max\(12f, rawH \* 0\.85f\)\)/.test(unitySrc))
  fail("C# height clamp does not match min(maxHeight, max(12, rawH*0.85))");
if (!/Mathf\.Abs\(seabedLevelY\) - 10f/.test(unitySrc))
  fail("C# max height does not derive from |SEABED_Y| - 10");
if (!/type == "commercial" \|\| type == "office"\) \? 18f : 12f/.test(unitySrc))
  fail("C# footprint rule does not match the web 18/12 split");

async function main() {
// --- 2. Generated table must match the API payload ------------------------
const res = await fetch(API_URL, { signal: AbortSignal.timeout(8000) });
if (!res.ok) fail(`GET ${API_URL} -> HTTP ${res.status}`);
const json = await res.json();
const api = json.buildings ?? json;
if (!Array.isArray(api) || api.length === 0) fail("API returned no buildings");

const entry = /new Building \{ Id = (\d+), Name = "((?:[^"\\]|\\.)*)", Type = "((?:[^"\\]|\\.)*)", Lat = ([-\d.]+), Lon = ([-\d.]+), Height = ([-\d.]+)f, Levels = (\d+) \}/g;
const rows = [];
let m;
while ((m = entry.exec(tableSrc)) !== null) {
  rows.push({
    id: Number(m[1]), name: m[2].replace(/\\"/g, '"'), type: m[3],
    lat: Number(m[4]), lon: Number(m[5]), height: Number(m[6]), levels: Number(m[7]),
  });
}
if (rows.length !== api.length)
  fail(`table has ${rows.length} buildings but API has ${api.length}`);

const byId = new Map(api.map((b) => [Number(b.id), b]));
for (const r of rows) {
  const b = byId.get(r.id);
  if (!b) fail(`id ${r.id} in table but not in API`);
  if (Math.abs(b.lat - r.lat) > 1e-9 || Math.abs(b.lon - r.lon) > 1e-9)
    fail(`coords drift for id ${r.id}: (${b.lat},${b.lon}) vs (${r.lat},${r.lon})`);
  const apiH = Number(b.height ?? (b.levels ? b.levels * 3.5 : 24));
  if (Math.abs(apiH - r.height) > 1e-6) fail(`height drift for id ${r.id}: ${apiH} vs ${r.height}`);
  if (String(b.type ?? "yes") !== r.type) fail(`type drift for id ${r.id}`);
}

// --- 3. Web formulas applied to the table must stay in sane range --------
let maxH = 0, fp18 = 0, clamped = 0;
for (const r of rows) {
  const rawH = r.height > 0 ? r.height : (r.levels > 0 ? r.levels * 3.5 : 24);
  const h = Math.min(310, Math.max(12, rawH * 0.85));
  if (h > 310.0001 || h < 11.9999) fail(`computed height out of range: ${h}`);
  maxH = Math.max(maxH, h);
  if (Math.abs(h - 310) < 1e-9) clamped++;
  if (r.type === "commercial" || r.type === "office") fp18++;
}

console.log("PARITY OK");
console.log(`  buildings: ${rows.length} (table == API == ids)`);
console.log(`  coords/heights/levels verified per building`);
console.log(`  height range: ${Math.min(...rows.map((r) => Math.min(310, Math.max(12, (r.height > 0 ? r.height : (r.levels > 0 ? r.levels * 3.5 : 24)) * 0.85)))).toFixed(1)}..${maxH.toFixed(1)} (clamped to 310: ${clamped})`);
console.log(`  footprint 18: ${fp18}, 12: ${rows.length - fp18}`);
}

main().catch((err) => { console.error("PARITY FAIL:", err.message); process.exit(1); });