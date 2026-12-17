import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AudioManager } from './audio';
import { MAPS } from './maps';
import {
  buildMapEnvironment,
  createBossModel,
  createEnemyModel,
  createPickupModel,
  createPlayerAvatarModel,
  createPortalModel,
  createWeaponMesh,
  type ObstacleBounds,
} from './models';
import type { NetworkManager, ShotBroadcast } from './network';
import type {
  AimMode,
  BossClass,
  BossHudInfo,
  CustomWaveConfig,
  EnemyClass,
  GameMode,
  GamePhase,
  GameSettings,
  HudSnapshot,
  KillFeedItem,
  MapId,
  NetworkRoomState,
  PickupKind,
  PlayerProfile,
  RadarBlip,
  TeamId,
  TracerColorId,
  WeaponId,
  WeaponRuntimeState,
} from './types';
import { getEffectiveWeaponStats, TRACER_COLORS, WEAPONS } from './weapons';

const MAX_HEALTH = 100;
const MAX_ARMOR = 100;
const PLAYER_EYE_Y = 1.7;
const PLAYER_RADIUS = 0.72;
const ARENA_BOUND = 27.5;
const MAX_ACTIVE_ENEMIES = 14;
const DAMAGE_COOLDOWN = 0.28;

// Reusable scratch math (zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _quatScreen = new THREE.Quaternion();
const _quatOffset = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

interface EnemySpec {
  hp: number;
  speed: number;
  damage: number;
  points: number;
  hitRadius: number;
  fireInterval: number;
}

const ENEMY_SPECS: Record<EnemyClass, EnemySpec> = {
  scout: { hp: 50, speed: 5.5, damage: 10, points: 100, hitRadius: 1.05, fireInterval: 3.2 },
  crasher: { hp: 65, speed: 7.4, damage: 18, points: 130, hitRadius: 1.2, fireInterval: 99 },
  barrage: { hp: 110, speed: 4.0, damage: 9, points: 180, hitRadius: 1.35, fireInterval: 3.6 },
  warden: { hp: 220, speed: 2.8, damage: 14, points: 260, hitRadius: 1.55, fireInterval: 2.8 },
  halo: { hp: 55, speed: 9.8, damage: 10, points: 160, hitRadius: 1.15, fireInterval: 2.6 },
  shade: { hp: 80, speed: 6.4, damage: 14, points: 210, hitRadius: 1.1, fireInterval: 3.0 },
  hoarder: { hp: 130, speed: 8.2, damage: 0, points: 320, hitRadius: 1.25, fireInterval: 99 },
  vulture: { hp: 85, speed: 6.2, damage: 12, points: 170, hitRadius: 1.3, fireInterval: 3.4 },
  camper: { hp: 115, speed: 0.4, damage: 24, points: 220, hitRadius: 1.2, fireInterval: 4.4 },
  cutlass: { hp: 70, speed: 8.8, damage: 16, points: 165, hitRadius: 1.15, fireInterval: 99 },
  boomer: { hp: 60, speed: 6.8, damage: 32, points: 190, hitRadius: 1.25, fireInterval: 99 },
};

const ALL_PICKUPS: PickupKind[] = [
  'health',
  'armor',
  'ammo',
  'rapid_fire',
  'temp_shield',
  'smoke',
  'flash',
  'cooldown',
];

interface ActiveEnemy {
  id: number;
  kind: 'enemy' | 'boss';
  enemyClass?: EnemyClass;
  bossClass?: BossClass;
  twinSide?: 'alpha' | 'omega';
  name: string;
  mesh: THREE.Group;
  muzzles: THREE.Object3D[];
  rotorRing?: THREE.Object3D;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  points: number;
  hitRadius: number;
  nextShotAt: number;
  nextSpecialAt: number;
  orbitDir: number;
  age: number;
  stunUntil: number;
  laserLine?: THREE.Line;
}

interface ActivePickup {
  id: number;
  kind: PickupKind;
  mesh: THREE.Group;
  ring: THREE.Object3D;
  age: number;
}

interface EnemyProjectile {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  damage: number;
  age: number;
}

interface LaserTracer {
  line: THREE.Line;
  age: number;
  maxAge: number;
}

interface ActivePortal {
  group: THREE.Group;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  age: number;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  age: number;
  maxAge: number;
}

interface RemoteAvatar {
  id: string;
  team: TeamId;
  group: THREE.Group;
  head: THREE.Object3D;
  beacon: THREE.Mesh;
  targetPos: THREE.Vector3;
  targetYaw: number;
  targetPitch: number;
}

export interface MatchSummaryPayload {
  mode: GameMode;
  won: boolean;
  score: number;
  kills: number;
  deaths: number;
  wave: number;
  bossesKilled: number;
  shotsFired: number;
  shotsHit: number;
  xpEarned: number;
  mapId: MapId;
}

export class ShootAREngine {
  private readonly mountEl: HTMLElement;
  private readonly videoEl: HTMLVideoElement;
  private readonly network: NetworkManager;
  private readonly onHudUpdate: (snapshot: HudSnapshot) => void;
  private readonly onMatchSummary: (summary: MatchSummaryPayload) => void;
  private readonly onContextError: (message: string) => void;

  public readonly audio: AudioManager;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly isSoftwareGl: boolean;

  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private arena: ReturnType<typeof buildMapEnvironment>;

  private profile: PlayerProfile;
  private settings: GameSettings;
  private customWave: CustomWaveConfig;

  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private lastHudPush = 0;

  // Match state
  private mode: GameMode = 'pve';
  private phase: GamePhase = 'menu';
  private mapId: MapId = 'training';
  private wave = 1;
  private waveTimeRemaining = 75;
  private score = 0;
  private kills = 0;
  private deaths = 0;
  private bossesKilledThisMatch = 0;
  private shotsFiredThisMatch = 0;
  private shotsHitThisMatch = 0;
  private xpEarnedThisMatch = 0;
  private matchEndReason: string | null = null;
  private summaryDispatched = false;

  // Player vitals
  private playerPos = new THREE.Vector3(0, PLAYER_EYE_Y, 0);
  private health = MAX_HEALTH;
  private armor = 50;
  private nextDamageAt = 0;

  // Buffs & effects
  private rapidFireRemaining = 0;
  private tempShieldRemaining = 0;
  private cooldownBuffRemaining = 0;
  private smokeRemaining = 0;
  private flashRemaining = 0;

  // Dual weapons & viewmodel
  private activeSlot: 1 | 2 = 1;
  private primaryState: WeaponRuntimeState;
  private secondaryState: WeaponRuntimeState;
  private nextFireAt = 0;
  private isFiringHeld = false;
  private isAds = false;
  private currentFov = 72;
  private recoilKick = 0;
  private weaponGroup: THREE.Group | null = null;

  // PvE entities
  private spawnQueue: EnemyClass[] = [];
  private spawnCooldown = 0;
  private pickupTimer = 5;
  private enemies: ActiveEnemy[] = [];
  private pickups: ActivePickup[] = [];
  private enemyProjectiles: EnemyProjectile[] = [];
  private tracers: LaserTracer[] = [];
  private portals: ActivePortal[] = [];
  private particles: BurstParticle[] = [];
  private nextEntityId = 1;

  // Multiplayer
  private networkStatus: 'disconnected' | 'connecting' | 'connected' | 'offline' = 'disconnected';
  private roomState: NetworkRoomState | null = null;
  private killFeed: KillFeedItem[] = [];
  private remoteAvatars = new Map<string, RemoteAvatar>();
  private lastNetSyncAt = 0;
  private lastServerAlive = true;

  // HUD feedback ticks
  private hitFlashTick = 0;
  private damageFlashTick = 0;
  private pickupToast: string | null = null;
  private pickupToastTick = 0;

  // Camera & input
  private yaw = 0;
  private pitch = 0;
  private targetYaw = 0;
  private targetPitch = 0;
  private pointerLocked = false;
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private readonly keys = new Set<string>();
  private touchMoveVec = { x: 0, y: 0 };

  // Gyro & AR camera
  private gyroSupported = false;
  private aimMode: AimMode = 'pointer';
  private gyroQuat = new THREE.Quaternion();
  private hasGyroReading = false;
  private arCameraActive = false;
  private arCameraError: string | null = null;
  private mediaStream: MediaStream | null = null;

  constructor(options: {
    mountEl: HTMLElement;
    videoEl: HTMLVideoElement;
    profile: PlayerProfile;
    settings: GameSettings;
    customWave: CustomWaveConfig;
    network: NetworkManager;
    onHudUpdate: (snapshot: HudSnapshot) => void;
    onMatchSummary: (summary: MatchSummaryPayload) => void;
    onContextError: (message: string) => void;
  }) {
    this.mountEl = options.mountEl;
    this.videoEl = options.videoEl;
    this.profile = options.profile;
    this.settings = options.settings;
    this.customWave = options.customWave;
    this.network = options.network;
    this.onHudUpdate = options.onHudUpdate;
    this.onMatchSummary = options.onMatchSummary;
    this.onContextError = options.onContextError;

    this.audio = new AudioManager(this.settings);
    this.primaryState = this.createWeaponRuntime(this.profile.primaryWeapon);
    this.secondaryState = this.createWeaponRuntime(this.profile.secondaryWeapon);

    this.isSoftwareGl = ShootAREngine.detectSoftwareWebGL();
    this.gyroSupported =
      typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.graphicsQuality !== 'low',
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.applyQualityToRenderer();

    const width = this.mountEl.clientWidth || window.innerWidth;
    const height = this.mountEl.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.mountEl.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(72, width / height, 0.08, 200);
    this.camera.position.copy(this.playerPos);
    this.scene.add(this.camera);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(
      new RoomEnvironment(),
      0.04,
    ).texture;
    pmrem.dispose();

    this.hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x0f172a, 0.9);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xf8fafc, 1.85);
    this.keyLight.position.set(18, 30, 16);
    this.keyLight.castShadow =
      !this.isSoftwareGl && this.settings.graphicsQuality !== 'low';
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x06b6d4, 1.1);
    this.rimLight.position.set(-20, 12, -22);
    this.scene.add(this.rimLight);

    this.arena = buildMapEnvironment(
      this.scene,
      this.mapId,
      this.renderer.capabilities.getMaxAnisotropy(),
      this.settings.graphicsQuality,
    );
    this.applyMapAtmosphere(this.mapId);
    this.rebuildWeaponViewmodel();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.seedMenuShowcase();
    this.pushHud(true);
    this.scheduleNextTick();
  }

  private static detectSoftwareWebGL(): boolean {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private applyQualityToRenderer(): void {
    const baseDpr = this.isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio || 1, 2);
    const qualityMult =
      this.settings.graphicsQuality === 'low'
        ? 0.72
        : this.settings.graphicsQuality === 'medium'
          ? 0.88
          : 1;
    this.renderer.setPixelRatio(
      Math.max(0.5, baseDpr * qualityMult * this.settings.resolutionScale),
    );
    this.renderer.shadowMap.enabled =
      !this.isSoftwareGl && this.settings.graphicsQuality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  private applyMapAtmosphere(mapId: MapId): void {
    const def = MAPS[mapId];
    this.renderer.setClearColor(def.skyHex, this.arCameraActive ? 0 : 1);
    this.scene.fog = this.arCameraActive
      ? null
      : new THREE.FogExp2(def.fogHex, def.fogDensity);
    this.hemiLight.color.setHex(def.hemiSkyHex);
    this.hemiLight.groundColor.setHex(def.hemiGroundHex);
    this.keyLight.color.setHex(def.keyLightHex);
    this.rimLight.color.setHex(def.accentHex);
  }

  public setMap(mapId: MapId): void {
    if (this.mapId === mapId) return;
    this.mapId = mapId;
    this.rebuildMap();
    this.pushHud(true);
  }

  private rebuildMap(): void {
    this.scene.remove(this.arena.group);
    this.arena = buildMapEnvironment(
      this.scene,
      this.mapId,
      this.renderer.capabilities.getMaxAnisotropy(),
      this.settings.graphicsQuality,
    );
    this.arena.group.visible = !this.arCameraActive;
    this.applyMapAtmosphere(this.mapId);
  }

  private createWeaponRuntime(weaponId: WeaponId): WeaponRuntimeState {
    const custom = this.profile.customizations[weaponId];
    const eff = getEffectiveWeaponStats(weaponId, custom);
    return {
      id: weaponId,
      magAmmo: eff.magazineSize,
      reserveAmmo: eff.reserveMax,
      isReloading: false,
      reloadProgress: 0,
    };
  }

  private getActiveWeaponState(): WeaponRuntimeState {
    return this.activeSlot === 1 ? this.primaryState : this.secondaryState;
  }

  private rebuildWeaponViewmodel(): void {
    if (this.weaponGroup) {
      this.camera.remove(this.weaponGroup);
      this.weaponGroup = null;
    }
    const weaponId = this.getActiveWeaponState().id;
    const custom = this.profile.customizations[weaponId];
    const mesh = createWeaponMesh(weaponId, custom);
    mesh.position.set(0.28, -0.26, -0.52);
    this.camera.add(mesh);
    this.weaponGroup = mesh;
  }

  public updateProfile(profile: PlayerProfile): void {
    const weaponChanged =
      profile.primaryWeapon !== this.profile.primaryWeapon ||
      profile.secondaryWeapon !== this.profile.secondaryWeapon ||
      JSON.stringify(profile.customizations) !==
        JSON.stringify(this.profile.customizations);
    this.profile = profile;
    if (this.phase === 'menu' || this.phase === 'lobby') {
      this.primaryState = this.createWeaponRuntime(profile.primaryWeapon);
      this.secondaryState = this.createWeaponRuntime(profile.secondaryWeapon);
    }
    if (weaponChanged) {
      this.rebuildWeaponViewmodel();
    }
    this.pushHud(true);
  }

  public updateSettings(settings: GameSettings): void {
    const qualityChanged =
      settings.graphicsQuality !== this.settings.graphicsQuality ||
      settings.resolutionScale !== this.settings.resolutionScale;
    this.settings = settings;
    this.audio.updateSettings(settings);
    if (qualityChanged) {
      this.applyQualityToRenderer();
      this.keyLight.castShadow =
        !this.isSoftwareGl && settings.graphicsQuality !== 'low';
      this.rebuildMap();
    }
    if (settings.gyroEnabled && this.gyroSupported) {
      this.aimMode = 'gyro';
    } else if (!settings.gyroEnabled && this.aimMode === 'gyro') {
      this.aimMode = 'pointer';
    }
    this.pushHud(true);
  }

  public updateCustomWave(cfg: CustomWaveConfig): void {
    this.customWave = cfg;
  }

  public handleNetworkStatus(
    status: 'disconnected' | 'connecting' | 'connected' | 'offline',
  ): void {
    this.networkStatus = status;
    this.pushHud(true);
  }

  public handleNetworkRoomUpdate(room: NetworkRoomState | null): void {
    this.roomState = room;
    if (!room) {
      this.clearRemoteAvatars();
      if (this.mode !== 'pve' && this.phase !== 'menu') {
        this.returnToMenu();
      } else {
        this.pushHud(true);
      }
      return;
    }

    this.mode = room.isPrivate ? 'private' : room.mode;
    if (room.mapId !== this.mapId) {
      this.setMap(room.mapId);
    }

    const localId = this.network.getPlayerId();
    const me = room.players.find((p) => p.id === localId);

    if (room.phase === 'lobby') {
      this.phase = 'lobby';
      this.summaryDispatched = false;
      this.clearActors();
      this.clearRemoteAvatars();
    } else if (room.phase === 'countdown') {
      if (this.phase !== 'countdown') {
        this.clearActors();
        this.resetPlayerLoadout();
        this.killFeed = [];
        this.summaryDispatched = false;
        this.audio.startMusic();
        this.audio.setMusicMode('combat');
      }
      this.phase = 'countdown';
      if (me) {
        this.playerPos.set(me.x, me.y, me.z);
        this.yaw = me.yaw;
        this.targetYaw = me.yaw;
        this.pitch = 0;
        this.targetPitch = 0;
      }
    } else if (room.phase === 'playing') {
      this.phase = 'playing';
      if (me) {
        this.health = me.health;
        this.armor = me.armor;
        this.kills = me.kills;
        this.deaths = me.deaths;
        this.score = me.score;
        if (!this.lastServerAlive && me.alive) {
          // Respawned at server spawn
          this.playerPos.set(me.x, me.y, me.z);
          this.yaw = me.yaw;
          this.targetYaw = me.yaw;
          this.primaryState = this.createWeaponRuntime(this.profile.primaryWeapon);
          this.secondaryState = this.createWeaponRuntime(this.profile.secondaryWeapon);
        } else if (this.lastServerAlive && !me.alive) {
          this.damageFlashTick++;
          this.audio.playDamage(false);
        }
        this.lastServerAlive = me.alive;
      }
      this.syncRemoteAvatars(room);
    } else if (room.phase === 'ended') {
      this.phase = 'match_ended';
      this.matchEndReason = room.winnerText ?? 'Match Completed';
      this.isFiringHeld = false;
      this.isAds = false;
      if (document.pointerLockElement) document.exitPointerLock();

      if (!this.summaryDispatched && me) {
        this.summaryDispatched = true;
        const won =
          room.mode === 'ffa'
            ? [...room.players].sort((a, b) => b.score - a.score)[0]?.id === me.id &&
              me.score > 0
            : (me.team === 'red' && room.redScore > room.blueScore) ||
              (me.team === 'blue' && room.blueScore > room.redScore);
        this.xpEarnedThisMatch = me.kills * 45 + (won ? 150 : 50);
        if (won) this.audio.playVictory();
        else this.audio.playDefeat();
        this.onMatchSummary({
          mode: this.mode,
          won,
          score: me.score,
          kills: me.kills,
          deaths: me.deaths,
          wave: 0,
          bossesKilled: 0,
          shotsFired: this.shotsFiredThisMatch,
          shotsHit: this.shotsHitThisMatch,
          xpEarned: this.xpEarnedThisMatch,
          mapId: this.mapId,
        });
      }
    }

    this.pushHud(true);
  }

  public handleNetworkShot(shot: ShotBroadcast): void {
    const localId = this.network.getPlayerId();
    const colorHex = TRACER_COLORS[shot.tracerColor]?.hex ?? 0x22d3ee;
    const start = new THREE.Vector3(...shot.origin);
    const end = new THREE.Vector3(...shot.end);
    if (shot.shooterId !== localId) {
      this.spawnTracer(start, end, colorHex);
    } else if (shot.hitPlayerId) {
      this.hitFlashTick++;
      this.shotsHitThisMatch++;
      this.audio.playHitMarker();
      this.spawnBurst(end, colorHex, 8);
    }
  }

  public handleKillFeedItem(item: KillFeedItem): void {
    this.killFeed = [item, ...this.killFeed].slice(0, 6);
    this.pushHud(true);
  }

  private syncRemoteAvatars(room: NetworkRoomState): void {
    const localId = this.network.getPlayerId();
    const activeIds = new Set<string>();

    for (const p of room.players) {
      if (p.id === localId) continue;
      activeIds.add(p.id);

      let avatar = this.remoteAvatars.get(p.id);
      if (!avatar || avatar.team !== p.team) {
        if (avatar) this.scene.remove(avatar.group);
        const built = createPlayerAvatarModel(p.team);
        built.group.position.set(p.x, 0, p.z);
        this.scene.add(built.group);
        avatar = {
          id: p.id,
          team: p.team,
          group: built.group,
          head: built.head,
          beacon: built.beacon,
          targetPos: new THREE.Vector3(p.x, 0, p.z),
          targetYaw: p.yaw,
          targetPitch: p.pitch,
        };
        this.remoteAvatars.set(p.id, avatar);
      }

      avatar.group.visible = p.alive;
      avatar.targetPos.set(p.x, 0, p.z);
      avatar.targetYaw = p.yaw;
      avatar.targetPitch = p.pitch;
    }

    for (const [id, av] of this.remoteAvatars.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(av.group);
        this.remoteAvatars.delete(id);
      }
    }
  }

  private clearRemoteAvatars(): void {
    for (const av of this.remoteAvatars.values()) {
      this.scene.remove(av.group);
    }
    this.remoteAvatars.clear();
  }

  public startSoloPve(mapId: MapId, startWave = 1): void {
    this.network.leaveRoom();
    this.roomState = null;
    this.mode = 'pve';
    this.setMap(mapId);
    this.clearActors();
    this.clearRemoteAvatars();

    this.audio.startMusic();
    this.audio.setMusicMode('combat');

    this.wave = Math.max(1, startWave);
    this.score = 0;
    this.kills = 0;
    this.deaths = 0;
    this.bossesKilledThisMatch = 0;
    this.shotsFiredThisMatch = 0;
    this.shotsHitThisMatch = 0;
    this.xpEarnedThisMatch = 0;
    this.matchEndReason = null;
    this.summaryDispatched = false;
    this.killFeed = [];

    this.playerPos.set(0, PLAYER_EYE_Y, 0);
    this.yaw = 0;
    this.pitch = 0;
    this.targetYaw = 0;
    this.targetPitch = 0;

    this.resetPlayerLoadout();
    this.setupWave(this.wave);
    this.phase = 'playing';
    this.pushHud(true);
  }

  private resetPlayerLoadout(): void {
    this.health = MAX_HEALTH;
    this.armor = 50;
    this.rapidFireRemaining = 0;
    this.tempShieldRemaining = 0;
    this.cooldownBuffRemaining = 0;
    this.smokeRemaining = 0;
    this.flashRemaining = 0;
    this.activeSlot = 1;
    this.primaryState = this.createWeaponRuntime(this.profile.primaryWeapon);
    this.secondaryState = this.createWeaponRuntime(this.profile.secondaryWeapon);
    this.rebuildWeaponViewmodel();
  }

  private setupWave(waveNum: number): void {
    this.clearActors();
    this.wave = waveNum;
    this.waveTimeRemaining = this.customWave.waveDurationSeconds;
    this.pickupTimer = 4 / this.customWave.pickupFrequency;

    const diffMult =
      this.customWave.difficulty === 'recruit'
        ? 0.78
        : this.customWave.difficulty === 'veteran'
          ? 1.25
          : this.customWave.difficulty === 'nightmare'
            ? 1.55
            : 1.0;

    const totalCount = Math.min(
      36,
      Math.round((6 + waveNum * 3 * (1 + this.customWave.difficultySlope)) * diffMult),
    );
    const pool =
      this.customWave.enabledEnemies.length > 0
        ? this.customWave.enabledEnemies
        : (['scout', 'crasher', 'barrage'] as EnemyClass[]);

    this.spawnQueue = [];
    for (let i = 0; i < totalCount; i++) {
      const cls = pool[Math.floor(Math.random() * pool.length)];
      this.spawnQueue.push(cls);
    }
    this.spawnCooldown = 0.6;

    // Boss wave check
    if (
      this.customWave.bossFrequency > 0 &&
      waveNum % this.customWave.bossFrequency === 0
    ) {
      const bossChoice: BossClass =
        this.customWave.preferredBoss === 'alternating'
          ? Math.floor(waveNum / this.customWave.bossFrequency) % 2 === 1
            ? 'hydra'
            : 'twins'
          : this.customWave.preferredBoss;
      this.spawnBossEncounter(bossChoice, waveNum);
    }

    // Seed 2 starter pickups around arena
    this.spawnPickup('ammo');
    this.spawnPickup(Math.random() > 0.5 ? 'armor' : 'health');
  }

  public advanceNextWave(): void {
    if (this.mode !== 'pve') return;
    if (this.wave >= this.customWave.waveCount) {
      this.finishPveMatch(true, 'All Waves Cleared!');
      return;
    }
    this.setupWave(this.wave + 1);
    this.phase = 'playing';
    this.pushHud(true);
  }

  public togglePause(): void {
    if (this.mode !== 'pve') return;
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.isFiringHeld = false;
      this.isAds = false;
      if (document.pointerLockElement) document.exitPointerLock();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
    }
    this.pushHud(true);
  }

  public returnToMenu(): void {
    if (document.pointerLockElement) document.exitPointerLock();
    this.isFiringHeld = false;
    this.isAds = false;
    this.clearActors();
    this.clearRemoteAvatars();
    this.phase = 'menu';
    this.audio.setMusicMode('menu');
    this.playerPos.set(0, PLAYER_EYE_Y, 0);
    this.camera.position.copy(this.playerPos);
    this.seedMenuShowcase();
    this.pushHud(true);
  }

  public switchWeaponSlot(slot: 1 | 2): void {
    if (this.activeSlot === slot) return;
    this.activeSlot = slot;
    this.rebuildWeaponViewmodel();
    this.audio.playUiClick();
    this.pushHud(true);
  }

  public triggerReload(): void {
    if (this.phase !== 'playing') return;
    const state = this.getActiveWeaponState();
    const custom = this.profile.customizations[state.id];
    const eff = getEffectiveWeaponStats(state.id, custom);
    if (
      state.isReloading ||
      state.magAmmo >= eff.magazineSize ||
      state.reserveAmmo <= 0
    ) {
      return;
    }
    state.isReloading = true;
    state.reloadProgress = 0;
    this.audio.playReload();
    this.pushHud(true);
  }

  public setAds(active: boolean): void {
    this.isAds = active && this.phase === 'playing';
  }

  public setTouchMove(x: number, y: number): void {
    this.touchMoveVec.x = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMoveVec.y = THREE.MathUtils.clamp(y, -1, 1);
  }

  public setFiringHeld(held: boolean): void {
    this.isFiringHeld = held;
    if (held && this.phase === 'playing') {
      this.audio.startMusic();
      this.tryShoot();
    }
  }

  public async toggleGyroAim(): Promise<void> {
    if (this.aimMode === 'gyro') {
      this.aimMode = 'pointer';
      this.pushHud(true);
      return;
    }
    const DevOrient = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof DevOrient?.requestPermission === 'function') {
      try {
        const res = await DevOrient.requestPermission();
        if (res !== 'granted') return;
      } catch {
        return;
      }
    }
    this.aimMode = 'gyro';
    this.pushHud(true);
  }

  public requestPointerLock(): void {
    if (
      this.phase === 'playing' &&
      this.aimMode === 'pointer' &&
      typeof this.renderer.domElement.requestPointerLock === 'function'
    ) {
      try {
        this.renderer.domElement.requestPointerLock();
      } catch {
        // Blocked in restricted iframes.
      }
    }
  }

  public async toggleArCamera(): Promise<void> {
    if (this.arCameraActive) {
      this.stopArCamera();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      this.arCameraError = 'Camera API unavailable in this browser.';
      this.pushHud(true);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      this.mediaStream = stream;
      this.videoEl.srcObject = stream;
      await this.videoEl.play();
      this.arCameraActive = true;
      this.arCameraError = null;
      this.arena.group.visible = false;
      this.applyMapAtmosphere(this.mapId);
      this.pushHud(true);
    } catch {
      this.arCameraError =
        'Camera permission denied or no webcam found. Using 3D Arena.';
      this.pushHud(true);
    }
  }

  public stopArCamera(): void {
    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) track.stop();
      this.mediaStream = null;
    }
    this.videoEl.srcObject = null;
    this.arCameraActive = false;
    this.arena.group.visible = true;
    this.applyMapAtmosphere(this.mapId);
    this.pushHud(true);
  }

  public tryShoot(): void {
    if (this.phase !== 'playing') return;
    if (this.mode !== 'pve' && this.roomState) {
      const me = this.roomState.players.find(
        (p) => p.id === this.network.getPlayerId(),
      );
      if (me && !me.alive) return;
    }

    const wState = this.getActiveWeaponState();
    if (wState.isReloading) return;
    if (wState.magAmmo <= 0) {
      this.triggerReload();
      return;
    }

    const nowSec = performance.now() / 1000;
    if (nowSec < this.nextFireAt) return;

    const custom = this.profile.customizations[wState.id];
    const eff = getEffectiveWeaponStats(wState.id, custom);
    const rapid = this.rapidFireRemaining > 0;
    const coolBuff = this.cooldownBuffRemaining > 0 ? 0.78 : 1;
    const rate = eff.fireRate * (rapid ? 1.65 : 1) / coolBuff;
    this.nextFireAt = nowSec + 1 / rate;

    wState.magAmmo--;
    this.shotsFiredThisMatch++;
    this.recoilKick = Math.min(0.14, this.recoilKick + eff.recoil * 1.45);
    this.targetPitch = THREE.MathUtils.clamp(
      this.targetPitch + eff.recoil * 0.45,
      -1.38,
      1.38,
    );
    this.audio.playWeaponFire(eff.category, rapid);

    this.camera.getWorldDirection(_forward);
    const origin = this.camera.position.clone();
    if (this.weaponGroup) {
      _v1.set(0.18, -0.14, -0.9).applyQuaternion(this.camera.quaternion).add(this.camera.position);
    } else {
      _v1.copy(origin).addScaledVector(_forward, 0.8);
    }

    if (this.mode !== 'pve') {
      this.network.sendShot({
        originX: origin.x,
        originY: origin.y,
        originZ: origin.z,
        dirX: _forward.x,
        dirY: _forward.y,
        dirZ: _forward.z,
        weaponId: wState.id,
        tracerColor: custom.tracerColor,
      });
      const wallDist = this.raycastObstaclesDistance(
        origin,
        _forward,
        eff.range,
      );
      const endPoint = origin.clone().addScaledVector(_forward, wallDist);
      this.spawnTracer(_v1, endPoint, eff.tracerHex);
    } else {
      this.resolvePveShot(origin, _v1, _forward, eff);
    }

    if (wState.magAmmo === 0 && wState.reserveAmmo > 0) {
      this.triggerReload();
    }
    this.pushHud(true);
  }

  private resolvePveShot(
    rayOrigin: THREE.Vector3,
    muzzleOrigin: THREE.Vector3,
    baseDir: THREE.Vector3,
    eff: ReturnType<typeof getEffectiveWeaponStats>,
  ): void {
    const pellets = eff.pellets ?? 1;
    const spread = this.isAds ? eff.adsSpread : eff.spread;
    let anyHit = false;
    let lastEnd = rayOrigin.clone().addScaledVector(baseDir, eff.range);

    for (let p = 0; p < pellets; p++) {
      const dir = baseDir.clone();
      if (spread > 0) {
        dir.x += (Math.random() - 0.5) * spread;
        dir.y += (Math.random() - 0.5) * spread;
        dir.z += (Math.random() - 0.5) * spread;
        dir.normalize();
      }

      let maxDist = this.raycastObstaclesDistance(rayOrigin, dir, eff.range);
      // Floor intersection
      if (dir.y < -0.001) {
        const floorT = -rayOrigin.y / dir.y;
        if (floorT > 0 && floorT < maxDist) maxDist = floorT;
      }

      let hitEnemy: ActiveEnemy | null = null;
      let hitPickup: ActivePickup | null = null;
      let bestT = maxDist;

      for (const e of this.enemies) {
        const t = ShootAREngine.raySphereDistance(
          rayOrigin,
          dir,
          e.mesh.position,
          e.hitRadius,
        );
        if (t !== null && t < bestT) {
          bestT = t;
          hitEnemy = e;
          hitPickup = null;
        }
      }

      for (const pk of this.pickups) {
        const t = ShootAREngine.raySphereDistance(
          rayOrigin,
          dir,
          pk.mesh.position,
          1.2,
        );
        if (t !== null && t < bestT) {
          bestT = t;
          hitPickup = pk;
          hitEnemy = null;
        }
      }

      const endPoint = rayOrigin.clone().addScaledVector(dir, bestT);
      lastEnd = endPoint;
      this.spawnTracer(muzzleOrigin, endPoint, eff.tracerHex);

      if (hitPickup) {
        anyHit = true;
        this.collectPickup(hitPickup);
      } else if (hitEnemy) {
        anyHit = true;
        this.damageEnemy(hitEnemy, eff.damage);
      }
    }

    if (eff.splashRadius && eff.splashRadius > 0) {
      this.audio.playExplosion(true);
      this.spawnBurst(lastEnd, eff.tracerHex, 20);
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        const d = e.mesh.position.distanceTo(lastEnd);
        if (d <= eff.splashRadius) {
          const mult = 1 - d / eff.splashRadius;
          this.damageEnemy(e, eff.damage * 0.75 * mult);
        }
      }
    }

    if (anyHit) {
      this.shotsHitThisMatch++;
      this.hitFlashTick++;
      this.audio.playHitMarker();
    }
  }

  private damageEnemy(enemy: ActiveEnemy, amount: number): void {
    let dmg = amount;
    if (enemy.enemyClass === 'warden') {
      dmg *= 0.75;
    }
    enemy.hp -= dmg;
    this.spawnBurst(enemy.mesh.position, 0x38bdf8, 6);

    if (enemy.hp <= 0) {
      const idx = this.enemies.indexOf(enemy);
      if (idx >= 0) {
        this.scene.remove(enemy.mesh);
        if (enemy.laserLine) this.scene.remove(enemy.laserLine);
        this.enemies.splice(idx, 1);
      }

      this.score += enemy.points;
      this.kills += 1;
      this.xpEarnedThisMatch += enemy.kind === 'boss' ? 180 : 25;
      this.audio.playExplosion(enemy.kind === 'boss');
      this.spawnBurst(
        enemy.mesh.position,
        enemy.kind === 'boss' ? 0xf59e0b : 0xef4444,
        enemy.kind === 'boss' ? 28 : 14,
      );

      if (enemy.kind === 'boss') {
        this.bossesKilledThisMatch++;
      } else if (enemy.enemyClass === 'hoarder') {
        this.spawnPickup('ammo', enemy.mesh.position.clone().setY(1.4));
        this.spawnPickup('health', enemy.mesh.position.clone().add(new THREE.Vector3(1.4, 1.4, 0)));
      }
    }
  }

  private collectPickup(pk: ActivePickup): void {
    const idx = this.pickups.indexOf(pk);
    if (idx >= 0) {
      this.scene.remove(pk.mesh);
      this.pickups.splice(idx, 1);
    }

    this.audio.playPickup(pk.kind);
    this.spawnBurst(pk.mesh.position, 0x22d3ee, 10);

    let toast = '';
    if (pk.kind === 'health') {
      this.health = Math.min(MAX_HEALTH, this.health + 35);
      toast = '+35 Health';
    } else if (pk.kind === 'armor') {
      this.armor = Math.min(MAX_ARMOR, this.armor + 45);
      toast = '+45 Armor';
    } else if (pk.kind === 'ammo') {
      const pEff = getEffectiveWeaponStats(
        this.primaryState.id,
        this.profile.customizations[this.primaryState.id],
      );
      const sEff = getEffectiveWeaponStats(
        this.secondaryState.id,
        this.profile.customizations[this.secondaryState.id],
      );
      this.primaryState.reserveAmmo = Math.min(
        pEff.reserveMax,
        this.primaryState.reserveAmmo + pEff.magazineSize * 2,
      );
      this.secondaryState.reserveAmmo = Math.min(
        sEff.reserveMax,
        this.secondaryState.reserveAmmo + sEff.magazineSize * 2,
      );
      toast = 'Ammo Resupplied';
    } else if (pk.kind === 'rapid_fire') {
      this.rapidFireRemaining = 10;
      toast = 'Rapid Fire Overdrive (10s)';
    } else if (pk.kind === 'temp_shield') {
      this.tempShieldRemaining = 9;
      toast = 'Temp Shield Active (9s)';
    } else if (pk.kind === 'smoke') {
      this.smokeRemaining = 7;
      toast = 'Smoke Veil Stealth (7s)';
    } else if (pk.kind === 'flash') {
      this.flashRemaining = 1.1;
      const now = performance.now() / 1000;
      for (const e of this.enemies) {
        if (e.mesh.position.distanceTo(this.playerPos) < 28) {
          e.stunUntil = now + 3.5;
        }
      }
      toast = 'EMP Flash Stun';
    } else if (pk.kind === 'cooldown') {
      this.cooldownBuffRemaining = 12;
      toast = 'Cooldown Overclock (12s)';
    }

    this.pickupToast = toast;
    this.pickupToastTick++;
    this.score += 50;
  }

  private spawnEnemy(cls: EnemyClass): void {
    const spec = ENEMY_SPECS[cls];
    const waveMult =
      (1 + (this.wave - 1) * this.customWave.difficultySlope) *
      this.customWave.enemyHealthMultiplier;
    const angle = Math.random() * Math.PI * 2;
    const radius = THREE.MathUtils.randFloat(14, 26);
    const height =
      cls === 'camper'
        ? 1.2
        : cls === 'vulture'
          ? THREE.MathUtils.randFloat(6.5, 9.5)
          : THREE.MathUtils.randFloat(2.0, 5.2);

    const pos = new THREE.Vector3(
      Math.cos(angle) * radius,
      height,
      Math.sin(angle) * radius,
    );

    const portal = createPortalModel();
    portal.group.position.copy(pos);
    portal.group.lookAt(this.playerPos);
    this.scene.add(portal.group);
    this.portals.push({ ...portal, age: 0 });

    const rig = createEnemyModel(cls);
    rig.group.position.copy(pos);
    rig.group.lookAt(this.playerPos);
    this.scene.add(rig.group);

    let laserLine: THREE.Line | undefined;
    if (cls === 'camper') {
      const geo = new THREE.BufferGeometry().setFromPoints([
        pos.clone(),
        this.playerPos.clone(),
      ]);
      laserLine = new THREE.Line(
        geo,
        new THREE.LineBasicMaterial({
          color: 0xf43f5e,
          transparent: true,
          opacity: 0.45,
        }),
      );
      this.scene.add(laserLine);
    }

    const now = performance.now() / 1000;
    this.enemies.push({
      id: this.nextEntityId++,
      kind: 'enemy',
      enemyClass: cls,
      name: cls.charAt(0).toUpperCase() + cls.slice(1),
      mesh: rig.group,
      muzzles: rig.muzzle ? [rig.muzzle] : [],
      rotorRing: rig.rotorRing,
      hp: Math.round(spec.hp * waveMult),
      maxHp: Math.round(spec.hp * waveMult),
      speed: spec.speed * (1 + Math.min(0.45, (this.wave - 1) * 0.04)),
      damage: spec.damage,
      points: spec.points,
      hitRadius: spec.hitRadius,
      nextShotAt: now + THREE.MathUtils.randFloat(1.4, spec.fireInterval),
      nextSpecialAt: now + THREE.MathUtils.randFloat(3.5, 6),
      orbitDir: Math.random() > 0.5 ? 1 : -1,
      age: 0,
      stunUntil: 0,
      laserLine,
    });
  }

  private spawnBossEncounter(bossClass: BossClass, waveNum: number): void {
    this.audio.playBossIntro();
    const scaleHp =
      (1 + waveNum * 0.25) * this.customWave.enemyHealthMultiplier;
    const now = performance.now() / 1000;

    if (bossClass === 'hydra') {
      const pos = new THREE.Vector3(0, 5.2, -22);
      const rig = createBossModel('hydra');
      rig.group.position.copy(pos);
      this.scene.add(rig.group);
      const hp = Math.round(720 * scaleHp);
      this.enemies.push({
        id: this.nextEntityId++,
        kind: 'boss',
        bossClass: 'hydra',
        name: 'HYDRA-01',
        mesh: rig.group,
        muzzles: rig.muzzles,
        rotorRing: rig.rotorRing,
        hp,
        maxHp: hp,
        speed: 3.4,
        damage: 16,
        points: 1200,
        hitRadius: 2.9,
        nextShotAt: now + 2.2,
        nextSpecialAt: now + 7,
        orbitDir: 1,
        age: 0,
        stunUntil: 0,
      });
    } else {
      const sides: Array<'alpha' | 'omega'> = ['alpha', 'omega'];
      sides.forEach((side, idx) => {
        const pos = new THREE.Vector3(idx === 0 ? -12 : 12, 4.6, -20);
        const rig = createBossModel('twins', side);
        rig.group.position.copy(pos);
        this.scene.add(rig.group);
        const hp = Math.round(420 * scaleHp);
        this.enemies.push({
          id: this.nextEntityId++,
          kind: 'boss',
          bossClass: 'twins',
          twinSide: side,
          name: side === 'alpha' ? 'TWIN ALPHA' : 'TWIN OMEGA',
          mesh: rig.group,
          muzzles: rig.muzzles,
          rotorRing: rig.rotorRing,
          hp,
          maxHp: hp,
          speed: side === 'alpha' ? 5.6 : 4.2,
          damage: 14,
          points: 750,
          hitRadius: 2.1,
          nextShotAt: now + 2.0 + idx * 0.8,
          nextSpecialAt: now + 6,
          orbitDir: idx === 0 ? 1 : -1,
          age: 0,
          stunUntil: 0,
        });
      });
    }
  }

  private spawnPickup(kind?: PickupKind, customPos?: THREE.Vector3): void {
    const chosen =
      kind ?? ALL_PICKUPS[Math.floor(Math.random() * ALL_PICKUPS.length)];
    const angle = Math.random() * Math.PI * 2;
    const r = THREE.MathUtils.randFloat(6, 21);
    const pos =
      customPos ?? new THREE.Vector3(Math.cos(angle) * r, 1.4, Math.sin(angle) * r);
    const model = createPickupModel(chosen);
    model.group.position.copy(pos);
    this.scene.add(model.group);
    this.pickups.push({
      id: this.nextEntityId++,
      kind: chosen,
      mesh: model.group,
      ring: model.ring,
      age: 0,
    });
  }

  private seedMenuShowcase(): void {
    this.clearActors();
    const d1 = createEnemyModel('barrage');
    d1.group.position.set(6, 2.8, -14);
    this.scene.add(d1.group);
    this.enemies.push({
      id: this.nextEntityId++,
      kind: 'enemy',
      enemyClass: 'barrage',
      name: 'Barrage',
      mesh: d1.group,
      muzzles: [],
      rotorRing: d1.rotorRing,
      hp: 100,
      maxHp: 100,
      speed: 0,
      damage: 0,
      points: 0,
      hitRadius: 1.2,
      nextShotAt: 99999,
      nextSpecialAt: 99999,
      orbitDir: 1,
      age: 0,
      stunUntil: 0,
    });

    const d2 = createEnemyModel('halo');
    d2.group.position.set(-5.5, 2.2, -13);
    this.scene.add(d2.group);
    this.enemies.push({
      id: this.nextEntityId++,
      kind: 'enemy',
      enemyClass: 'halo',
      name: 'Halo',
      mesh: d2.group,
      muzzles: [],
      rotorRing: d2.rotorRing,
      hp: 100,
      maxHp: 100,
      speed: 0,
      damage: 0,
      points: 0,
      hitRadius: 1.2,
      nextShotAt: 99999,
      nextSpecialAt: 99999,
      orbitDir: -1,
      age: 0,
      stunUntil: 0,
    });
  }

  private clearActors(): void {
    for (const e of this.enemies) {
      this.scene.remove(e.mesh);
      if (e.laserLine) this.scene.remove(e.laserLine);
    }
    this.enemies = [];
    for (const pk of this.pickups) this.scene.remove(pk.mesh);
    this.pickups = [];
    for (const pr of this.enemyProjectiles) this.scene.remove(pr.mesh);
    this.enemyProjectiles = [];
    for (const tr of this.tracers) this.scene.remove(tr.line);
    this.tracers = [];
    for (const p of this.portals) this.scene.remove(p.group);
    this.portals = [];
    for (const pt of this.particles) this.scene.remove(pt.mesh);
    this.particles = [];
    this.spawnQueue = [];
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('wheel', this.handleWheel, { passive: true });
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    window.addEventListener('deviceorientation', this.handleDeviceOrientation);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('wheel', this.handleWheel);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    window.removeEventListener('deviceorientation', this.handleDeviceOrientation);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    canvas.removeEventListener('contextmenu', this.handleContextMenu);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private readonly handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private readonly handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.onContextError('WebGL context interrupted. Recovering...');
  };

  private readonly handleContextRestored = (): void => {
    this.onContextError('');
  };

  private readonly handleResize = (): void => {
    if (this.disposed) return;
    const width = this.mountEl.clientWidth || window.innerWidth;
    const height = this.mountEl.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private readonly handlePointerLockChange = (): void => {
    this.pointerLocked =
      document.pointerLockElement === this.renderer.domElement;
    this.pushHud(true);
  };

  private readonly handleWheel = (e: WheelEvent): void => {
    if (this.phase !== 'playing') return;
    if (Math.abs(e.deltaY) > 4) {
      this.switchWeaponSlot(this.activeSlot === 1 ? 2 : 1);
    }
  };

  private readonly handlePointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    this.audio.startMusic();

    if (e.button === 2) {
      this.setAds(true);
      return;
    }

    if (e.button === 0 || e.pointerType === 'touch') {
      this.isDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      if (e.pointerType === 'mouse' && e.button === 0) {
        this.setFiringHeld(true);
      }
    }
  };

  private readonly handlePointerMove = (e: PointerEvent): void => {
    if (this.phase !== 'playing' || this.aimMode !== 'pointer') return;
    const adsScale = this.isAds ? this.settings.adsSensitivityMultiplier : 1;
    const sens = 0.0022 * this.settings.sensitivity * adsScale;

    if (this.pointerLocked) {
      this.targetYaw -= e.movementX * sens;
      this.targetPitch = THREE.MathUtils.clamp(
        this.targetPitch - e.movementY * sens,
        -1.38,
        1.38,
      );
      return;
    }

    if (this.isDragging) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.targetYaw -= dx * sens * 1.8;
      this.targetPitch = THREE.MathUtils.clamp(
        this.targetPitch - dy * sens * 1.8,
        -1.38,
        1.38,
      );
    }
  };

  private readonly handlePointerUp = (e: PointerEvent): void => {
    if (e.button === 2) {
      this.setAds(false);
    }
    this.isDragging = false;
    this.setFiringHeld(false);
  };

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement ||
      e.target instanceof HTMLSelectElement
    ) {
      return;
    }
    this.keys.add(e.code);

    if (this.phase === 'playing') {
      if (e.code === 'Digit1') this.switchWeaponSlot(1);
      else if (e.code === 'Digit2' || e.code === 'KeyQ') {
        this.switchWeaponSlot(this.activeSlot === 1 ? 2 : 1);
      } else if (e.code === 'KeyR') {
        this.triggerReload();
      } else if (e.code === 'Space') {
        e.preventDefault();
        this.setFiringHeld(true);
      } else if (e.code === 'KeyE' || e.code === 'ShiftLeft') {
        this.setAds(!this.isAds);
      }
    }

    if (
      (e.code === 'KeyP' || e.code === 'Escape') &&
      (this.phase === 'playing' || this.phase === 'paused') &&
      this.mode === 'pve'
    ) {
      if (this.phase === 'playing' && !this.pointerLocked) {
        this.togglePause();
      } else if (this.phase === 'paused') {
        this.togglePause();
      }
    }
  };

  private readonly handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'Space') {
      this.setFiringHeld(false);
    }
  };

  private readonly handleDeviceOrientation = (e: DeviceOrientationEvent): void => {
    if (e.alpha === null || e.beta === null || e.gamma === null) return;
    const alpha = THREE.MathUtils.degToRad(e.alpha);
    const beta = THREE.MathUtils.degToRad(e.beta);
    const gamma = THREE.MathUtils.degToRad(e.gamma);
    const orient = THREE.MathUtils.degToRad(
      typeof window.orientation === 'number' ? window.orientation : 0,
    );
    _euler.set(beta, alpha, -gamma, 'YXZ');
    this.gyroQuat.setFromEuler(_euler);
    this.gyroQuat.multiply(_quatOffset);
    _quatScreen.setFromAxisAngle(_up.set(0, 0, 1), -orient);
    this.gyroQuat.multiply(_quatScreen);
    this.hasGyroReading = true;
  };

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        this.frameId = requestAnimationFrame(this.tick);
      });
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private readonly tick = (nowMs: number): void => {
    if (this.disposed) return;

    const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastTime) / 1000));
    this.lastTime = nowMs;

    this.updateCameraAndMovement(dt);
    this.updateWeaponViewmodel(dt);

    if (this.phase === 'menu') {
      for (const e of this.enemies) {
        e.age += dt;
        e.mesh.lookAt(this.playerPos);
        e.rotorRing?.rotateY(dt * 3.2);
        e.mesh.position.y = 2.6 + Math.sin(e.age * 1.8) * 0.4;
      }
    } else if (this.phase === 'playing') {
      this.updateReloads(dt);
      this.updateBuffs(dt);
      if (this.isFiringHeld) {
        const wDef = WEAPONS[this.getActiveWeaponState().id];
        if (wDef.fireMode === 'AUTO') {
          this.tryShoot();
        }
      }

      if (this.mode === 'pve') {
        this.updatePveWave(dt, nowMs / 1000);
        this.updateEnemyProjectiles(dt);
        this.updatePickups(dt);
      } else {
        this.updateMultiplayerSync(dt, nowMs);
      }
    }

    this.updateTracers(dt);
    this.updatePortals(dt);
    this.updateParticles(dt);

    this.arena.horizonRing.rotation.z += dt * 0.1;
    this.arena.stars.rotation.y += dt * 0.01;

    this.renderer.render(this.scene, this.camera);

    if (nowMs - this.lastHudPush > 80) {
      this.pushHud(false);
      this.lastHudPush = nowMs;
    }

    this.scheduleNextTick();
  };

  private updateCameraAndMovement(dt: number): void {
    if (this.phase === 'menu' || this.phase === 'lobby') {
      this.yaw += dt * 0.16;
      _euler.set(0.05 * Math.sin(this.yaw * 0.7), this.yaw, 0, 'YXZ');
      this.camera.quaternion.setFromEuler(_euler);
      this.camera.position.set(0, 2.1, 0);
      return;
    }

    if (this.phase !== 'playing' && this.phase !== 'countdown') return;

    if (this.aimMode === 'gyro' && this.hasGyroReading) {
      this.camera.quaternion.slerp(this.gyroQuat, 1 - Math.exp(-16 * dt));
    } else {
      const turnSpeed = 2.1 * this.settings.sensitivity;
      if (this.keys.has('ArrowLeft')) this.targetYaw += turnSpeed * dt;
      if (this.keys.has('ArrowRight')) this.targetYaw -= turnSpeed * dt;
      if (this.keys.has('ArrowUp')) {
        this.targetPitch = Math.min(1.38, this.targetPitch + turnSpeed * dt);
      }
      if (this.keys.has('ArrowDown')) {
        this.targetPitch = Math.max(-1.38, this.targetPitch - turnSpeed * dt);
      }

      this.yaw = THREE.MathUtils.damp(this.yaw, this.targetYaw, 22, dt);
      this.pitch = THREE.MathUtils.damp(this.pitch, this.targetPitch, 22, dt);
      _euler.set(this.pitch, this.yaw, 0, 'YXZ');
      this.camera.quaternion.setFromEuler(_euler);
    }

    // ADS FOV smoothing
    const wState = this.getActiveWeaponState();
    const eff = getEffectiveWeaponStats(
      wState.id,
      this.profile.customizations[wState.id],
    );
    const targetFov = this.isAds ? eff.adsFov : 72;
    if (Math.abs(this.currentFov - targetFov) > 0.1) {
      this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 14, dt);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    if (this.phase === 'playing') {
      // WASD + Touch movement
      let moveZ = 0;
      let moveX = 0;
      if (this.keys.has('KeyW')) moveZ += 1;
      if (this.keys.has('KeyS')) moveZ -= 1;
      if (this.keys.has('KeyD')) moveX += 1;
      if (this.keys.has('KeyA')) moveX -= 1;
      moveX += this.touchMoveVec.x;
      moveZ += this.touchMoveVec.y;

      const len = Math.hypot(moveX, moveZ);
      if (len > 0.05) {
        const speed = this.isAds ? 6.2 : 9.4;
        const normX = moveX / Math.max(1, len);
        const normZ = moveZ / Math.max(1, len);

        _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

        const nextX =
          this.playerPos.x +
          (_forward.x * normZ + _right.x * normX) * speed * dt;
        const nextZ =
          this.playerPos.z +
          (_forward.z * normZ + _right.z * normX) * speed * dt;

        this.movePlayerWithCollisions(nextX, nextZ);
      }
    }

    this.camera.position.copy(this.playerPos);
  }

  private movePlayerWithCollisions(nextX: number, nextZ: number): void {
    let x = THREE.MathUtils.clamp(nextX, -ARENA_BOUND, ARENA_BOUND);
    let z = THREE.MathUtils.clamp(nextZ, -ARENA_BOUND, ARENA_BOUND);

    for (const obs of this.arena.obstacles) {
      const closestX = THREE.MathUtils.clamp(x, obs.minX, obs.maxX);
      const closestZ = THREE.MathUtils.clamp(z, obs.minZ, obs.maxZ);
      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < PLAYER_RADIUS * PLAYER_RADIUS) {
        const dist = Math.sqrt(distSq) || 0.001;
        const push = PLAYER_RADIUS - dist;
        x += (dx / dist) * push;
        z += (dz / dist) * push;
      }
    }

    this.playerPos.x = x;
    this.playerPos.z = z;
  }

  private updateWeaponViewmodel(dt: number): void {
    if (!this.weaponGroup) return;
    this.weaponGroup.visible =
      this.phase === 'playing' &&
      !(this.isAds && this.profile.customizations[this.getActiveWeaponState().id].optic === 'rail_scope');
    this.recoilKick = THREE.MathUtils.damp(this.recoilKick, 0, 14, dt);

    const wState = this.getActiveWeaponState();
    const reloadTilt = wState.isReloading
      ? Math.sin(wState.reloadProgress * Math.PI) * 0.65
      : 0;
    const targetX = this.isAds ? 0 : 0.28;
    const targetY = this.isAds ? -0.17 : -0.25;
    const targetZ = (this.isAds ? -0.44 : -0.52) + this.recoilKick;

    this.weaponGroup.position.x = THREE.MathUtils.damp(
      this.weaponGroup.position.x,
      targetX,
      16,
      dt,
    );
    this.weaponGroup.position.y = THREE.MathUtils.damp(
      this.weaponGroup.position.y,
      targetY - reloadTilt * 0.14,
      16,
      dt,
    );
    this.weaponGroup.position.z = THREE.MathUtils.damp(
      this.weaponGroup.position.z,
      targetZ,
      18,
      dt,
    );
    this.weaponGroup.rotation.x = this.recoilKick * 0.9 - reloadTilt;
  }

  private updateReloads(dt: number): void {
    for (const wState of [this.primaryState, this.secondaryState]) {
      if (!wState.isReloading) continue;
      const custom = this.profile.customizations[wState.id];
      const eff = getEffectiveWeaponStats(wState.id, custom);
      const speedMult = this.cooldownBuffRemaining > 0 ? 1.4 : 1;
      wState.reloadProgress += (dt * speedMult) / eff.reloadDuration;
      if (wState.reloadProgress >= 1) {
        const needed = eff.magazineSize - wState.magAmmo;
        const transfer = Math.min(needed, wState.reserveAmmo);
        wState.magAmmo += transfer;
        wState.reserveAmmo -= transfer;
        wState.isReloading = false;
        wState.reloadProgress = 0;
      }
    }
  }

  private updateBuffs(dt: number): void {
    if (this.rapidFireRemaining > 0)
      this.rapidFireRemaining = Math.max(0, this.rapidFireRemaining - dt);
    if (this.tempShieldRemaining > 0)
      this.tempShieldRemaining = Math.max(0, this.tempShieldRemaining - dt);
    if (this.cooldownBuffRemaining > 0)
      this.cooldownBuffRemaining = Math.max(0, this.cooldownBuffRemaining - dt);
    if (this.smokeRemaining > 0)
      this.smokeRemaining = Math.max(0, this.smokeRemaining - dt);
    if (this.flashRemaining > 0)
      this.flashRemaining = Math.max(0, this.flashRemaining - dt);
  }

  private updatePveWave(dt: number, nowSec: number): void {
    this.waveTimeRemaining = Math.max(0, this.waveTimeRemaining - dt);

    // Spawn queued drones respecting MAX_ACTIVE_ENEMIES
    if (this.spawnQueue.length > 0 && this.enemies.length < MAX_ACTIVE_ENEMIES) {
      this.spawnCooldown -= dt;
      if (this.spawnCooldown <= 0) {
        const nextCls = this.spawnQueue.shift()!;
        this.spawnEnemy(nextCls);
        this.spawnCooldown = Math.max(0.55, 1.8 - this.wave * 0.08);
      }
    }

    // Periodic pickups
    this.pickupTimer -= dt;
    if (this.pickupTimer <= 0) {
      this.pickupTimer = 11 / this.customWave.pickupFrequency;
      if (this.pickups.length < 5) {
        this.spawnPickup();
      }
    }

    // Enemy AI
    const smokePenalty = this.smokeRemaining > 0 ? 1.65 : 1;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.age += dt;
      e.mesh.lookAt(this.playerPos);
      e.rotorRing?.rotateY(dt * 3.5);

      if (nowSec < e.stunUntil) {
        continue;
      }

      const toPlayer = _v1.subVectors(this.playerPos, e.mesh.position);
      const dist = toPlayer.length() || 1;
      const dirToPlayer = toPlayer.divideScalar(dist);

      if (e.kind === 'boss') {
        const phase2 = e.hp < e.maxHp * 0.55;
        const desiredDist = e.twinSide === 'alpha' ? 12 : 18;
        if (dist > desiredDist + 2) {
          e.mesh.position.addScaledVector(dirToPlayer, e.speed * dt);
        } else {
          const strafe = _v2.set(-dirToPlayer.z, 0, dirToPlayer.x).multiplyScalar(e.orbitDir * e.speed * (phase2 ? 1.35 : 0.9) * dt);
          e.mesh.position.add(strafe);
        }
        e.mesh.position.y = 4.6 + Math.sin(e.age * 2) * 0.8;

        if (nowSec >= e.nextShotAt) {
          const volley = phase2 ? 3 : 1;
          for (let v = 0; v < volley; v++) {
            const muzzle = e.muzzles[v % Math.max(1, e.muzzles.length)];
            this.fireEnemyProjectile(e, muzzle, (v - 1) * 0.14);
          }
          e.nextShotAt = nowSec + (phase2 ? 1.55 : 2.3) * smokePenalty;
        }
        if (phase2 && nowSec >= e.nextSpecialAt && this.enemies.length < MAX_ACTIVE_ENEMIES) {
          e.nextSpecialAt = nowSec + 9;
          this.spawnEnemy('scout');
        }
        continue;
      }

      const cls = e.enemyClass!;
      if (cls === 'crasher' || cls === 'cutlass' || cls === 'boomer') {
        if (dist <= 2.1) {
          this.damagePlayer(e.damage);
          if (cls === 'boomer') {
            this.audio.playExplosion(true);
            this.spawnBurst(e.mesh.position, 0xf97316, 18);
            this.scene.remove(e.mesh);
            this.enemies.splice(i, 1);
            continue;
          } else {
            e.mesh.position.addScaledVector(dirToPlayer, -18);
          }
        } else {
          const zig = cls === 'cutlass' ? Math.sin(e.age * 7) * 5.2 : 0;
          const rightVec = _v2.set(-dirToPlayer.z, 0, dirToPlayer.x);
          e.mesh.position.addScaledVector(dirToPlayer, e.speed * dt);
          e.mesh.position.addScaledVector(rightVec, zig * dt);
        }
      } else if (cls === 'hoarder') {
        // Evades player while circling
        const tangent = _v2.set(-dirToPlayer.z, 0, dirToPlayer.x).multiplyScalar(e.orbitDir);
        e.mesh.position.addScaledVector(tangent, e.speed * dt);
        if (dist < 14) {
          e.mesh.position.addScaledVector(dirToPlayer, -e.speed * 0.7 * dt);
        }
      } else if (cls === 'camper') {
        if (e.laserLine) {
          const posAttr = e.laserLine.geometry.getAttribute('position') as THREE.BufferAttribute;
          posAttr.setXYZ(0, e.mesh.position.x, e.mesh.position.y + 0.4, e.mesh.position.z);
          posAttr.setXYZ(1, this.playerPos.x, this.playerPos.y - 0.15, this.playerPos.z);
          posAttr.needsUpdate = true;
        }
        if (nowSec >= e.nextShotAt) {
          this.fireEnemyProjectile(e, e.muzzles[0], 0, 22);
          e.nextShotAt = nowSec + ENEMY_SPECS.camper.fireInterval * smokePenalty;
        }
      } else {
        // Ranged orbiters: scout, barrage, warden, halo, shade, vulture
        const targetDist = cls === 'warden' ? 14 : cls === 'vulture' ? 17 : 15;
        if (dist > targetDist + 2) {
          e.mesh.position.addScaledVector(dirToPlayer, e.speed * 0.65 * dt);
        } else if (dist < targetDist - 3) {
          e.mesh.position.addScaledVector(dirToPlayer, -e.speed * 0.65 * dt);
        }
        const tangent = _v2.set(-dirToPlayer.z, 0, dirToPlayer.x).multiplyScalar(e.orbitDir);
        e.mesh.position.addScaledVector(tangent, e.speed * dt);

        if (cls === 'shade' && nowSec >= e.nextSpecialAt) {
          e.nextSpecialAt = nowSec + 5.2;
          this.spawnBurst(e.mesh.position, 0xa855f7, 8);
          const jumpAng = Math.random() * Math.PI * 2;
          e.mesh.position.set(Math.cos(jumpAng) * 16, 3.2, Math.sin(jumpAng) * 16);
        }

        if (nowSec >= e.nextShotAt) {
          const shots = cls === 'barrage' ? 3 : 1;
          for (let s = 0; s < shots; s++) {
            this.fireEnemyProjectile(e, e.muzzles[0], (s - 1) * 0.11);
          }
          e.nextShotAt = nowSec + ENEMY_SPECS[cls].fireInterval * smokePenalty;
        }
      }

      // Clamp enemy height & perimeter
      e.mesh.position.y = Math.max(1.1, Math.min(11, e.mesh.position.y));
    }

    // Wave cleared or timer expired
    if (this.spawnQueue.length === 0 && this.enemies.length === 0) {
      if (this.wave >= this.customWave.waveCount) {
        this.finishPveMatch(true, 'All Waves Completed!');
      } else {
        this.phase = 'round_won';
        this.xpEarnedThisMatch += 120 + this.wave * 25;
        this.audio.playVictory();
        this.isFiringHeld = false;
        this.isAds = false;
        if (document.pointerLockElement) document.exitPointerLock();
        this.pushHud(true);
      }
    } else if (this.waveTimeRemaining <= 0) {
      this.finishPveMatch(false, 'Wave Timer Expired');
    }
  }

  private fireEnemyProjectile(
    enemy: ActiveEnemy,
    muzzle?: THREE.Object3D,
    yawSpread = 0,
    speed = 15,
  ): void {
    const start = new THREE.Vector3();
    if (muzzle) muzzle.getWorldPosition(start);
    else start.copy(enemy.mesh.position);

    const dir = _v3.subVectors(this.playerPos, start).normalize();
    if (yawSpread !== 0) {
      dir.applyAxisAngle(_up.set(0, 1, 0), yawSpread);
    }

    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 8, 8),
      new THREE.MeshBasicMaterial({ color: enemy.kind === 'boss' ? 0xf97316 : 0xef4444 }),
    );
    orb.position.copy(start);
    this.scene.add(orb);
    this.audio.playEnemyShot();

    this.enemyProjectiles.push({
      mesh: orb,
      velocity: dir.clone().multiplyScalar(speed),
      damage: enemy.damage,
      age: 0,
    });
  }

  private updateEnemyProjectiles(dt: number): void {
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const p = this.enemyProjectiles[i];
      p.age += dt;
      p.mesh.position.addScaledVector(p.velocity, dt);

      if (p.mesh.position.distanceTo(this.playerPos) <= 1.2) {
        this.damagePlayer(p.damage);
        this.scene.remove(p.mesh);
        this.enemyProjectiles.splice(i, 1);
        continue;
      }

      if (p.age > 5 || p.mesh.position.y <= 0.1) {
        this.scene.remove(p.mesh);
        this.enemyProjectiles.splice(i, 1);
      }
    }
  }

  private updatePickups(dt: number): void {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.age += dt;
      pk.mesh.rotation.y += dt * 1.8;
      pk.ring.rotateZ(dt * 2.4);
      pk.mesh.position.y = 1.4 + Math.sin(pk.age * 2.5) * 0.25;

      const horizDist = Math.hypot(
        pk.mesh.position.x - this.playerPos.x,
        pk.mesh.position.z - this.playerPos.z,
      );
      if (horizDist <= 1.9) {
        this.collectPickup(pk);
      }
    }
  }

  private damagePlayer(amount: number): void {
    const now = performance.now() / 1000;
    if (amount <= 0 || now < this.nextDamageAt) return;
    this.nextDamageAt = now + DAMAGE_COOLDOWN;

    if (this.tempShieldRemaining > 0) {
      this.audio.playDamage(true);
      this.damageFlashTick++;
      return;
    }

    let rem = amount;
    if (this.armor > 0) {
      const abs = Math.min(this.armor, rem * 0.65);
      this.armor -= abs;
      rem -= abs;
    }
    this.health = Math.max(0, this.health - rem);
    this.damageFlashTick++;
    this.audio.playDamage(this.armor > 0);

    if (this.health <= 0) {
      this.deaths += 1;
      this.finishPveMatch(false, 'Eliminated by Drone Swarm');
    }
  }

  private finishPveMatch(won: boolean, reason: string): void {
    if (this.summaryDispatched) return;
    this.summaryDispatched = true;
    this.phase = won ? 'round_won' : 'game_over';
    this.matchEndReason = reason;
    this.isFiringHeld = false;
    this.isAds = false;
    if (document.pointerLockElement) document.exitPointerLock();

    if (won) this.audio.playVictory();
    else this.audio.playDefeat();

    this.xpEarnedThisMatch += won ? 200 : 40;
    this.onMatchSummary({
      mode: 'pve',
      won,
      score: this.score,
      kills: this.kills,
      deaths: this.deaths,
      wave: this.wave,
      bossesKilled: this.bossesKilledThisMatch,
      shotsFired: this.shotsFiredThisMatch,
      shotsHit: this.shotsHitThisMatch,
      xpEarned: this.xpEarnedThisMatch,
      mapId: this.mapId,
    });
    this.pushHud(true);
  }

  private updateMultiplayerSync(dt: number, nowMs: number): void {
    for (const av of this.remoteAvatars.values()) {
      av.group.position.lerp(av.targetPos, 1 - Math.exp(-15 * dt));
      av.group.rotation.y = av.targetYaw;
      av.head.rotation.x = av.targetPitch;
      av.beacon.rotation.y += dt * 3;
    }

    if (nowMs - this.lastNetSyncAt >= 50) {
      this.lastNetSyncAt = nowMs;
      const w = this.getActiveWeaponState();
      this.network.sendPlayerState({
        x: this.playerPos.x,
        y: this.playerPos.y,
        z: this.playerPos.z,
        yaw: this.yaw,
        pitch: this.pitch,
        weaponId: w.id,
        tracerColor: this.profile.customizations[w.id].tracerColor,
      });
    }
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, hex: number): void {
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({
      color: hex,
      transparent: true,
      opacity: 0.95,
    });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, age: 0, maxAge: 0.14 });
  }

  private updateTracers(dt: number): void {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.age += dt;
      const mat = tr.line.material as THREE.LineBasicMaterial;
      mat.opacity = Math.max(0, 1 - tr.age / tr.maxAge);
      if (tr.age >= tr.maxAge) {
        this.scene.remove(tr.line);
        tr.line.geometry.dispose();
        mat.dispose();
        this.tracers.splice(i, 1);
      }
    }
  }

  private spawnBurst(origin: THREE.Vector3, color: number, count: number): void {
    const actualCount =
      this.settings.graphicsQuality === 'low' ? Math.ceil(count * 0.5) : count;
    const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    for (let i = 0; i < actualCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(origin);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        velocity: new THREE.Vector3(
          THREE.MathUtils.randFloat(-8, 8),
          THREE.MathUtils.randFloat(-4, 8),
          THREE.MathUtils.randFloat(-8, 8),
        ),
        age: 0,
        maxAge: THREE.MathUtils.randFloat(0.28, 0.55),
      });
    }
  }

  private updatePortals(dt: number): void {
    for (let i = this.portals.length - 1; i >= 0; i--) {
      const p = this.portals[i];
      p.age += dt;
      p.outerRing.rotation.z += dt * 4;
      p.innerRing.rotation.z -= dt * 6;
      const scale = p.age < 0.35 ? p.age / 0.35 : Math.max(0, 1 - (p.age - 0.35) / 0.65);
      p.group.scale.setScalar(scale);
      if (p.age >= 1) {
        this.scene.remove(p.group);
        this.portals.splice(i, 1);
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.age += dt;
      pt.mesh.position.addScaledVector(pt.velocity, dt);
      pt.mesh.rotation.x += dt * 4;
      const mat = pt.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, 1 - pt.age / pt.maxAge);
      if (pt.age >= pt.maxAge) {
        this.scene.remove(pt.mesh);
        mat.dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  private raycastObstaclesDistance(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number,
  ): number {
    let closest = maxDist;
    for (const b of this.arena.obstacles) {
      let tmin = 0;
      let tmax = closest;
      const axes: Array<[number, number, number, number]> = [
        [origin.x, dir.x, b.minX, b.maxX],
        [origin.y, dir.y, 0, b.maxY],
        [origin.z, dir.z, b.minZ, b.maxZ],
      ];
      let hit = true;
      for (const [o, d, minB, maxB] of axes) {
        if (Math.abs(d) < 1e-6) {
          if (o < minB || o > maxB) {
            hit = false;
            break;
          }
        } else {
          let t1 = (minB - o) / d;
          let t2 = (maxB - o) / d;
          if (t1 > t2) {
            const tmp = t1;
            t1 = t2;
            t2 = tmp;
          }
          tmin = Math.max(tmin, t1);
          tmax = Math.min(tmax, t2);
          if (tmin > tmax) {
            hit = false;
            break;
          }
        }
      }
      if (hit && tmin >= 0 && tmin < closest) {
        closest = tmin;
      }
    }
    return closest;
  }

  private static raySphereDistance(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    center: THREE.Vector3,
    radius: number,
  ): number | null {
    const fx = origin.x - center.x;
    const fy = origin.y - center.y;
    const fz = origin.z - center.z;
    const b = 2 * (fx * dir.x + fy * dir.y + fz * dir.z);
    const c = fx * fx + fy * fy + fz * fz - radius * radius;
    const disc = b * b - 4 * c;
    if (disc < 0) return null;
    const sqrtD = Math.sqrt(disc);
    const t1 = (-b - sqrtD) / 2;
    const t2 = (-b + sqrtD) / 2;
    if (t1 >= 0) return t1;
    if (t2 >= 0) return t2;
    return null;
  }

  private computeRadarBlips(): RadarBlip[] {
    if (this.phase !== 'playing' || !this.settings.showRadar) return [];
    this.camera.getWorldDirection(_forward);
    _right.crossVectors(_forward, this.camera.up).normalize();

    const blips: RadarBlip[] = [];
    if (this.mode === 'pve') {
      for (const e of this.enemies) {
        _v1.subVectors(e.mesh.position, this.playerPos);
        _v1.y = 0;
        if (_v1.lengthSq() < 0.01) continue;
        _v1.normalize();
        const x = _v1.dot(_right);
        const z = _v1.dot(_forward);
        blips.push({
          angle: Math.atan2(z, x),
          kind: e.kind === 'boss' ? 'boss' : 'enemy',
          inFront: z > 0.3,
        });
      }
      for (const pk of this.pickups) {
        _v1.subVectors(pk.mesh.position, this.playerPos);
        _v1.y = 0;
        if (_v1.lengthSq() < 0.01) continue;
        _v1.normalize();
        blips.push({
          angle: Math.atan2(_v1.dot(_forward), _v1.dot(_right)),
          kind: 'pickup',
          inFront: _v1.dot(_forward) > 0.3,
        });
      }
    } else if (this.roomState) {
      const localId = this.network.getPlayerId();
      const me = this.roomState.players.find((p) => p.id === localId);
      for (const p of this.roomState.players) {
        if (p.id === localId || !p.alive) continue;
        _v1.set(p.x - this.playerPos.x, 0, p.z - this.playerPos.z);
        if (_v1.lengthSq() < 0.01) continue;
        _v1.normalize();
        const isAlly = this.roomState.mode === 'tdm' && me && p.team === me.team;
        blips.push({
          angle: Math.atan2(_v1.dot(_forward), _v1.dot(_right)),
          kind: isAlly ? 'ally' : 'rival',
          inFront: _v1.dot(_forward) > 0.3,
        });
      }
    }
    return blips;
  }

  private pushHud(force: boolean): void {
    if (!force && this.disposed) return;

    const bosses: BossHudInfo[] = this.enemies
      .filter((e) => e.kind === 'boss')
      .map((b) => ({
        name: b.name,
        subtitle: b.bossClass === 'hydra' ? 'Multi-Part Dreadnought' : 'Synchronized Pair',
        health: Math.max(0, Math.round(b.hp)),
        maxHealth: b.maxHp,
        phase: b.hp < b.maxHp * 0.55 ? 2 : 1,
      }));

    const activeCustom =
      this.profile.customizations[this.getActiveWeaponState().id];
    const isScoped =
      this.isAds &&
      (activeCustom.optic === 'rail_scope' || activeCustom.optic === 'acog');

    this.onHudUpdate({
      mode: this.mode,
      phase: this.phase,
      mapId: this.mapId,
      wave: this.wave,
      waveTimeRemaining: this.waveTimeRemaining,
      score: this.score,
      kills: this.kills,
      deaths: this.deaths,
      health: Math.round(this.health),
      maxHealth: MAX_HEALTH,
      armor: Math.round(this.armor),
      maxArmor: MAX_ARMOR,
      activeSlot: this.activeSlot,
      primaryWeapon: { ...this.primaryState },
      secondaryWeapon: { ...this.secondaryState },
      isAds: this.isAds,
      isScoped,
      rapidFireRemaining: this.rapidFireRemaining,
      tempShieldRemaining: this.tempShieldRemaining,
      cooldownBuffRemaining: this.cooldownBuffRemaining,
      smokeRemaining: this.smokeRemaining,
      flashRemaining: this.flashRemaining,
      enemiesAlive: this.enemies.length,
      enemiesRemaining: this.enemies.length + this.spawnQueue.length,
      bosses,
      hitFlashTick: this.hitFlashTick,
      damageFlashTick: this.damageFlashTick,
      pickupToast: this.pickupToast,
      pickupToastTick: this.pickupToastTick,
      arCameraActive: this.arCameraActive,
      arCameraError: this.arCameraError,
      gyroSupported: this.gyroSupported,
      aimMode: this.aimMode,
      pointerLocked: this.pointerLocked,
      radarBlips: this.computeRadarBlips(),
      xpEarnedThisMatch: this.xpEarnedThisMatch,
      matchEndReason: this.matchEndReason,
      networkStatus: this.networkStatus,
      roomState: this.roomState,
      localPlayerId: this.network.getPlayerId(),
      killFeed: this.killFeed,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.unbindEvents();
    this.stopArCamera();
    this.clearActors();
    this.clearRemoteAvatars();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.mountEl) {
      this.mountEl.removeChild(this.renderer.domElement);
    }
  }
}
