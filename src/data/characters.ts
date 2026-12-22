import type { FactionId, PlayerProfile } from '../../types/gameEntities';

export interface AnimeCharacterPreset {
  id: string;
  name: string;
  title: string;
  faction: FactionId;
  factionLabel: string;
  shipClass: PlayerProfile['avatarModelType'];
  shipLabel: string;
  accentHex: string;
  secondaryHex: string;
  signatureAbility: string;
  bio: string;
  stats: PlayerProfile['stats'];
  loadout: PlayerProfile['loadout'];
  portraitSvg: string;
  portraitUrl?: string;
}

export const ANIME_CHARACTERS: AnimeCharacterPreset[] = [
  {
    id: 'kaelen',
    name: 'Kaelen Vance',
    portraitUrl: '/assets/portraits/kaelen.jpg',
    title: 'Crimson Tide',
    faction: 'black_flag_corsairs',
    factionLabel: 'Black Flag Corsairs',
    shipClass: 'corsair_frigate',
    shipLabel: 'Corsair Frigate',
    accentHex: '#f59e0b',
    secondaryHex: '#ef4444',
    signatureAbility: 'Inferno Broadside',
    bio: 'A daring corsair prodigy who rides stormfronts with twin-linked incendiary cannons.',
    stats: {
      hp: 110,
      maxHp: 110,
      attackPower: 32,
      defenseRating: 14,
      sailingSpeedKnots: 15,
      stealthBonus: 6
    },
    loadout: {
      primaryWeapon: 'Inferno Twin-Cannons',
      secondaryWeapon: 'Chain Shot',
      hullArmor: 'Reinforced Ironwood',
      figurehead: 'Crimson Wyvern',
      sailEmblem: 'black_flag_corsairs'
    },
    portraitSvg: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg-kaelen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#450a0a"/>
          <stop offset="100%" stop-color="#f59e0b"/>
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx="14" fill="url(#bg-kaelen)"/>
      <path d="M22 120 C25 88, 95 88, 98 120 Z" fill="#1e1b4b"/>
      <path d="M40 92 L60 112 L80 92" fill="#dc2626" stroke="#fbbf24" stroke-width="2"/>
      <ellipse cx="60" cy="56" rx="22" ry="26" fill="#fde68a"/>
      <path d="M36 46 Q60 20 84 46 L88 64 Q76 42 60 44 Q44 42 32 64 Z" fill="#b91c1c"/>
      <path d="M34 40 L60 14 L86 40 L74 44 L46 44 Z" fill="#0f172a" stroke="#f59e0b" stroke-width="2"/>
      <ellipse cx="51" cy="57" rx="4" ry="5" fill="#0f172a"/>
      <circle cx="52" cy="55" r="1.5" fill="#fff"/>
      <path d="M64 55 L75 59 M64 59 L75 55" stroke="#0f172a" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M53 70 Q60 75 68 69" fill="none" stroke="#991b1b" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`
  },
  {
    id: 'seraphina',
    name: 'Seraphina Lin',
    portraitUrl: '/assets/portraits/seraphina.jpg',
    title: 'Azure Gale',
    faction: 'royal_armada',
    factionLabel: 'Royal Armada',
    shipClass: 'royal_galleon',
    shipLabel: 'Royal Galleon',
    accentHex: '#38bdf8',
    secondaryHex: '#3b82f6',
    signatureAbility: 'Aegis Tempest',
    bio: 'Fleet tactician of the Azure Armada, commanding fortified galleons with pinpoint precision.',
    stats: {
      hp: 135,
      maxHp: 135,
      attackPower: 26,
      defenseRating: 24,
      sailingSpeedKnots: 12,
      stealthBonus: 4
    },
    loadout: {
      primaryWeapon: 'Royal Culverins',
      secondaryWeapon: 'Aegis Ward',
      hullArmor: 'Gilded Steel Plating',
      figurehead: 'Sapphire Phoenix',
      sailEmblem: 'royal_armada'
    },
    portraitSvg: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg-sera" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#082f49"/>
          <stop offset="100%" stop-color="#38bdf8"/>
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx="14" fill="url(#bg-sera)"/>
      <path d="M20 120 C24 86, 96 86, 100 120 Z" fill="#0f172a"/>
      <path d="M38 92 L60 108 L82 92" fill="#e0f2fe" stroke="#38bdf8" stroke-width="2"/>
      <ellipse cx="60" cy="56" rx="21" ry="25" fill="#ffedd5"/>
      <path d="M32 54 Q34 22 60 22 Q86 22 88 54 L92 86 Q80 62 60 44 Q40 62 28 86 Z" fill="#0284c7"/>
      <circle cx="51" cy="56" r="4" fill="#0369a1"/>
      <circle cx="69" cy="56" r="4" fill="#0369a1"/>
      <circle cx="52" cy="54.5" r="1.5" fill="#fff"/>
      <circle cx="70" cy="54.5" r="1.5" fill="#fff"/>
      <path d="M54 69 Q60 73 66 69" fill="none" stroke="#be123c" stroke-width="2" stroke-linecap="round"/>
      <path d="M44 28 L60 18 L76 28" fill="none" stroke="#fbbf24" stroke-width="3" stroke-linecap="round"/>
    </svg>`
  },
  {
    id: 'vexia',
    name: 'Vexia Thorne',
    portraitUrl: '/assets/portraits/vexia.jpg',
    title: 'Abyssal Whisper',
    faction: 'kraken_syndicate',
    factionLabel: 'Kraken Syndicate',
    shipClass: 'kraken_brigantine',
    shipLabel: 'Kraken Brigantine',
    accentHex: '#a855f7',
    secondaryHex: '#22d3ee',
    signatureAbility: 'Void Maelstrom',
    bio: 'Arcane navigator who bends deep-sea currents and strikes unseen from the mist.',
    stats: {
      hp: 95,
      maxHp: 95,
      attackPower: 30,
      defenseRating: 13,
      sailingSpeedKnots: 16,
      stealthBonus: 18
    },
    loadout: {
      primaryWeapon: 'Abyssal Harpoons',
      secondaryWeapon: 'Mist Veil',
      hullArmor: 'Obsidian Barnacle Hull',
      figurehead: 'Kraken Idol',
      sailEmblem: 'kraken_syndicate'
    },
    portraitSvg: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg-vexia" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#2e1065"/>
          <stop offset="100%" stop-color="#a855f7"/>
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx="14" fill="url(#bg-vexia)"/>
      <path d="M22 120 C26 88, 94 88, 98 120 Z" fill="#1e1b4b"/>
      <path d="M42 94 L60 112 L78 94" fill="#6b21a8" stroke="#22d3ee" stroke-width="2"/>
      <ellipse cx="60" cy="56" rx="21" ry="25" fill="#f3e8ff"/>
      <path d="M34 52 Q36 20 60 20 Q84 20 86 52 L88 78 Q72 46 60 42 Q48 46 32 78 Z" fill="#4c1d95"/>
      <ellipse cx="51" cy="56" rx="4" ry="4.5" fill="#22d3ee"/>
      <ellipse cx="69" cy="56" rx="4" ry="4.5" fill="#22d3ee"/>
      <circle cx="52" cy="54.5" r="1.4" fill="#fff"/>
      <circle cx="70" cy="54.5" r="1.4" fill="#fff"/>
      <path d="M55 70 Q60 72 65 70" fill="none" stroke="#7e22ce" stroke-width="2" stroke-linecap="round"/>
    </svg>`
  },
  {
    id: 'kuro',
    name: 'Kuro Hayabusa',
    portraitUrl: '/assets/portraits/kuro.jpg',
    title: 'Ironclad Ronin',
    faction: 'neutral',
    factionLabel: 'Freebooter Guild',
    shipClass: 'skiff_scout',
    shipLabel: 'Skiff Scout',
    accentHex: '#10b981',
    secondaryHex: '#94a3b8',
    signatureAbility: 'Gale Slash',
    bio: 'A swift freebooter scout who outmaneuvers entire fleets on a razor-sharp skiff.',
    stats: {
      hp: 100,
      maxHp: 100,
      attackPower: 28,
      defenseRating: 16,
      sailingSpeedKnots: 19,
      stealthBonus: 14
    },
    loadout: {
      primaryWeapon: 'Tempest Swivel Gun',
      secondaryWeapon: 'Grapple Hook',
      hullArmor: 'Lightweight Bamboo-Steel',
      figurehead: 'Emerald Falcon',
      sailEmblem: 'neutral'
    },
    portraitSvg: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg-kuro" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#064e3b"/>
          <stop offset="100%" stop-color="#10b981"/>
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx="14" fill="url(#bg-kuro)"/>
      <path d="M22 120 C26 88, 94 88, 98 120 Z" fill="#0f172a"/>
      <path d="M40 94 L60 110 L80 94" fill="#065f46" stroke="#34d399" stroke-width="2"/>
      <ellipse cx="60" cy="56" rx="21" ry="25" fill="#fed7aa"/>
      <path d="M35 48 L48 22 L60 32 L72 22 L85 48 L80 58 Q60 40 40 58 Z" fill="#0f172a"/>
      <ellipse cx="51" cy="57" rx="3.8" ry="4.2" fill="#0f172a"/>
      <ellipse cx="69" cy="57" rx="3.8" ry="4.2" fill="#0f172a"/>
      <circle cx="52" cy="55.5" r="1.4" fill="#34d399"/>
      <circle cx="70" cy="55.5" r="1.4" fill="#34d399"/>
      <path d="M54 70 L66 70" stroke="#9a3412" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`
  },
  {
    id: 'akira_kaneda',
    name: 'Kaneda (Neo-Tokyo Rider)',
    title: 'Capsules Bōsōzoku Captain',
    faction: 'black_flag_corsairs',
    factionLabel: 'Neo-Tokyo Capsules',
    shipClass: 'corsair_frigate',
    shipLabel: 'Capsule Interceptor',
    accentHex: '#ef4444',
    secondaryHex: '#041322',
    signatureAbility: 'Crimson Light-Trail Dash',
    bio: 'Leads the Neo-Tokyo highway fleet in his signature crimson jacket, leaving twin red light trails across the flooded skyline.',
    stats: { hp: 115, maxHp: 115, attackPower: 32, defenseRating: 18, sailingSpeedKnots: 22, stealthBonus: 10 },
    loadout: { primaryWeapon: 'Laser Cannon', secondaryWeapon: 'Light-Trail Boost', hullArmor: 'Crimson Alloy', figurehead: 'Capsule Crest', sailEmblem: 'black_flag_corsairs' },
    portraitSvg: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="bgK" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1e1b4b"/><stop offset="100%" stop-color="#7f1d1d"/></linearGradient><linearGradient id="jkK" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ef4444"/><stop offset="100%" stop-color="#991b1b"/></linearGradient></defs><rect width="120" height="120" rx="14" fill="url(#bgK)"/><path d="M18 120 C22 86, 98 86, 102 120 Z" fill="url(#jkK)"/><path d="M40 92 L50 112 L60 98 L70 112 L80 92" fill="none" stroke="#fca5a5" stroke-width="2.5" stroke-linejoin="round"/><rect x="52" y="76" width="16" height="16" rx="4" fill="#fdba74"/><ellipse cx="60" cy="56" rx="21" ry="25" fill="#fed7aa"/><path d="M33 52 L45 20 L61 29 L77 19 L87 52 Q60 36 33 52 Z" fill="#0f172a"/><path d="M44 27 L58 34 L72 25" fill="none" stroke="#38bdf8" stroke-width="1.5" opacity="0.5"/><ellipse cx="51" cy="57" rx="3.8" ry="4.5" fill="#0f172a"/><ellipse cx="69" cy="57" rx="3.8" ry="4.5" fill="#0f172a"/><circle cx="52.2" cy="55.5" r="1.3" fill="#ffffff"/><circle cx="70.2" cy="55.5" r="1.3" fill="#ffffff"/><path d="M53 70 Q60 72 67 69" fill="none" stroke="#9a3412" stroke-width="2.2" stroke-linecap="round"/></svg>`
  },
  {
    id: 'akira_tetsuo',
    name: 'Tetsuo (Esper Awakened)',
    title: 'Psychokinetic Anomaly',
    faction: 'kraken_syndicate',
    factionLabel: 'Esper Anomaly',
    shipClass: 'kraken_brigantine',
    shipLabel: 'Orbital Brigantine',
    accentHex: '#38bdf8',
    secondaryHex: '#dc2626',
    signatureAbility: 'Psychokinetic Shockwave',
    bio: 'Channels unstable telekinetic shockwaves and crimson-cyan psychic flares across the submerged Olympic ruins.',
    stats: { hp: 105, maxHp: 105, attackPower: 38, defenseRating: 14, sailingSpeedKnots: 20, stealthBonus: 12 },
    loadout: { primaryWeapon: 'Telekinetic Pulse', secondaryWeapon: 'Crimson Cape', hullArmor: 'Esper Barrier', figurehead: 'Orbital Ring', sailEmblem: 'kraken_syndicate' },
    portraitSvg: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="bgT" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#041322"/><stop offset="100%" stop-color="#0c4a6e"/></linearGradient><linearGradient id="cpT" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#dc2626"/><stop offset="100%" stop-color="#7f1d1d"/></linearGradient></defs><rect width="120" height="120" rx="14" fill="url(#bgT)"/><circle cx="60" cy="56" r="42" fill="none" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="6 4" opacity="0.55"/><path d="M18 120 C22 86, 98 86, 102 120 Z" fill="url(#cpT)"/><path d="M44 92 L60 108 L76 92" fill="none" stroke="#38bdf8" stroke-width="2"/><rect x="52" y="76" width="16" height="16" rx="4" fill="#fdba74"/><ellipse cx="60" cy="56" rx="21" ry="25" fill="#fed7aa"/><path d="M34 48 L47 16 L60 27 L75 16 L86 48 Q60 35 34 48 Z" fill="#1e293b"/><circle cx="51" cy="57" r="4.2" fill="#38bdf8"/><circle cx="69" cy="57" r="4.2" fill="#38bdf8"/><circle cx="51" cy="57" r="1.8" fill="#e0f2fe"/><circle cx="69" cy="57" r="1.8" fill="#e0f2fe"/><path d="M53 71 L67 69" stroke="#9a3412" stroke-width="2.2" stroke-linecap="round"/></svg>`
  },
  {
    id: 'akira_kei',
    name: 'Kei (Resistance Scout)',
    title: 'Neo-Tokyo Underground',
    faction: 'neutral',
    factionLabel: 'Neo-Tokyo Resistance',
    shipClass: 'skiff_scout',
    shipLabel: 'Underground Skiff',
    accentHex: '#f4c95d',
    secondaryHex: '#0f172a',
    signatureAbility: 'Submerged Alley Recon',
    bio: 'Navigates the flooded back-alleys of Old Tokyo with precision, uncovering hidden resistance caches and Co-op Bridges.',
    stats: { hp: 100, maxHp: 100, attackPower: 26, defenseRating: 16, sailingSpeedKnots: 21, stealthBonus: 18 },
    loadout: { primaryWeapon: 'Pulse Carbine', secondaryWeapon: 'Grapple Hook', hullArmor: 'Stealth Carbon', figurehead: 'Amber Beacon', sailEmblem: 'neutral' },
    portraitSvg: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="bgKe" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0f172a"/><stop offset="100%" stop-color="#78350f"/></linearGradient><linearGradient id="jkKe" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f4c95d"/><stop offset="100%" stop-color="#b45309"/></linearGradient></defs><rect width="120" height="120" rx="14" fill="url(#bgKe)"/><path d="M20 120 C24 88, 96 88, 100 120 Z" fill="url(#jkKe)"/><path d="M46 92 L60 105 L74 92" fill="none" stroke="#fef3c7" stroke-width="2"/><rect x="52" y="76" width="16" height="16" rx="4" fill="#fdba74"/><ellipse cx="60" cy="56" rx="21" ry="25" fill="#fed7aa"/><path d="M31 52 Q39 18 60 21 Q81 18 89 52 L85 70 Q60 44 35 70 Z" fill="#451a03"/><path d="M42 30 Q60 24 78 30" fill="none" stroke="#92400e" stroke-width="1.5" opacity="0.6"/><ellipse cx="51" cy="57" rx="3.8" ry="4.4" fill="#0f172a"/><ellipse cx="69" cy="57" rx="3.8" ry="4.4" fill="#0f172a"/><circle cx="52.2" cy="55.5" r="1.3" fill="#ffffff"/><circle cx="70.2" cy="55.5" r="1.3" fill="#ffffff"/><path d="M54 70 Q60 73 66 70" fill="none" stroke="#9a3412" stroke-width="2.2" stroke-linecap="round"/></svg>`
  },
  {
    id: 'sora_mizuki',
    name: 'Sora Mizuki',
    title: 'Abyssal Cartographer',
    faction: 'royal_armada',
    factionLabel: 'Royal Armada',
    shipClass: 'corsair_frigate',
    shipLabel: 'Survey Sub-Frigate',
    accentHex: '#22d3ee',
    secondaryHex: '#f97316',
    signatureAbility: 'Bathymetric Pulse',
    bio: 'Deep-sea cartographer mapping submerged ruins and ancient harbor beacons beneath the tide.',
    stats: {
      hp: 115,
      maxHp: 115,
      attackPower: 29,
      defenseRating: 18,
      sailingSpeedKnots: 17,
      stealthBonus: 14
    },
    loadout: {
      primaryWeapon: 'Sonar Harpoons',
      secondaryWeapon: 'Flare Buoy',
      hullArmor: 'Pressure-Sealed Brass',
      figurehead: 'Astrolabe Compass',
      sailEmblem: 'royal_armada'
    },
    portraitSvg: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="bg-sora" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#082f49"/><stop offset="100%" stop-color="#22d3ee"/></linearGradient></defs><rect width="120" height="120" rx="14" fill="url(#bg-sora)"/><path d="M20 120 C24 86, 96 86, 100 120 Z" fill="#0f172a"/><path d="M40 92 L60 110 L80 92" fill="#f97316" stroke="#22d3ee" stroke-width="2"/><ellipse cx="60" cy="56" rx="21" ry="25" fill="#ffedd5"/><path d="M32 52 Q36 18 60 20 Q84 18 88 52 L90 74 Q74 44 60 40 Q46 44 30 74 Z" fill="#0e7490"/><rect x="38" y="34" width="44" height="10" rx="5" fill="#0f172a" stroke="#facc15" stroke-width="2"/><circle cx="50" cy="39" r="3" fill="#22d3ee"/><circle cx="70" cy="39" r="3" fill="#22d3ee"/><circle cx="51" cy="57" r="4" fill="#0f172a"/><circle cx="69" cy="57" r="4" fill="#0f172a"/><circle cx="52.2" cy="55.5" r="1.4" fill="#fff"/><circle cx="70.2" cy="55.5" r="1.4" fill="#fff"/><path d="M54 70 Q60 74 66 70" fill="none" stroke="#9a3412" stroke-width="2" stroke-linecap="round"/></svg>`
  }
];
