import { useEffect, useRef, useState } from 'react';
import { Check, Lock, Shield, Sparkles, X } from 'lucide-react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createWeaponMesh } from '../game/models';
import { getLevelFromXp } from '../game/progression';
import type {
  AttachmentId,
  CosmeticEffectId,
  OpticId,
  PlayerProfile,
  ReticleStyleId,
  TracerColorId,
  WeaponId,
  WeaponSkinId,
} from '../game/types';
import {
  ATTACHMENTS,
  COSMETIC_EFFECTS,
  getEffectiveWeaponStats,
  OPTICS,
  RETICLE_STYLES,
  TRACER_COLORS,
  WEAPON_LIST,
  WEAPON_SKINS,
  WEAPONS,
} from '../game/weapons';

interface GunsmithModalProps {
  profile: PlayerProfile;
  onUpdateProfile: (next: PlayerProfile) => void;
  onPlayClick: () => void;
  onClose: () => void;
}

type CustomizeTab = 'skins' | 'optics' | 'attachments' | 'tracers' | 'reticle' | 'effects';

export function GunsmithModal({
  profile,
  onUpdateProfile,
  onPlayClick,
  onClose,
}: GunsmithModalProps) {
  const [slot, setSlot] = useState<'primary' | 'secondary'>('primary');
  const [inspectedWeapon, setInspectedWeapon] = useState<WeaponId>(
    profile.primaryWeapon,
  );
  const [tab, setTab] = useState<CustomizeTab>('skins');
  const previewRef = useRef<HTMLDivElement | null>(null);

  const levelInfo = getLevelFromXp(profile.stats.totalXp);
  const currentCustom = profile.customizations[inspectedWeapon];
  const def = WEAPONS[inspectedWeapon];
  const eff = getEffectiveWeaponStats(inspectedWeapon, currentCustom);
  const isUnlocked = levelInfo.level >= def.unlockLevel;
  const isEquippedInSlot =
    (slot === 'primary' && profile.primaryWeapon === inspectedWeapon) ||
    (slot === 'secondary' && profile.secondaryWeapon === inspectedWeapon);

  useEffect(() => {
    setInspectedWeapon(
      slot === 'primary' ? profile.primaryWeapon : profile.secondaryWeapon,
    );
  }, [slot, profile.primaryWeapon, profile.secondaryWeapon]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Live 3D rotating weapon preview
  useEffect(() => {
    const el = previewRef.current;
    if (!el) return;
    const width = el.clientWidth || 380;
    const height = el.clientHeight || 220;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 20);
    camera.position.set(1.15, 0.42, 1.35);
    camera.lookAt(0, 0, -0.15);

    scene.add(new THREE.HemisphereLight(0x7dd3fc, 0x0f172a, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 2.0);
    key.position.set(3, 4, 3);
    scene.add(key);

    const weapon = createWeaponMesh(inspectedWeapon, currentCustom);
    weapon.scale.setScalar(1.35);
    scene.add(weapon);

    let rafId = 0;
    let dragging = false;
    let lastX = 0;
    let userYaw = Math.PI * 0.18;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      userYaw += (e.clientX - lastX) * 0.012;
      lastX = e.clientX;
    };
    const onUp = () => {
      dragging = false;
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let last = performance.now();
    const render = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!dragging) userYaw += dt * 0.45;
      weapon.rotation.y = userYaw;
      weapon.position.y = Math.sin(now * 0.002) * 0.03;
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      renderer.dispose();
    };
  }, [inspectedWeapon, currentCustom]);

  const updateCustom = (patch: Partial<typeof currentCustom>) => {
    onPlayClick();
    onUpdateProfile({
      ...profile,
      customizations: {
        ...profile.customizations,
        [inspectedWeapon]: {
          ...currentCustom,
          ...patch,
        },
      },
    });
  };

  const equipWeapon = () => {
    if (!isUnlocked) return;
    onPlayClick();
    if (slot === 'primary') {
      const nextSec =
        profile.secondaryWeapon === inspectedWeapon
          ? profile.primaryWeapon
          : profile.secondaryWeapon;
      onUpdateProfile({
        ...profile,
        primaryWeapon: inspectedWeapon,
        secondaryWeapon: nextSec,
      });
    } else {
      const nextPrim =
        profile.primaryWeapon === inspectedWeapon
          ? profile.secondaryWeapon
          : profile.primaryWeapon;
      onUpdateProfile({
        ...profile,
        primaryWeapon: nextPrim,
        secondaryWeapon: inspectedWeapon,
      });
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-4">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">
              Loadout &amp; Gunsmith
            </h2>
            <p className="text-xs text-slate-400">
              Customize primary &amp; secondary weapons, optics, tracers, and tactical attachments
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex rounded-lg border border-slate-800 bg-slate-900 p-1">
              <button
                type="button"
                onClick={() => {
                  onPlayClick();
                  setSlot('primary');
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  slot === 'primary'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Primary: {WEAPONS[profile.primaryWeapon].name}
              </button>
              <button
                type="button"
                onClick={() => {
                  onPlayClick();
                  setSlot('secondary');
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  slot === 'secondary'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Secondary: {WEAPONS[profile.secondaryWeapon].name}
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Gunsmith"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid flex-1 gap-4 overflow-y-auto p-5 lg:grid-cols-12">
          {/* Weapon Roster */}
          <div className="space-y-2 lg:col-span-4">
            {WEAPON_LIST.map((w) => {
              const unlocked = levelInfo.level >= w.unlockLevel;
              const selected = inspectedWeapon === w.id;
              const equipped =
                profile.primaryWeapon === w.id || profile.secondaryWeapon === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => {
                    onPlayClick();
                    setInspectedWeapon(w.id);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                    selected
                      ? 'border-cyan-400 bg-cyan-500/12 text-white'
                      : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-bold">
                        {w.name}
                      </span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] uppercase text-slate-400">
                        {w.category.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {w.fireMode} · {w.damage} DMG · {w.magazineSize} MAG
                    </p>
                  </div>
                  {!unlocked ? (
                    <span className="flex items-center gap-1 text-[11px] text-amber-400">
                      <Lock className="h-3.5 w-3.5" /> LVL {w.unlockLevel}
                    </span>
                  ) : equipped ? (
                    <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                      {profile.primaryWeapon === w.id ? 'PRIMARY' : 'SECONDARY'}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* 3D Preview + Stats + Customization */}
          <div className="flex flex-col gap-4 lg:col-span-8">
            <div className="grid gap-4 md:grid-cols-2">
              {/* 3D Viewport */}
              <div className="relative flex h-56 flex-col justify-between overflow-hidden rounded-xl border border-slate-800 bg-slate-900/90 p-3">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Interactive 3D Preview (Drag to Rotate)</span>
                  <span className="font-mono-tabular text-cyan-300">
                    {def.fireMode}
                  </span>
                </div>
                <div
                  ref={previewRef}
                  className="absolute inset-0 cursor-grab active:cursor-grabbing"
                />
                <div className="relative z-10 mt-auto flex items-end justify-between pointer-events-none">
                  <div>
                    <div className="font-display text-lg font-bold text-white">
                      {def.name}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {def.description}
                    </div>
                  </div>
                </div>
              </div>

              {/* Stats & Equip */}
              <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                <div className="space-y-2.5">
                  <StatBar label="Damage" value={eff.damage * (eff.pellets ?? 1)} max={160} />
                  <StatBar label="Fire Rate" value={eff.fireRate} max={16} suffix="/s" />
                  <StatBar label="Magazine" value={eff.magazineSize} max={80} />
                  <StatBar
                    label="Stability"
                    value={Math.max(10, Math.round((1 - eff.recoil * 8) * 100))}
                    max={100}
                    suffix="%"
                  />
                  <StatBar label="Range" value={eff.range} max={150} suffix="m" />
                </div>

                <button
                  type="button"
                  disabled={!isUnlocked || isEquippedInSlot}
                  onClick={equipWeapon}
                  className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                    !isUnlocked
                      ? 'cursor-not-allowed bg-slate-800 text-slate-500'
                      : isEquippedInSlot
                        ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                  }`}
                >
                  {!isUnlocked ? (
                    <>
                      <Lock className="h-4 w-4" />
                      <span>Reach Level {def.unlockLevel} to Unlock</span>
                    </>
                  ) : isEquippedInSlot ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Equipped in {slot === 'primary' ? 'Primary' : 'Secondary'}</span>
                    </>
                  ) : (
                    <>
                      <Shield className="h-4 w-4" />
                      <span>Equip to {slot === 'primary' ? 'Primary' : 'Secondary'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Customization Tabs */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
                {(
                  [
                    ['skins', 'Skins'],
                    ['optics', 'Optics'],
                    ['attachments', 'Attachments'],
                    ['tracers', 'Laser Tracers'],
                    ['reticle', 'Reticle'],
                    ['effects', 'Cosmetics'],
                  ] as Array<[CustomizeTab, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      onPlayClick();
                      setTab(id);
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      tab === id
                        ? 'bg-cyan-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                {tab === 'skins' &&
                  (Object.keys(WEAPON_SKINS) as WeaponSkinId[]).map((skinId) => {
                    const skin = WEAPON_SKINS[skinId];
                    const unlocked =
                      profile.unlockedSkins.includes(skinId) ||
                      skinId === 'obsidian' ||
                      skinId === 'cobalt';
                    const active = currentCustom.skin === skinId;
                    return (
                      <button
                        key={skinId}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => updateCustom({ skin: skinId })}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs ${
                          active
                            ? 'border-cyan-400 bg-cyan-500/15 text-white'
                            : unlocked
                              ? 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                              : 'cursor-not-allowed border-slate-800 bg-slate-950/60 text-slate-500'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-4 w-4 rounded-full border border-white/20"
                            style={{ backgroundColor: skin.swatch }}
                          />
                          <span className="font-medium">{skin.name}</span>
                        </div>
                        {!unlocked && <Lock className="h-3.5 w-3.5 text-amber-400" />}
                      </button>
                    );
                  })}

                {tab === 'optics' &&
                  (Object.keys(OPTICS) as OpticId[]).map((opticId) => {
                    const opt = OPTICS[opticId];
                    const active = currentCustom.optic === opticId;
                    return (
                      <button
                        key={opticId}
                        type="button"
                        onClick={() => updateCustom({ optic: opticId })}
                        className={`rounded-xl border px-3 py-2.5 text-left text-xs ${
                          active
                            ? 'border-cyan-400 bg-cyan-500/15 text-white'
                            : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <div className="font-semibold">{opt.name}</div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          ADS FOV {opt.fovZoom}° · Spread x{opt.spreadMultiplier}
                        </div>
                      </button>
                    );
                  })}

                {tab === 'attachments' &&
                  (Object.keys(ATTACHMENTS) as AttachmentId[]).map((attId) => {
                    const att = ATTACHMENTS[attId];
                    const active = currentCustom.attachment === attId;
                    return (
                      <button
                        key={attId}
                        type="button"
                        onClick={() => updateCustom({ attachment: attId })}
                        className={`rounded-xl border px-3 py-2.5 text-left text-xs ${
                          active
                            ? 'border-cyan-400 bg-cyan-500/15 text-white'
                            : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <div className="font-semibold">{att.name}</div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {att.description}
                        </div>
                      </button>
                    );
                  })}

                {tab === 'tracers' &&
                  (Object.keys(TRACER_COLORS) as TracerColorId[]).map((tId) => {
                    const tr = TRACER_COLORS[tId];
                    const active = currentCustom.tracerColor === tId;
                    return (
                      <button
                        key={tId}
                        type="button"
                        onClick={() => updateCustom({ tracerColor: tId })}
                        className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-xs ${
                          active
                            ? 'border-cyan-400 bg-cyan-500/15 text-white'
                            : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full"
                          style={{ backgroundColor: tr.css }}
                        />
                        <span className="font-semibold">{tr.name}</span>
                      </button>
                    );
                  })}

                {tab === 'reticle' &&
                  (Object.keys(RETICLE_STYLES) as ReticleStyleId[]).map((rId) => {
                    const active = currentCustom.reticle === rId;
                    return (
                      <button
                        key={rId}
                        type="button"
                        onClick={() => updateCustom({ reticle: rId })}
                        className={`rounded-xl border px-3 py-2.5 text-left text-xs ${
                          active
                            ? 'border-cyan-400 bg-cyan-500/15 text-white'
                            : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <div className="font-semibold">{RETICLE_STYLES[rId]}</div>
                      </button>
                    );
                  })}

                {tab === 'effects' &&
                  (Object.keys(COSMETIC_EFFECTS) as CosmeticEffectId[]).map((eId) => {
                    const active = currentCustom.effect === eId;
                    return (
                      <button
                        key={eId}
                        type="button"
                        onClick={() => updateCustom({ effect: eId })}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs ${
                          active
                            ? 'border-cyan-400 bg-cyan-500/15 text-white'
                            : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
                        <span className="font-semibold">{COSMETIC_EFFECTS[eId]}</span>
                      </button>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatBar({
  label,
  value,
  max,
  suffix = '',
}: {
  label: string;
  value: number;
  max: number;
  suffix?: string;
}) {
  const pct = Math.min(100, Math.max(4, (value / max) * 100));
  return (
    <div>
      <div className="flex justify-between text-xs">
        <span className="text-slate-400">{label}</span>
        <span className="font-mono-tabular font-semibold text-white">
          {value}
          {suffix}
        </span>
      </div>
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full rounded-full bg-cyan-400"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
