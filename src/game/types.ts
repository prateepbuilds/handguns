export type GameMode = 'pve' | 'ffa' | 'tdm' | 'private';

export type GamePhase =
  | 'menu'
  | 'lobby'
  | 'countdown'
  | 'playing'
  | 'paused'
  | 'round_won'
  | 'game_over'
  | 'match_ended';

export type MapId =
  | 'training'
  | 'neon_city'
  | 'desert_outpost'
  | 'industrial'
  | 'laboratory'
  | 'outdoor_arena';

export type WeaponCategory =
  | 'pistol'
  | 'revolver'
  | 'assault_rifle'
  | 'smg'
  | 'shotgun'
  | 'sniper'
  | 'heavy';

export type FireMode = 'SEMI' | 'AUTO' | 'BURST';

export type WeaponId =
  | 'viper'
  | 'onyx'
  | 'arx_mk2'
  | 'piranha'
  | 'scatterjaw'
  | 'condor'
  | 'warthog'
  | 'rpg90';

export type WeaponSkinId =
  | 'obsidian'
  | 'cobalt'
  | 'amber'
  | 'crimson'
  | 'emerald'
  | 'titanium_gold';

export type OpticId = 'iron' | 'holo' | 'acog' | 'rail_scope';
export type AttachmentId = 'standard' | 'stabilizer' | 'extended_mag' | 'overclock';
export type TracerColorId = 'cyan' | 'crimson' | 'amber' | 'emerald' | 'violet' | 'white';
export type ReticleStyleId = 'crosshair' | 'dot' | 'chevron' | 'circle';
export type CosmeticEffectId = 'standard' | 'ion_trail' | 'prism_spark';

export interface WeaponCustomization {
  skin: WeaponSkinId;
  optic: OpticId;
  attachment: AttachmentId;
  tracerColor: TracerColorId;
  reticle: ReticleStyleId;
  effect: CosmeticEffectId;
}

export interface WeaponDefinition {
  id: WeaponId;
  name: string;
  category: WeaponCategory;
  description: string;
  unlockLevel: number;
  damage: number;
  fireRate: number; // shots per second
  magazineSize: number;
  reserveMax: number;
  reloadDuration: number; // seconds
  recoil: number;
  spread: number; // radians
  range: number;
  pellets?: number;
  splashRadius?: number;
  fireMode: FireMode;
  defaultColor: number;
}

export interface WeaponRuntimeState {
  id: WeaponId;
  magAmmo: number;
  reserveAmmo: number;
  isReloading: boolean;
  reloadProgress: number;
}

export type EnemyClass =
  | 'scout'
  | 'crasher'
  | 'barrage'
  | 'warden'
  | 'halo'
  | 'shade'
  | 'hoarder'
  | 'vulture'
  | 'camper'
  | 'cutlass'
  | 'boomer';

export type BossClass = 'hydra' | 'twins';

export type PickupKind =
  | 'health'
  | 'armor'
  | 'ammo'
  | 'rapid_fire'
  | 'temp_shield'
  | 'smoke'
  | 'flash'
  | 'cooldown';

export type DifficultyPreset = 'recruit' | 'operative' | 'veteran' | 'nightmare';

export interface CustomWaveConfig {
  id: string;
  name: string;
  waveCount: number;
  enabledEnemies: EnemyClass[];
  difficulty: DifficultyPreset;
  bossFrequency: number; // every N waves (0 = off)
  preferredBoss: BossClass | 'alternating';
  enemyHealthMultiplier: number;
  waveDurationSeconds: number;
  pickupFrequency: number; // 0.5 to 2.0
  difficultySlope: number; // 0.05 to 0.35
}

export type GraphicsQuality = 'low' | 'medium' | 'high';
export type ControlLayout = 'auto' | 'desktop' | 'touch';
export type AimMode = 'pointer' | 'gyro';

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  resolutionScale: number;
  sensitivity: number;
  adsSensitivityMultiplier: number;
  gyroEnabled: boolean;
  arCameraEnabled: boolean;
  musicVolume: number;
  sfxVolume: number;
  uiVolume: number;
  musicMuted: boolean;
  sfxMuted: boolean;
  uiMuted: boolean;
  showRadar: boolean;
  showHitMarkers: boolean;
  compactHud: boolean;
  controlLayout: ControlLayout;
}

export interface PlayerStats {
  totalMatches: number;
  totalEliminations: number;
  matchWins: number;
  matchLosses: number;
  highestWave: number;
  bossesCompleted: number;
  shotsFired: number;
  shotsHit: number;
  totalXp: number;
}

export interface CallingCard {
  id: string;
  title: string;
  subtitle: string;
  accent: string;
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  unlockedAt?: number;
}

export interface PlayerProfile {
  callsign: string;
  selectedCallingCard: string;
  unlockedCallingCards: string[];
  unlockedSkins: WeaponSkinId[];
  unlockedAchievements: Record<string, number>;
  supplyDropsAvailable: number;
  lastDailyClaimAt: number;
  dailyStreak: number;
  primaryWeapon: WeaponId;
  secondaryWeapon: WeaponId;
  customizations: Record<WeaponId, WeaponCustomization>;
  stats: PlayerStats;
}

export interface HighScoreEntry {
  name: string;
  points: number;
  wave: number;
  xp: number;
  wins: number;
  mapId: MapId;
  date: number;
  source: 'local' | 'online';
}

export interface RadarBlip {
  angle: number;
  kind: 'enemy' | 'boss' | 'pickup' | 'ally' | 'rival';
  inFront: boolean;
}

export interface BossHudInfo {
  name: string;
  subtitle: string;
  health: number;
  maxHealth: number;
  phase: number;
}

export type TeamId = 'none' | 'red' | 'blue';

export interface NetworkPlayerSnapshot {
  id: string;
  callsign: string;
  team: TeamId;
  ready: boolean;
  isHost: boolean;
  connected: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  health: number;
  maxHealth: number;
  armor: number;
  kills: number;
  deaths: number;
  score: number;
  weaponId: WeaponId;
  tracerColor: TracerColorId;
  alive: boolean;
  respawnIn: number;
}

export interface NetworkRoomState {
  roomId: string;
  code: string | null;
  mode: 'ffa' | 'tdm';
  isPrivate: boolean;
  mapId: MapId;
  phase: 'lobby' | 'countdown' | 'playing' | 'ended';
  countdownRemaining: number;
  matchRemaining: number;
  maxPlayers: number;
  redScore: number;
  blueScore: number;
  winnerText: string | null;
  players: NetworkPlayerSnapshot[];
}

export interface KillFeedItem {
  id: number;
  killer: string;
  victim: string;
  weaponName: string;
  team: TeamId;
  timestamp: number;
}

export interface HudSnapshot {
  mode: GameMode;
  phase: GamePhase;
  mapId: MapId;
  wave: number;
  waveTimeRemaining: number;
  score: number;
  kills: number;
  deaths: number;
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  activeSlot: 1 | 2;
  primaryWeapon: WeaponRuntimeState;
  secondaryWeapon: WeaponRuntimeState;
  isAds: boolean;
  isScoped: boolean;
  rapidFireRemaining: number;
  tempShieldRemaining: number;
  cooldownBuffRemaining: number;
  smokeRemaining: number;
  flashRemaining: number;
  enemiesAlive: number;
  enemiesRemaining: number;
  bosses: BossHudInfo[];
  hitFlashTick: number;
  damageFlashTick: number;
  pickupToast: string | null;
  pickupToastTick: number;
  arCameraActive: boolean;
  arCameraError: string | null;
  gyroSupported: boolean;
  aimMode: AimMode;
  pointerLocked: boolean;
  radarBlips: RadarBlip[];
  xpEarnedThisMatch: number;
  matchEndReason: string | null;
  networkStatus: 'disconnected' | 'connecting' | 'connected' | 'offline';
  roomState: NetworkRoomState | null;
  localPlayerId: string | null;
  killFeed: KillFeedItem[];
}
