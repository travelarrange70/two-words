import { GameStateStore } from './gameState';
import { AvatarArchetype, PlayerProfile, PlayerStats, TeamId } from './types';

const ARCHETYPE_STATS: Record<AvatarArchetype, PlayerStats> = {
  navigator: { speed: 12, armor: 60, scanRange: 140 },
  scout: { speed: 18, armor: 40, scanRange: 110 },
  titan: { speed: 8, armor: 100, scanRange: 90 },
};

const TEAM_COLORS: Record<TeamId, { primary: string; accent: string }> = {
  corsairs: { primary: '#e63946', accent: '#ffb703' },
  vanguard: { primary: '#2a9d8f', accent: '#a8dadc' },
  aegis: { primary: '#457b9d', accent: '#90e0ef' },
};

export function mountPlayerSelectUI(root: HTMLElement, store: GameStateStore): void {
  root.innerHTML = `
    <div id="hud-overlay" style="position:fixed;inset:0;pointer-events:none;font-family:system-ui,sans-serif;color:#f1faee;z-index:20;">
      <form id="player-form" style="pointer-events:auto;position:absolute;top:16px;left:16px;background:rgba(11,19,43,0.88);border:1px solid #3a506b;border-radius:10px;padding:14px;width:240px;display:flex;flex-direction:column;gap:8px;">
        <strong>Player Loadout</strong>
        <label>Name <input id="p-name" value="Captain" style="width:100%;" /></label>
        <label>Archetype
          <select id="p-arch" style="width:100%;">
            <option value="navigator">Navigator</option>
            <option value="scout">Scout</option>
            <option value="titan">Titan</option>
          </select>
        </label>
        <label>Team
          <select id="p-team" style="width:100%;">
            <option value="corsairs">Corsairs</option>
            <option value="vanguard">Vanguard</option>
            <option value="aegis">Aegis</option>
          </select>
        </label>
        <button type="submit" style="padding:6px;cursor:pointer;">Deploy / Update Avatar</button>
        <div id="hud-status" style="font-size:12px;color:#a8dadc;"></div>
        <div id="hud-count" style="font-size:12px;color:#ffb703;"></div>
      </form>
    </div>
  `;

  const form = root.querySelector('#player-form') as HTMLFormElement;
  const nameInput = root.querySelector('#p-name') as HTMLInputElement;
  const archSelect = root.querySelector('#p-arch') as HTMLSelectElement;
  const teamSelect = root.querySelector('#p-team') as HTMLSelectElement;
  const statusEl = root.querySelector('#hud-status') as HTMLDivElement;
  const countEl = root.querySelector('#hud-count') as HTMLDivElement;

  const pushProfile = (): void => {
    const archetype = archSelect.value as AvatarArchetype;
    const team = teamSelect.value as TeamId;
    const colors = TEAM_COLORS[team];
    const current = store.state.activePlayer;
    const origin = store.state.origin ?? { lat: 37.7749, lng: -122.4194, altitude: 0 };

    const profile: PlayerProfile = {
      id: current?.id ?? 'player_local',
      displayName: nameInput.value.trim() || 'Captain',
      archetype,
      team,
      primaryColor: colors.primary,
      accentColor: colors.accent,
      stats: ARCHETYPE_STATS[archetype],
      geo: current?.geo ?? origin,
      worldPos: current?.worldPos ?? { x: 0, y: 0, z: 0 },
    };

    store.setActivePlayer(profile);
  };

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    pushProfile();
  });
  archSelect.addEventListener('change', pushProfile);
  teamSelect.addEventListener('change', pushProfile);

  store.on('geo:status', (s) => {
    statusEl.textContent = s.error
      ? `GPS: ${s.error}`
      : `GPS: ${s.mode.toUpperCase()} (±${Math.round(s.accuracyMeters)}m)`;
  });

  store.on('visibility:changed', (visibleIds) => {
    countEl.textContent = `Entities in 100m: ${visibleIds.size} / ${store.state.entities.size}`;
  });
}
