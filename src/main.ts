import * as THREE from 'three';
import './styles.css';
import { EventBus } from './core/EventBus';
import { GameState } from './core/GameState';
import { InputManager } from './core/InputManager';
import { gameConfig } from './data/gameConfig';
import { CargoStack } from './physics/CargoStack';
import { PhysicsWorld } from './physics/PhysicsWorld';
import { VehicleRig } from './physics/VehicleRig';
import { HudOverlay } from './ui/HudOverlay';
import { CameraRig } from './world/CameraRig';
import { SceneManager } from './world/SceneManager';
import { createTeaMopedVisuals } from './world/VehicleMeshFactory';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Missing #game-canvas element');
  }

  const bus = new EventBus();
  const gameState = new GameState(bus);
  const physics = await PhysicsWorld.create();
  const sceneManager = new SceneManager(canvas);
  const cameraRig = new CameraRig(bus, window.innerWidth, window.innerHeight);
  const input = new InputManager(bus);
  const hud = new HudOverlay(bus);

  const { brakeBtn, gasBtn } = hud.getPedalElements();
  input.bindPedals(brakeBtn, gasBtn);

  // Temporary flat Canyon reference floor (replaced by Stage 1 TrackBuilder in P1-T5)
  const floorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(140, 1, 6),
    new THREE.MeshLambertMaterial({ color: '#d97706' }),
  );
  floorMesh.position.set(55, -0.5, 0);
  floorMesh.receiveShadow = true;
  sceneManager.scene.add(floorMesh);
  physics.createStaticBox(55, -0.5, 70, 0.5, 3, 0, 0.9);

  const vehicle = new VehicleRig(physics, 0, 0.9, 'tea_moped');
  const cargo = new CargoStack(bus, vehicle.spec);
  const visuals = createTeaMopedVisuals(vehicle.spec.cargo_slots);
  sceneManager.scene.add(visuals.root);
  sceneManager.scene.add(visuals.shadowMesh);

  let runElapsed = 0;
  let hitstopRemainingMs = 0;
  let lastTimeMs = performance.now();

  const syncVisuals = (): void => {
    const pos = vehicle.getPosition();
    const telemetry = vehicle.getTelemetry();

    visuals.root.position.set(pos.x, pos.y, pos.z);
    visuals.root.rotation.z = vehicle.getPitch();

    visuals.rearWheel.position.y = -0.24 + telemetry.wheelCompression[0] * 0.45;
    visuals.frontWheel.position.y = -0.24 + telemetry.wheelCompression[1] * 0.45;
    visuals.rearWheel.rotation.z = -telemetry.wheelSpin;
    visuals.frontWheel.rotation.z = -telemetry.wheelSpin;

    const heightAbove = Math.max(0, pos.y - telemetry.groundY - 0.65);
    const shadowScale = Math.max(0.45, 1 - heightAbove * 0.12);
    visuals.shadowMesh.position.set(pos.x, telemetry.groundY + 0.02, 0);
    visuals.shadowMesh.scale.set(shadowScale, shadowScale, shadowScale);

    const angles = cargo.getAngles();
    const remaining = cargo.getRemaining();
    for (let i = 0; i < visuals.cargoSegments.length; i += 1) {
      const seg = visuals.cargoSegments[i];
      seg.visible = i < remaining;
      seg.rotation.z = i === 0 ? angles[0] : angles[i] - angles[i - 1];
    }
  };

  const resetRun = (): void => {
    vehicle.reset(0, 0.9);
    cargo.reset();
    hitstopRemainingMs = 0;
    runElapsed = 0;
    hud.setCargoHearts(cargo.getRemaining(), cargo.getTotal());
    hud.updateTimer(0);
    hud.updateProgress(0);
    syncVisuals();
    cameraRig.snapTo(0, 0.9);
    if (!gameState.is('READY')) {
      gameState.transition('READY');
    }
  };

  bus.on('INPUT_CHANGED', ({ gas, brake }) => {
    if (gameState.is('READY') && (gas || brake)) {
      gameState.transition('PLAY');
    }
  });

  bus.on('HITSTOP_REQUEST', ({ durationMs }) => {
    if (durationMs > 0) {
      hitstopRemainingMs = Math.max(hitstopRemainingMs, durationMs);
    }
  });

  bus.on('CARGO_SHATTERED', () => {
    if (gameState.is('PLAY')) {
      gameState.transition('FAIL');
    }
  });

  bus.on('RESTART_REQUESTED', () => {
    resetRun();
  });

  window.addEventListener('resize', () => {
    sceneManager.resize(window.innerWidth, window.innerHeight);
    cameraRig.onResize(window.innerWidth, window.innerHeight);
  });

  document.addEventListener('visibilitychange', () => {
    physics.setPaused(document.hidden);
  });

  console.info(
    `[Fragile Express] Config v${gameConfig.version} ready (${vehicle.spec.name})`,
  );

  gameState.transition('READY');
  syncVisuals();
  cameraRig.snapTo(0, 0.9);

  const tick = (nowMs: number): void => {
    const rawDt = Math.max(0, (nowMs - lastTimeMs) / 1000);
    lastTimeMs = nowMs;

    if (hitstopRemainingMs > 0) {
      hitstopRemainingMs = Math.max(0, hitstopRemainingMs - rawDt * 1000);
    } else {
      const { throttle } = input.getState();
      const { clampedDt } = physics.step(rawDt, (fixedDt) => {
        vehicle.step(fixedDt, throttle);
        const telemetry = vehicle.getTelemetry();
        cargo.step(fixedDt, {
          accelX: telemetry.accelX,
          chassisSlope: telemetry.chassisSlope,
          landingImpact: telemetry.landingImpact,
          worldPos: vehicle.getPosition(),
        });
      });

      if (gameState.is('PLAY') && !physics.paused) {
        runElapsed += clampedDt;
        hud.updateTimer(runElapsed);
      }
    }

    const pos = vehicle.getPosition();
    const vel = vehicle.getVelocity();
    syncVisuals();
    hud.updateProgress(pos.x / 110);
    cameraRig.update(Math.min(rawDt, 0.05), pos, vel, vehicle.isGrounded());
    sceneManager.updateSunTarget(pos.x);
    sceneManager.render(cameraRig.camera);

    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
}

void bootstrap();
