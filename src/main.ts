import * as THREE from 'three';
import './styles.css';
import { EventBus } from './core/EventBus';
import { GameState } from './core/GameState';
import { InputManager } from './core/InputManager';
import { gameConfig } from './data/gameConfig';
import { PhysicsWorld } from './physics/PhysicsWorld';
import { HudOverlay } from './ui/HudOverlay';
import { CameraRig } from './world/CameraRig';
import { SceneManager } from './world/SceneManager';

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

  // Temporary Canyon reference floor + yellow placeholder box (replaced in P1-T4/T5)
  const floorGeo = new THREE.BoxGeometry(120, 1, 6);
  const floorMat = new THREE.MeshLambertMaterial({ color: '#d97706' });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set(45, -0.5, 0);
  floorMesh.receiveShadow = true;
  sceneManager.scene.add(floorMesh);
  physics.createStaticBox(45, -0.5, 60, 0.5, 3, 0, 0.9);

  const markerGeo = new THREE.BoxGeometry(1.6, 0.9, 1.0);
  const markerMat = new THREE.MeshLambertMaterial({ color: '#FACC15' });
  const markerMesh = new THREE.Mesh(markerGeo, markerMat);
  markerMesh.castShadow = true;
  sceneManager.scene.add(markerMesh);
  let markerBody = physics.createDynamic2DBox(0, 0.8, 0.8, 0.45, 0.5, 1.0).body;

  let runElapsed = 0;
  let lastTimeMs = performance.now();

  const resetPreview = (): void => {
    physics.reset();
    physics.createStaticBox(45, -0.5, 60, 0.5, 3, 0, 0.9);
    markerBody = physics.createDynamic2DBox(0, 0.8, 0.8, 0.45, 0.5, 1.0).body;
    runElapsed = 0;
    hud.updateTimer(0);
    hud.updateProgress(0);
    cameraRig.snapTo(0, 0.8);
    if (gameState.phase !== 'READY') {
      gameState.transition('READY');
    }
  };

  bus.on('INPUT_CHANGED', ({ gas, brake }) => {
    if (gameState.is('READY') && (gas || brake)) {
      gameState.transition('PLAY');
    }
  });

  bus.on('RESTART_REQUESTED', () => {
    resetPreview();
  });

  const onResize = (): void => {
    sceneManager.resize(window.innerWidth, window.innerHeight);
    cameraRig.onResize(window.innerWidth, window.innerHeight);
  };

  const onVisibilityChange = (): void => {
    physics.setPaused(document.hidden);
  };

  window.addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', onVisibilityChange);

  console.info(
    `[Fragile Express] Config v${gameConfig.version} ready (${gameConfig.vehicles.length} vehicles, ${gameConfig.traps.length} traps)`,
  );

  gameState.transition('READY');
  cameraRig.snapTo(0, 0.8);

  const tick = (nowMs: number): void => {
    const rawDt = Math.max(0, (nowMs - lastTimeMs) / 1000);
    lastTimeMs = nowMs;

    const { throttle } = input.getState();
    const { clampedDt } = physics.step(rawDt, () => {
      if (throttle !== 0) {
        markerBody.applyImpulse({ x: throttle * 0.25, y: 0, z: 0 }, true);
      }
    });

    if (gameState.is('PLAY') && !physics.paused) {
      runElapsed += clampedDt;
      hud.updateTimer(runElapsed);
    }

    const pos = markerBody.translation();
    const rot = markerBody.rotation();
    const vel = markerBody.linvel();
    markerMesh.position.set(pos.x, pos.y, pos.z);
    markerMesh.quaternion.set(rot.x, rot.y, rot.z, rot.w);

    hud.updateProgress(pos.x / 90);
    cameraRig.update(clampedDt, pos, vel, Math.abs(vel.y) < 0.25);
    sceneManager.updateSunTarget(pos.x);
    sceneManager.render(cameraRig.camera);

    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
}

void bootstrap();
