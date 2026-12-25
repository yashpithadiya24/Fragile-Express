import type { EventBus } from '../core/EventBus';

export const SETTINGS_STORAGE_KEY = 'fragile_express_settings_v1';

export interface GameSettings {
  reducedShake: boolean;
  highContrastTells: boolean;
  audioMuted: boolean;
  hidePedalsOnKeyboard: boolean;
  mirrorMode: boolean;
}

export type GameSettingsSnapshot = GameSettings;
export type SettingsKey = keyof GameSettings;
export type SettingsStorage = Pick<Storage, 'getItem' | 'setItem'>;

export const DEFAULT_SETTINGS: Readonly<GameSettings> = Object.freeze({
  reducedShake: false,
  highContrastTells: false,
  audioMuted: false,
  hidePedalsOnKeyboard: false,
  mirrorMode: false,
});

const REDUCED_SHAKE_SCALE = 0.2;
const FULL_SHAKE_SCALE = 1.0;

function createDefaultSettings(): GameSettings {
  return { ...DEFAULT_SETTINGS };
}

function getDefaultStorage(): SettingsStorage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeSettings(raw: unknown): GameSettings {
  const base = createDefaultSettings();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return base;
  }

  const obj = raw as Partial<Record<SettingsKey, unknown>>;
  if (typeof obj.reducedShake === 'boolean') base.reducedShake = obj.reducedShake;
  if (typeof obj.highContrastTells === 'boolean') base.highContrastTells = obj.highContrastTells;
  if (typeof obj.audioMuted === 'boolean') base.audioMuted = obj.audioMuted;
  if (typeof obj.hidePedalsOnKeyboard === 'boolean') {
    base.hidePedalsOnKeyboard = obj.hidePedalsOnKeyboard;
  }
  if (typeof obj.mirrorMode === 'boolean') base.mirrorMode = obj.mirrorMode;
  return base;
}

/**
 * Persistent store for accessibility, audio, pedal visibility, and Mirror Mode preferences.
 */
export class SettingsStore {
  private readonly bus?: EventBus;
  private readonly storage: SettingsStorage | null;
  private settings: GameSettings;

  constructor(bus?: EventBus, storage?: SettingsStorage | null) {
    this.bus = bus;
    this.storage = storage === undefined ? getDefaultStorage() : storage;
    this.settings = this.load();
  }

  getAll(): GameSettings {
    return { ...this.settings };
  }

  getShakeScale(): number {
    return this.settings.reducedShake ? REDUCED_SHAKE_SCALE : FULL_SHAKE_SCALE;
  }

  setReducedShake(enabled: boolean): void {
    this.updateField('reducedShake', Boolean(enabled));
  }

  setHighContrastTells(enabled: boolean): void {
    this.updateField('highContrastTells', Boolean(enabled));
  }

  setAudioMuted(muted: boolean): void {
    this.updateField('audioMuted', Boolean(muted));
  }

  setHidePedalsOnKeyboard(hidden: boolean): void {
    this.updateField('hidePedalsOnKeyboard', Boolean(hidden));
  }

  setMirrorMode(enabled: boolean, isUnlocked: boolean): boolean {
    if (enabled && !isUnlocked) {
      this.updateField('mirrorMode', false);
      return false;
    }
    this.updateField('mirrorMode', Boolean(enabled));
    return true;
  }

  resetDefaults(): void {
    this.settings = createDefaultSettings();
    this.persist();
    this.emitChanged('all');
  }

  private updateField(key: SettingsKey, value: boolean): boolean {
    if (this.settings[key] === value) {
      return false;
    }
    this.settings[key] = value;
    this.persist();
    this.emitChanged(key);
    return true;
  }

  private emitChanged(changedKey: SettingsKey | 'all'): void {
    this.bus?.emit('SETTINGS_CHANGED', {
      settings: this.getAll(),
      changedKey,
    });
  }

  private load(): GameSettings {
    try {
      const raw = this.storage?.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return createDefaultSettings();
      return sanitizeSettings(JSON.parse(raw));
    } catch {
      return createDefaultSettings();
    }
  }

  private persist(): void {
    try {
      this.storage?.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore blocked storage in Safari private/iframe contexts.
    }
  }
}
