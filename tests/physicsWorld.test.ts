import { afterEach, describe, expect, it, vi } from 'vitest';
import { PHYSICS_CONSTANTS } from '../src/data/gameConfig';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';

describe('PhysicsWorld', () => {
  const worlds: PhysicsWorld[] = [];

  async function createTrackedWorld(): Promise<PhysicsWorld> {
    const world = await PhysicsWorld.create();
    worlds.push(world);
    return world;
  }

  afterEach(() => {
    while (worlds.length > 0) {
      worlds.pop()?.dispose();
    }
  });

  it('clamps background-tab rawDt = 2.0s to 0.05s and executes <= 6 substeps', async () => {
    const world = await createTrackedWorld();
    const onSubstep = vi.fn();

    const result = world.step(2.0, onSubstep);

    expect(result.clampedDt).toBe(PHYSICS_CONSTANTS.max_frame_dt);
    expect(result.clampedDt).toBe(0.05);
    expect(result.steps).toBeLessThanOrEqual(6);
    expect(result.steps).toBe(6);
    expect(onSubstep).toHaveBeenCalledTimes(6);
    expect(onSubstep).toHaveBeenCalledWith(PHYSICS_CONSTANTS.fixed_dt);
  });

  it('executes ~120 substeps over 1 second at both 144Hz and 60Hz', async () => {
    const world144 = await createTrackedWorld();
    const world60 = await createTrackedWorld();

    let steps144 = 0;
    for (let i = 0; i < 144; i += 1) {
      steps144 += world144.step(1 / 144).steps;
    }

    let steps60 = 0;
    for (let i = 0; i < 60; i += 1) {
      steps60 += world60.step(1 / 60).steps;
    }

    expect(steps144).toBe(120);
    expect(steps60).toBe(120);
  });

  it('produces deterministic 2.5D Z-locked free-fall across independent worlds', async () => {
    const worldA = await createTrackedWorld();
    const worldB = await createTrackedWorld();

    const boxA = worldA.createDynamic2DBox(2, 10, 0.5, 0.5);
    const boxB = worldB.createDynamic2DBox(2, 10, 0.5, 0.5);

    const oneSecond = 120 * PHYSICS_CONSTANTS.fixed_dt;
    let totalStepsA = 0;
    let totalStepsB = 0;

    for (let i = 0; i < 60; i += 1) {
      totalStepsA += worldA.step(oneSecond / 60).steps;
      totalStepsB += worldB.step(oneSecond / 60).steps;
    }

    expect(totalStepsA).toBe(120);
    expect(totalStepsB).toBe(120);

    const posA = boxA.body.translation();
    const posB = boxB.body.translation();
    const velA = boxA.body.linvel();
    const velB = boxB.body.linvel();

    expect(posA.y).toBe(posB.y);
    expect(velA.y).toBe(velB.y);
    expect(posA.y).toBeLessThan(10);
    expect(velA.y).toBeLessThan(0);
    expect(posA.z).toBe(0);
    expect(posB.z).toBe(0);
  });

  it('respects pause state, supports raycasting, and resets/disposes cleanly', async () => {
    const world = await createTrackedWorld();
    const ground = world.createStaticBox(0, 0, 10, 0.5, 1, 0, 0.9);
    const crate = world.createDynamic2DBox(0, 5, 0.5, 0.5);

    world.setPaused(true);
    expect(world.paused).toBe(true);
    const pausedStep = world.step(0.05);
    expect(pausedStep.steps).toBe(0);
    expect(pausedStep.clampedDt).toBe(0);
    expect(crate.body.translation().y).toBe(5);

    world.setPaused(false);
    expect(world.paused).toBe(false);
    expect(world.step(PHYSICS_CONSTANTS.fixed_dt).steps).toBe(1);

    // Raycast downward hits crate first, and excluding crate hits ground at y = 0.5
    const hitCrate = world.castRay(0, 6, 0, -1, 10);
    expect(hitCrate).not.toBeNull();
    expect(hitCrate?.collider.handle).toBe(crate.collider.handle);

    const hitWithoutCrate = world.castRay(0, 6, 0, -1, 10, crate.collider);
    expect(hitWithoutCrate).not.toBeNull();
    expect(hitWithoutCrate?.collider.handle).toBe(ground.collider.handle);
    expect(hitWithoutCrate?.toi).toBeCloseTo(5.5, 4);
    expect(hitWithoutCrate?.normalX).toBeCloseTo(0, 4);
    expect(hitWithoutCrate?.normalY).toBeCloseTo(1, 4);

    // Invalid / non-positive dt is safely ignored
    expect(world.step(0).steps).toBe(0);
    expect(world.step(-0.1).steps).toBe(0);
    expect(world.step(Number.NaN).steps).toBe(0);

    world.reset();
    expect(world.castRay(0, 6, 0, -1, 10)).toBeNull();

    world.dispose();
    world.dispose(); // idempotent double-dispose safety
  });
});
