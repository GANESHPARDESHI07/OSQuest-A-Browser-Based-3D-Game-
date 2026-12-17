import { SettingsManager } from './SettingsManager';
import { Logger } from './Logger';

const log = new Logger('AudioManager');

export type SoundEffectId =
  | 'click'
  | 'switch'
  | 'confirmation'
  | 'error'
  | 'open'
  | 'toggle'
  | 'drop'
  | 'select';

const SFX_FILES: Record<SoundEffectId, string> = {
  click: 'assets/audio/click_001.ogg',
  switch: 'assets/audio/switch_001.ogg',
  confirmation: 'assets/audio/confirmation_001.ogg',
  error: 'assets/audio/error_001.ogg',
  open: 'assets/audio/open_001.ogg',
  toggle: 'assets/audio/toggle_001.ogg',
  drop: 'assets/audio/drop_001.ogg',
  select: 'assets/audio/select_001.ogg'
};

/**
 * Web Audio API sound system with preloaded CC0 OGG effects,
 * synthesized combat & monster audio (blaster bullet shot, bullet impact,
 * monster growl, monster attack, monster defeat), ambient drone, and spatial pan.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientOsc: OscillatorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private readonly buffers = new Map<SoundEffectId, AudioBuffer>();
  private readonly settingsManager: SettingsManager;
  private preloadStarted = false;

  constructor(settingsManager: SettingsManager) {
    this.settingsManager = settingsManager;
  }

  async unlockAndPreload(): Promise<void> {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.ambientGain = this.ctx.createGain();

      this.sfxGain.connect(this.masterGain);
      this.ambientGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyVolumes();
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume().catch(() => {});
    }

    if (!this.preloadStarted) {
      this.preloadStarted = true;
      await Promise.all(
        (Object.entries(SFX_FILES) as Array<[SoundEffectId, string]>).map(async ([id, url]) => {
          try {
            const resp = await fetch(url);
            if (!resp.ok || !this.ctx) return;
            const arr = await resp.arrayBuffer();
            const decoded = await this.ctx.decodeAudioData(arr);
            this.buffers.set(id, decoded);
          } catch (err) {
            log.warn(`Failed to decode audio ${url}`, err);
          }
        })
      );
      this.startAmbientHum();
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.6);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private routeToSfx(node: AudioNode, pan = 0): void {
    if (!this.ctx || !this.sfxGain) return;
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(panner);
      panner.connect(this.sfxGain);
    } else {
      node.connect(this.sfxGain);
    }
  }

  applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.ambientGain) return;
    const s = this.settingsManager.get();
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(s.masterVolume, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(s.sfxVolume, now, 0.03);
    this.ambientGain.gain.setTargetAtTime(s.ambientVolume * 0.06, now, 0.05);
  }

  play(id: SoundEffectId, pan = 0): void {
    if (!this.ctx || !this.sfxGain) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    const buffer = this.buffers.get(id);
    if (buffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      this.routeToSfx(src, pan);
      src.start(0);
      return;
    }

    // Minimal procedural tone fallback if OGG hasn't decoded yet
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = id === 'error' ? 'sawtooth' : 'sine';
    osc.frequency.value = id === 'confirmation' ? 660 : id === 'error' ? 190 : 440;
    env.gain.setValueAtTime(0.08, this.ctx.currentTime);
    env.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.14);
    osc.connect(env);
    this.routeToSfx(env, pan);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.15);
  }

  /**
   * Punchy sci-fi blaster bullet fire sound (percussive transient + plasma sweep).
   */
  playBlasterShot(): void {
    if (!this.ctx || !this.sfxGain) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    const now = this.ctx.currentTime;

    // Punchy frequency sweep
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(135, now + 0.14);

    filter.type = 'lowpass';
    filter.Q.value = 4.5;
    filter.frequency.setValueAtTime(2800, now);
    filter.frequency.exponentialRampToValueAtTime(340, now + 0.14);

    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(filter);
    filter.connect(gain);
    this.routeToSfx(gain, 0.12);
    osc.start(now);
    osc.stop(now + 0.17);

    // Crisp gunshot crack noise burst
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const nFilter = this.ctx.createBiquadFilter();
      nFilter.type = 'bandpass';
      nFilter.frequency.setValueAtTime(1600, now);
      nFilter.Q.value = 1.2;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.24, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      noise.connect(nFilter);
      nFilter.connect(nGain);
      this.routeToSfx(nGain, 0.12);
      noise.start(now);
      noise.stop(now + 0.08);
    }
  }

  /**
   * Bullet impact thud & electric spark when a bullet hits a monster.
   */
  playBulletHit(killed: boolean, pan = 0): void {
    if (!this.ctx || !this.sfxGain) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(killed ? 320 : 250, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.13);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    this.routeToSfx(gain, pan);
    osc.start(now);
    osc.stop(now + 0.15);

    if (killed) {
      this.playMonsterDeath(pan);
    }
  }

  /**
   * Deep modulated monster growl when monsters roam nearby, chase, or respawn.
   */
  playMonsterGrowl(pan = 0, intensity = 0.65): void {
    if (!this.ctx || !this.sfxGain) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    const now = this.ctx.currentTime;
    const clamped = Math.max(0.1, Math.min(1, intensity));

    const carrier = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    carrier.type = 'sawtooth';
    carrier.frequency.setValueAtTime(84, now);
    carrier.frequency.linearRampToValueAtTime(56, now + 0.48);

    lfo.type = 'sine';
    lfo.frequency.value = 24;
    lfoGain.gain.value = 22;
    lfo.connect(lfoGain);
    lfoGain.connect(carrier.frequency);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(380, now);
    filter.Q.value = 3.0;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22 * clamped, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

    carrier.connect(filter);
    filter.connect(gain);
    this.routeToSfx(gain, pan);

    lfo.start(now);
    carrier.start(now);
    lfo.stop(now + 0.52);
    carrier.stop(now + 0.52);
  }

  /**
   * Aggressive monster snarl + claw strike crunch when attacking the player.
   */
  playMonsterAttack(pan = 0): void {
    if (!this.ctx || !this.sfxGain) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    const now = this.ctx.currentTime;

    for (const startFreq of [155, 205]) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.24);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(950, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.24);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(filter);
      filter.connect(gain);
      this.routeToSfx(gain, pan);
      osc.start(now);
      osc.stop(now + 0.26);
    }

    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const nFilter = this.ctx.createBiquadFilter();
      nFilter.type = 'bandpass';
      nFilter.frequency.setValueAtTime(650, now);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.28, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      noise.connect(nFilter);
      nFilter.connect(nGain);
      this.routeToSfx(nGain, pan);
      noise.start(now);
      noise.stop(now + 0.19);
    }
  }

  /**
   * Glitchy descending monster defeat roar.
   */
  playMonsterDeath(pan = 0): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(310, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.36);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(gain);
    this.routeToSfx(gain, pan);
    osc.start(now);
    osc.stop(now + 0.39);
  }

  private startAmbientHum(): void {
    if (!this.ctx || !this.ambientGain || this.ambientOsc) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    osc.type = 'triangle';
    osc.frequency.value = 64;
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    osc.connect(filter);
    filter.connect(this.ambientGain);
    osc.start();
    this.ambientOsc = osc;
  }

  dispose(): void {
    try {
      this.ambientOsc?.stop();
      this.ambientOsc?.disconnect();
    } catch {
      // Ignore already-stopped oscillator
    }
    this.ambientOsc = null;
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.buffers.clear();
  }
}
