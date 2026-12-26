import type * as THREE from 'three';
import type { StageDefinition } from '../data/world1Stages';
import { evaluateMastery, type MasterySnapshot } from '../systems/MasteryTracker';
import { createMirroredStage } from '../systems/MirrorMode';
import { PerfGuard } from '../systems/PerfGuard';
import { SettingsStore, type GameSettings } from '../systems/SettingsStore';
import { TrackCreatorModel } from '../systems/TrackCreatorModel';
import { ComicPopupOverlay } from '../ui/ComicPopupOverlay';
import { SettingsModal } from '../ui/SettingsModal';
import { ToyCraftHudSkin } from '../ui/ToyCraftHudSkin';
import { TrackCreatorModal } from '../ui/TrackCreatorModal';
import type { GhostSkin } from '../world/GhostVisual';
import { HighContrastTellManager } from '../world/HighContrastTellManager';
import { WorldVisualEnhancer } from '../world/WorldVisualEnhancer';
import type { EventBus, Vec3 } from './EventBus';

export interface SaveStarsLookup {
  getStageStars?: (stageId: string) => number;
  getStageRecord?: (stageId: string) => { stars?: number } | undefined;
  getData?: () => { stages: Record<string, { stars: number }> };
}

export interface DailyStreakLookup {
  getCurrentStreak?: () => number;
  getBestStreak?: () => number;
  getStats?: () => { currentStreak: number; bestStreak: number };
  getStatus?: () => { streak: number };
}

export interface Phase5BridgeDeps {
  bus: EventBus;
  saveManager: SaveStarsLookup;
  dailyProgressStore?: DailyStreakLookup;
  cameraRig?: { setShakeScale: (scale: number) => void };
  sceneManager?: { scene: THREE.Scene; setPixelRatio: (dpr: number) => void; getDrawCalls: () => number };
  ghostController?: { setGhostSkin: (skin: GhostSkin) => void };
  vfx?: {
    spawnDustPuff: (x: number, y: number, z: number, dirX?: number) => void;
    spawnLandingBurst: (x: number, y: number, z: number, intensity?: number) => void;
  };
  onLoadCustomStage?: (stage: StageDefinition) => void;
  onAudioMuteChange?: (muted: boolean) => void;
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null;
  mountParent?: HTMLElement;
}

const HIDE_PEDALS_CLASS = 'fe-hide-pedals-kbd';

/** Coordinates all Phase 5 accessibility, mastery, Mirror Mode, Track Creator, and PerfGuard systems. */
export class Phase5RuntimeBridge {
  private readonly deps: Phase5BridgeDeps;
  private readonly settingsStore: SettingsStore;
  private readonly highContrast = new HighContrastTellManager();
  private readonly trackCreatorModel = new TrackCreatorModel(true);
  private readonly perfGuard: PerfGuard;
  private readonly comicPopup: ComicPopupOverlay;
  private readonly toyCraftHudSkin: ToyCraftHudSkin;
  private readonly worldVisualEnhancer: WorldVisualEnhancer | null = null;
  private readonly settingsModal: SettingsModal | null = null;
  private readonly trackCreatorModal: TrackCreatorModal | null = null;
  private readonly unsubs: Array<() => void> = [];
  private mastery: MasterySnapshot;
  private disposed = false;

  constructor(deps: Phase5BridgeDeps) {
    this.deps = deps;
    this.settingsStore = new SettingsStore(deps.bus, deps.storage);
    this.perfGuard = new PerfGuard({
      initialDpr: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
      onDprChange: (dpr) => this.deps.sceneManager?.setPixelRatio(dpr),
    });
    this.comicPopup = new ComicPopupOverlay(deps.mountParent);
    this.toyCraftHudSkin = new ToyCraftHudSkin(deps.mountParent);
    if (deps.sceneManager) {
      this.worldVisualEnhancer = new WorldVisualEnhancer(deps.sceneManager.scene);
    }

    const hasDom = Boolean(deps.mountParent) || typeof document !== 'undefined';
    if (hasDom) {
      this.toyCraftHudSkin.apply();
      this.settingsModal = new SettingsModal(this.settingsStore, deps.bus, deps.mountParent);
      this.trackCreatorModal = new TrackCreatorModal(
        this.trackCreatorModel,
        { onPlaytest: (stage) => this.deps.onLoadCustomStage?.(this.resolveStageForPlay(stage)) },
        deps.bus,
        deps.mountParent,
      );
    }

    this.mastery = this.refreshMastery();
    this.applySettings(this.settingsStore.getAll());

    this.unsubs.push(
      deps.bus.on('SETTINGS_CHANGED', ({ settings }) => {
        if (!this.disposed) this.applySettings(settings);
      }),
      deps.bus.on('RUN_WIN', () => {
        if (!this.disposed) this.refreshMastery();
      }),
      deps.bus.on('TRAP_TRIGGERED', ({ trapType, worldPos }: { trapType: string; worldPos: Vec3 }) => {
        if (this.disposed) return;
        if (trapType === 'spring' || trapType === 'fake_finish') {
          this.comicPopup.show('BOING!!', 'boing');
          this.deps.vfx?.spawnDustPuff(worldPos.x, worldPos.y, worldPos.z, -1);
        }
      }),
      deps.bus.on('CARGO_HIT', () => {
        if (!this.disposed) this.comicPopup.show('CRASH!', 'crash');
      }),
      deps.bus.on('CLOSE_CALL', () => {
        if (!this.disposed) this.comicPopup.show('CLOSE CALL!', 'close_call');
      }),
      deps.bus.on('VEHICLE_LANDED', ({ intensity, worldPos }) => {
        if (!this.disposed && worldPos) {
          this.deps.vfx?.spawnLandingBurst(worldPos.x, worldPos.y, worldPos.z, intensity);
        }
      }),
      deps.bus.on('WORLD_STAGE_SELECTED', () => this.onStageSynced()),
      deps.bus.on('CUSTOM_STAGE_SELECTED', () => this.onStageSynced()),
      deps.bus.on('STAGE_SELECT_REQUESTED', () => this.onStageSynced()),
      deps.bus.on('NEXT_STAGE_REQUESTED', () => this.onStageSynced()),
      deps.bus.on('SETTINGS_MODAL_TOGGLED', ({ open }) => {
        if (this.disposed) return;
        if (open) {
          this.trackCreatorModal?.close();
          if (this.settingsModal && !this.settingsModal.isOpen()) this.settingsModal.open();
        } else if (this.settingsModal?.isOpen()) {
          this.settingsModal.close();
        }
      }),
      deps.bus.on('TRACK_CREATOR_TOGGLED', ({ open }) => {
        if (this.disposed) return;
        if (open) {
          this.settingsModal?.close();
          if (this.trackCreatorModal && !this.trackCreatorModal.isOpen()) this.trackCreatorModal.open();
        } else if (this.trackCreatorModal?.isOpen()) {
          this.trackCreatorModal.close();
        }
      }),
    );
  }

  getSettingsStore(): SettingsStore { return this.settingsStore; }
  getPerfGuard(): PerfGuard { return this.perfGuard; }
  getTrackCreatorModel(): TrackCreatorModel { return this.trackCreatorModel; }
  getMasterySnapshot(): MasterySnapshot { return { ...this.mastery }; }
  getComicPopup(): ComicPopupOverlay { return this.comicPopup; }
  getWorldVisualEnhancer(): WorldVisualEnhancer | null { return this.worldVisualEnhancer; }

  resolveStageForPlay(stage: StageDefinition): StageDefinition {
    return this.settingsStore.getAll().mirrorMode && this.mastery.mirrorModeUnlocked
      ? createMirroredStage(stage)
      : stage;
  }

  openSettings(): void { if (!this.disposed) this.settingsModal?.open(); }
  openTrackCreator(): void { if (!this.disposed) this.trackCreatorModal?.open(); }

  playtestCreatorTrack(): StageDefinition {
    const stage = this.resolveStageForPlay(this.trackCreatorModel.toStageDefinition());
    this.deps.onLoadCustomStage?.(stage);
    return stage;
  }

  onStageSynced(stage?: StageDefinition): void {
    if (this.disposed || !this.deps.sceneManager) return;
    if (stage) this.worldVisualEnhancer?.syncStage(stage);
    if (this.highContrast.isEnabled()) this.highContrast.applyToScene(this.deps.sceneManager.scene);
  }

  refreshMastery(): MasterySnapshot {
    const save = this.deps.saveManager;
    const savedStages = save.getData?.().stages;
    const getStars = (id: string): number => {
      if (save.getStageStars) return save.getStageStars(id);
      if (save.getStageRecord) return save.getStageRecord(id)?.stars ?? 0;
      return savedStages?.[id]?.stars ?? 0;
    };

    const daily = this.deps.dailyProgressStore;
    const stats = daily?.getStats?.();
    const curStreak = stats?.currentStreak ?? daily?.getCurrentStreak?.() ?? daily?.getStatus?.().streak ?? 0;
    const bestStreak = stats?.bestStreak ?? daily?.getBestStreak?.() ?? curStreak;

    this.mastery = evaluateMastery(getStars, curStreak, bestStreak);
    this.settingsModal?.setMirrorUnlocked(this.mastery.mirrorModeUnlocked);
    this.deps.ghostController?.setGhostSkin(this.mastery.diamondGhostUnlocked ? 'diamond' : 'cyan');
    if (!this.mastery.mirrorModeUnlocked && this.settingsStore.getAll().mirrorMode) {
      this.settingsStore.setMirrorMode(true, false);
    }
    return this.getMasterySnapshot();
  }

  sampleFrame(rawDtMs: number, cameraX = 0): void {
    if (this.disposed) return;
    this.perfGuard.sampleFrame(rawDtMs, this.deps.sceneManager?.getDrawCalls() ?? 0);
    if (Number.isFinite(rawDtMs) && rawDtMs > 0) {
      this.worldVisualEnhancer?.update(Math.min(rawDtMs / 1000, 0.05), cameraX);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    while (this.unsubs.length > 0) this.unsubs.pop()?.();
    this.comicPopup.dispose();
    this.toyCraftHudSkin.dispose();
    this.settingsModal?.dispose();
    this.trackCreatorModal?.dispose();
    this.worldVisualEnhancer?.dispose();
    this.highContrast.dispose(this.deps.sceneManager?.scene);
    this.syncBodyPedalsClass(false);
  }

  private applySettings(settings: GameSettings): void {
    this.deps.cameraRig?.setShakeScale(this.settingsStore.getShakeScale());
    this.highContrast.setEnabled(settings.highContrastTells, this.deps.sceneManager?.scene);
    this.deps.onAudioMuteChange?.(settings.audioMuted);
    this.comicPopup.setReducedMotion(settings.reducedShake);
    this.syncBodyPedalsClass(settings.hidePedalsOnKeyboard);
  }

  private syncBodyPedalsClass(hide: boolean): void {
    if (typeof document === 'undefined' || !document.body?.classList) return;
    if (hide) document.body.classList.add(HIDE_PEDALS_CLASS);
    else document.body.classList.remove(HIDE_PEDALS_CLASS);
  }
}
