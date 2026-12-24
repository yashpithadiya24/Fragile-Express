import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../src/core/EventBus';
import { SaveManager, type StorageLike } from '../src/core/SaveManager';
import { PHYSICS_CONSTANTS } from '../src/data/gameConfig';
import { WORLD1_STAGES } from '../src/data/world1Stages';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { StageTrapsManager } from '../src/physics/StageTrapsManager';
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

describe('Phase 2 Vertical Slice Gate', () => {
  const worlds: PhysicsWorld[] = [];

  afterEach(() => {
    while (worlds.length > 0) {
      worlds.pop()?.dispose();
    }
  });

  it('builds, steps 20 substeps, and disposes all 10 World 1 stages with zero Rapier body/collider leaks', async () => {
    const physics = await PhysicsWorld.create();
    worlds.push(physics);

    const bus = new EventBus();
    const dt = PHYSICS_CONSTANTS.fixed_dt;

    expect(physics.raw.bodies.len()).toBe(0);
    expect(physics.raw.colliders.len()).toBe(0);

    for (const stage of WORLD1_STAGES) {
      const built = buildStage(stage, physics);
      const traps = new StageTrapsManager(stage, physics, bus);

      for (let step = 0; step < 20; step += 1) {
        physics.step(dt, (subDt) => {
          traps.step(
            subDt,
            { x: stage.startX + step * 0.5, y: stage.startY, z: 0 },
            true,
            vi.fn(),
          );
        });
      }

      traps.dispose();
      built.dispose();

      expect(physics.raw.bodies.len()).toBe(0);
      expect(physics.raw.colliders.len()).toBe(0);
    }
  });

  it('simulates clearing Stages 1-5 with exact blueprint coins, stars, and Fireworks Van unlock', () => {
    const save = new SaveManager(createMemoryStorage());

    // S1..S5 outcomes:
    // S1: 3 stars, 3 cargo -> 50 + 75 + 50 = 175
    // S2: 2 stars, 3 cargo -> 50 + 75 + 0  = 125
    // S3: 1 star,  2 cargo -> 50 + 50 + 0  = 100
    // S4: 3 stars, 3 cargo -> 50 + 75 + 50 = 175
    // S5: 2 stars, 3 cargo -> 50 + 75 + 0  = 125 (+ unlocks Fireworks Van)
    const runs: Array<[string, number, number, number, number]> = [
      ['w1-s1', 1, 3, 10.5, 3],
      ['w1-s2', 2, 2, 14.0, 3],
      ['w1-s3', 3, 1, 16.0, 2],
      ['w1-s4', 4, 3, 13.8, 3],
      ['w1-s5', 5, 2, 16.2, 3],
    ];

    let expectedCoins = 0;
    let expectedStars = 0;
    let stage5Unlock: string | undefined;

    for (const [id, idx, stars, time, cargo] of runs) {
      const outcome = save.recordStageWin(id, idx, stars, time, cargo);
      expectedCoins += 50 + 25 * cargo + (stars === 3 ? 50 : 0);
      expectedStars += stars;
      if (idx === 5) stage5Unlock = outcome.unlockedVehicleName;
    }

    const data = save.getData();
    expect(data.highestUnlockedStage).toBe(6);
    expect(data.unlockedVehicles).toContain('fireworks_van');
    expect(stage5Unlock).toBe('Fireworks Van');
    expect(save.getTotalStars()).toBe(expectedStars);
    expect(save.getTotalStars()).toBe(11);
    expect(data.coins).toBe(expectedCoins);
    expect(data.coins).toBe(700);
  });
});
