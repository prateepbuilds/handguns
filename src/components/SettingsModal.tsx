import { useEffect } from 'react';
import { Camera, Compass, Monitor, Sliders, Volume2, X } from 'lucide-react';
import type {
  ControlLayout,
  GameSettings,
  GraphicsQuality,
} from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  arCameraActive: boolean;
  arCameraError: string | null;
  gyroSupported: boolean;
  onUpdateSettings: (next: GameSettings) => void;
  onToggleArCamera: () => void;
  onToggleGyro: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  arCameraActive,
  arCameraError,
  gyroSupported,
  onUpdateSettings,
  onToggleArCamera,
  onToggleGyro,
  onClose,
}: SettingsModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = (patch: Partial<GameSettings>) => {
    onUpdateSettings({ ...settings, ...patch });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-4">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-3">
            <Sliders className="h-5 w-5 text-cyan-400" />
            <h2 className="font-display text-xl font-bold text-white">
              System &amp; Combat Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6 text-xs">
          {/* Graphics */}
          <section className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="flex items-center gap-2 font-semibold uppercase tracking-wider text-cyan-400">
              <Monitor className="h-4 w-4" />
              <span>Graphics &amp; Resolution</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-slate-300">
                Graphics Quality
                <select
                  value={settings.graphicsQuality}
                  onChange={(e) =>
                    set({ graphicsQuality: e.target.value as GraphicsQuality })
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  <option value="low">Low (High FPS / Reduced Shadows)</option>
                  <option value="medium">Medium (Balanced)</option>
                  <option value="high">High (Full Shadows &amp; Particles)</option>
                </select>
              </label>

              <label className="text-slate-300">
                Resolution Scale ({Math.round(settings.resolutionScale * 100)}%)
                <input
                  type="range"
                  min={0.6}
                  max={1}
                  step={0.05}
                  value={settings.resolutionScale}
                  onChange={(e) =>
                    set({ resolutionScale: Number(e.target.value) })
                  }
                  className="mt-3 w-full accent-cyan-400"
                />
              </label>
            </div>
          </section>

          {/* Controls, Gyro & AR */}
          <section className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="flex items-center gap-2 font-semibold uppercase tracking-wider text-cyan-400">
              <Compass className="h-4 w-4" />
              <span>Controls, Gyro &amp; Camera AR</span>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="text-slate-300">
                Aim Sensitivity ({settings.sensitivity.toFixed(2)}x)
                <input
                  type="range"
                  min={0.3}
                  max={2.4}
                  step={0.05}
                  value={settings.sensitivity}
                  onChange={(e) => set({ sensitivity: Number(e.target.value) })}
                  className="mt-3 w-full accent-cyan-400"
                />
              </label>

              <label className="text-slate-300">
                ADS Multiplier ({settings.adsSensitivityMultiplier.toFixed(2)}x)
                <input
                  type="range"
                  min={0.3}
                  max={1.0}
                  step={0.05}
                  value={settings.adsSensitivityMultiplier}
                  onChange={(e) =>
                    set({ adsSensitivityMultiplier: Number(e.target.value) })
                  }
                  className="mt-3 w-full accent-cyan-400"
                />
              </label>

              <label className="text-slate-300">
                Control Layout
                <select
                  value={settings.controlLayout}
                  onChange={(e) =>
                    set({ controlLayout: e.target.value as ControlLayout })
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  <option value="auto">Auto Detect</option>
                  <option value="desktop">Desktop Keyboard + Mouse</option>
                  <option value="touch">Mobile Dual-Touch</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={onToggleArCamera}
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 font-semibold ${
                  arCameraActive
                    ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                    : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                }`}
              >
                <Camera className="h-4 w-4" />
                <span>
                  {arCameraActive ? 'Camera AR Active' : 'Enable Camera AR Backdrop'}
                </span>
              </button>

              {gyroSupported && (
                <button
                  type="button"
                  onClick={() => {
                    onToggleGyro();
                    set({ gyroEnabled: !settings.gyroEnabled });
                  }}
                  className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 font-semibold ${
                    settings.gyroEnabled
                      ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <Compass className="h-4 w-4" />
                  <span>
                    {settings.gyroEnabled ? 'Gyroscope Aiming: ON' : 'Enable Gyroscope Aim'}
                  </span>
                </button>
              )}
            </div>

            <p className="text-[11px] text-slate-400">
              Camera AR displays your live webcam feed behind 3D drones and weapons with optional gyroscope orientation tracking (no spatial SLAM surface anchoring).
            </p>
            {arCameraError && (
              <p className="text-[11px] text-amber-300">{arCameraError}</p>
            )}
          </section>

          {/* Audio */}
          <section className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="flex items-center gap-2 font-semibold uppercase tracking-wider text-cyan-400">
              <Volume2 className="h-4 w-4" />
              <span>Audio Mix</span>
            </div>

            <div className="space-y-3">
              <VolumeRow
                label="Music Volume"
                value={settings.musicVolume}
                muted={settings.musicMuted}
                onVolume={(v) => set({ musicVolume: v })}
                onMute={() => set({ musicMuted: !settings.musicMuted })}
              />
              <VolumeRow
                label="Effects Volume"
                value={settings.sfxVolume}
                muted={settings.sfxMuted}
                onVolume={(v) => set({ sfxVolume: v })}
                onMute={() => set({ sfxMuted: !settings.sfxMuted })}
              />
              <VolumeRow
                label="UI Volume"
                value={settings.uiVolume}
                muted={settings.uiMuted}
                onVolume={(v) => set({ uiVolume: v })}
                onMute={() => set({ uiMuted: !settings.uiMuted })}
              />
            </div>
          </section>

          {/* HUD */}
          <section className="flex flex-wrap gap-4 rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <label className="flex items-center gap-2 text-slate-300">
              <input
                type="checkbox"
                checked={settings.showRadar}
                onChange={(e) => set({ showRadar: e.target.checked })}
                className="accent-cyan-400"
              />
              <span>Show Tactical Radar</span>
            </label>
            <label className="flex items-center gap-2 text-slate-300">
              <input
                type="checkbox"
                checked={settings.showHitMarkers}
                onChange={(e) => set({ showHitMarkers: e.target.checked })}
                className="accent-cyan-400"
              />
              <span>Show Hit Markers</span>
            </label>
            <label className="flex items-center gap-2 text-slate-300">
              <input
                type="checkbox"
                checked={settings.compactHud}
                onChange={(e) => set({ compactHud: e.target.checked })}
                className="accent-cyan-400"
              />
              <span>Compact HUD Mode</span>
            </label>
          </section>
        </div>
      </div>
    </div>
  );
}

function VolumeRow({
  label,
  value,
  muted,
  onVolume,
  onMute,
}: {
  label: string;
  value: number;
  muted: boolean;
  onVolume: (v: number) => void;
  onMute: () => void;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-28 text-slate-300">{label}</span>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={value}
        onChange={(e) => onVolume(Number(e.target.value))}
        className="flex-1 accent-cyan-400"
      />
      <span className="font-mono-tabular w-10 text-right text-slate-400">
        {Math.round(value * 100)}%
      </span>
      <button
        type="button"
        onClick={onMute}
        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
          muted
            ? 'border-red-500/40 bg-red-500/15 text-red-300'
            : 'border-slate-700 bg-slate-950 text-slate-300'
        }`}
      >
        {muted ? 'Muted' : 'On'}
      </button>
    </div>
  );
}
