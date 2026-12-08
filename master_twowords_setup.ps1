# ==========================================
# twoWords Master Automation Script
# ==========================================

$ProjectDir = "c:\Users\x\Desktop\TwoWords"

Write-Host "[twoWords] Navigating to project directory: $ProjectDir" -ForegroundColor Cyan
Set-Location $ProjectDir

# 1. Ensure package.json exists and install WebSocket dependency
if (-not (Test-Path "package.json")) {
    Write-Host "[twoWords] Initializing npm package..." -ForegroundColor Yellow
    npm init -y | Out-Null
}

Write-Host "[twoWords] Installing 'ws' module for spatial WebSocket server..." -ForegroundColor Cyan
npm install ws

# 2. Write the Node.js Spatial Engine Server script
$ServerScriptPath = "$ProjectDir\twoWords_PlatformIntegration.js"
Write-Host "[twoWords] Creating spatial engine server script at: $ServerScriptPath" -ForegroundColor Cyan

$ServerScriptContent = @"
/**
 * twoWords_PlatformIntegration.js
 * Automated Backend Spatial Engine for GPS Streaming & Third-Party App Nodes
 */

const WebSocket = require('ws');
const wss = new WebSocket.Server({ port: 8080 });

const worldNodes = [
  {
    id: 'dungeon_oakland_01',
    name: 'Fruitvale Transit Shrine',
    type: 'dungeon',
    lat: 37.7749,
    lon: -122.2244,
    triggerRadiusMeters: 30,
    arAssetId: 'prefab_shrine_gate'
  },
  {
    id: 'app_node_coffee_01',
    name: 'Local Roast Quest Widget',
    type: 'third_party_app',
    developerId: 'dev_partner_99',
    lat: 37.7752,
    lon: -122.2250,
    triggerRadiusMeters: 15,
    miniAppPayload: {
      clientScriptUrl: 'https://cdn.twowords.io/apps/roast_quest.js',
      action: 'INIT_LOCAL_UI'
    }
  }
];

function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371e3;
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

wss.on('connection', (ws) => {
  console.log('[twoWords Engine] Client Connected Successfully');

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      if (data.type === 'GPS_LOCATION_UPDATE') {
        const { playerLat, playerLon, playerId } = data;
        const activeNodesNearby = [];

        worldNodes.forEach((node) => {
          const dist = calculateDistance(playerLat, playerLon, node.lat, node.lon);
          if (dist <= node.triggerRadiusMeters) {
            activeNodesNearby.push({ ...node, distance: Math.round(dist) });
          }
        });

        ws.send(JSON.stringify({
          event: 'SPATIAL_ENVIRONMENT_UPDATE',
          timestamp: Date.now(),
          playerId: playerId,
          nearbyNodes: activeNodesNearby
        }));
      }
    } catch (err) {
      console.error('[twoWords Engine] Parse error:', err);
    }
  });
});

console.log('[twoWords Engine] Spatial WebSocket Server active on port 8080');
"@

Set-Content -Path $ServerScriptPath -Value $ServerScriptContent

# 3. Launch both the Node.js backend server and the Vite Frontend concurrently
Write-Host "[twoWords] Launching Spatial WebSocket Server..." -ForegroundColor Green
Start-Process node -ArgumentList "twoWords_PlatformIntegration.js"

Write-Host "[twoWords] Launching Vite Frontend App..." -ForegroundColor Green
npm run dev