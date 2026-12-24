import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../src/core/EventBus';
import { SaveManager, type StorageLike } from '../src/core/SaveManager';
import { PHYSICS_CONSTANTS } from '../src/data/gameConfig';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { StageTrapsManager } from '../src/physics/StageTrapsManager';
import { DailyProgressStore } from '../src/systems/DailyProgressStore';
import { formatDailyEmojiSummary, generateDailyTrack } from '../src/systems/DailySeed';
import { GhostRaceController } from '../src/systems/GhostRaceController';
import { decodeTrackCode, encodeTrackCode, type TrackCodeV1 } from '../src/systems/TrackCodec';
import { trackCodeToStageDefinition } from '../src/systems/TrackStageAdapter';
import { buildStage } from '../src/world/TrackBuilder';

function createMemoryStorage(): StorageLike {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
}

describe('Phase 3 Gate Integration', () => {
  const worlds: PhysicsWorld[] = [];

  afterEach(() => {
    while (worlds.length > 0) {
      worlds.pop()?.dispose();
    }
  });

  it('builds, steps 60 ticks, and disposes a Daily Seeded Delivery track with zero Rapier leaks', async () => {
    const physics = await PhysicsWorld.create();
    worlds.push(physics);

    const bus = new EventBus();
    const bundle = generateDailyTrack('2026-12-24');
    const decoded = decodeTrackCode(bundle.code);
    expect(decoded.ok).toBe(true);

    const built = buildStage(bundle.stage, physics);
    const traps = new StageTrapsManager(bundle.stage, physics, bus);
    const dt = PHYSICS_CONSTANTS.fixed_dt;

    for (let i = 0; i < 60; i += 1) {
      physics.step(dt, (subDt) => {
        traps.step(subDt, { x: bundle.stage.startX + i * 0.4, y: bundle.stage.startY, z: 0 }, true, vi.fn());
      });
    }

    traps.dispose();
    built.dispose();

    expect(physics.raw.bodies.len()).toBe(0);
    expect(physics.raw.colliders.len()).toBe(0);
  });

  it('round-trips a custom FE1- track with bumps and all 4 active traps cleanly with zero Rapier leaks', async () => {
    const physics = await PhysicsWorld.create();
    worlds.push(physics);

    const customTrack: TrackCodeV1 = {
      n: 'Gate Gauntlet',
      t: 'canyon',
      l: 3000,
      p: 20,
      b: [{ x: 350, w: 120, h: 30 }],
      tr: [
        { type: 'bridge', x: 600, planks: 6 },
        { type: 'spring', x: 1100, power: 14.5, hidden: false },
        { type: 'wind', x: 1400, w: 250, force: -1 },
        { type: 'seesaw', x: 2100, w: 250 },
      ],
    };

    const code = encodeTrackCode(customTrack);
    const decoded = decodeTrackCode(code);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;

    const stage = trackCodeToStageDefinition(decoded.track, 'custom-gate');
    const bus = new EventBus();
    const built = buildStage(stage, physics);
    const traps = new StageTrapsManager(stage, physics, bus);
    const dt = PHYSICS_CONSTANTS.fixed_dt;

    for (let i = 0; i < 60; i += 1) {
      physics.step(dt, (subDt) => {
        traps.step(subDt, { x: stage.startX + i * 0.5, y: 0, z: 0 }, true, vi.fn());
      });
    }

    traps.dispose();
    built.dispose();

    expect(physics.raw.bodies.len()).toBe(0);
    expect(physics.raw.colliders.len()).toBe(0);
  });

  it('completes full Ghost + Daily attempt + Emoji Summary pipeline cleanly', () => {
    const storage = createMemoryStorage();
    const save = new SaveManager(storage);
    const dailyStore = new DailyProgressStore(storage);
    const bus = new EventBus();
    const scene = new THREE.Scene();

    const bundle = generateDailyTrack('2026-12-24');
    const ghostCtrl = new GhostRaceController(scene, save, bus);
    ghostCtrl.startStage(bundle.stage.id, bundle.stage.startX, bundle.stage.finishX, bundle.stage.startY, bundle.stage.parTimeSeconds);
    expect(ghostCtrl.getMode()).toBe('par');

    for (let i = 0; i < 25; i += 1) {
      ghostCtrl.update(0.08, i * 0.08, { x: i * 3.5, y: 1.5, pitch: 0.05 });
    }
    const saved = ghostCtrl.onRunWin(11.84, 3, { x: bundle.stage.finishX, y: 1.5, pitch: 0 });
    expect(saved).toBe(true);

    // Reloading stage activates PB mode from persisted ghost
    ghostCtrl.startStage(bundle.stage.id, bundle.stage.startX, bundle.stage.finishX, bundle.stage.startY, bundle.stage.parTimeSeconds);
    expect(ghostCtrl.getMode()).toBe('pb');

    const attempt = dailyStore.recordAttempt(bundle.dateKey, {
      won: true,
      timeSec: 11.84,
      stars: 3,
      cargoRemaining: 3,
    });
    expect(attempt.ranked).toBe(true);
    expect(attempt.status.streak).toBe(1);

    const emoji = formatDailyEmojiSummary({
      challengeNumber: bundle.challengeNumber,
      timeSec: 11.84,
      cargoRemaining: 3,
      maxCargo: 3,
      stars: 3,
      attemptNumber: attempt.attemptNumber,
      ranked: attempt.ranked,
      streak: attempt.status.streak,
    });
    expect(emoji).toBe(`🚚 Fragile Express #${bundle.challengeNumber} | ⏱️ 00:11.84 | ❤️❤️❤️\n⭐⭐⭐ | Attempt 1/3 | 🔥 1`);
    expect(emoji).not.toMatch(/bridge|spring|wind|seesaw/i);

    ghostCtrl.dispose();
    expect(scene.children).toHaveLength(0);
  });
});
