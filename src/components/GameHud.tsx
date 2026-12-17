import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Compass,
  Crosshair,
  LogOut,
  MousePointerClick,
  Music,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MAPS } from '../game/maps';
import type {
  GameSettings,
  HudSnapshot,
  PlayerProfile,
} from '../game/types';
import { TRACER_COLORS, WEAPONS } from '../game/weapons';

interface GameHudProps {
  hud: HudSnapshot;
  profile: PlayerProfile;
  settings: GameSettings;
  onFireHold: (held: boolean) => void;
  onAdsHold: (held: boolean) => void;
  onReload: () => void;
  onSwitchSlot: (slot: 1 | 2) => void;
  onTouchMove: (x: number, y: number) => void;
  onPauseToggle: () => void;
  onToggleSfxMute: () => void;
  onToggleMusicMute: () => void;
  onToggleArCamera: () => void;
  onToggleGyro: () => void;
  onRequestPointerLock: () => void;
  onNextWave: () => void;
  onRestartPve: () => void;
  onReturnToMenu: () => void;
}

export function GameHud({
  hud,
  profile,
  settings,
  onFireHold,
  onAdsHold,
  onReload,
  onSwitchSlot,
  onTouchMove,
  onPauseToggle,
  onToggleSfxMute,
  onToggleMusicMute,
  onToggleArCamera,
  onToggleGyro,
  onRequestPointerLock,
  onNextWave,
  onRestartPve,
  onReturnToMenu,
}: GameHudProps) {
  const [hitVisible, setHitVisible] = useState(false);
  const [damageVisible, setDamageVisible] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);

  const stickRef = useRef<HTMLDivElement | null>(null);
  const [stickOffset, setStickOffset] = useState({ x: 0, y: 0 });

  const showTouchControls = useMemo(() => {
    if (settings.controlLayout === 'touch') return true;
    if (settings.controlLayout === 'desktop') return false;
    return typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  }, [settings.controlLayout]);

  useEffect(() => {
    if (hud.hitFlashTick === 0 || !settings.showHitMarkers) return;
    setHitVisible(true);
    const t = window.setTimeout(() => setHitVisible(false), 120);
    return () => window.clearTimeout(t);
  }, [hud.hitFlashTick, settings.showHitMarkers]);

  useEffect(() => {
    if (hud.damageFlashTick === 0) return;
    setDamageVisible(true);
    const t = window.setTimeout(() => setDamageVisible(false), 240);
    return () => window.clearTimeout(t);
  }, [hud.damageFlashTick]);

  useEffect(() => {
    if (hud.pickupToastTick === 0 || !hud.pickupToast) return;
    setToastVisible(true);
    const t = window.setTimeout(() => setToastVisible(false), 1600);
    return () => window.clearTimeout(t);
  }, [hud.pickupToastTick, hud.pickupToast]);

  const activeWeapon =
    hud.activeSlot === 1 ? hud.primaryWeapon : hud.secondaryWeapon;
  const activeDef = WEAPONS[activeWeapon.id];
  const activeCustom = profile.customizations[activeWeapon.id];
  const tracerCss = TRACER_COLORS[activeCustom.tracerColor].css;

  const meNet = hud.roomState?.players.find((p) => p.id === hud.localPlayerId);
  const isMpDead =
    hud.mode !== 'pve' && hud.phase === 'playing' && meNet && !meNet.alive;

  const formatTimer = (sec: number) => {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r.toString().padStart(2, '0')}`;
  };

  const handleStickMove = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.42;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setStickOffset({ x: dx, y: dy });
    onTouchMove(dx / maxR, -dy / maxR);
  };

  const resetStick = () => {
    setStickOffset({ x: 0, y: 0 });
    onTouchMove(0, 0);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none">
      {/* Smoke Veil Tint */}
      {hud.smokeRemaining > 0 && (
        <div className="fixed inset-0 bg-slate-400/20 transition-opacity" />
      )}

      {/* EMP Flash Pulse */}
      {hud.flashRemaining > 0 && (
        <div
          className="fixed inset-0 bg-amber-100/45 transition-opacity"
          style={{ opacity: Math.min(0.65, hud.flashRemaining * 0.5) }}
        />
      )}

      {/* Damage Vignette */}
      <div
        className={`fixed inset-0 transition-opacity duration-200 ${
          damageVisible ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          boxShadow: 'inset 0 0 110px 36px rgba(239, 68, 68, 0.55)',
        }}
      />

      {/* Sniper / ACOG Scope Vignette */}
      {hud.isScoped && hud.phase === 'playing' && (
        <div
          className="fixed inset-0"
          style={{
            background:
              'radial-gradient(circle at center, transparent 27%, rgba(3, 7, 18, 0.92) 34%)',
          }}
        >
          <div className="absolute inset-x-0 top-1/2 h-px bg-cyan-400/35" />
          <div className="absolute inset-y-0 left-1/2 w-px bg-cyan-400/35" />
        </div>
      )}

      {/* Center Reticle + Hitmarker */}
      {hud.phase === 'playing' && !isMpDead && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          {activeCustom.reticle === 'dot' && (
            <div
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: tracerCss }}
            />
          )}
          {activeCustom.reticle === 'circle' && (
            <div
              className="h-9 w-9 rounded-full border-2 opacity-85"
              style={{ borderColor: tracerCss }}
            />
          )}
          {activeCustom.reticle === 'chevron' && (
            <div
              className="h-3.5 w-3.5 rotate-45 border-l-2 border-t-2"
              style={{ borderColor: tracerCss }}
            />
          )}
          {activeCustom.reticle === 'crosshair' && (
            <div className="relative h-7 w-7">
              <span
                className="absolute left-1/2 top-0 h-2 w-0.5 -translate-x-1/2"
                style={{ backgroundColor: tracerCss }}
              />
              <span
                className="absolute bottom-0 left-1/2 h-2 w-0.5 -translate-x-1/2"
                style={{ backgroundColor: tracerCss }}
              />
              <span
                className="absolute left-0 top-1/2 h-0.5 w-2 -translate-y-1/2"
                style={{ backgroundColor: tracerCss }}
              />
              <span
                className="absolute right-0 top-1/2 h-0.5 w-2 -translate-y-1/2"
                style={{ backgroundColor: tracerCss }}
              />
            </div>
          )}

          {hitVisible && (
            <div className="pointer-events-none absolute left-1/2 top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2">
              <span className="absolute left-1/2 top-1/2 h-0.5 w-6 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-amber-400" />
              <span className="absolute left-1/2 top-1/2 h-0.5 w-6 -translate-x-1/2 -translate-y-1/2 -rotate-45 bg-amber-400" />
            </div>
          )}
        </div>
      )}

      {/* Pickup Toast */}
      {toastVisible && hud.pickupToast && (
        <div className="fixed left-1/2 top-24 -translate-x-1/2 rounded-lg border border-cyan-400/50 bg-slate-950/90 px-4 py-1.5 text-xs font-semibold text-cyan-200">
          {hud.pickupToast}
        </div>
      )}

      {/* Top HUD Bar */}
      <div className="fixed inset-x-0 top-0 flex items-start justify-between gap-4 p-4">
        {/* Top-Left: Tactical Radar */}
        <div className="flex items-center gap-3">
          {settings.showRadar && !settings.compactHud && (
            <div className="relative h-24 w-24 rounded-full border border-cyan-500/40 bg-slate-950/85">
              <div className="absolute inset-3 rounded-full border border-slate-700/60" />
              <div className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
              {hud.radarBlips.map((b, i) => {
                const dist = b.inFront ? 28 : 38;
                const x = Math.cos(b.angle) * dist;
                const y = -Math.sin(b.angle) * dist;
                const color =
                  b.kind === 'boss'
                    ? 'bg-amber-400 h-2.5 w-2.5'
                    : b.kind === 'pickup'
                      ? 'bg-emerald-400 h-1.5 w-1.5'
                      : b.kind === 'ally'
                        ? 'bg-blue-400 h-2 w-2'
                        : 'bg-red-500 h-2 w-2';
                return (
                  <span
                    key={i}
                    className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ${color}`}
                    style={{ transform: `translate(${x}px, ${y}px)` }}
                  />
                );
              })}
            </div>
          )}

          <div className="rounded-xl border border-slate-700/80 bg-slate-950/85 px-3.5 py-2">
            <div className="text-[11px] font-medium text-slate-400">
              {MAPS[hud.mapId]?.name}
            </div>
            <div className="font-mono-tabular text-sm font-bold text-white">
              {hud.mode === 'pve'
                ? `Wave ${hud.wave} · ${formatTimer(hud.waveTimeRemaining)}`
                : hud.roomState
                  ? `${hud.roomState.mode.toUpperCase()} · ${formatTimer(hud.roomState.matchRemaining)}`
                  : 'Multiplayer'}
            </div>
            {hud.mode === 'pve' && (
              <div className="text-[11px] text-cyan-300">
                Targets Remaining: {hud.enemiesRemaining}
              </div>
            )}
          </div>
        </div>

        {/* Top-Center: Score / TDM Banner / Boss Health Bars */}
        <div className="flex flex-col items-center gap-2">
          {hud.mode !== 'pve' && hud.roomState?.mode === 'tdm' ? (
            <div className="flex items-center gap-4 rounded-xl border border-slate-700/80 bg-slate-950/90 px-5 py-2">
              <div className="text-center">
                <div className="text-[10px] font-semibold text-red-400">RED</div>
                <div className="font-mono-tabular text-xl font-bold text-white">
                  {hud.roomState.redScore}
                </div>
              </div>
              <div className="text-xs text-slate-500">VS</div>
              <div className="text-center">
                <div className="text-[10px] font-semibold text-blue-400">BLUE</div>
                <div className="font-mono-tabular text-xl font-bold text-white">
                  {hud.roomState.blueScore}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-700/80 bg-slate-950/90 px-4 py-2 text-center">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Score
              </div>
              <div className="font-mono-tabular text-xl font-bold text-cyan-300">
                {hud.score}
              </div>
            </div>
          )}

          {hud.bosses.map((b, idx) => (
            <div
              key={`${b.name}-${idx}`}
              className="w-72 rounded-xl border border-amber-500/50 bg-slate-950/90 px-3.5 py-2"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-display font-bold text-amber-300">
                  {b.name} · PHASE {b.phase}
                </span>
                <span className="font-mono-tabular text-slate-300">
                  {b.health} / {b.maxHealth}
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-red-500 to-amber-400 transition-all"
                  style={{
                    width: `${Math.max(0, (b.health / b.maxHealth) * 100)}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Top-Right: K/D & Multiplayer Kill Feed */}
        <div className="flex flex-col items-end gap-2">
          <div className="rounded-xl border border-slate-700/80 bg-slate-950/85 px-3.5 py-2 text-right">
            <div className="text-[10px] font-semibold uppercase text-slate-400">
              Eliminations
            </div>
            <div className="font-mono-tabular text-sm font-bold text-white">
              {hud.kills} K {hud.mode !== 'pve' ? `/ ${hud.deaths} D` : ''}
            </div>
          </div>

          {hud.killFeed.length > 0 && (
            <div className="space-y-1 text-right">
              {hud.killFeed.slice(0, 4).map((kf) => (
                <div
                  key={kf.id}
                  className="rounded-md border border-slate-800 bg-slate-950/85 px-2.5 py-1 text-[11px] text-slate-200"
                >
                  <span className="font-semibold text-cyan-300">{kf.killer}</span>{' '}
                  <span className="text-slate-500">[{kf.weaponName}]</span>{' '}
                  <span className="font-semibold text-red-300">{kf.victim}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom-Left: Health, Armor & Active Buffs */}
      <div className="fixed bottom-4 left-4 flex flex-col gap-2">
        <div className="flex flex-wrap gap-1.5">
          {hud.rapidFireRemaining > 0 && (
            <BuffPill label="Rapid Fire" sec={hud.rapidFireRemaining} color="border-purple-400 text-purple-200" />
          )}
          {hud.tempShieldRemaining > 0 && (
            <BuffPill label="Shield" sec={hud.tempShieldRemaining} color="border-sky-400 text-sky-200" />
          )}
          {hud.cooldownBuffRemaining > 0 && (
            <BuffPill label="Overclock" sec={hud.cooldownBuffRemaining} color="border-lime-400 text-lime-200" />
          )}
          {hud.smokeRemaining > 0 && (
            <BuffPill label="Smoke Veil" sec={hud.smokeRemaining} color="border-slate-400 text-slate-200" />
          )}
        </div>

        <div className="w-56 rounded-xl border border-slate-700/80 bg-slate-950/85 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-emerald-400">HP</span>
            <span className="font-mono-tabular font-bold text-white">
              {hud.health}
            </span>
          </div>
          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${(hud.health / hud.maxHealth) * 100}%` }}
            />
          </div>

          <div className="mt-2 flex items-center justify-between text-xs">
            <span className="flex items-center gap-1 font-semibold text-cyan-400">
              <Shield className="h-3 w-3" /> Armor
            </span>
            <span className="font-mono-tabular font-bold text-white">
              {hud.armor}
            </span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-cyan-400 transition-all"
              style={{ width: `${(hud.armor / hud.maxArmor) * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* Bottom-Right: Dual Weapons & Ammo */}
      <div className="fixed bottom-4 right-4 flex flex-col items-end gap-2">
        <div className="pointer-events-auto flex gap-1.5">
          <button
            type="button"
            onClick={() => onSwitchSlot(1)}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
              hud.activeSlot === 1
                ? 'border-cyan-400 bg-cyan-500/20 text-white'
                : 'border-slate-700 bg-slate-950/85 text-slate-400'
            }`}
          >
            [1] {WEAPONS[hud.primaryWeapon.id].name}
          </button>
          <button
            type="button"
            onClick={() => onSwitchSlot(2)}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
              hud.activeSlot === 2
                ? 'border-cyan-400 bg-cyan-500/20 text-white'
                : 'border-slate-700 bg-slate-950/85 text-slate-400'
            }`}
          >
            [2] {WEAPONS[hud.secondaryWeapon.id].name}
          </button>
        </div>

        <div className="w-56 rounded-xl border border-slate-700/80 bg-slate-950/85 p-3 text-right">
          <div className="flex items-center justify-between text-xs">
            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300">
              {activeDef.fireMode}
            </span>
            <span className="font-display font-bold text-white">
              {activeDef.name}
            </span>
          </div>

          {activeWeapon.isReloading ? (
            <div className="mt-2">
              <div className="text-xs font-semibold text-amber-300">
                Reloading...
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-amber-400"
                  style={{ width: `${Math.round(activeWeapon.reloadProgress * 100)}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="font-mono-tabular mt-1 text-2xl font-bold text-white">
              {activeWeapon.magAmmo}{' '}
              <span className="text-sm font-normal text-slate-400">
                / {activeWeapon.reserveAmmo}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Touch Controls (Mobile / Tablet / Touch Layout) */}
      {showTouchControls && hud.phase === 'playing' && !isMpDead && (
        <>
          <div
            ref={stickRef}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              handleStickMove(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (e.buttons > 0) handleStickMove(e.clientX, e.clientY);
            }}
            onPointerUp={resetStick}
            onPointerCancel={resetStick}
            className="pointer-events-auto fixed bottom-36 left-6 flex h-28 w-28 items-center justify-center rounded-full border border-cyan-500/40 bg-slate-950/55 touch-none"
          >
            <div
              className="h-11 w-11 rounded-full border border-cyan-300 bg-cyan-500/35"
              style={{
                transform: `translate(${stickOffset.x}px, ${stickOffset.y}px)`,
              }}
            />
          </div>

          <div className="pointer-events-auto fixed bottom-36 right-6 flex flex-col items-end gap-2.5">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onReload}
                className="rounded-xl border border-slate-600 bg-slate-950/85 px-3.5 py-2 text-xs font-semibold text-slate-200"
              >
                Reload
              </button>
              <button
                type="button"
                onPointerDown={() => onAdsHold(true)}
                onPointerUp={() => onAdsHold(false)}
                onPointerCancel={() => onAdsHold(false)}
                className="rounded-xl border border-cyan-500/50 bg-slate-950/85 px-3.5 py-2 text-xs font-semibold text-cyan-200"
              >
                ADS
              </button>
            </div>
            <button
              type="button"
              onPointerDown={() => onFireHold(true)}
              onPointerUp={() => onFireHold(false)}
              onPointerCancel={() => onFireHold(false)}
              className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-red-400 bg-red-500/25 text-white active:scale-95"
              aria-label="Fire Weapon"
            >
              <Crosshair className="h-7 w-7" />
            </button>
          </div>
        </>
      )}

      {/* Bottom-Center Utility Dock */}
      {hud.phase === 'playing' && (
        <div className="pointer-events-auto fixed bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950/85 px-2.5 py-1.5">
          {!hud.pointerLocked && hud.aimMode === 'pointer' && (
            <button
              type="button"
              onClick={onRequestPointerLock}
              title="Lock Mouse Aim"
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-cyan-200 hover:border-cyan-400"
            >
              <MousePointerClick className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Lock Mouse</span>
            </button>
          )}
          {hud.gyroSupported && (
            <button
              type="button"
              onClick={onToggleGyro}
              title="Toggle Gyroscope Aim"
              className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                hud.aimMode === 'gyro'
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300'
              }`}
            >
              <Compass className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleArCamera}
            title="Toggle Camera AR Backdrop"
            className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
              hud.arCameraActive
                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            <Camera className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleSfxMute}
            title="Toggle SFX"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300"
          >
            {settings.sfxMuted ? (
              <VolumeX className="h-4 w-4 text-red-400" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleMusicMute}
            title="Toggle Music"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300"
          >
            <Music
              className={`h-4 w-4 ${settings.musicMuted ? 'text-slate-500' : 'text-cyan-300'}`}
            />
          </button>
          {hud.mode === 'pve' ? (
            <button
              type="button"
              onClick={onPauseToggle}
              title="Pause"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200"
            >
              <Pause className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onReturnToMenu}
              title="Leave Match"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-500/40 bg-red-500/15 text-red-300"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {/* Countdown Overlay */}
      {hud.phase === 'countdown' && hud.roomState && (
        <div className="fixed inset-0 flex items-center justify-center bg-slate-950/65">
          <div className="rounded-2xl border border-cyan-500/40 bg-slate-950 px-10 py-6 text-center">
            <div className="text-xs font-semibold uppercase tracking-widest text-cyan-400">
              Deploying to {MAPS[hud.mapId]?.name}
            </div>
            <div className="font-mono-tabular mt-2 text-5xl font-bold text-white">
              {Math.max(1, Math.ceil(hud.roomState.countdownRemaining))}
            </div>
          </div>
        </div>
      )}

      {/* Respawn Overlay (Multiplayer) */}
      {isMpDead && meNet && (
        <div className="fixed inset-0 flex items-center justify-center bg-slate-950/60">
          <div className="rounded-2xl border border-red-500/40 bg-slate-950 px-8 py-5 text-center">
            <div className="font-display text-xl font-bold text-red-400">
              Eliminated
            </div>
            <div className="font-mono-tabular mt-1 text-sm text-slate-200">
              Respawning in {meNet.respawnIn.toFixed(1)}s
            </div>
          </div>
        </div>
      )}

      {/* Pause Modal (PvE) */}
      {hud.phase === 'paused' && (
        <div className="pointer-events-auto fixed inset-0 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-950 p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-white">
              Mission Paused
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              WASD Move · Mouse/Touch Aim · Left Click Fire · Right Click/E ADS · R Reload · 1/2 Swap
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onPauseToggle}
                className="flex items-center justify-center gap-2 rounded-xl bg-cyan-500 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
              >
                <Play className="h-4 w-4 fill-current" /> Resume
              </button>
              <button
                type="button"
                onClick={onRestartPve}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-sm font-medium text-white hover:border-slate-500"
              >
                <RotateCcw className="h-4 w-4" /> Restart Wave 1
              </button>
              <button
                type="button"
                onClick={onReturnToMenu}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-sm font-medium text-slate-300 hover:text-white"
              >
                <LogOut className="h-4 w-4" /> Return to Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Round Won / Game Over / Match Ended */}
      {(hud.phase === 'round_won' ||
        hud.phase === 'game_over' ||
        hud.phase === 'match_ended') && (
        <div className="pointer-events-auto fixed inset-0 flex items-center justify-center bg-slate-950/85 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-950 p-6 shadow-2xl">
            <div className="text-center">
              <div className="text-xs font-semibold uppercase tracking-widest text-cyan-400">
                {hud.mode === 'pve'
                  ? `Wave ${hud.wave}`
                  : hud.roomState?.mode.toUpperCase()}
              </div>
              <h2 className="font-display mt-1 text-3xl font-bold text-white">
                {hud.phase === 'round_won'
                  ? hud.matchEndReason ?? `Wave ${hud.wave} Cleared`
                  : hud.phase === 'match_ended'
                    ? hud.matchEndReason ?? 'Match Complete'
                    : 'Mission Failed'}
              </h2>
              <div className="mt-4 grid grid-cols-3 gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                <div>
                  <div className="text-[11px] text-slate-400">Score</div>
                  <div className="font-mono-tabular text-lg font-bold text-cyan-300">
                    {hud.score}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Eliminations</div>
                  <div className="font-mono-tabular text-lg font-bold text-white">
                    {hud.kills}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">XP Earned</div>
                  <div className="font-mono-tabular text-lg font-bold text-emerald-400">
                    +{hud.xpEarnedThisMatch}
                  </div>
                </div>
              </div>
            </div>

            {hud.roomState && hud.phase === 'match_ended' && (
              <div className="mt-4 max-h-48 overflow-y-auto rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 text-slate-400">
                    <tr>
                      <th className="py-1.5">Operative</th>
                      <th className="py-1.5">K / D</th>
                      <th className="py-1.5 text-right">Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {[...hud.roomState.players]
                      .sort((a, b) => b.score - a.score)
                      .map((p) => (
                        <tr key={p.id}>
                          <td className="py-1.5 font-medium text-white">
                            {p.callsign}
                            {p.team !== 'none' && (
                              <span
                                className={`ml-2 text-[10px] uppercase ${
                                  p.team === 'red' ? 'text-red-400' : 'text-blue-400'
                                }`}
                              >
                                {p.team}
                              </span>
                            )}
                          </td>
                          <td className="font-mono-tabular py-1.5 text-slate-300">
                            {p.kills} / {p.deaths}
                          </td>
                          <td className="font-mono-tabular py-1.5 text-right font-semibold text-cyan-300">
                            {p.score}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-5 flex flex-wrap gap-3">
              {hud.mode === 'pve' &&
                hud.phase === 'round_won' &&
                !hud.matchEndReason && (
                  <button
                    type="button"
                    onClick={onNextWave}
                    className="flex-1 rounded-xl bg-cyan-500 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
                  >
                    Deploy Wave {hud.wave + 1}
                  </button>
                )}
              {hud.mode === 'pve' &&
                (hud.phase === 'game_over' || Boolean(hud.matchEndReason)) && (
                  <button
                    type="button"
                    onClick={onRestartPve}
                    className="flex-1 rounded-xl bg-cyan-500 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
                  >
                    Play Again
                  </button>
                )}
              <button
                type="button"
                onClick={onReturnToMenu}
                className="flex-1 rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-sm font-medium text-white hover:border-slate-500"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function BuffPill({
  label,
  sec,
  color,
}: {
  label: string;
  sec: number;
  color: string;
}) {
  return (
    <span
      className={`font-mono-tabular rounded-md border bg-slate-950/90 px-2 py-0.5 text-[11px] font-semibold ${color}`}
    >
      {label} {Math.ceil(sec)}s
    </span>
  );
}
