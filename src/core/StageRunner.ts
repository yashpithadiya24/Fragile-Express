import type * as THREE from 'three';
import { getWorld1Stage, WORLD1_STAGES, type StageDefinition } from '../data/world1Stages';
import { CargoStack } from '../physics/CargoStack';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { StageTrapsManager } from '../physics/StageTrapsManager';
import { VehicleRig } from '../physics/VehicleRig';
import { GhostRaceController } from '../systems/GhostRaceController';
import type { CameraRig } from '../world/CameraRig';
import { buildStage, type BuiltTrack } from '../world/TrackBuilder';
import { createTeaMopedVisuals, type TeaMopedVisuals } from '../world/VehicleMeshFactory';
import { VFXManager } from '../world/VFXManager';
import type { EventBus, RunResult } from './EventBus';
import { computeStarRating, type GameState } from './GameState';
import type { SaveManager } from './SaveManager';

/**
 * Orchestrates the active stage track, traps, vehicle rig, cargo stack, visuals, and run lifecycle.
 */
export class StageRunner {
  private readonly bus: EventBus;
  private readonly gameState: GameState;
  private readonly physics: PhysicsWorld;
  private readonly scene: THREE.Scene;
  private readonly cameraRig: CameraRig;
  private readonly saveManager: SaveManager;
  private readonly vehicle: VehicleRig;
  private readonly cargo: CargoStack;
  private readonly visuals: TeaMopedVisuals;
  private readonly vfx: VFXManager;
  private readonly ghostRace: GhostRaceController;
  private readonly unsubShattered: () => void;

  private stage: StageDefinition = getWorld1Stage(1);
  private track: BuiltTrack | null = null;
  private traps: StageTrapsManager | null = null;
  private runElapsed = 0;
  private disposed = false;

  constructor(
    bus: EventBus,
    gameState: GameState,
    physics: PhysicsWorld,
    scene: THREE.Scene,
    cameraRig: CameraRig,
    saveManager: SaveManager,
  ) {
    this.bus = bus;
    this.gameState = gameState;
    this.physics = physics;
    this.scene = scene;
    this.cameraRig = cameraRig;
    this.saveManager = saveManager;

    this.vehicle = new VehicleRig(physics, this.stage.startX, this.stage.startY + 1.1, 'tea_moped');
    this.cargo = new CargoStack(bus, this.vehicle.spec);
    this.visuals = createTeaMopedVisuals(this.vehicle.spec.cargo_slots);
    this.vfx = new VFXManager(bus, scene);
    this.ghostRace = new GhostRaceController(scene, saveManager, bus);
    this.scene.add(this.visuals.root);
    this.scene.add(this.visuals.shadowMesh);

    this.unsubShattered = this.bus.on('CARGO_SHATTERED', () => {
      if (!this.disposed && this.gameState.is('PLAY') && this.gameState.transition('FAIL')) {
        this.bus.emit('RUN_FAIL', this.buildRunResult(0, 'shattered'));
      }
    });
  }

  loadStage(stageIndex: number): StageDefinition {
    return this.loadCustomStage(getWorld1Stage(stageIndex));
  }

  loadCustomStage(stage: StageDefinition): StageDefinition {
    this.traps?.dispose();
    this.traps = null;
    this.track?.dispose();
    this.track = null;

    this.stage = stage;
    this.track = buildStage(this.stage, this.physics, this.scene);
    this.traps = new StageTrapsManager(this.stage, this.physics, this.bus, this.scene);

    this.resetEntities();
    this.ghostRace.startStage(
      this.stage.id,
      this.stage.startX,
      this.stage.finishX,
      this.stage.startY + 1.1,
      this.stage.parTimeSeconds,
    );
    return this.stage;
  }

  restart(): void {
    if (this.disposed) return;
    this.traps?.reset();
    this.resetEntities();
    this.ghostRace.restartRun();
  }

  stepFixed(dt: number, throttle: number): void {
    if (this.disposed || (!this.gameState.is('READY') && !this.gameState.is('PLAY'))) {
      return;
    }

    const driveThrottle = this.gameState.is('PLAY') ? throttle : 0;
    this.vehicle.step(dt, driveThrottle);

    const pos = this.vehicle.getPosition();
    const windResult = this.traps?.step(dt, pos, this.vehicle.isGrounded(), (impulse) => {
      this.vehicle.applyVerticalLaunch(impulse);
    }) ?? { windTorque: 0 };

    const telemetry = this.vehicle.getTelemetry();
    this.cargo.step(dt, {
      accelX: telemetry.accelX,
      chassisSlope: telemetry.chassisSlope,
      landingImpact: telemetry.landingImpact,
      windTorque: windResult.windTorque,
      worldPos: pos,
    });

    if (!this.gameState.is('PLAY')) return;

    this.runElapsed += dt;
    const pose = { x: pos.x, y: pos.y, pitch: this.vehicle.getPitch() };
    this.ghostRace.update(dt, this.runElapsed, pose);
    if (pos.x >= this.stage.finishX && this.gameState.transition('WIN')) {
      this.ghostRace.onRunWin(this.runElapsed, this.cargo.getRemaining(), pose);
      const stars = computeStarRating(
        this.cargo.getRemaining(),
        this.cargo.getTotal(),
        this.runElapsed,
        this.stage.parTimeSeconds,
      );
      const outcome = this.saveManager.recordStageWin(
        this.stage.id,
        this.stage.index,
        stars,
        this.runElapsed,
        this.cargo.getRemaining(),
      );
      this.bus.emit('RUN_WIN', {
        ...this.buildRunResult(stars),
        coinsEarned: outcome.coinsEarned,
        stageIndex: this.stage.index,
        hasNextStage: this.stage.index < WORLD1_STAGES.length,
        unlockedVehicleName: outcome.unlockedVehicleName,
      });
    } else if (pos.y < this.stage.fallY && this.gameState.transition('FAIL')) {
      this.bus.emit('RUN_FAIL', this.buildRunResult(0, 'fell'));
    }
  }

  syncVisuals(dt: number): void {
    if (this.disposed) return;

    const pos = this.vehicle.getPosition();
    const vel = this.vehicle.getVelocity();
    const telemetry = this.vehicle.getTelemetry();

    this.visuals.root.position.set(pos.x, pos.y, pos.z);
    this.visuals.root.rotation.z = this.vehicle.getPitch();
    this.visuals.rearWheel.position.y = -0.24 + telemetry.wheelCompression[0] * 0.45;
    this.visuals.frontWheel.position.y = -0.24 + telemetry.wheelCompression[1] * 0.45;
    this.visuals.rearWheel.rotation.z = -telemetry.wheelSpin;
    this.visuals.frontWheel.rotation.z = -telemetry.wheelSpin;

    const heightAbove = Math.max(0, pos.y - telemetry.groundY - 0.65);
    const shadowScale = Math.max(0.45, 1 - heightAbove * 0.12);
    this.visuals.shadowMesh.position.set(pos.x, telemetry.groundY + 0.02, 0);
    this.visuals.shadowMesh.scale.set(shadowScale, shadowScale, shadowScale);

    const angles = this.cargo.getAngles();
    const remaining = this.cargo.getRemaining();
    for (let i = 0; i < this.visuals.cargoSegments.length; i += 1) {
      const seg = this.visuals.cargoSegments[i];
      seg.visible = i < remaining;
      seg.rotation.z = i === 0 ? angles[0] : angles[i] - angles[i - 1];
    }

    this.traps?.syncVisuals(dt);
    this.vfx.update(dt);
    this.cameraRig.update(dt, pos, vel, this.vehicle.isGrounded());
  }

  getStage(): StageDefinition { return this.stage; }
  getCurrentStage(): StageDefinition { return this.stage; }
  getVehicleId(): string { return this.vehicle.spec.id; }
  getVehicleX(): number { return this.vehicle.getPosition().x; }
  getRunElapsed(): number { return this.runElapsed; }
  getCargoCounts(): { remaining: number; total: number } {
    return { remaining: this.cargo.getRemaining(), total: this.cargo.getTotal() };
  }

  getProgress(): number {
    const span = Math.max(1, this.stage.finishX - this.stage.startX);
    return (this.vehicle.getPosition().x - this.stage.startX) / span;
  }

  getSpeedRatio(): number {
    const vx = Math.abs(this.vehicle.getVelocity().x);
    return Math.min(1, vx / Math.max(1, this.vehicle.spec.max_speed));
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unsubShattered();
    this.traps?.dispose();
    this.track?.dispose();
    this.vehicle.dispose();
    this.vfx.dispose();
    this.ghostRace.dispose();
    this.scene.remove(this.visuals.root);
    this.scene.remove(this.visuals.shadowMesh);
    this.visuals.dispose();
  }

  private resetEntities(): void {
    this.vehicle.reset(this.stage.startX, this.stage.startY + 1.1);
    this.cargo.reset();
    this.vfx.clear();
    this.runElapsed = 0;
    this.cameraRig.snapTo(this.stage.startX, this.stage.startY);
    if (!this.gameState.is('READY')) {
      this.gameState.transition('READY');
    }
    this.syncVisuals(0);
  }

  private buildRunResult(stars: 0 | 1 | 2 | 3, reason?: string): RunResult {
    return {
      stageId: this.stage.id,
      vehicleId: this.vehicle.spec.id,
      timeSeconds: this.runElapsed,
      parTimeSeconds: this.stage.parTimeSeconds,
      cargoRemaining: this.cargo.getRemaining(),
      cargoTotal: this.cargo.getTotal(),
      stars,
      reason,
    };
  }
}
