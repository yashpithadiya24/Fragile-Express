import './styles.css';
import { EventBus, type RunResult } from './core/EventBus';
import { computeStarRating, GameState } from './core/GameState';
import { InputManager } from './core/InputManager';
import { gameConfig, PHYSICS_CONSTANTS } from './data/gameConfig';
import { CargoStack } from './physics/CargoStack';
import { PhysicsWorld } from './physics/PhysicsWorld';
import { TrapController } from './physics/TrapController';
import { VehicleRig } from './physics/VehicleRig';
import { HudOverlay } from './ui/HudOverlay';
import { AudioEngine } from './systems/AudioEngine';
import { CameraRig } from './world/CameraRig';
import { SceneManager } from './world/SceneManager';
import { buildStage1 } from './world/TrackBuilder';
import { createTeaMopedVisuals } from './world/VehicleMeshFactory';
import { VFXManager } from './world/VFXManager';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Missing #game-canvas element');
  }

  const bus = new EventBus();
  const gameState = new GameState(bus);
  const audio = new AudioEngine(bus);
  const physics = await PhysicsWorld.create();
  const sceneManager = new SceneManager(canvas);
  const cameraRig = new CameraRig(bus, window.innerWidth, window.innerHeight);
  const input = new InputManager(bus);
  const hud = new HudOverlay(bus);

  const { brakeBtn, gasBtn } = hud.getPedalElements();
  input.bindPedals(brakeBtn, gasBtn);

  const track = buildStage1(physics, sceneManager.scene);
  const traps = new TrapController(physics, bus, track.layout, sceneManager.scene);
  const vfx = new VFXManager(bus, sceneManager.scene);
  const vehicle = new VehicleRig(
    physics,
    track.layout.startX,
    track.layout.startY,
    'tea_moped',
  );
  const cargo = new CargoStack(bus, vehicle.spec);
  const visuals = createTeaMopedVisuals(vehicle.spec.cargo_slots);
  sceneManager.scene.add(visuals.root);
  sceneManager.scene.add(visuals.shadowMesh);

  let runElapsed = 0;
  let hitstopRemainingMs = 0;
  let restartTimer: ReturnType<typeof setTimeout> | null = null;
  let lastTimeMs = performance.now();

  const buildRunResult = (stars: 0 | 1 | 2 | 3, reason?: string): RunResult => ({
    stageId: 'w1_s1',
    vehicleId: vehicle.spec.id,
    timeSeconds: runElapsed,
    parTimeSeconds: track.layout.parTimeSeconds,
    cargoRemaining: cargo.getRemaining(),
    cargoTotal: cargo.getTotal(),
    stars,
    reason,
  });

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
    traps.reset();
    vehicle.reset(track.layout.startX, track.layout.startY);
    cargo.reset();
    vfx.clear();
    hitstopRemainingMs = 0;
    runElapsed = 0;
    hud.setCargoHearts(cargo.getRemaining(), cargo.getTotal());
    hud.updateTimer(0);
    hud.updateProgress(0);
    syncVisuals();
    cameraRig.snapTo(track.layout.startX, track.layout.startY);
    if (!gameState.is('READY')) {
      gameState.transition('READY');
    }
  };

  bus.on('INPUT_CHANGED', ({ gas, brake }) => {
    if (gameState.is('READY') && (gas || brake)) {
      if (gameState.transition('PLAY')) {
        bus.emit('RUN_STARTED', { stageId: 'w1_s1', vehicleId: vehicle.spec.id });
      }
    }
  });

  bus.on('HITSTOP_REQUEST', ({ durationMs }) => {
    if (durationMs > 0) hitstopRemainingMs = Math.max(hitstopRemainingMs, durationMs);
  });

  bus.on('CARGO_SHATTERED', () => {
    if (gameState.is('PLAY') && gameState.transition('FAIL')) {
      bus.emit('RUN_FAIL', buildRunResult(0, 'shattered'));
    }
  });

  bus.on('RESTART_REQUESTED', ({ immediate }) => {
    if (restartTimer !== null) clearTimeout(restartTimer);
    if (immediate) {
      restartTimer = null;
      resetRun();
      return;
    }
    restartTimer = setTimeout(() => {
      restartTimer = null;
      resetRun();
    }, PHYSICS_CONSTANTS.instant_restart_ms);
  });

  window.addEventListener('resize', () => {
    sceneManager.resize(window.innerWidth, window.innerHeight);
    cameraRig.onResize(window.innerWidth, window.innerHeight);
  });

  document.addEventListener('visibilitychange', () => {
    physics.setPaused(document.hidden);
    audio.setHidden(document.hidden);
  });
  window.addEventListener('pagehide', () => audio.dispose(), { once: true });

  console.info(
    `[Fragile Express] Stage 1 ready (config v${gameConfig.version}, ${vehicle.spec.name})`,
  );

  gameState.transition('READY');
  syncVisuals();
  cameraRig.snapTo(track.layout.startX, track.layout.startY);

  const tick = (nowMs: number): void => {
    const rawDt = Math.max(0, (nowMs - lastTimeMs) / 1000);
    lastTimeMs = nowMs;
    const { throttle } = input.getState();

    if (hitstopRemainingMs > 0) {
      hitstopRemainingMs = Math.max(0, hitstopRemainingMs - rawDt * 1000);
    } else if (gameState.is('READY') || gameState.is('PLAY')) {
      const driveThrottle = gameState.is('PLAY') ? throttle : 0;
      const { clampedDt } = physics.step(rawDt, (fixedDt) => {
        vehicle.step(fixedDt, driveThrottle);
        const pos = vehicle.getPosition();
        traps.step(fixedDt, pos, vehicle.isGrounded(), (impulse) => {
          vehicle.applyVerticalLaunch(impulse);
        });
        const telemetry = vehicle.getTelemetry();
        cargo.step(fixedDt, {
          accelX: telemetry.accelX,
          chassisSlope: telemetry.chassisSlope,
          landingImpact: telemetry.landingImpact,
          worldPos: pos,
        });
      });

      traps.syncVisuals(clampedDt);
      if (gameState.is('PLAY') && !physics.paused) {
        runElapsed += clampedDt;
        hud.updateTimer(runElapsed);
      }
    }

    const pos = vehicle.getPosition();
    const vel = vehicle.getVelocity();
    if (gameState.is('PLAY')) {
      if (pos.x >= track.layout.finishX && gameState.transition('WIN')) {
        const stars = computeStarRating(
          cargo.getRemaining(),
          cargo.getTotal(),
          runElapsed,
          track.layout.parTimeSeconds,
        );
        bus.emit('RUN_WIN', buildRunResult(stars));
      } else if (pos.y < track.layout.fallY && gameState.transition('FAIL')) {
        bus.emit('RUN_FAIL', buildRunResult(0, 'fell'));
      }
    }

    syncVisuals();
    const speedRatio = Math.min(1, Math.abs(vel.x) / Math.max(1, vehicle.spec.max_speed));
    audio.updateEngine(speedRatio, throttle, gameState.is('PLAY') && !physics.paused);
    vfx.update(Math.min(rawDt, 0.05));
    const span = track.layout.finishX - track.layout.startX;
    hud.updateProgress((pos.x - track.layout.startX) / span);
    cameraRig.update(Math.min(rawDt, 0.05), pos, vel, vehicle.isGrounded());
    sceneManager.updateSunTarget(pos.x);
    sceneManager.render(cameraRig.camera);

    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
}

void bootstrap();
