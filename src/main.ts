import './styles.css';
import { EventBus } from './core/EventBus';
import { GameState } from './core/GameState';
import { InputManager } from './core/InputManager';
import { SaveManager } from './core/SaveManager';
import { StageRunner } from './core/StageRunner';
import { gameConfig, PHYSICS_CONSTANTS } from './data/gameConfig';
import { PhysicsWorld } from './physics/PhysicsWorld';
import { AudioEngine } from './systems/AudioEngine';
import { HudOverlay } from './ui/HudOverlay';
import { StageSelectModal } from './ui/StageSelectModal';
import { CameraRig } from './world/CameraRig';
import { SceneManager } from './world/SceneManager';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Missing #game-canvas element');
  }

  const bus = new EventBus();
  const gameState = new GameState(bus);
  const saveManager = new SaveManager();
  const audio = new AudioEngine(bus);
  const physics = await PhysicsWorld.create();
  const sceneManager = new SceneManager(canvas);
  const cameraRig = new CameraRig(bus, window.innerWidth, window.innerHeight);
  const input = new InputManager(bus);
  const hud = new HudOverlay(bus);
  const hudRoot = document.getElementById('hud-root') ?? document.body;
  const stageSelectModal = new StageSelectModal(hudRoot, bus, saveManager);

  const { brakeBtn, gasBtn } = hud.getPedalElements();
  input.bindPedals(brakeBtn, gasBtn);

  const runner = new StageRunner(bus, gameState, physics, sceneManager.scene, cameraRig, saveManager);

  const syncStageHud = (): void => {
    const stage = runner.getStage();
    const { remaining, total } = runner.getCargoCounts();
    hud.setStageInfo(stage.index, stage.name);
    hud.setCargoHearts(remaining, total);
    hud.updateTimer(0);
    hud.updateProgress(0);
  };

  let hitstopRemainingMs = 0;
  let restartTimer: ReturnType<typeof setTimeout> | null = null;
  let lastTimeMs = performance.now();

  bus.on('INPUT_CHANGED', ({ gas, brake }) => {
    if (gameState.is('READY') && (gas || brake) && gameState.transition('PLAY')) {
      bus.emit('RUN_STARTED', {
        stageId: runner.getStage().id,
        vehicleId: runner.getVehicleId(),
      });
    }
  });

  bus.on('HITSTOP_REQUEST', ({ durationMs }) => {
    if (durationMs > 0) hitstopRemainingMs = Math.max(hitstopRemainingMs, durationMs);
  });

  bus.on('RESTART_REQUESTED', ({ immediate }) => {
    if (restartTimer !== null) clearTimeout(restartTimer);
    if (immediate) {
      restartTimer = null;
      runner.restart();
      syncStageHud();
      return;
    }
    restartTimer = setTimeout(() => {
      restartTimer = null;
      runner.restart();
      syncStageHud();
    }, PHYSICS_CONSTANTS.instant_restart_ms);
  });

  bus.on('STAGE_SELECT_REQUESTED', ({ stageIndex }) => {
    stageSelectModal.close();
    physics.setPaused(document.hidden);
    runner.loadStage(stageIndex);
    syncStageHud();
  });

  bus.on('STAGE_MENU_TOGGLED', () => {
    if (stageSelectModal.isOpen()) stageSelectModal.close();
    else stageSelectModal.open(runner.getStage().index);
    physics.setPaused(document.hidden || stageSelectModal.isOpen());
  });

  bus.on('NEXT_STAGE_REQUESTED', () => {
    runner.loadStage(runner.getStage().index + 1);
    syncStageHud();
  });

  window.addEventListener('resize', () => {
    sceneManager.resize(window.innerWidth, window.innerHeight);
    cameraRig.onResize(window.innerWidth, window.innerHeight);
  });

  document.addEventListener('visibilitychange', () => {
    physics.setPaused(document.hidden || stageSelectModal.isOpen());
    audio.setHidden(document.hidden);
  });

  window.addEventListener(
    'pagehide',
    () => {
      runner.dispose();
      stageSelectModal.dispose();
      audio.dispose();
      hud.dispose();
      input.dispose();
      cameraRig.dispose();
      sceneManager.dispose();
      physics.dispose();
    },
    { once: true },
  );

  runner.loadStage(1);
  syncStageHud();
  console.info(`[Fragile Express] Ready (config v${gameConfig.version}, stage ${runner.getStage().id})`);

  const tick = (nowMs: number): void => {
    const rawDt = Math.max(0, (nowMs - lastTimeMs) / 1000);
    lastTimeMs = nowMs;
    const { throttle } = input.getState();

    if (hitstopRemainingMs > 0) {
      hitstopRemainingMs = Math.max(0, hitstopRemainingMs - rawDt * 1000);
    } else if (gameState.is('READY') || gameState.is('PLAY')) {
      const { clampedDt } = physics.step(rawDt, (fixedDt) => {
        runner.stepFixed(fixedDt, throttle);
      });
      if (gameState.is('PLAY') && clampedDt > 0) {
        hud.updateTimer(runner.getRunElapsed());
      }
    }

    hud.updateProgress(runner.getProgress());
    runner.syncVisuals(Math.min(rawDt, 0.05));
    audio.updateEngine(runner.getSpeedRatio(), throttle, gameState.is('PLAY') && !physics.paused);
    sceneManager.updateSunTarget(runner.getVehicleX());
    sceneManager.render(cameraRig.camera);

    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
}

void bootstrap();
