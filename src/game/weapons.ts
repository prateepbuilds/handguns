import type {
  AttachmentId,
  CosmeticEffectId,
  OpticId,
  ReticleStyleId,
  TracerColorId,
  WeaponCustomization,
  WeaponDefinition,
  WeaponId,
  WeaponSkinId,
} from './types';

export const WEAPONS: Record<WeaponId, WeaponDefinition> = {
  viper: {
    id: 'viper',
    name: 'Viper',
    category: 'pistol',
    description: 'Precision semi-auto laser sidearm with rapid handling.',
    unlockLevel: 1,
    damage: 30,
    fireRate: 5.0,
    magazineSize: 12,
    reserveMax: 96,
    reloadDuration: 1.05,
    recoil: 0.018,
    spread: 0.008,
    range: 75,
    fireMode: 'SEMI',
    defaultColor: 0x06b6d4,
  },
  onyx: {
    id: 'onyx',
    name: 'Onyx',
    category: 'revolver',
    description: 'High-caliber plasma revolver built for crisp precision hits.',
    unlockLevel: 2,
    damage: 68,
    fireRate: 2.2,
    magazineSize: 6,
    reserveMax: 54,
    reloadDuration: 1.45,
    recoil: 0.048,
    spread: 0.004,
    range: 95,
    fireMode: 'SEMI',
    defaultColor: 0xf59e0b,
  },
  arx_mk2: {
    id: 'arx_mk2',
    name: 'ARX Mk2',
    category: 'assault_rifle',
    description: 'Modular tactical pulse rifle with balanced recoil and output.',
    unlockLevel: 1,
    damage: 25,
    fireRate: 9.2,
    magazineSize: 30,
    reserveMax: 180,
    reloadDuration: 1.65,
    recoil: 0.02,
    spread: 0.015,
    range: 90,
    fireMode: 'AUTO',
    defaultColor: 0x22d3ee,
  },
  piranha: {
    id: 'piranha',
    name: 'Piranha',
    category: 'smg',
    description: 'Compact close-quarters blaster with blistering cyclic rate.',
    unlockLevel: 3,
    damage: 17,
    fireRate: 13.5,
    magazineSize: 40,
    reserveMax: 240,
    reloadDuration: 1.4,
    recoil: 0.016,
    spread: 0.028,
    range: 60,
    fireMode: 'AUTO',
    defaultColor: 0x10b981,
  },
  scatterjaw: {
    id: 'scatterjaw',
    name: 'Scatterjaw',
    category: 'shotgun',
    description: 'Multi-emitter plasma scattergun for aggressive room clearing.',
    unlockLevel: 4,
    damage: 18,
    fireRate: 1.6,
    magazineSize: 8,
    reserveMax: 48,
    reloadDuration: 1.85,
    recoil: 0.06,
    spread: 0.075,
    range: 42,
    pellets: 6,
    fireMode: 'SEMI',
    defaultColor: 0xef4444,
  },
  condor: {
    id: 'condor',
    name: 'Condor',
    category: 'sniper',
    description: 'Long-range rail precision rifle with optic amplification.',
    unlockLevel: 5,
    damage: 120,
    fireRate: 1.1,
    magazineSize: 5,
    reserveMax: 30,
    reloadDuration: 2.1,
    recoil: 0.07,
    spread: 0.001,
    range: 150,
    fireMode: 'SEMI',
    defaultColor: 0x38bdf8,
  },
  warthog: {
    id: 'warthog',
    name: 'Warthog',
    category: 'heavy',
    description: 'Heavy sustained-fire suppression repeater.',
    unlockLevel: 7,
    damage: 23,
    fireRate: 11.2,
    magazineSize: 60,
    reserveMax: 240,
    reloadDuration: 2.4,
    recoil: 0.024,
    spread: 0.032,
    range: 85,
    fireMode: 'AUTO',
    defaultColor: 0xf97316,
  },
  rpg90: {
    id: 'rpg90',
    name: 'RPG90',
    category: 'heavy',
    description: 'Futuristic plasma launcher delivering area-effect energy blasts.',
    unlockLevel: 9,
    damage: 145,
    fireRate: 0.85,
    magazineSize: 4,
    reserveMax: 20,
    reloadDuration: 2.5,
    recoil: 0.085,
    spread: 0.006,
    range: 110,
    splashRadius: 6.5,
    fireMode: 'SEMI',
    defaultColor: 0xc084fc,
  },
};

export const WEAPON_LIST: WeaponDefinition[] = Object.values(WEAPONS);

export const WEAPON_SKINS: Record<
  WeaponSkinId,
  { name: string; primaryHex: number; accentHex: number; swatch: string }
> = {
  obsidian: {
    name: 'Obsidian Spec',
    primaryHex: 0x1e293b,
    accentHex: 0x06b6d4,
    swatch: '#1e293b',
  },
  cobalt: {
    name: 'Cobalt Strike',
    primaryHex: 0x1d4ed8,
    accentHex: 0x38bdf8,
    swatch: '#1d4ed8',
  },
  amber: {
    name: 'Solar Amber',
    primaryHex: 0x78350f,
    accentHex: 0xf59e0b,
    swatch: '#f59e0b',
  },
  crimson: {
    name: 'Crimson Forge',
    primaryHex: 0x7f1d1d,
    accentHex: 0xef4444,
    swatch: '#ef4444',
  },
  emerald: {
    name: 'Emerald Matrix',
    primaryHex: 0x064e3b,
    accentHex: 0x10b981,
    swatch: '#10b981',
  },
  titanium_gold: {
    name: 'Titanium Gold',
    primaryHex: 0x334155,
    accentHex: 0xfacc15,
    swatch: '#eab308',
  },
};

export const OPTICS: Record<
  OpticId,
  { name: string; fovZoom: number; spreadMultiplier: number }
> = {
  iron: { name: 'Iron Sights', fovZoom: 58, spreadMultiplier: 0.78 },
  holo: { name: 'Holo Reflex', fovZoom: 50, spreadMultiplier: 0.65 },
  acog: { name: 'ACOG 1.8x', fovZoom: 38, spreadMultiplier: 0.48 },
  rail_scope: { name: 'Rail Scope 2.6x', fovZoom: 26, spreadMultiplier: 0.25 },
};

export const ATTACHMENTS: Record<
  AttachmentId,
  {
    name: string;
    recoilMultiplier: number;
    magMultiplier: number;
    fireRateMultiplier: number;
    description: string;
  }
> = {
  standard: {
    name: 'Factory Frame',
    recoilMultiplier: 1,
    magMultiplier: 1,
    fireRateMultiplier: 1,
    description: 'Balanced baseline stats.',
  },
  stabilizer: {
    name: 'Gyro Stabilizer',
    recoilMultiplier: 0.72,
    magMultiplier: 1,
    fireRateMultiplier: 1,
    description: '-28% recoil kick.',
  },
  extended_mag: {
    name: 'High-Cap Cell',
    recoilMultiplier: 1.05,
    magMultiplier: 1.35,
    fireRateMultiplier: 1,
    description: '+35% magazine capacity.',
  },
  overclock: {
    name: 'Overclock Core',
    recoilMultiplier: 1.1,
    magMultiplier: 1,
    fireRateMultiplier: 1.15,
    description: '+15% fire rate.',
  },
};

export const TRACER_COLORS: Record<
  TracerColorId,
  { name: string; hex: number; css: string }
> = {
  cyan: { name: 'Electric Cyan', hex: 0x22d3ee, css: '#22d3ee' },
  crimson: { name: 'Laser Crimson', hex: 0xef4444, css: '#ef4444' },
  amber: { name: 'Solar Amber', hex: 0xf59e0b, css: '#f59e0b' },
  emerald: { name: 'Plasma Emerald', hex: 0x10b981, css: '#10b981' },
  violet: { name: 'Void Violet', hex: 0xa855f7, css: '#a855f7' },
  white: { name: 'Pure Photon', hex: 0xf8fafc, css: '#f8fafc' },
};

export const RETICLE_STYLES: Record<ReticleStyleId, string> = {
  crosshair: 'Tactical Cross',
  dot: 'Precision Dot',
  chevron: 'Chevron V',
  circle: 'Spread Ring',
};

export const COSMETIC_EFFECTS: Record<CosmeticEffectId, string> = {
  standard: 'Clean Pulse',
  ion_trail: 'Ion Wake',
  prism_spark: 'Prism Burst',
};

export function createDefaultCustomization(
  weaponId: WeaponId,
): WeaponCustomization {
  return {
    skin: 'obsidian',
    optic: weaponId === 'condor' ? 'rail_scope' : 'holo',
    attachment: 'standard',
    tracerColor: weaponId === 'onyx' ? 'amber' : 'cyan',
    reticle: weaponId === 'scatterjaw' ? 'circle' : 'crosshair',
    effect: 'standard',
  };
}

export function getEffectiveWeaponStats(
  weaponId: WeaponId,
  custom: WeaponCustomization,
) {
  const base = WEAPONS[weaponId];
  const att = ATTACHMENTS[custom.attachment];
  const optic = OPTICS[custom.optic];

  return {
    ...base,
    fireRate: Number((base.fireRate * att.fireRateMultiplier).toFixed(2)),
    magazineSize: Math.max(1, Math.round(base.magazineSize * att.magMultiplier)),
    recoil: base.recoil * att.recoilMultiplier,
    adsSpread: base.spread * optic.spreadMultiplier,
    adsFov: optic.fovZoom,
    tracerHex: TRACER_COLORS[custom.tracerColor].hex,
  };
}
