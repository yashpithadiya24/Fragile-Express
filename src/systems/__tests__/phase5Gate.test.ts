import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../core/EventBus';
import { Phase5RuntimeBridge } from '../../core/Phase5RuntimeBridge';
import type { StageDefinition } from '../../data/world1Stages';
import { loadAllWorlds } from '../../data/worldRegistry';
import { PhysicsWorld } from '../../physics/PhysicsWorld';
import { StageTrapsManager } from '../../physics/StageTrapsManager';
import { ExtendedTrapsController } from '../../physics/traps/ExtendedTrapsController';
import { CameraRig } from '../../world/CameraRig';
import { GhostVisual, type GhostSkin } from '../../world/GhostVisual';
import { buildStage } from '../../world/TrackBuilder';
import { generateDailyTrack } from '../DailySeed';
import { createMirroredStage, isMirroredStageId } from '../MirrorMode';
import { DRAW_CALL_BUDGET, PERF_WINDOW_FRAMES, PerfGuard } from '../PerfGuard';
import { MAX_CREATOR_BUMPS, MAX_CREATOR_PIECES, TrackCreatorModel, type CreatorPieceKind } from '../TrackCreatorModel';

async function verifyStageZeroLeak(stage: StageDefinition): Promise<void> {
  const physics = await PhysicsWorld.create();
  const scene = new THREE.Scene();
  const bus = new EventBus();
  const track = buildStage(stage, physics, scene);
  const traps = new StageTrapsManager(stage, physics, bus, scene);
  const ext = new ExtendedTrapsController(scene, bus, stage.extendedTraps ?? [], 0);

  for (let i = 0; i < 12; i += 1) {
    physics.step(1 / 120, () => {});
    traps.step(1 / 60, { x: 20 + i * 3, y: stage.startY, z: 0 }, true, () => {});
    ext.update(1 / 60, { x: 20 + i * 3, y: stage.startY }, true);
  }

  ext.dispose();
  traps.dispose();
  track.dispose();
  expect(physics.raw.bodies.len()).toBe(0);
  expect(physics.raw.colliders.len()).toBe(0);
  expect(scene.children.length).toBe(0);
  physics.dispose();
}

describe('PerfGuard', () => {
  it('tracks rolling avgFrameMs/FPS, ignores tab spikes, steps DPR down/up, and flags draw calls', () => {
    const dprChanges: number[] = [];
    const guard = new PerfGuard({ initialDpr: 2, onDprChange: (d) => dprChanges.push(d) });

    // NaN, <= 0, and > 100ms background-tab spikes do not downgrade DPR
    for (let i = 0; i < 120; i += 1) {
      guard.sampleFrame(Number.NaN, 25);
      guard.sampleFrame(0, 25);
      guard.sampleFrame(450, 25);
    }
    expect(guard.getMetrics().sampleCount).toBe(0);
    expect(guard.getMetrics().currentDpr).toBe(2);

    // 60 nominal frames @ 16ms -> ~62.5 FPS, draw call budget flags accurately
    for (let i = 0; i < PERF_WINDOW_FRAMES; i += 1) guard.sampleFrame(16, DRAW_CALL_BUDGET + 1);
    let m = guard.getMetrics();
    expect(m.avgFrameMs).toBeCloseTo(16, 4);
    expect(m.fps).toBeCloseTo(62.5, 2);
    expect(m.overDrawCallBudget).toBe(true);
    expect(m.tier).toBe('high');

    guard.sampleFrame(16, DRAW_CALL_BUDGET);
    expect(guard.getMetrics().overDrawCallBudget).toBe(false);

    // 2 slow windows (26ms > 22ms) -> step down 2 -> 1.5
    for (let i = 0; i < PERF_WINDOW_FRAMES * 2; i += 1) guard.sampleFrame(26, 40);
    m = guard.getMetrics();
    expect(m.currentDpr).toBe(1.5);
    expect(m.tier).toBe('medium');
    expect(dprChanges).toEqual([1.5]);

    // 3 fast windows (12ms < 14ms) -> step up 1.5 -> 2
    for (let i = 0; i < PERF_WINDOW_FRAMES * 3; i += 1) guard.sampleFrame(12, 35);
    m = guard.getMetrics();
    expect(m.currentDpr).toBe(2);
    expect(m.tier).toBe('high');
    expect(dprChanges).toEqual([1.5, 2]);

    guard.reset();
    expect(guard.getMetrics().sampleCount).toBe(0);
  });
});

describe('Phase5RuntimeBridge Integration', () => {
  it('syncs reducedShake, highContrastTells, 180-star Diamond/Mirror unlocks, playtest, and dispose', () => {
    const bus = new EventBus();
    const cameraRig = new CameraRig(bus, 1280, 720);
    const scene = new THREE.Scene();
    const trapMat = new THREE.MeshStandardMaterial({ color: 0x475569, emissive: 0x111111, emissiveIntensity: 0.1 });
    const trapMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), trapMat);
    trapMesh.name = 'bridge_plank_0';
    scene.add(trapMesh);

    const ghost = new GhostVisual(scene);
    const skins: GhostSkin[] = [];
    let currentStars = 2;
    const loadedStages: StageDefinition[] = [];
    let mutedState = false;
    const mem = new Map<string, string>();

    const bridge = new Phase5RuntimeBridge({
      bus,
      saveManager: { getStageStars: () => currentStars },
      dailyProgressStore: { getCurrentStreak: () => 14, getBestStreak: () => 30 },
      cameraRig,
      sceneManager: { scene, setPixelRatio: vi.fn(), getDrawCalls: () => 42 },
      ghostController: {
        setGhostSkin: (s) => {
          skins.push(s);
          ghost.setSkin(s);
        },
      },
      onLoadCustomStage: (s) => loadedStages.push(s),
      onAudioMuteChange: (m) => { mutedState = m; },
      storage: { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => { mem.set(k, v); } },
    });

    expect(bridge.getMasterySnapshot().mirrorModeUnlocked).toBe(false);
    expect(skins[0]).toBe('cyan');

    bridge.getSettingsStore().setReducedShake(true);
    expect(cameraRig.getShakeScale()).toBe(0.2);

    bridge.getSettingsStore().setAudioMuted(true);
    expect(mutedState).toBe(true);

    bridge.getSettingsStore().setHighContrastTells(true);
    expect(trapMat.emissive.getHex()).toBe(0xfacc15);
    expect(trapMat.emissiveIntensity).toBe(0.65);

    bridge.getSettingsStore().setHighContrastTells(false);
    expect(trapMat.emissive.getHex()).toBe(0x111111);

    // Unlock 180/180 stars and trigger RUN_WIN
    currentStars = 3;
    bus.emit('RUN_WIN', {
      stageId: 'w6-s10', vehicleId: 'crown_limo', timeSeconds: 45, parTimeSeconds: 60,
      cargoRemaining: 3, cargoTotal: 3, stars: 3,
    });
    expect(bridge.getMasterySnapshot().mirrorModeUnlocked).toBe(true);
    expect(ghost.getSkin()).toBe('diamond');

    const baseStage = bridge.getTrackCreatorModel().toStageDefinition('creator-base');
    expect(isMirroredStageId(bridge.resolveStageForPlay(baseStage).id)).toBe(false);
    expect(bridge.getSettingsStore().setMirrorMode(true, true)).toBe(true);
    expect(isMirroredStageId(bridge.resolveStageForPlay(baseStage).id)).toBe(true);

    bridge.playtestCreatorTrack();
    expect(loadedStages).toHaveLength(1);
    expect(isMirroredStageId(loadedStages[0].id)).toBe(true);

    bridge.sampleFrame(16);
    expect(bridge.getPerfGuard().getMetrics().lastDrawCalls).toBe(42);

    bridge.dispose();
    ghost.dispose();
    cameraRig.dispose();
    expect(bus.listenerCount()).toBe(0);
    expect(trapMat.emissive.getHex()).toBe(0x111111);
    expect(scene.children).toEqual([trapMesh]);
    trapMesh.geometry.dispose();
    trapMat.dispose();
  });
});

describe('Phase 5 End-to-End Rapier3D Zero-Leak Gate', () => {
  it('verifies all 60 stages and runs Stage 1, Stage 60, Mirrored Stage 60, Daily, and 40-piece Custom Track with 0 leaks', async () => {
    const all60 = await loadAllWorlds();
    expect(all60).toHaveLength(60);

    const w1s1 = all60[0];
    const w6s10 = all60[59];
    const mirroredBoss = createMirroredStage(w6s10);
    const daily = generateDailyTrack('2026-12-25');

    const model = new TrackCreatorModel(false);
    model.setName('Max 40 Gate');
    model.setBiome('volcano');
    model.setLength(5000);
    for (let i = 0; i < MAX_CREATOR_BUMPS; i += 1) {
      expect(model.addPiece('bump', 400 + i * 200)).not.toBeNull();
    }
    const trapKinds: CreatorPieceKind[] = ['bridge', 'spring', 'wind', 'seesaw', 'conveyor', 'ice'];
    for (let i = 0; i < MAX_CREATOR_PIECES - MAX_CREATOR_BUMPS; i += 1) {
      expect(model.addPiece(trapKinds[i % trapKinds.length], 450 + i * 210)).not.toBeNull();
    }
    expect(model.getStats().totalPieces).toBe(40);
    const maxCustomStage = model.toStageDefinition('max-40-gate');

    for (const stage of [w1s1, w6s10, mirroredBoss, daily.stage, maxCustomStage]) {
      await verifyStageZeroLeak(stage);
    }
  });
});
