import { GameSettings, GraphicsQualityPreset, KeyBindings } from '../types/common';
import { EventBus } from './EventBus';

const SETTINGS_STORAGE_KEY = 'cs_universe_settings_v2';

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  forward: 'KeyW',
  backward: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  sprint: 'ShiftLeft',
  jump: 'Space',
  interact: 'KeyE',
  pickup: 'KeyF',
  inventory: 'Tab',
  journal: 'KeyJ',
  map: 'KeyM',
  guide: 'KeyI'
};

export const DEFAULT_SETTINGS: GameSettings = {
  mouseSensitivity: 1.0,
  moveSpeed: 7.5,
  masterVolume: 0.75,
  sfxVolume: 0.85,
  ambientVolume: 0.35,
  graphicsQuality: 'medium',
  gpuPreference: 'integrated',
  environmentMode: 'day',
  maxFps: 60,
  resolutionScale: 0.9,
  shadowsEnabled: true,
  shadowMapSize: 1024,
  antialiasEnabled: false,
  textureQuality: 'standard',
  viewDistance: 'balanced',
  particleDensity: 1,
  postProcessingEnabled: true,
  particlesEnabled: true,
  subtitlesEnabled: true,
  reducedMotion: false,
  highContrast: false,
  textScale: 1.0,
  accessibleLookMode: false,
  keyBindings: { ...DEFAULT_KEY_BINDINGS }
};

/**
 * Manages persisted user settings (localStorage for lightweight preferences)
 * and integrated-GPU-friendly graphics presets + accessibility options.
 */
export class SettingsManager {
  private settings: GameSettings;
  private readonly eventBus: EventBus;

  constructor(eventBus: EventBus) {
    this.eventBus = eventBus;
    this.settings = this.load();
  }

  get(): GameSettings {
    return {
      ...this.settings,
      keyBindings: { ...this.settings.keyBindings }
    };
  }

  update(patch: Partial<GameSettings>): void {
    this.settings = {
      ...this.settings,
      ...patch,
      keyBindings: {
        ...this.settings.keyBindings,
        ...(patch.keyBindings ?? {})
      }
    };
    this.applyDomAccessibility();
    this.save();
    this.eventBus.emit('settings:changed', {});
  }

  applyGraphicsPreset(preset: GraphicsQualityPreset): void {
    if (preset === 'low') {
      this.update({
        graphicsQuality: 'low',
        resolutionScale: 0.75,
        shadowsEnabled: false,
        shadowMapSize: 512,
        antialiasEnabled: false,
        textureQuality: 'low',
        viewDistance: 'near',
        particleDensity: 0,
        postProcessingEnabled: false,
        particlesEnabled: false,
        maxFps: 30
      });
    } else if (preset === 'medium') {
      this.update({
        graphicsQuality: 'medium',
        resolutionScale: 0.9,
        shadowsEnabled: true,
        shadowMapSize: 1024,
        antialiasEnabled: false,
        textureQuality: 'standard',
        viewDistance: 'balanced',
        particleDensity: 0.5,
        postProcessingEnabled: true,
        particlesEnabled: true,
        maxFps: 60
      });
    } else if (preset === 'high') {
      this.update({
        graphicsQuality: 'high',
        resolutionScale: 1.0,
        shadowsEnabled: true,
        shadowMapSize: 2048,
        antialiasEnabled: true,
        textureQuality: 'standard',
        viewDistance: 'far',
        particleDensity: 1,
        postProcessingEnabled: true,
        particlesEnabled: true,
        maxFps: 60
      });
    } else {
      this.update({ graphicsQuality: 'custom' });
    }
  }

  resetDefaults(): void {
    this.settings = {
      ...DEFAULT_SETTINGS,
      keyBindings: { ...DEFAULT_KEY_BINDINGS }
    };
    this.applyDomAccessibility();
    this.save();
    this.eventBus.emit('settings:changed', {});
  }

  applyDomAccessibility(): void {
    if (typeof document === 'undefined') return;
    document.documentElement.style.setProperty('--ui-text-scale', String(this.settings.textScale));
    document.documentElement.classList.toggle('reduced-motion', this.settings.reducedMotion);
    document.documentElement.classList.toggle('high-contrast', this.settings.highContrast);
  }

  private load(): GameSettings {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(SETTINGS_STORAGE_KEY) : null;
      if (!raw) return { ...DEFAULT_SETTINGS, keyBindings: { ...DEFAULT_KEY_BINDINGS } };
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        keyBindings: {
          ...DEFAULT_KEY_BINDINGS,
          ...(parsed.keyBindings ?? {})
        }
      };
    } catch {
      return { ...DEFAULT_SETTINGS, keyBindings: { ...DEFAULT_KEY_BINDINGS } };
    }
  }

  private save(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
      }
    } catch {
      // Ignore storage quota errors in restricted browsers
    }
  }
}
