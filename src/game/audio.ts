import type { GameSettings, PickupKind, WeaponCategory } from './types';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private uiGain: GainNode | null = null;
  private bgmInterval: number | null = null;
  private bgmStep = 0;
  private bgmMode: 'menu' | 'combat' = 'menu';

  private settings: GameSettings;

  constructor(settings: GameSettings) {
    this.settings = { ...settings };
  }

  public updateSettings(settings: GameSettings): void {
    this.settings = { ...settings };
    this.syncGains();
  }

  public setMusicMode(mode: 'menu' | 'combat'): void {
    this.bgmMode = mode;
  }

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.uiGain = this.ctx.createGain();
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
      this.uiGain.connect(this.ctx.destination);
      this.syncGains();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private syncGains(): void {
    if (!this.ctx || !this.musicGain || !this.sfxGain || !this.uiGain) return;
    const now = this.ctx.currentTime;
    this.musicGain.gain.setTargetAtTime(
      this.settings.musicMuted ? 0 : this.settings.musicVolume * 0.25,
      now,
      0.04,
    );
    this.sfxGain.gain.setTargetAtTime(
      this.settings.sfxMuted ? 0 : this.settings.sfxVolume,
      now,
      0.03,
    );
    this.uiGain.gain.setTargetAtTime(
      this.settings.uiMuted ? 0 : this.settings.uiVolume * 0.6,
      now,
      0.03,
    );
  }

  public startMusic(): void {
    this.ensureCtx();
    if (this.bgmInterval !== null) return;

    const menuNotes = [110, 164.81, 130.81, 196, 98, 146.83, 123.47, 164.81];
    const combatNotes = [110, 110, 130.81, 98, 110, 146.83, 130.81, 164.81];

    this.bgmInterval = window.setInterval(() => {
      if (
        !this.ctx ||
        !this.musicGain ||
        this.settings.musicMuted ||
        this.ctx.state !== 'running'
      ) {
        return;
      }

      const seq = this.bgmMode === 'menu' ? menuNotes : combatNotes;
      const freq = seq[this.bgmStep % seq.length];
      this.bgmStep++;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const env = this.ctx.createGain();

      osc.type = this.bgmMode === 'menu' ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.bgmMode === 'menu' ? 420 : 540, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + 0.34);

      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.22, now + 0.03);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.38);
    }, 380);
  }

  public playWeaponFire(category: WeaponCategory, rapid = false): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.sfxGain || this.settings.sfxMuted) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const startFreq =
      category === 'sniper'
        ? 1280
        : category === 'revolver'
          ? 640
          : category === 'shotgun'
            ? 380
            : category === 'heavy'
              ? 460
              : category === 'smg'
                ? 860
                : 740;

    osc.type =
      category === 'sniper' || category === 'heavy' ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(rapid ? startFreq * 1.15 : startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(
      category === 'shotgun' ? 85 : 150,
      now + 0.14,
    );

    gain.gain.setValueAtTime(category === 'sniper' ? 0.28 : 0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playReload(): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.sfxGain || this.settings.sfxMuted) return;

    const now = ctx.currentTime;
    [320, 560].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.16;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.11);
    });
  }

  public playHitMarker(): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.sfxGain || this.settings.sfxMuted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(900, now + 0.05);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playEnemyShot(): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.sfxGain || this.settings.sfxMuted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(130, now + 0.16);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playExplosion(large = false): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.sfxGain || this.settings.sfxMuted) return;

    const dur = large ? 0.55 : 0.24;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.32));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const now = ctx.currentTime;
    filter.frequency.setValueAtTime(large ? 720 : 980, now);
    filter.frequency.exponentialRampToValueAtTime(80, now + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(large ? 0.42 : 0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
  }

  public playBossIntro(): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.sfxGain || this.settings.sfxMuted) return;
    const now = ctx.currentTime;
    [110, 103.8, 92.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.22;
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.24, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public playPickup(kind: PickupKind): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.sfxGain || this.settings.sfxMuted) return;
    const base =
      kind === 'health'
        ? 580
        : kind === 'armor'
          ? 520
          : kind === 'ammo'
            ? 460
            : 720;
    const now = ctx.currentTime;
    [1, 1.33].forEach((mult, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.06;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * mult, t);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  public playDamage(shielded: boolean): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.sfxGain || this.settings.sfxMuted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = shielded ? 'triangle' : 'sawtooth';
    osc.frequency.setValueAtTime(shielded ? 380 : 185, now);
    osc.frequency.exponentialRampToValueAtTime(shielded ? 180 : 60, now + 0.24);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playUiClick(): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.uiGain || this.settings.uiMuted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.uiGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playVictory(): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.sfxGain || this.settings.sfxMuted) return;
    const now = ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.09;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playDefeat(): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.sfxGain || this.settings.sfxMuted) return;
    const now = ctx.currentTime;
    [329.63, 293.66, 246.94, 196].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.14;
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.32);
    });
  }

  public dispose(): void {
    if (this.bgmInterval !== null) {
      window.clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
