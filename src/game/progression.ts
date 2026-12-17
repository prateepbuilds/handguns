import type {
  AchievementBadge,
  CallingCard,
  CustomWaveConfig,
  GameSettings,
  HighScoreEntry,
  PlayerProfile,
  WeaponId,
  WeaponSkinId,
} from './types';
import { createDefaultCustomization } from './weapons';

const PROFILE_KEY = 'shootar_profile_v2';
const SETTINGS_KEY = 'shootar_settings_v2';
const CUSTOM_WAVE_KEY = 'shootar_custom_wave_v2';
const LOCAL_SCORES_KEY = 'shootar_local_scores_v2';

export const CALLING_CARDS: CallingCard[] = [
  {
    id: 'vanguard_grid',
    title: 'Vanguard Grid',
    subtitle: 'Standard Tactical Division',
    accent: '#06b6d4',
  },
  {
    id: 'crimson_apex',
    title: 'Crimson Apex',
    subtitle: 'Close-Quarters Specialist',
    accent: '#ef4444',
  },
  {
    id: 'solar_flare',
    title: 'Solar Flare',
    subtitle: 'Outpost Perimeter Guard',
    accent: '#f59e0b',
  },
  {
    id: 'phantom_pulse',
    title: 'Phantom Pulse',
    subtitle: 'Boss Hunter Corps',
    accent: '#a855f7',
  },
  {
    id: 'emerald_sentinel',
    title: 'Emerald Sentinel',
    subtitle: 'Precision Sharpshooter',
    accent: '#10b981',
  },
];

export const ACHIEVEMENTS: AchievementBadge[] = [
  {
    id: 'first_contact',
    title: 'First Contact',
    description: 'Eliminate 25 targets across any mode.',
    xpReward: 150,
  },
  {
    id: 'boss_slayer',
    title: 'Titan Breaker',
    description: 'Defeat your first Boss encounter.',
    xpReward: 300,
  },
  {
    id: 'wave_survivor',
    title: 'Wave 5 Survivor',
    description: 'Reach Wave 5 in Solo vs Drones.',
    xpReward: 250,
  },
  {
    id: 'wave_veteran',
    title: 'Wave 10 Veteran',
    description: 'Reach Wave 10 in Solo vs Drones.',
    xpReward: 600,
  },
  {
    id: 'sharpshooter',
    title: 'Laser Precision',
    description: 'Achieve 100 total eliminations.',
    xpReward: 400,
  },
  {
    id: 'arena_victor',
    title: 'Arena Victor',
    description: 'Win 3 matches across any mode.',
    xpReward: 450,
  },
];

export function getLevelFromXp(xp: number): {
  level: number;
  rank: string;
  currentLevelXp: number;
  nextLevelXp: number;
  progress: number;
} {
  let level = 1;
  let remaining = Math.max(0, Math.floor(xp));
  let req = 250;

  while (remaining >= req && level < 50) {
    remaining -= req;
    level++;
    req = Math.round(250 + (level - 1) * 110);
  }

  const rank =
    level >= 30
      ? 'Apex Commander'
      : level >= 20
        ? 'Phantom Marshal'
        : level >= 12
          ? 'Vanguard Captain'
          : level >= 6
            ? 'Tactical Specialist'
            : level >= 3
              ? 'Arena Operative'
              : 'Recruit';

  return {
    level,
    rank,
    currentLevelXp: remaining,
    nextLevelXp: req,
    progress: Math.min(1, remaining / req),
  };
}

export function createDefaultProfile(): PlayerProfile {
  const weaponIds: WeaponId[] = [
    'viper',
    'onyx',
    'arx_mk2',
    'piranha',
    'scatterjaw',
    'condor',
    'warthog',
    'rpg90',
  ];
  const customizations = {} as PlayerProfile['customizations'];
  for (const id of weaponIds) {
    customizations[id] = createDefaultCustomization(id);
  }

  return {
    callsign: 'Operative',
    selectedCallingCard: 'vanguard_grid',
    unlockedCallingCards: ['vanguard_grid'],
    unlockedSkins: ['obsidian', 'cobalt'],
    unlockedAchievements: {},
    supplyDropsAvailable: 1,
    lastDailyClaimAt: 0,
    dailyStreak: 0,
    primaryWeapon: 'arx_mk2',
    secondaryWeapon: 'viper',
    customizations,
    stats: {
      totalMatches: 0,
      totalEliminations: 0,
      matchWins: 0,
      matchLosses: 0,
      highestWave: 0,
      bossesCompleted: 0,
      shotsFired: 0,
      shotsHit: 0,
      totalXp: 0,
    },
  };
}

export function loadProfile(): PlayerProfile {
  const fallback = createDefaultProfile();
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    return {
      ...fallback,
      ...parsed,
      stats: { ...fallback.stats, ...(parsed.stats ?? {}) },
      customizations: {
        ...fallback.customizations,
        ...(parsed.customizations ?? {}),
      },
      unlockedCallingCards:
        parsed.unlockedCallingCards ?? fallback.unlockedCallingCards,
      unlockedSkins: parsed.unlockedSkins ?? fallback.unlockedSkins,
      unlockedAchievements:
        parsed.unlockedAchievements ?? fallback.unlockedAchievements,
    };
  } catch {
    return fallback;
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage errors.
  }
}

export function evaluateAchievements(profile: PlayerProfile): {
  profile: PlayerProfile;
  newlyUnlocked: AchievementBadge[];
} {
  const next = structuredClone(profile);
  const newlyUnlocked: AchievementBadge[] = [];

  const checks: Record<string, boolean> = {
    first_contact: next.stats.totalEliminations >= 25,
    boss_slayer: next.stats.bossesCompleted >= 1,
    wave_survivor: next.stats.highestWave >= 5,
    wave_veteran: next.stats.highestWave >= 10,
    sharpshooter: next.stats.totalEliminations >= 100,
    arena_victor: next.stats.matchWins >= 3,
  };

  for (const badge of ACHIEVEMENTS) {
    if (!next.unlockedAchievements[badge.id] && checks[badge.id]) {
      next.unlockedAchievements[badge.id] = Date.now();
      next.stats.totalXp += badge.xpReward;
      next.supplyDropsAvailable += 1;
      newlyUnlocked.push(badge);
    }
  }

  return { profile: next, newlyUnlocked };
}

export function canClaimDailyReward(profile: PlayerProfile): boolean {
  const now = Date.now();
  return now - profile.lastDailyClaimAt >= 20 * 60 * 60 * 1000;
}

export function claimDailyReward(profile: PlayerProfile): {
  profile: PlayerProfile;
  xpGranted: number;
  dropsGranted: number;
} {
  const next = structuredClone(profile);
  const now = Date.now();
  const within48h = now - next.lastDailyClaimAt < 48 * 60 * 60 * 1000;
  next.dailyStreak = within48h ? (next.dailyStreak % 7) + 1 : 1;
  next.lastDailyClaimAt = now;

  const xpGranted = 150 + next.dailyStreak * 50;
  const dropsGranted = next.dailyStreak % 3 === 0 ? 2 : 1;
  next.stats.totalXp += xpGranted;
  next.supplyDropsAvailable += dropsGranted;

  return { profile: next, xpGranted, dropsGranted };
}

export function openSupplyDrop(profile: PlayerProfile): {
  profile: PlayerProfile;
  rewardLabel: string;
} {
  const next = structuredClone(profile);
  if (next.supplyDropsAvailable <= 0) {
    return { profile: next, rewardLabel: 'No supply drops available' };
  }
  next.supplyDropsAvailable -= 1;

  const allSkins: WeaponSkinId[] = [
    'obsidian',
    'cobalt',
    'amber',
    'crimson',
    'emerald',
    'titanium_gold',
  ];
  const lockedSkins = allSkins.filter((s) => !next.unlockedSkins.includes(s));
  const lockedCards = CALLING_CARDS.filter(
    (c) => !next.unlockedCallingCards.includes(c.id),
  );

  if (lockedSkins.length > 0 && Math.random() < 0.55) {
    const skin = lockedSkins[Math.floor(Math.random() * lockedSkins.length)];
    next.unlockedSkins.push(skin);
    return {
      profile: next,
      rewardLabel: `Unlocked Weapon Skin: ${skin.replace('_', ' ')}`,
    };
  }

  if (lockedCards.length > 0 && Math.random() < 0.6) {
    const card = lockedCards[Math.floor(Math.random() * lockedCards.length)];
    next.unlockedCallingCards.push(card.id);
    return {
      profile: next,
      rewardLabel: `Unlocked Calling Card: ${card.title}`,
    };
  }

  const bonusXp = 220;
  next.stats.totalXp += bonusXp;
  return { profile: next, rewardLabel: `+${bonusXp} Bonus XP` };
}

export const DEFAULT_SETTINGS: GameSettings = {
  graphicsQuality: 'high',
  resolutionScale: 1,
  sensitivity: 1,
  adsSensitivityMultiplier: 0.6,
  gyroEnabled: false,
  arCameraEnabled: false,
  musicVolume: 0.55,
  sfxVolume: 0.8,
  uiVolume: 0.7,
  musicMuted: false,
  sfxMuted: false,
  uiMuted: false,
  showRadar: true,
  showHitMarkers: true,
  compactHud: false,
  controlLayout: 'auto',
};

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<GameSettings>) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors.
  }
}

export const DEFAULT_CUSTOM_WAVE: CustomWaveConfig = {
  id: 'default-pve',
  name: 'Standard Escalation',
  waveCount: 10,
  enabledEnemies: [
    'scout',
    'crasher',
    'barrage',
    'warden',
    'halo',
    'shade',
    'hoarder',
    'vulture',
    'camper',
    'cutlass',
    'boomer',
  ],
  difficulty: 'operative',
  bossFrequency: 3,
  preferredBoss: 'alternating',
  enemyHealthMultiplier: 1.0,
  waveDurationSeconds: 75,
  pickupFrequency: 1.0,
  difficultySlope: 0.14,
};

export function loadCustomWaveConfig(): CustomWaveConfig {
  try {
    const raw = localStorage.getItem(CUSTOM_WAVE_KEY);
    if (!raw) return { ...DEFAULT_CUSTOM_WAVE };
    const parsed = JSON.parse(raw) as Partial<CustomWaveConfig>;
    return {
      ...DEFAULT_CUSTOM_WAVE,
      ...parsed,
      enabledEnemies:
        Array.isArray(parsed.enabledEnemies) && parsed.enabledEnemies.length > 0
          ? parsed.enabledEnemies
          : DEFAULT_CUSTOM_WAVE.enabledEnemies,
    };
  } catch {
    return { ...DEFAULT_CUSTOM_WAVE };
  }
}

export function saveCustomWaveConfig(cfg: CustomWaveConfig): void {
  try {
    localStorage.setItem(CUSTOM_WAVE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage errors.
  }
}

export function loadLocalScores(): HighScoreEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_SCORES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HighScoreEntry[];
    return Array.isArray(parsed)
      ? parsed.sort((a, b) => b.points - a.points).slice(0, 10)
      : [];
  } catch {
    return [];
  }
}

export function recordLocalScore(entry: Omit<HighScoreEntry, 'source'>): HighScoreEntry[] {
  const list = loadLocalScores();
  list.push({ ...entry, source: 'local' });
  const top = list.sort((a, b) => b.points - a.points).slice(0, 10);
  try {
    localStorage.setItem(LOCAL_SCORES_KEY, JSON.stringify(top));
  } catch {
    // Ignore storage errors.
  }
  return top;
}
