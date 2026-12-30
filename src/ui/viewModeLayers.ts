import { escapeHtml } from './htmlUtils';

export type ExtendedViewMode = 'chase' | 'map' | 'fps' | '2dmap' | 'streetview' | 'camera';

export interface MapPinMarker {
  id: string;
  name: string;
  lat: number;
  lng: number;
  kind: 'island' | 'store' | 'token';
}

export interface ViewModeLayersController {
  setMode: (mode: ExtendedViewMode, lat: number, lng: number, headingRad: number) => void;
  updatePosition: (lat: number, lng: number, headingRad: number) => void;
  updateMarkers?: (markers: MapPinMarker[]) => void;
  destroy: () => void;
}

function latLngToTile(lat: number, lng: number, zoom: number): { x: number; y: number; fracX: number; fracY: number } {
  const n = 2 ** zoom;
  const xFloat = ((lng + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const yFloat = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  const x = Math.floor(xFloat);
  const y = Math.floor(yFloat);
  return { x, y, fracX: xFloat - x, fracY: yFloat - y };
}

/**
 * Manages background/overlay layers for Camera AR (getUserMedia), 2D Slippy Map, and Street View AR.
 */
export function mountViewModeLayers(container: HTMLElement): ViewModeLayersController {
  const root = document.createElement('div');
  root.id = 'tw-viewmode-layers';
  root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:0;overflow:hidden;';

  // 1. Camera AR Video Layer
  const videoEl = document.createElement('video');
  videoEl.id = 'tw-camera-ar-video';
  videoEl.autoplay = true;
  videoEl.muted = true;
  videoEl.playsInline = true;
  videoEl.style.cssText = 'display:none;position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#020617;';

  const cameraBanner = document.createElement('div');
  cameraBanner.id = 'tw-camera-ar-banner';
  cameraBanner.style.cssText =
    'display:none;position:absolute;top:76px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,0.88);border:1px solid #38bdf8;color:#e2e8f0;padding:8px 14px;border-radius:999px;font:600 12px system-ui,sans-serif;z-index:5;pointer-events:auto;';

  // 2. 2D Slippy Map Layer (Carto Dark Matter / OSM tiles + live player marker)
  const map2dEl = document.createElement('div');
  map2dEl.id = 'tw-2d-map-layer';
  map2dEl.style.cssText =
    'display:none;position:absolute;inset:0;background:#0b1320;pointer-events:auto;z-index:2;overflow:hidden;';

  const mapTilesEl = document.createElement('div');
  mapTilesEl.style.cssText = 'position:absolute;left:50%;top:50%;width:768px;height:768px;transform:translate(-50%,-50%);';

  const mapPinsEl = document.createElement('div');
  mapPinsEl.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:3;';

  const mapMarkerEl = document.createElement('div');
  mapMarkerEl.style.cssText =
    'position:absolute;left:50%;top:50%;width:22px;height:22px;transform:translate(-50%,-50%);border-radius:50%;background:#38bdf8;border:3px solid #fff;box-shadow:0 0 14px #38bdf8;pointer-events:none;z-index:3;';
  const mapHeadingEl = document.createElement('div');
  mapHeadingEl.style.cssText =
    'position:absolute;left:50%;top:-10px;width:0;height:0;transform:translateX(-50%);border-left:6px solid transparent;border-right:6px solid transparent;border-bottom:10px solid #fde047;';
  mapMarkerEl.appendChild(mapHeadingEl);

  const mapControlsEl = document.createElement('div');
  mapControlsEl.style.cssText =
    'position:absolute;right:18px;bottom:64px;display:flex;flex-direction:column;gap:6px;z-index:4;';
  mapControlsEl.innerHTML = `
    <button type="button" data-recenter="1" title="Lock to GPS position" style="width:34px;height:34px;border-radius:8px;border:1px solid #38bdf8;background:rgba(15,23,42,0.9);color:#38bdf8;font-weight:800;cursor:pointer;">◎</button>
    <button type="button" data-zoom="1" style="width:34px;height:34px;border-radius:8px;border:1px solid #38bdf8;background:rgba(15,23,42,0.9);color:#f8fafc;font-weight:800;cursor:pointer;">+</button>
    <button type="button" data-zoom="-1" style="width:34px;height:34px;border-radius:8px;border:1px solid #38bdf8;background:rgba(15,23,42,0.9);color:#f8fafc;font-weight:800;cursor:pointer;">−</button>
  `;
  const mapCoordsBadge = document.createElement('div');
  mapCoordsBadge.style.cssText =
    'position:absolute;left:50%;top:74px;transform:translateX(-50%);background:rgba(15,23,42,0.88);border:1px solid rgba(56,189,248,0.45);color:#bae6fd;padding:5px 12px;border-radius:999px;font:700 12px system-ui,sans-serif;z-index:4;';

  map2dEl.append(mapTilesEl, mapPinsEl, mapMarkerEl, mapControlsEl, mapCoordsBadge);

  // 3. Street View Layer
  const streetEl = document.createElement('div');
  streetEl.id = 'tw-streetview-layer';
  streetEl.style.cssText =
    'display:none;position:absolute;inset:0;background:#07131f;pointer-events:auto;z-index:2;';
  const streetFrame = document.createElement('iframe');
  streetFrame.id = 'tw-streetview-iframe';
  streetFrame.title = 'Street View AR';
  streetFrame.style.cssText = 'width:100%;height:100%;border:0;';
  streetFrame.setAttribute('loading', 'lazy');
  streetFrame.setAttribute('referrerpolicy', 'no-referrer-when-downgrade');

  const streetOverlayBar = document.createElement('div');
  streetOverlayBar.style.cssText =
    'position:absolute;top:74px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:10px;background:rgba(15,23,42,0.9);border:1px solid rgba(56,189,248,0.5);color:#f8fafc;padding:6px 14px;border-radius:999px;font:700 12px system-ui,sans-serif;z-index:4;';
  const streetCoordsSpan = document.createElement('span');
  const streetExternalLink = document.createElement('a');
  streetExternalLink.target = '_blank';
  streetExternalLink.rel = 'noopener noreferrer';
  streetExternalLink.textContent = 'Open Street View ↗';
  streetExternalLink.style.cssText = 'color:#38bdf8;text-decoration:none;font-weight:800;';
  streetOverlayBar.append(streetCoordsSpan, streetExternalLink);
  streetEl.append(streetFrame, streetOverlayBar);

  root.append(videoEl, cameraBanner, map2dEl, streetEl);
  container.appendChild(root);

  let activeMode: ExtendedViewMode = 'chase';
  let activeStream: MediaStream | null = null;
  let zoom = 16;
  let lastLat = 37.804456;
  let lastLng = -122.271356;
  let lastHeadingRad = 0;
  let lastTileKey = '';
  let lastStreetKey = '';
  let latestMarkers: MapPinMarker[] = [];

  mapControlsEl.querySelectorAll<HTMLButtonElement>('[data-zoom]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const delta = Number(btn.dataset.zoom || 0);
      zoom = Math.max(12, Math.min(18, zoom + delta));
      lastTileKey = '';
      render2dMap(lastLat, lastLng, lastHeadingRad);
    });
  });

  const recenterBtn = mapControlsEl.querySelector<HTMLButtonElement>('[data-recenter]');
  if (recenterBtn) {
    recenterBtn.addEventListener('click', () => {
      if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            lastLat = pos.coords.latitude;
            lastLng = pos.coords.longitude;
            lastTileKey = '';
            render2dMap(lastLat, lastLng, lastHeadingRad);
            render2dPins(lastLat, lastLng);
          },
          () => {
            lastTileKey = '';
            render2dMap(lastLat, lastLng, lastHeadingRad);
          },
          { enableHighAccuracy: true, timeout: 8000 }
        );
      } else {
        lastTileKey = '';
        render2dMap(lastLat, lastLng, lastHeadingRad);
      }
    });
  }

  function stopCamera(): void {
    if (activeStream) {
      activeStream.getTracks().forEach((t) => t.stop());
      activeStream = null;
    }
    videoEl.srcObject = null;
  }

  async function startCamera(): Promise<void> {
    if (activeStream) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      cameraBanner.textContent = '📷 Camera AR unavailable in this browser context (HTTPS/device required)';
      cameraBanner.style.display = 'block';
      return;
    }
    try {
      activeStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      videoEl.srcObject = activeStream;
      await videoEl.play().catch(() => undefined);
      cameraBanner.style.display = 'none';
    } catch {
      cameraBanner.textContent = '📷 Camera permission denied or no webcam found — 3D AR overlay active';
      cameraBanner.style.display = 'block';
    }
  }

  function render2dMap(lat: number, lng: number, headingRad: number): void {
    const deg = Math.round(((headingRad * 180) / Math.PI) % 360);
    mapHeadingEl.style.transform = `translateX(-50%) rotate(${deg}deg)`;
    mapCoordsBadge.textContent = `🗺️ 2D Map (z${zoom}) · ${lat.toFixed(5)}, ${lng.toFixed(5)}`;

    const { x, y, fracX, fracY } = latLngToTile(lat, lng, zoom);
    const offsetX = Math.round((0.5 - fracX) * 256);
    const offsetY = Math.round((0.5 - fracY) * 256);
    mapTilesEl.style.transform = `translate(calc(-50% + ${offsetX}px), calc(-50% + ${offsetY}px))`;

    const tileKey = `${zoom}:${x}:${y}`;
    if (tileKey === lastTileKey) return;
    lastTileKey = tileKey;

    const tiles: string[] = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tx = x + dx;
        const ty = y + dy;
        const url = `https://basemaps.cartocdn.com/dark_all/${zoom}/${tx}/${ty}.png`;
        tiles.push(
          `<img src="${url}" alt="" width="256" height="256" style="position:absolute;left:${(dx + 1) * 256}px;top:${(dy + 1) * 256}px;width:256px;height:256px;user-select:none;pointer-events:none;" />`
        );
      }
    }
    mapTilesEl.innerHTML = tiles.join('');
    render2dPins(lat, lng);
  }

  function render2dPins(lat: number, lng: number): void {
    const n = 2 ** zoom;
    const latRadCenter = (lat * Math.PI) / 180;
    const centerPxX = ((lng + 180) / 360) * n * 256;
    const centerPxY = ((1 - Math.log(Math.tan(latRadCenter) + 1 / Math.cos(latRadCenter)) / Math.PI) / 2) * n * 256;

    const pinHtml: string[] = [];
    for (const m of latestMarkers.slice(0, 36)) {
      const mRad = (m.lat * Math.PI) / 180;
      const pxX = ((m.lng + 180) / 360) * n * 256;
      const pxY = ((1 - Math.log(Math.tan(mRad) + 1 / Math.cos(mRad)) / Math.PI) / 2) * n * 256;
      const dx = pxX - centerPxX;
      const dy = pxY - centerPxY;
      if (Math.abs(dx) > 650 || Math.abs(dy) > 450) continue;

      const color = m.kind === 'island' ? '#fb7185' : m.kind === 'store' ? '#34d399' : '#fde047';
      const icon = m.kind === 'island' ? '🏝️' : m.kind === 'store' ? '🏪' : '🪙';
      const safeName = escapeHtml(m.name);
      pinHtml.push(
        `<div title="${safeName}" style="position:absolute;left:calc(50% + ${Math.round(dx)}px);top:calc(50% + ${Math.round(dy)}px);transform:translate(-50%,-50%);background:rgba(15,23,42,0.9);border:1.5px solid ${color};color:#f8fafc;border-radius:999px;padding:2px 7px;font:700 10px system-ui,sans-serif;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.5);">${icon} ${m.kind === 'token' ? '' : safeName.slice(0, 14)}</div>`
      );
    }
    mapPinsEl.innerHTML = pinHtml.join('');
  }

  function renderStreetView(lat: number, lng: number, headingRad: number): void {
    const headingDeg = Math.round((((headingRad * 180) / Math.PI) + 360) % 360);
    streetCoordsSpan.textContent = `📍 Street View · ${lat.toFixed(5)}, ${lng.toFixed(5)} (${headingDeg}°)`;
    const externalUrl = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}&heading=${headingDeg}&pitch=0`;
    streetExternalLink.href = externalUrl;

    const key = `${lat.toFixed(4)}:${lng.toFixed(4)}`;
    if (key === lastStreetKey) return;
    lastStreetKey = key;
    streetFrame.src = `https://maps.google.com/maps?layer=c&cbll=${lat},${lng}&cbp=11,${headingDeg},0,0,0&output=svembed`;
  }

  function setMode(mode: ExtendedViewMode, lat: number, lng: number, headingRad: number): void {
    activeMode = mode;
    lastLat = lat;
    lastLng = lng;
    lastHeadingRad = headingRad;

    videoEl.style.display = mode === 'camera' ? 'block' : 'none';
    if (mode === 'camera') {
      void startCamera();
    } else {
      cameraBanner.style.display = 'none';
      stopCamera();
    }

    const show2dOverlay = mode === '2dmap' || mode === 'chase' || mode === 'map';
    map2dEl.style.display = show2dOverlay ? 'block' : 'none';
    map2dEl.style.background = mode === '2dmap' ? '#0b1320' : 'transparent';
    map2dEl.style.opacity = mode === '2dmap' ? '1' : mode === 'map' ? '0.68' : '0.45';
    map2dEl.style.pointerEvents = mode === '2dmap' ? 'auto' : 'none';
    mapControlsEl.style.display = mode === '2dmap' ? 'flex' : 'none';
    mapCoordsBadge.style.display = mode === '2dmap' ? 'block' : 'none';
    mapMarkerEl.style.display = mode === '2dmap' ? 'block' : 'none';
    if (show2dOverlay) {
      render2dMap(lat, lng, headingRad);
      render2dPins(lat, lng);
    }

    streetEl.style.display = mode === 'streetview' ? 'block' : 'none';
    if (mode === 'streetview') {
      renderStreetView(lat, lng, headingRad);
    }
  }

  function updatePosition(lat: number, lng: number, headingRad: number): void {
    lastLat = lat;
    lastLng = lng;
    lastHeadingRad = headingRad;
    const show2dOverlay = activeMode === '2dmap' || activeMode === 'chase' || activeMode === 'map';
    if (show2dOverlay) {
      render2dMap(lat, lng, headingRad);
      render2dPins(lat, lng);
    } else if (activeMode === 'streetview') {
      renderStreetView(lat, lng, headingRad);
    }
  }

  return {
    setMode,
    updatePosition,
    updateMarkers: (markers) => {
      latestMarkers = markers;
      const show2dOverlay = activeMode === '2dmap' || activeMode === 'chase' || activeMode === 'map';
      if (show2dOverlay) {
        render2dPins(lastLat, lastLng);
      }
    },
    destroy: () => {
      stopCamera();
      root.remove();
    },
  };
}
