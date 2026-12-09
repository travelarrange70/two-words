import type { PlayerProfile } from '../../types/gameEntities';
import { shareToFacebook } from '../services/facebookBridge';
import { pirateApi, type FleetChatMessage, type LeaderboardEntry } from '../services/pirateApi';

export interface SocialPanelController {
  appendChat: (msg: FleetChatMessage) => void;
  appendSystemNotice: (text: string) => void;
  refreshLeaderboard: () => void;
  recordLoot: () => void;
  recordCapture: () => void;
  applyRaidDamage: (damage: number, attackerName?: string) => void;
  destroy: () => void;
}

const SOCIAL_STYLES = `
  #tw-social-panel {
    position: fixed;
    bottom: 16px;
    left: 16px;
    width: 310px;
    z-index: 25;
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    color: #f8fafc;
    pointer-events: auto;
  }
  .tw-social-toggle {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    background: rgba(9, 17, 30, 0.88);
    border: 1.5px solid rgba(56, 189, 248, 0.45);
    border-radius: 999px;
    padding: 7px 14px;
    color: #e0f2fe;
    font-weight: 700;
    font-size: 0.82rem;
    cursor: pointer;
    backdrop-filter: blur(10px);
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.4);
  }
  .tw-social-badge {
    background: #ef4444;
    color: #fff;
    border-radius: 999px;
    padding: 1px 6px;
    font-size: 0.7rem;
    display: none;
  }
  .tw-social-body {
    margin-top: 8px;
    background: rgba(9, 17, 30, 0.88);
    border: 1.5px solid rgba(56, 189, 248, 0.4);
    border-radius: 14px;
    backdrop-filter: blur(12px);
    box-shadow: 0 12px 30px rgba(0, 0, 0, 0.5);
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
  .tw-social-body.hidden {
    display: none;
  }
  .tw-social-tabs {
    display: flex;
    border-bottom: 1px solid rgba(148, 163, 184, 0.2);
  }
  .tw-social-tab {
    flex: 1;
    background: transparent;
    border: none;
    color: #94a3b8;
    padding: 8px 10px;
    font-size: 0.78rem;
    font-weight: 700;
    cursor: pointer;
  }
  .tw-social-tab.active {
    color: #38bdf8;
    border-bottom: 2px solid #38bdf8;
    background: rgba(56, 189, 248, 0.08);
  }
  .tw-social-feed {
    height: 150px;
    overflow-y: auto;
    padding: 8px 10px;
    font-size: 0.78rem;
    line-height: 1.35;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .tw-social-msg {
    word-break: break-word;
  }
  .tw-social-msg .author {
    font-weight: 700;
    color: #fbbf24;
    margin-right: 5px;
  }
  .tw-social-msg.system {
    color: #38bdf8;
    font-style: italic;
  }
  .tw-social-emotes {
    display: flex;
    gap: 4px;
    padding: 6px 8px;
    border-top: 1px solid rgba(148, 163, 184, 0.15);
  }
  .tw-emote-btn {
    flex: 1;
    background: rgba(30, 41, 59, 0.85);
    border: 1px solid rgba(148, 163, 184, 0.25);
    border-radius: 6px;
    color: #f8fafc;
    font-size: 0.7rem;
    padding: 4px 2px;
    cursor: pointer;
  }
  .tw-emote-btn:hover {
    border-color: #38bdf8;
  }
  .tw-social-input-row {
    display: flex;
    gap: 6px;
    padding: 8px;
    border-top: 1px solid rgba(148, 163, 184, 0.2);
  }
  .tw-social-input {
    flex: 1;
    background: rgba(15, 23, 42, 0.9);
    border: 1px solid rgba(148, 163, 184, 0.35);
    border-radius: 8px;
    padding: 6px 8px;
    color: #f8fafc;
    font-size: 0.78rem;
    outline: none;
  }
  .tw-social-send {
    background: #0284c7;
    border: none;
    border-radius: 8px;
    color: #fff;
    font-weight: 700;
    font-size: 0.76rem;
    padding: 0 10px;
    cursor: pointer;
  }
  .tw-leaderboard-list {
    height: 195px;
    overflow-y: auto;
    padding: 8px 10px;
    font-size: 0.78rem;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .tw-lb-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 5px 8px;
    border-radius: 8px;
    background: rgba(30, 41, 59, 0.55);
  }
`;

export function mountSocialPanel(
  container: HTMLElement,
  profile: PlayerProfile,
  callbacks: {
    onSendChat: (text: string) => void;
    onSendEmote: (emote: string) => void;
    onDropBeacon?: () => void;
    onSendCrewInvite?: () => void;
    onCaptureTerritory?: () => void;
    onSendWhisper?: (targetName: string, text: string) => void;
    onSendDuel?: (targetName: string) => void;
    onSendRaidDamage?: (bossName: string, damage: number) => void;
    onBountyReward?: (rewardDoubloons: number, questName: string) => void;
    onPurchaseUpgrade?: (upgradeId: 'wind_sails' | 'heavy_cannons' | 'golden_hull', cost: number, label: string) => void;
  }
): SocialPanelController {
  if (!document.getElementById('tw-social-panel-styles')) {
    const style = document.createElement('style');
    style.id = 'tw-social-panel-styles';
    style.textContent = SOCIAL_STYLES;
    document.head.appendChild(style);
  }

  const root = document.createElement('div');
  root.id = 'tw-social-panel';
  root.innerHTML = `
    <button class="tw-social-toggle" type="button">
      <span>🏴‍☠️ Fleet Social</span>
      <span class="tw-social-badge" id="tw-social-unread">0</span>
    </button>
    <div class="tw-social-body hidden" id="tw-social-body">
      <div class="tw-social-tabs">
        <button class="tw-social-tab active" data-tab="chat" type="button">💬 Chat</button>
        <button class="tw-social-tab" data-tab="leaderboard" type="button">🏆 Ranks</button>
        <button class="tw-social-tab" data-tab="bounties" type="button">📜 Bounties</button>
        <button class="tw-social-tab" data-tab="shop" type="button">🛒 Shop</button>
      </div>
      <div id="tw-tab-chat">
        <div class="tw-social-feed" id="tw-social-feed"></div>
        <div class="tw-social-emotes">
          <button class="tw-emote-btn" data-emote="⚔️ Ahoy!" type="button">⚔️ Ahoy</button>
          <button class="tw-emote-btn" data-emote="🏴‍☠️ Rally!" type="button">🏴‍☠️ Rally</button>
          <button class="tw-emote-btn" id="tw-drop-beacon" type="button">📍 Beacon</button>
          <button class="tw-emote-btn" id="tw-crew-invite" type="button">🤝 Crew</button>
          <button class="tw-emote-btn" id="tw-capture-node" type="button">⚔️ Capture</button>
          <button class="tw-emote-btn" id="tw-fb-share" type="button">📘 FB</button>
        </div>
        <div class="tw-social-input-row">
          <input class="tw-social-input" id="tw-social-input" type="text" placeholder="Message fleet..." maxlength="160" />
          <button class="tw-social-send" id="tw-social-send" type="button">Send</button>
        </div>
      </div>
      <div id="tw-tab-leaderboard" style="display:none;">
        <div class="tw-leaderboard-list" id="tw-leaderboard-list"></div>
      </div>
      <div id="tw-tab-bounties" style="display:none;">
        <div class="tw-leaderboard-list" id="tw-bounties-list"></div>
      </div>
      <div id="tw-tab-shop" style="display:none;">
        <div class="tw-leaderboard-list" id="tw-shop-list"></div>
      </div>
    </div>
  `;
  container.appendChild(root);

  const toggleBtn = root.querySelector('.tw-social-toggle') as HTMLButtonElement;
  const bodyEl = root.querySelector('#tw-social-body') as HTMLElement;
  const unreadEl = root.querySelector('#tw-social-unread') as HTMLElement;
  const feedEl = root.querySelector('#tw-social-feed') as HTMLElement;
  const inputEl = root.querySelector('#tw-social-input') as HTMLInputElement;
  const sendBtn = root.querySelector('#tw-social-send') as HTMLButtonElement;
  const chatTabEl = root.querySelector('#tw-tab-chat') as HTMLElement;
  const lbTabEl = root.querySelector('#tw-tab-leaderboard') as HTMLElement;
  const lbListEl = root.querySelector('#tw-leaderboard-list') as HTMLElement;
  const bountiesTabEl = root.querySelector('#tw-tab-bounties') as HTMLElement;
  const bountiesListEl = root.querySelector('#tw-bounties-list') as HTMLElement;
  const shopTabEl = root.querySelector('#tw-tab-shop') as HTMLElement;
  const shopListEl = root.querySelector('#tw-shop-list') as HTMLElement;

  let unreadCount = 0;

  const appendMsgElement = (cls: string, html: string) => {
    const div = document.createElement('div');
    div.className = `tw-social-msg ${cls}`.trim();
    div.innerHTML = html;
    feedEl.appendChild(div);
    feedEl.scrollTop = feedEl.scrollHeight;
    if (bodyEl.classList.contains('hidden')) {
      unreadCount++;
      unreadEl.textContent = String(unreadCount);
      unreadEl.style.display = 'inline-block';
    }
  };

  toggleBtn.addEventListener('click', () => {
    bodyEl.classList.toggle('hidden');
    if (!bodyEl.classList.contains('hidden')) {
      unreadCount = 0;
      unreadEl.style.display = 'none';
    }
  });

  root.querySelectorAll('.tw-social-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('.tw-social-tab').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const tab = (btn as HTMLElement).dataset.tab;
      if (tab === 'leaderboard') {
        chatTabEl.style.display = 'none';
        lbTabEl.style.display = 'block';
        bountiesTabEl.style.display = 'none';
        shopTabEl.style.display = 'none';
        refreshLeaderboard();
      } else if (tab === 'bounties') {
        chatTabEl.style.display = 'none';
        lbTabEl.style.display = 'none';
        bountiesTabEl.style.display = 'block';
        shopTabEl.style.display = 'none';
        renderBounties();
      } else if (tab === 'shop') {
        chatTabEl.style.display = 'none';
        lbTabEl.style.display = 'none';
        bountiesTabEl.style.display = 'none';
        shopTabEl.style.display = 'block';
        renderShop();
      } else {
        chatTabEl.style.display = 'block';
        lbTabEl.style.display = 'none';
        bountiesTabEl.style.display = 'none';
        shopTabEl.style.display = 'none';
      }
    });
  });

  const submitChat = () => {
    const text = inputEl.value.trim();
    if (!text) return;
    inputEl.value = '';
    callbacks.onSendChat(text);
    appendMsgElement('', `<span class="author">${escapeHtml(profile.displayName)}:</span>${escapeHtml(text)}`);
  };

  sendBtn.addEventListener('click', submitChat);
  inputEl.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') submitChat();
  });

  root.querySelectorAll('.tw-emote-btn[data-emote]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const emote = (btn as HTMLElement).dataset.emote ?? '⚔️ Ahoy!';
      callbacks.onSendEmote(emote);
      appendMsgElement('system', `${escapeHtml(profile.displayName)} signaled ${escapeHtml(emote)}`);
    });
  });

  root.querySelector('#tw-drop-beacon')?.addEventListener('click', () => {
    callbacks.onDropBeacon?.();
    appendMsgElement('system', `📍 ${escapeHtml(profile.displayName)} dropped a shared Treasure Beacon!`);
  });

  root.querySelector('#tw-crew-invite')?.addEventListener('click', () => {
    callbacks.onSendCrewInvite?.();
    appendMsgElement('system', `🤝 ${escapeHtml(profile.displayName)} sent a Crew Invite to the fleet!`);
  });

  root.querySelector('#tw-capture-node')?.addEventListener('click', () => {
    callbacks.onCaptureTerritory?.();
  });

  root.querySelector('#tw-fb-share')?.addEventListener('click', () => {
    const quote = `🏴‍☠️ ${profile.displayName} is sailing in TwoWords with ${profile.doubloons} Doubloons! Join my fleet!`;
    shareToFacebook(quote);
    appendMsgElement('system', '📘 Opened Facebook Share Dialog!');
  });

  const refreshLeaderboard = () => {
    pirateApi
      .getLeaderboard()
      .then((res) => renderLeaderboard(res.leaderboard))
      .catch(() => {
        renderLeaderboard([
          { playerId: profile.id, name: profile.displayName, doubloons: profile.doubloons, faction: profile.faction },
        ]);
      });
  };

  const renderLeaderboard = (entries: LeaderboardEntry[]) => {
    lbListEl.innerHTML = '';
    const sorted = [...entries].sort((a, b) => b.doubloons - a.doubloons).slice(0, 10);
    sorted.forEach((entry, idx) => {
      const row = document.createElement('div');
      row.className = 'tw-lb-row';
      row.innerHTML = `<span>#${idx + 1} ${escapeHtml(entry.name)}</span><span style="color:#fde68a;font-weight:700;">🪙 ${entry.doubloons}</span>`;
      row.style.cursor = 'pointer';
      row.title = 'Click for Profile, Whisper, or Duel';
      row.addEventListener('click', () => {
        const existing = lbListEl.querySelector('.tw-profile-popover');
        existing?.remove();
        const pop = document.createElement('div');
        pop.className = 'tw-profile-popover';
        pop.style.cssText = 'margin-top:4px;padding:8px;border-radius:8px;background:rgba(15,23,42,0.95);border:1px solid #38bdf8;display:flex;flex-direction:column;gap:6px;';
        pop.innerHTML = `
          <div style="font-weight:700;color:#38bdf8;">🏴‍☠️ ${escapeHtml(entry.name)} (${escapeHtml(entry.faction ?? 'corsairs')})</div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="tw-emote-btn" data-act="whisper">💬 Whisper</button>
            <button type="button" class="tw-emote-btn" data-act="duel">⚔️ Duel</button>
          </div>
        `;
        pop.querySelector('[data-act="whisper"]')?.addEventListener('click', (e) => {
          e.stopPropagation();
          const msg = window.prompt(`Whisper to ${entry.name}:`);
          if (msg && msg.trim()) {
            callbacks.onSendWhisper?.(entry.name, msg.trim());
            appendMsgElement('system', `🤫 Whispered to ${escapeHtml(entry.name)}: "${escapeHtml(msg.trim())}"`);
          }
          pop.remove();
        });
        pop.querySelector('[data-act="duel"]')?.addEventListener('click', (e) => {
          e.stopPropagation();
          callbacks.onSendDuel?.(entry.name);
          appendMsgElement('system', `⚔️ Challenged ${escapeHtml(entry.name)} to a Duel!`);
          pop.remove();
        });
        row.insertAdjacentElement('afterend', pop);
      });
      lbListEl.appendChild(row);
    });
  };

  const ownedUpgrades = new Set<string>();
  const shopItems: Array<{ id: 'wind_sails' | 'heavy_cannons' | 'golden_hull'; label: string; desc: string; cost: number }> = [
    { id: 'wind_sails', label: '⚡ Wind Sails', desc: '+35% Ship Speed', cost: 50 },
    { id: 'heavy_cannons', label: '💥 Heavy Cannons', desc: '2x Cannon Fire Rate', cost: 75 },
    { id: 'golden_hull', label: '👑 Golden Hull Skin', desc: 'Metallic Gold Ship', cost: 100 },
  ];

  const renderShop = () => {
    shopListEl.innerHTML = '';
    shopItems.forEach((item) => {
      const owned = ownedUpgrades.has(item.id);
      const row = document.createElement('div');
      row.className = 'tw-lb-row';
      row.style.cssText = 'flex-direction:column;align-items:stretch;gap:4px;';
      row.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span style="font-weight:700;">${item.label}</span>
          <span style="color:#fde68a;">🪙 ${item.cost}</span>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.72rem;color:#94a3b8;">
          <span>${item.desc}</span>
          <button type="button" class="tw-emote-btn" style="flex:0 0 auto;padding:3px 10px;" ${owned ? 'disabled' : ''}>
            ${owned ? '✅ Owned' : 'Buy'}
          </button>
        </div>
      `;
      row.querySelector('button')?.addEventListener('click', () => {
        if (owned || profile.doubloons < item.cost) {
          appendMsgElement('system', `🪙 Need ${item.cost} Doubloons for ${item.label}!`);
          return;
        }
        ownedUpgrades.add(item.id);
        callbacks.onPurchaseUpgrade?.(item.id, item.cost, item.label);
        appendMsgElement('system', `🛒 Purchased ${item.label}!`);
        renderShop();
      });
      shopListEl.appendChild(row);
    });
  };

  let lootCount = 0;
  let lootClaimed = false;
  let captureCount = 0;
  let captureClaimed = false;
  let bossHp = 500;
  const bossMaxHp = 500;

  const renderBounties = () => {
    const bossPct = Math.max(0, Math.round((bossHp / bossMaxHp) * 100));
    bountiesListEl.innerHTML = `
      <div class="tw-lb-row" style="flex-direction:column;align-items:stretch;gap:4px;">
        <div style="display:flex;justify-content:space-between;">
          <span>💎 Treasure Hunter</span>
          <span style="color:#fde68a;">${Math.min(lootCount, 3)}/3 (+50🪙)</span>
        </div>
        <div style="font-size:0.7rem;color:#94a3b8;">${lootClaimed ? '✅ Completed!' : 'Collect 3 doubloon caches'}</div>
      </div>
      <div class="tw-lb-row" style="flex-direction:column;align-items:stretch;gap:4px;">
        <div style="display:flex;justify-content:space-between;">
          <span>⚔️ Territory Raider</span>
          <span style="color:#fde68a;">${Math.min(captureCount, 1)}/1 (+75🪙)</span>
        </div>
        <div style="font-size:0.7rem;color:#94a3b8;">${captureClaimed ? '✅ Completed!' : 'Contest or capture 1 Harbor/Beacon'}</div>
      </div>
      <div class="tw-lb-row" style="flex-direction:column;align-items:stretch;gap:6px;border:1px solid rgba(239,68,68,0.4);">
        <div style="display:flex;justify-content:space-between;">
          <span style="color:#fca5a5;font-weight:700;">🐙 Abyssal Kraken (Co-op)</span>
          <span>${bossHp}/${bossMaxHp} HP</span>
        </div>
        <div style="height:6px;background:rgba(15,23,42,0.9);border-radius:999px;overflow:hidden;">
          <div style="height:100%;width:${bossPct}%;background:linear-gradient(90deg,#ef4444,#f97316);"></div>
        </div>
        <button type="button" class="tw-emote-btn" id="tw-raid-fire">🔥 Fire Broadside (-45 HP)</button>
      </div>
    `;
    bountiesListEl.querySelector('#tw-raid-fire')?.addEventListener('click', () => {
      const dmg = 45;
      callbacks.onSendRaidDamage?.('Abyssal Kraken', dmg);
      applyRaidDamage(dmg, profile.displayName);
    });
  };

  const applyRaidDamage = (damage: number, attackerName = 'Fleet') => {
    bossHp = Math.max(0, bossHp - damage);
    if (bossHp === 0) {
      appendMsgElement('system', `🐙 Abyssal Kraken DEFEATED by the fleet! (+100🪙)`);
      callbacks.onBountyReward?.(100, 'Abyssal Kraken Raid');
      bossHp = bossMaxHp;
    } else {
      appendMsgElement('system', `🔥 ${escapeHtml(attackerName)} dealt ${damage} dmg to Kraken (${bossHp}/${bossMaxHp} HP)`);
    }
    if (bountiesTabEl.style.display === 'block') renderBounties();
  };

  appendMsgElement('system', 'Connected to Fleet Comms. Say ahoy!');

  return {
    appendChat(msg) {
      appendMsgElement('', `<span class="author">${escapeHtml(msg.name)}:</span>${escapeHtml(msg.text)}`);
    },
    appendSystemNotice(text) {
      appendMsgElement('system', escapeHtml(text));
    },
    refreshLeaderboard,
    recordLoot() {
      lootCount++;
      if (!lootClaimed && lootCount >= 3) {
        lootClaimed = true;
        appendMsgElement('system', '📜 Bounty Complete: Treasure Hunter (+50🪙)!');
        callbacks.onBountyReward?.(50, 'Treasure Hunter');
      }
      if (bountiesTabEl.style.display === 'block') renderBounties();
    },
    recordCapture() {
      captureCount++;
      if (!captureClaimed && captureCount >= 1) {
        captureClaimed = true;
        appendMsgElement('system', '📜 Bounty Complete: Territory Raider (+75🪙)!');
        callbacks.onBountyReward?.(75, 'Territory Raider');
      }
      if (bountiesTabEl.style.display === 'block') renderBounties();
    },
    applyRaidDamage,
    destroy() {
      root.remove();
    },
  };
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
