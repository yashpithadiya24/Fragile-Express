import './styles.css';
import { EventBus, type RunResult } from './core/EventBus';
import { GameState } from './core/GameState';
import { InputManager } from './core/InputManager';
import { Phase4RuntimeBridge } from './core/Phase4RuntimeBridge';
import { SaveManager } from './core/SaveManager';
import { StageRunner } from './core/StageRunner';
import { gameConfig, PHYSICS_CONSTANTS } from './data/gameConfig';
import { PhysicsWorld } from './physics/PhysicsWorld';
import { AudioEngine } from './systems/AudioEngine';
import { DailyProgressStore } from './systems/DailyProgressStore';
import { formatDailyEmojiSummary, getDailyChallengeNumber } from './systems/DailySeed';
import { HudOverlay } from './ui/HudOverlay';
import { StageSelectModal } from './ui/StageSelectModal';
import { TrackCodeModal } from './ui/TrackCodeModal';
import { CameraRig } from './world/CameraRig';
import { SceneManager } from './world/SceneManager';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Missing #game-canvas element');

  const bus = new EventBus();
  const gameState = new GameState(bus);
  const saveManager = new SaveManager();
  const dailyStore = new DailyProgressStore();
  const audio = new AudioEngine(bus);
  const physics = await PhysicsWorld.create();
  const sceneManager = new SceneManager(canvas);
  const cameraRig = new CameraRig(bus, window.innerWidth, window.innerHeight);
  const input = new InputManager(bus);
  const hud = new HudOverlay(bus);
  const hudRoot = document.getElementById('hud-root') ?? document.body;
  const stageSelectModal = new StageSelectModal(hudRoot, bus, saveManager);
  const trackCodeModal = new TrackCodeModal(hudRoot, bus, dailyStore);

  const { brakeBtn, gasBtn } = hud.getPedalElements();
  input.bindPedals(brakeBtn, gasBtn);

  const runner = new StageRunner(bus, gameState, physics, sceneManager.scene, cameraRig, saveManager);
  let phase4Bridge!: Phase4RuntimeBridge;

  let hitstopRemainingMs = 0;
  let restartTimer: ReturnType<typeof setTimeout> | null = null;
  let lastTimeMs = performance.now();
  let activeCustomCode: string | undefined;
  let activeDailyContext: { dateKey: string; challengeNumber: number } | null = null;
  let lastDailySummary: string | null = null;

  const syncPause = (): void => {
    physics.setPaused(
      document.hidden || stageSelectModal.isOpen() || trackCodeModal.isOpen() || phase4Bridge.isGarageOpen(),
    );
  };

  phase4Bridge = new Phase4RuntimeBridge({
    scene: sceneManager.scene,
    eventBus: bus,
    saveManager,
    stageRunner: runner,
    onPauseChange: (paused) => {
      if (paused) {
        stageSelectModal.close();
        trackCodeModal.close();
      }
      syncPause();
    },
  });

  const syncStageHud = (): void => {
    const stage = runner.getCurrentStage();
    const { remaining, total } = runner.getCargoCounts();
    hud.setStageInfo(stage.index, stage.name);
    hud.setCargoHearts(remaining, total);
    hud.updateTimer(0);
    hud.updateProgress(0);
  };

  const recordDailyOutcome = (won: boolean, result: RunResult): void => {
    if (!activeDailyContext) return;
    const res = dailyStore.recordAttempt(activeDailyContext.dateKey, {
      won,
      timeSec: result.timeSeconds,
      stars: result.stars,
      cargoRemaining: result.cargoRemaining,
    });
    lastDailySummary = formatDailyEmojiSummary({
      challengeNumber: activeDailyContext.challengeNumber,
      timeSec: result.timeSeconds,
      cargoRemaining: result.cargoRemaining,
      maxCargo: result.cargoTotal,
      stars: result.stars,
      attemptNumber: res.attemptNumber,
      ranked: res.ranked,
      streak: res.status.streak,
    });
  };

  bus.on('INPUT_CHANGED', ({ gas, brake }) => {
    if (gameState.is('READY') && (gas || brake) && gameState.transition('PLAY')) {
      bus.emit('RUN_STARTED', { stageId: runner.getCurrentStage().id, vehicleId: runner.getVehicleId() });
    }
  });

  bus.on('HITSTOP_REQUEST', ({ durationMs }) => {
    if (durationMs > 0) hitstopRemainingMs = Math.max(hitstopRemainingMs, durationMs);
  });

  bus.on('RUN_WIN', (result) => recordDailyOutcome(true, result));
  bus.on('RUN_FAIL', (result) => recordDailyOutcome(false, result));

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
    activeCustomCode = undefined;
    activeDailyContext = null;
    stageSelectModal.close();
    syncPause();
    if (runner.getCurrentStage().index !== stageIndex) {
      runner.loadStage(stageIndex);
    }
    phase4Bridge.syncStage(runner.getCurrentStage());
    syncStageHud();
  });

  bus.on('WORLD_STAGE_SELECTED', () => {
    activeCustomCode = undefined;
    activeDailyContext = null;
    stageSelectModal.close();
    syncPause();
    syncStageHud();
  });

  bus.on('STAGE_MENU_TOGGLED', () => {
    trackCodeModal.close();
    if (stageSelectModal.isOpen()) stageSelectModal.close();
    else stageSelectModal.open(runner.getCurrentStage().index);
    syncPause();
  });

  bus.on('TRACK_MODAL_TOGGLED', ({ open }) => {
    stageSelectModal.close();
    const shouldOpen = open ?? !trackCodeModal.isOpen();
    if (shouldOpen) trackCodeModal.open(runner.getCurrentStage(), activeCustomCode, lastDailySummary);
    else trackCodeModal.close();
    syncPause();
  });

  bus.on('CUSTOM_STAGE_SELECTED', ({ source, stage, code, dailyDateKey }) => {
    stageSelectModal.close();
    trackCodeModal.close();
    syncPause();
    activeCustomCode = code;
    activeDailyContext =
      source === 'daily' && dailyDateKey
        ? { dateKey: dailyDateKey, challengeNumber: getDailyChallengeNumber(dailyDateKey) }
        : null;
    runner.loadCustomStage(stage);
    syncStageHud();
  });

  bus.on('NEXT_STAGE_REQUESTED', () => {
    activeCustomCode = undefined;
    activeDailyContext = null;
    runner.loadStage(runner.getCurrentStage().index + 1);
    phase4Bridge.syncStage(runner.getCurrentStage());
    syncStageHud();
  });

  window.addEventListener('resize', () => {
    sceneManager.resize(window.innerWidth, window.innerHeight);
    cameraRig.onResize(window.innerWidth, window.innerHeight);
  });

  document.addEventListener('visibilitychange', () => {
    syncPause();
    audio.setHidden(document.hidden);
  });

  window.addEventListener(
    'pagehide',
    () => {
      phase4Bridge.dispose();
      runner.dispose();
      trackCodeModal.dispose();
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
  phase4Bridge.syncStage(runner.getCurrentStage());
  syncStageHud();
  console.info(`[Fragile Express] Ready (config v${gameConfig.version}, stage ${runner.getCurrentStage().id})`);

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
      if (!physics.paused) {
        phase4Bridge.update(Math.min(rawDt, 0.05), { x: runner.getVehicleX(), y: runner.getCurrentStage().startY }, true);
      }
      if (gameState.is('PLAY') && clampedDt > 0) hud.updateTimer(runner.getRunElapsed());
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
