import type * as THREE from 'three';
import { getVehicleSpec, type VehicleId } from '../data/vehicleCatalog';
import type { StageDefinition } from '../data/world1Stages';
import { ExtendedTrapsController, type ExtendedTrapEffect } from '../physics/traps/ExtendedTrapsController';
import { GarageStore } from '../systems/GarageStore';
import { getVehicleTraitModifiers, type VehicleRuntimeModifiers } from '../systems/VehicleTraitEngine';
import { GarageModal } from '../ui/GarageModal';
import { applyBiomeTheme } from '../world/BiomeThemes';
import type { GhostSkin } from '../world/GhostVisual';
import type { EventBus } from './EventBus';
import { Phase5RuntimeBridge } from './Phase5RuntimeBridge';
import type { SaveManager } from './SaveManager';
import type { StageRunner } from './StageRunner';

export interface Phase4BridgeDeps {
  scene: THREE.Scene;
  eventBus: EventBus;
  saveManager: SaveManager;
  stageRunner: StageRunner;
  onPauseChange: (paused: boolean) => void;
  sceneManager?: { scene: THREE.Scene; setPixelRatio: (dpr: number) => void; getDrawCalls: () => number };
  cameraRig?: { setShakeScale: (scale: number) => void };
  ghostController?: { setGhostSkin: (skin: GhostSkin) => void };
}

/**
 * Coordinates Phase 4 BiomeThemes, ExtendedTrapsController, GarageStore/Modal, and VehicleTraitEngine.
 */
export class Phase4RuntimeBridge {
  readonly garageStore: GarageStore;
  readonly garageModal: GarageModal;
  private readonly phase5Bridge: Phase5RuntimeBridge;

  private readonly deps: Phase4BridgeDeps;
  private readonly unsubs: Array<() => void> = [];
  private activeExtendedTraps: ExtendedTrapsController | null = null;
  private activeStage: StageDefinition | null = null;
  private activeVehicleId: VehicleId;
  private activeModifiers: VehicleRuntimeModifiers;
  private disposed = false;

  constructor(deps: Phase4BridgeDeps) {
    this.deps = deps;
    this.garageStore = new GarageStore();
    this.garageModal = new GarageModal(deps.eventBus, deps.saveManager, this.garageStore);
    this.activeVehicleId = this.garageStore.getSelectedVehicleId();
    this.activeModifiers = getVehicleTraitModifiers(getVehicleSpec(this.activeVehicleId));
    this.phase5Bridge = new Phase5RuntimeBridge({
      bus: deps.eventBus, saveManager: deps.saveManager, cameraRig: deps.cameraRig,
      sceneManager: deps.sceneManager ?? { scene: deps.scene, setPixelRatio: () => {}, getDrawCalls: () => 0 },
      ghostController: deps.ghostController,
      onLoadCustomStage: (stage) => deps.eventBus.emit('CUSTOM_STAGE_SELECTED', {
        source: 'code', stage, code: this.phase5Bridge.getTrackCreatorModel().exportCode(),
      }),
      onAudioMuteChange: (muted) => deps.eventBus.emit('AUDIO_MUTE_TOGGLED', { muted }),
    });

    this.unsubs.push(
      deps.eventBus.on('GARAGE_MODAL_TOGGLED', ({ open }) => {
        if (this.disposed) return;
        const shouldOpen = open ?? !this.garageModal.isOpen();
        if (shouldOpen) {
          if (!this.garageModal.isOpen()) this.garageModal.open();
          this.deps.onPauseChange(true);
        } else {
          if (this.garageModal.isOpen()) this.garageModal.close();
          this.deps.onPauseChange(false);
        }
      }),
      deps.eventBus.on('WORLD_STAGE_SELECTED', ({ stage }) => {
        if (this.disposed) return;
        const resolved = this.phase5Bridge.resolveStageForPlay(stage);
        this.deps.stageRunner.loadCustomStage(resolved);
        this.syncStage(resolved);
      }),
      deps.eventBus.on('SETTINGS_MODAL_TOGGLED', ({ open }) => { if (!this.disposed) this.deps.onPauseChange(open); }),
      deps.eventBus.on('TRACK_CREATOR_TOGGLED', ({ open }) => { if (!this.disposed) this.deps.onPauseChange(open); }),
      deps.eventBus.on('CUSTOM_STAGE_SELECTED', ({ stage }) => {
        if (this.disposed) return;
        this.syncStage(stage);
      }),
      deps.eventBus.on('VEHICLE_SELECTED', ({ vehicleId }) => {
        if (this.disposed) return;
        this.activeVehicleId = vehicleId;
        this.activeModifiers = getVehicleTraitModifiers(getVehicleSpec(vehicleId));
      }),
      deps.eventBus.on('RESTART_REQUESTED', () => {
        if (this.disposed) return;
        this.activeExtendedTraps?.reset();
      }),
      deps.eventBus.on('RUN_WIN', () => {
        if (!this.disposed) this.garageModal.refresh();
      }),
    );
  }

  /**
   * Applies the stage's biome theme and mounts a fresh ExtendedTrapsController.
   */
  syncStage(stage: StageDefinition): void {
    if (this.disposed) return;
    this.activeStage = stage;
    applyBiomeTheme(this.deps.scene, stage.biome);
    this.activeExtendedTraps?.dispose();
    this.activeExtendedTraps = new ExtendedTrapsController(
      this.deps.scene,
      this.deps.eventBus,
      stage.extendedTraps ?? [],
      0,
    );
    this.phase5Bridge.onStageSynced(stage);
  }

  /**
   * Steps extended traps for the current frame/tick and returns accumulated effects.
   */
  update(dt: number, vehiclePos: { x: number; y: number }, isGrounded: boolean): ExtendedTrapEffect | null {
    if (this.disposed) return null;
    this.phase5Bridge.sampleFrame(dt * 1000, vehiclePos.x);
    if (!this.activeExtendedTraps) return null;
    return this.activeExtendedTraps.update(dt, vehiclePos, isGrounded);
  }

  getPhase5Bridge(): Phase5RuntimeBridge {
    return this.phase5Bridge;
  }

  getActiveStage(): StageDefinition | null {
    return this.activeStage;
  }

  getActiveVehicleModifiers(): VehicleRuntimeModifiers {
    return this.activeModifiers;
  }

  getActiveVehicleId(): VehicleId {
    return this.activeVehicleId;
  }

  isGarageOpen(): boolean {
    return !this.disposed && this.garageModal.isOpen();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    while (this.unsubs.length > 0) {
      this.unsubs.pop()?.();
    }
    this.activeExtendedTraps?.dispose();
    this.activeExtendedTraps = null;
    this.phase5Bridge.dispose();
    this.garageModal.dispose();
  }
}
