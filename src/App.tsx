import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Crosshair,
  Gift,
  KeyRound,
  Play,
  Settings,
  Shield,
  SlidersHorizontal,
  Swords,
  Trophy,
  Users,
  Wrench,
} from 'lucide-react';
import { GameHud } from './components/GameHud';
import { GunsmithModal } from './components/GunsmithModal';
import { LeaderboardModal } from './components/LeaderboardModal';
import { LobbyModal } from './components/LobbyModal';
import { ProgressionModal } from './components/ProgressionModals';
import { SettingsModal } from './components/SettingsModal';
import { WaveEditorModal } from './components/WaveEditorModal';
import { ShootAREngine, type MatchSummaryPayload } from './game/engine';
import { MAP_LIST, MAPS } from './game/maps';
import { NetworkManager } from './game/network';
import {
  CALLING_CARDS,
  canClaimDailyReward,
  evaluateAchievements,
  getLevelFromXp,
  loadCustomWaveConfig,
  loadProfile,
  loadSettings,
  recordLocalScore,
  saveCustomWaveConfig,
  saveProfile,
  saveSettings,
} from './game/progression';
import type {
  CustomWaveConfig,
  GameSettings,
  HudSnapshot,
  MapId,
  PlayerProfile,
} from './game/types';
import { WEAPONS } from './game/weapons';

const INITIAL_HUD: HudSnapshot = {
  mode: 'pve',
  phase: 'menu',
  mapId: 'training',
  wave: 1,
  waveTimeRemaining: 75,
  score: 0,
  kills: 0,
  deaths: 0,
  health: 100,
  maxHealth: 100,
  armor: 50,
  maxArmor: 100,
  activeSlot: 1,
  primaryWeapon: {
    id: 'arx_mk2',
    magAmmo: 30,
    reserveAmmo: 180,
    isReloading: false,
    reloadProgress: 0,
  },
  secondaryWeapon: {
    id: 'viper',
    magAmmo: 12,
    reserveAmmo: 96,
    isReloading: false,
    reloadProgress: 0,
  },
  isAds: false,
  isScoped: false,
  rapidFireRemaining: 0,
  tempShieldRemaining: 0,
  cooldownBuffRemaining: 0,
  smokeRemaining: 0,
  flashRemaining: 0,
  enemiesAlive: 0,
  enemiesRemaining: 0,
  bosses: [],
  hitFlashTick: 0,
  damageFlashTick: 0,
  pickupToast: null,
  pickupToastTick: 0,
  arCameraActive: false,
  arCameraError: null,
  gyroSupported: false,
  aimMode: 'pointer',
  pointerLocked: false,
  radarBlips: [],
  xpEarnedThisMatch: 0,
  matchEndReason: null,
  networkStatus: 'disconnected',
  roomState: null,
  localPlayerId: null,
  killFeed: [],
};

type ActiveModal =
  | 'none'
  | 'gunsmith'
  | 'wave_editor'
  | 'leaderboard'
  | 'progression'
  | 'settings'
  | 'lobby';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const engineRef = useRef<ShootAREngine | null>(null);

  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [customWave, setCustomWave] = useState<CustomWaveConfig>(() =>
    loadCustomWaveConfig(),
  );
  const [selectedMap, setSelectedMap] = useState<MapId>('training');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [lobbyTab, setLobbyTab] = useState<'ffa' | 'tdm' | 'private'>('ffa');
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [achievementBanner, setAchievementBanner] = useState<string | null>(null);
  const [contextError, setContextError] = useState('');

  const network = useMemo(() => new NetworkManager(), []);

  const handleMatchSummary = useCallback((summary: MatchSummaryPayload) => {
    setProfile((prev) => {
      const updated: PlayerProfile = {
        ...prev,
        stats: {
          totalMatches: prev.stats.totalMatches + 1,
          totalEliminations: prev.stats.totalEliminations + summary.kills,
          matchWins: prev.stats.matchWins + (summary.won ? 1 : 0),
          matchLosses: prev.stats.matchLosses + (summary.won ? 0 : 1),
          highestWave: Math.max(prev.stats.highestWave, summary.wave),
          bossesCompleted: prev.stats.bossesCompleted + summary.bossesKilled,
          shotsFired: prev.stats.shotsFired + summary.shotsFired,
          shotsHit: prev.stats.shotsHit + summary.shotsHit,
          totalXp: prev.stats.totalXp + summary.xpEarned,
        },
      };
      const evalRes = evaluateAchievements(updated);
      saveProfile(evalRes.profile);
      if (evalRes.newlyUnlocked.length > 0) {
        setAchievementBanner(
          `Achievement Unlocked: ${evalRes.newlyUnlocked.map((a) => a.title).join(', ')}`,
        );
        window.setTimeout(() => setAchievementBanner(null), 4000);
      }
      if (summary.mode === 'pve' && summary.score > 0) {
        recordLocalScore({
          name: prev.callsign,
          points: summary.score,
          wave: summary.wave,
          xp: summary.xpEarned,
          wins: summary.won ? 1 : 0,
          mapId: summary.mapId,
          date: Date.now(),
        });
      }
      return evalRes.profile;
    });
  }, []);

  useEffect(() => {
    const mountEl = mountRef.current;
    const videoEl = videoRef.current;
    if (!mountEl || !videoEl) return;

    const engine = new ShootAREngine({
      mountEl,
      videoEl,
      profile,
      settings,
      customWave,
      network,
      onHudUpdate: setHud,
      onMatchSummary: handleMatchSummary,
      onContextError: setContextError,
    });
    engineRef.current = engine;

    network.onStatusChange = (st) => engine.handleNetworkStatus(st);
    network.onRoomUpdate = (rm) => {
      setNetworkError(null);
      engine.handleNetworkRoomUpdate(rm);
      if (rm && rm.phase !== 'lobby') {
        setActiveModal('none');
      }
    };
    network.onShotEvent = (shot) => engine.handleNetworkShot(shot);
    network.onKillFeed = (item) => engine.handleKillFeedItem(item);
    network.onError = (msg) => setNetworkError(msg);

    network.connect(
      profile.callsign,
      profile.primaryWeapon,
      profile.customizations[profile.primaryWeapon].tracerColor,
    );

    return () => {
      network.dispose();
      engine.dispose();
      engineRef.current = null;
    };
    // Mount WebGL canvas once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateProfile = (next: PlayerProfile) => {
    saveProfile(next);
    setProfile(next);
    engineRef.current?.updateProfile(next);
  };

  const updateSettings = (next: GameSettings) => {
    saveSettings(next);
    setSettings(next);
    engineRef.current?.updateSettings(next);
  };

  const updateCustomWave = (cfg: CustomWaveConfig) => {
    saveCustomWaveConfig(cfg);
    setCustomWave(cfg);
    engineRef.current?.updateCustomWave(cfg);
  };

  const levelInfo = getLevelFromXp(profile.stats.totalXp);
  const callingCard =
    CALLING_CARDS.find((c) => c.id === profile.selectedCallingCard) ??
    CALLING_CARDS[0];
  const dailyAvailable = canClaimDailyReward(profile);

  const playClick = () => engineRef.current?.audio.playUiClick();

  const openLobby = (tab: 'ffa' | 'tdm' | 'private') => {
    playClick();
    setNetworkError(null);
    setLobbyTab(tab);
    setActiveModal('lobby');
  };

  const launchSolo = (overrideCfg?: CustomWaveConfig) => {
    playClick();
    if (overrideCfg) updateCustomWave(overrideCfg);
    setActiveModal('none');
    engineRef.current?.startSoloPve(selectedMap, 1);
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#070b14]">
      {/* Optional Live Camera AR Backdrop */}
      <video
        ref={videoRef}
        playsInline
        muted
        className={`pointer-events-none fixed inset-0 h-full w-full object-cover ${
          hud.arCameraActive ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Three.js FPS Viewport */}
      <div
        ref={mountRef}
        className="fixed inset-0 h-full w-full cursor-crosshair"
      />

      {contextError && (
        <div className="fixed left-1/2 top-4 z-50 -translate-x-1/2 rounded-xl border border-amber-500/50 bg-slate-950 px-4 py-2 text-xs text-amber-200">
          {contextError}
        </div>
      )}

      {achievementBanner && (
        <div className="fixed left-1/2 top-4 z-50 -translate-x-1/2 rounded-xl border border-emerald-400 bg-slate-950 px-5 py-2.5 text-xs font-semibold text-emerald-300 shadow-lg">
          {achievementBanner}
        </div>
      )}

      {/* Main Command Hub */}
      {(hud.phase === 'menu' || hud.phase === 'lobby') && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center overflow-y-auto p-4">
          <div className="pointer-events-auto my-auto w-full max-w-5xl rounded-2xl border border-slate-700/80 bg-slate-950/92 p-5 shadow-2xl sm:p-6">
            {/* Top Identity & Profile Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  SHOOT<span className="text-cyan-400">AR</span>
                </h1>
                <p className="text-xs text-slate-400">
                  3D AR Laser Tag FPS · Solo Swarm, Free For All &amp; 3v3 Multiplayer
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div
                  className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2"
                  style={{ borderLeft: `4px solid ${callingCard.accent}` }}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={16}
                        value={profile.callsign}
                        onChange={(e) =>
                          updateProfile({ ...profile, callsign: e.target.value })
                        }
                        aria-label="Operative Callsign"
                        className="w-28 bg-transparent font-display text-sm font-bold text-white focus:border-b focus:border-cyan-400 focus:outline-none"
                      />
                      <span className="font-mono-tabular rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-bold text-cyan-300">
                        LVL {levelInfo.level}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {levelInfo.rank} · {callingCard.title}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setActiveModal('progression');
                  }}
                  className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs font-semibold text-white hover:border-cyan-400"
                >
                  {dailyAvailable || profile.supplyDropsAvailable > 0 ? (
                    <Gift className="h-4 w-4 text-amber-400" />
                  ) : (
                    <Award className="h-4 w-4 text-cyan-400" />
                  )}
                  <span>Career</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setActiveModal('settings');
                  }}
                  aria-label="Open Settings"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 hover:border-cyan-400 hover:text-white"
                >
                  <Settings className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Game Modes + Map & Loadout Column */}
            <div className="mt-5 grid gap-5 lg:grid-cols-12">
              {/* 4 Game Mode Cards */}
              <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
                <div className="flex flex-col justify-between rounded-xl border border-cyan-500/40 bg-slate-900/80 p-4">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-semibold uppercase text-cyan-400">
                        <Shield className="h-4 w-4" /> Mode A · PvE
                      </span>
                      <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        Offline Ready
                      </span>
                    </div>
                    <h2 className="font-display mt-2 text-lg font-bold text-white">
                      Solo vs Drones
                    </h2>
                    <p className="mt-1 text-xs text-slate-400">
                      11 enemy classes, Hydra &amp; Twins bosses, 8 tactical pickups, and escalating waves.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => launchSolo()}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
                  >
                    <Play className="h-4 w-4 fill-current" /> Deploy Solo
                  </button>
                </div>

                <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/80 p-4">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-semibold uppercase text-amber-400">
                        <Swords className="h-4 w-4" /> Mode B · 4P Online
                      </span>
                      <span className="text-[10px] text-slate-400">Up to 4P</span>
                    </div>
                    <h2 className="font-display mt-2 text-lg font-bold text-white">
                      Free For All
                    </h2>
                    <p className="mt-1 text-xs text-slate-400">
                      Real-time WebSocket deathmatch with individual scoring, respawns, and live leaderboard.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openLobby('ffa')}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-xs font-bold text-white hover:border-cyan-400"
                  >
                    <Users className="h-4 w-4" /> Matchmake FFA
                  </button>
                </div>

                <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/80 p-4">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-semibold uppercase text-blue-400">
                        <Users className="h-4 w-4" /> Mode C · 3v3
                      </span>
                      <span className="text-[10px] text-slate-400">Up to 6P</span>
                    </div>
                    <h2 className="font-display mt-2 text-lg font-bold text-white">
                      Team Deathmatch
                    </h2>
                    <p className="mt-1 text-xs text-slate-400">
                      Red vs Blue squad combat with team indicators, objective tracking, and squad scoreboard.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openLobby('tdm')}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-xs font-bold text-white hover:border-cyan-400"
                  >
                    <Users className="h-4 w-4" /> Matchmake 3v3
                  </button>
                </div>

                <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/80 p-4">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-semibold uppercase text-purple-400">
                        <KeyRound className="h-4 w-4" /> Mode D · Custom
                      </span>
                      <span className="text-[10px] text-slate-400">4-Letter Code</span>
                    </div>
                    <h2 className="font-display mt-2 text-lg font-bold text-white">
                      Private Room
                    </h2>
                    <p className="mt-1 text-xs text-slate-400">
                      Host or join by 4-letter code with team assignments, map picker, and ready checks.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openLobby('private')}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-xs font-bold text-white hover:border-cyan-400"
                  >
                    <KeyRound className="h-4 w-4" /> Create / Join Room
                  </button>
                </div>
              </div>

              {/* Map Selection + Quick Actions */}
              <div className="flex flex-col justify-between gap-3 lg:col-span-5">
                <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Combat Arena Map
                    </span>
                    <span className="text-xs font-semibold text-cyan-300">
                      {MAPS[selectedMap].name}
                    </span>
                  </div>

                  <div
                    className="mt-2.5 rounded-xl border border-slate-700/70 p-3"
                    style={{ background: MAPS[selectedMap].previewGradient }}
                  >
                    <div className="font-display text-sm font-bold text-white">
                      {MAPS[selectedMap].name}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-200/90">
                      {MAPS[selectedMap].subtitle}
                    </div>
                  </div>

                  <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                    {MAP_LIST.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          playClick();
                          setSelectedMap(m.id);
                          engineRef.current?.setMap(m.id);
                        }}
                        className={`truncate rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors ${
                          selectedMap === m.id
                            ? 'border-cyan-400 bg-cyan-500/20 text-white'
                            : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
                        }`}
                      >
                        {m.name.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Loadout & Secondary Tools */}
                <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Active Loadout</span>
                    <span className="font-semibold text-white">
                      {WEAPONS[profile.primaryWeapon].name} /{' '}
                      {WEAPONS[profile.secondaryWeapon].name}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setActiveModal('gunsmith');
                      }}
                      className="flex flex-col items-center gap-1 rounded-xl border border-slate-700 bg-slate-950 py-2.5 text-[11px] font-semibold text-cyan-300 hover:border-cyan-400"
                    >
                      <Wrench className="h-4 w-4" />
                      <span>Gunsmith</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setActiveModal('wave_editor');
                      }}
                      className="flex flex-col items-center gap-1 rounded-xl border border-slate-700 bg-slate-950 py-2.5 text-[11px] font-semibold text-slate-200 hover:border-cyan-400"
                    >
                      <SlidersHorizontal className="h-4 w-4" />
                      <span>Wave Editor</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setActiveModal('leaderboard');
                      }}
                      className="flex flex-col items-center gap-1 rounded-xl border border-slate-700 bg-slate-950 py-2.5 text-[11px] font-semibold text-amber-300 hover:border-cyan-400"
                    >
                      <Trophy className="h-4 w-4" />
                      <span>Rankings</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3 text-[11px] text-slate-400">
              <span>
                WASD Move · Mouse/Touch/Gyro Aim · Left Click Fire · Right Click/E ADS · R Reload · 1/2 Swap
              </span>
              <span className="flex items-center gap-1.5">
                <Crosshair className="h-3.5 w-3.5 text-cyan-400" />
                <span>
                  Network Relay:{' '}
                  <strong className="text-slate-200">{hud.networkStatus}</strong>
                </span>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Active Gameplay HUD */}
      {hud.phase !== 'menu' && hud.phase !== 'lobby' && (
        <GameHud
          hud={hud}
          profile={profile}
          settings={settings}
          onFireHold={(held) => engineRef.current?.setFiringHeld(held)}
          onAdsHold={(held) => engineRef.current?.setAds(held)}
          onReload={() => engineRef.current?.triggerReload()}
          onSwitchSlot={(slot) => engineRef.current?.switchWeaponSlot(slot)}
          onTouchMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
          onPauseToggle={() => engineRef.current?.togglePause()}
          onToggleSfxMute={() =>
            updateSettings({ ...settings, sfxMuted: !settings.sfxMuted })
          }
          onToggleMusicMute={() =>
            updateSettings({ ...settings, musicMuted: !settings.musicMuted })
          }
          onToggleArCamera={() => void engineRef.current?.toggleArCamera()}
          onToggleGyro={() => void engineRef.current?.toggleGyroAim()}
          onRequestPointerLock={() => engineRef.current?.requestPointerLock()}
          onNextWave={() => engineRef.current?.advanceNextWave()}
          onRestartPve={() => engineRef.current?.startSoloPve(selectedMap, 1)}
          onReturnToMenu={() => {
            network.leaveRoom();
            engineRef.current?.returnToMenu();
          }}
        />
      )}

      {/* Modals */}
      {activeModal === 'gunsmith' && (
        <GunsmithModal
          profile={profile}
          onUpdateProfile={updateProfile}
          onPlayClick={playClick}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'lobby' && (
        <LobbyModal
          initialTab={lobbyTab}
          profile={profile}
          network={network}
          networkStatus={hud.networkStatus}
          roomState={hud.roomState}
          localPlayerId={hud.localPlayerId}
          networkError={networkError}
          onPlayClick={playClick}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'wave_editor' && (
        <WaveEditorModal
          config={customWave}
          onSave={updateCustomWave}
          onStartCustomWave={(cfg) => launchSolo(cfg)}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'leaderboard' && (
        <LeaderboardModal
          network={network}
          onPlayClick={playClick}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'progression' && (
        <ProgressionModal
          profile={profile}
          onUpdateProfile={updateProfile}
          onPlayClick={playClick}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'settings' && (
        <SettingsModal
          settings={settings}
          arCameraActive={hud.arCameraActive}
          arCameraError={hud.arCameraError}
          gyroSupported={hud.gyroSupported}
          onUpdateSettings={updateSettings}
          onToggleArCamera={() => void engineRef.current?.toggleArCamera()}
          onToggleGyro={() => void engineRef.current?.toggleGyroAim()}
          onClose={() => setActiveModal('none')}
        />
      )}
    </div>
  );
}
