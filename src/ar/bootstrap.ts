import { gameState } from './gameState';
import { generateMockEntities } from './geo';
import { ARSceneEngine } from './sceneEngine';
import { mountPlayerSelectUI } from './ui';

export const DEFAULT_FALLBACK_ORIGIN = { lat: 37.7749, lng: -122.4194, altitude: 0 };

export function startTwoWordsAR(
  canvasRoot: HTMLElement,
  uiRoot: HTMLElement,
  fallbackOrigin = DEFAULT_FALLBACK_ORIGIN
): ARSceneEngine {
  const engine = new ARSceneEngine(canvasRoot, gameState);
  mountPlayerSelectUI(uiRoot, gameState);

  gameState.on('origin:set', (origin) => {
    const entities = generateMockEntities(origin, 24);
    gameState.setEntities(entities);
  });

  gameState.setActivePlayer({
    id: 'player_local',
    displayName: 'Captain',
    archetype: 'navigator',
    team: 'corsairs',
    primaryColor: '#e63946',
    accentColor: '#ffb703',
    stats: { speed: 12, armor: 60, scanRange: 140 },
    geo: fallbackOrigin,
    worldPos: { x: 0, y: 0, z: 0 },
  });

  engine.startGeolocation(fallbackOrigin);
  return engine;
}
