import { useEffect, useState } from 'react';
import { Play, RotateCcw, Save, X } from 'lucide-react';
import { DEFAULT_CUSTOM_WAVE } from '../game/progression';
import type {
  BossClass,
  CustomWaveConfig,
  DifficultyPreset,
  EnemyClass,
} from '../game/types';

interface WaveEditorModalProps {
  config: CustomWaveConfig;
  onSave: (cfg: CustomWaveConfig) => void;
  onStartCustomWave: (cfg: CustomWaveConfig) => void;
  onClose: () => void;
}

const ENEMY_CLASSES: Array<{ id: EnemyClass; label: string; role: string }> = [
  { id: 'scout', label: 'Scout', role: 'Light Flanker' },
  { id: 'crasher', label: 'Crasher', role: 'Melee Rusher' },
  { id: 'barrage', label: 'Barrage', role: 'Burst Gunship' },
  { id: 'warden', label: 'Warden', role: 'Heavy Shielded' },
  { id: 'halo', label: 'Halo', role: 'High-Speed Ring' },
  { id: 'shade', label: 'Shade', role: 'Phase Teleporter' },
  { id: 'hoarder', label: 'Hoarder', role: 'Loot Carrier' },
  { id: 'vulture', label: 'Vulture', role: 'Aerial Patrol' },
  { id: 'camper', label: 'Camper', role: 'Sniper Turret' },
  { id: 'cutlass', label: 'Cutlass', role: 'Zig-Zag Assault' },
  { id: 'boomer', label: 'Boomer', role: 'Explosive Hazard' },
];

export function WaveEditorModal({
  config,
  onSave,
  onStartCustomWave,
  onClose,
}: WaveEditorModalProps) {
  const [draft, setDraft] = useState<CustomWaveConfig>(() =>
    structuredClone(config),
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const toggleEnemy = (id: EnemyClass) => {
    setDraft((prev) => {
      const exists = prev.enabledEnemies.includes(id);
      if (exists && prev.enabledEnemies.length <= 1) return prev;
      return {
        ...prev,
        enabledEnemies: exists
          ? prev.enabledEnemies.filter((e) => e !== id)
          : [...prev.enabledEnemies, id],
      };
    });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-4">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Wave &amp; Encounter Editor
            </h2>
            <p className="text-xs text-slate-400">
              Configure drone classes, boss cadence, scaling slope, and pickup frequency
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Wave Editor"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="text-xs text-slate-300">
              Profile Name
              <input
                type="text"
                maxLength={28}
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </label>

            <label className="text-xs text-slate-300">
              Difficulty Preset
              <select
                value={draft.difficulty}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    difficulty: e.target.value as DifficultyPreset,
                  })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              >
                <option value="recruit">Recruit (0.78x)</option>
                <option value="operative">Operative (1.0x)</option>
                <option value="veteran">Veteran (1.25x)</option>
                <option value="nightmare">Nightmare (1.55x)</option>
              </select>
            </label>

            <label className="text-xs text-slate-300">
              Wave Count ({draft.waveCount})
              <input
                type="range"
                min={1}
                max={25}
                value={draft.waveCount}
                onChange={(e) =>
                  setDraft({ ...draft, waveCount: Number(e.target.value) })
                }
                className="mt-3 w-full accent-cyan-400"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
            <label className="text-xs text-slate-300">
              Boss Frequency
              <select
                value={draft.bossFrequency}
                onChange={(e) =>
                  setDraft({ ...draft, bossFrequency: Number(e.target.value) })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              >
                <option value={0}>Bosses Disabled</option>
                <option value={2}>Every 2 Waves</option>
                <option value={3}>Every 3 Waves</option>
                <option value={5}>Every 5 Waves</option>
              </select>
            </label>

            <label className="text-xs text-slate-300">
              Boss Encounter Type
              <select
                value={draft.preferredBoss}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    preferredBoss: e.target.value as BossClass | 'alternating',
                  })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              >
                <option value="alternating">Alternating (Hydra / Twins)</option>
                <option value="hydra">Hydra Dreadnought</option>
                <option value="twins">The Twins (Alpha + Omega)</option>
              </select>
            </label>

            <label className="text-xs text-slate-300">
              Wave Timer ({draft.waveDurationSeconds}s)
              <input
                type="range"
                min={45}
                max={180}
                step={15}
                value={draft.waveDurationSeconds}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    waveDurationSeconds: Number(e.target.value),
                  })
                }
                className="mt-3 w-full accent-cyan-400"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="text-xs text-slate-300">
              Enemy Health ({draft.enemyHealthMultiplier.toFixed(1)}x)
              <input
                type="range"
                min={0.5}
                max={2.5}
                step={0.1}
                value={draft.enemyHealthMultiplier}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    enemyHealthMultiplier: Number(e.target.value),
                  })
                }
                className="mt-3 w-full accent-cyan-400"
              />
            </label>

            <label className="text-xs text-slate-300">
              Pickup Frequency ({draft.pickupFrequency.toFixed(1)}x)
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.1}
                value={draft.pickupFrequency}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    pickupFrequency: Number(e.target.value),
                  })
                }
                className="mt-3 w-full accent-cyan-400"
              />
            </label>

            <label className="text-xs text-slate-300">
              Difficulty Slope (+{Math.round(draft.difficultySlope * 100)}%/wave)
              <input
                type="range"
                min={0.05}
                max={0.35}
                step={0.02}
                value={draft.difficultySlope}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    difficultySlope: Number(e.target.value),
                  })
                }
                className="mt-3 w-full accent-cyan-400"
              />
            </label>
          </div>

          {/* Enemy Class Roster */}
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Active Enemy Classes ({draft.enabledEnemies.length}/11)
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
              {ENEMY_CLASSES.map((cls) => {
                const active = draft.enabledEnemies.includes(cls.id);
                return (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => toggleEnemy(cls.id)}
                    className={`rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                      active
                        ? 'border-cyan-400 bg-cyan-500/15 text-white'
                        : 'border-slate-800 bg-slate-900/60 text-slate-500 hover:border-slate-700'
                    }`}
                  >
                    <div className="font-semibold">{cls.label}</div>
                    <div className="text-[10px] opacity-80">{cls.role}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 px-6 py-4">
          <button
            type="button"
            onClick={() => setDraft({ ...DEFAULT_CUSTOM_WAVE })}
            className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Defaults
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                onSave(draft);
                onClose();
              }}
              className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:border-cyan-400"
            >
              <Save className="h-4 w-4" /> Save Config
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(draft);
                onStartCustomWave(draft);
              }}
              className="flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              <Play className="h-4 w-4 fill-current" /> Start Custom Wave
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
