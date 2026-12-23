import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../src/core/EventBus';
import { computeStarRating } from '../src/core/GameState';
import { PHYSICS_CONSTANTS } from '../src/data/gameConfig';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { TrapController } from '../src/physics/TrapController';
import type { Stage1Layout } from '../src/world/TrackBuilder';

const TEST_LAYOUT: Stage1Layout = {
  startX: 0,
  startY: 0.9,
  finishX: 90,
  fallY: -5.5,
  parTimeSeconds: 12.0,
  bridgeStartX: 34,
  bridgePlanks: 6,
  bridgeY: 1.4,
  springX: 58,
  springY: 1.4,
};

describe('Stage 1 Integration', () => {
  const worlds: PhysicsWorld[] = [];

  afterEach(() => {
    while (worlds.length > 0) {
      worlds.pop()?.dispose();
    }
  });

  it('arms bridge plank on contact, holds before 0.24s, drops after 0.24s, and resets cleanly', async () => {
    const physics = await PhysicsWorld.create();
    worlds.push(physics);

    const bus = new EventBus();
    const traps = new TrapController(physics, bus, TEST_LAYOUT);
    const onTrap = vi.fn();
    bus.on('TRAP_TRIGGERED', onTrap);

    const initialY = traps.getPlankY(0);
    const plank0X = TEST_LAYOUT.bridgeStartX + 1.0;

    // Step across 0.18s (< 0.24s): plank 0 should arm and stay intact
    const dt = PHYSICS_CONSTANTS.fixed_dt;
    for (let i = 0; i < 22; i += 1) {
      physics.step(dt, (subDt) => {
        traps.step(subDt, { x: plank0X, y: TEST_LAYOUT.bridgeY, z: 0 }, true, vi.fn());
      });
    }

    expect(traps.getPlankState(0)).toBe('armed');
    expect(traps.getPlankY(0)).toBeCloseTo(initialY, 5);
    expect(onTrap).toHaveBeenCalledTimes(1);
    expect(onTrap).toHaveBeenCalledWith({
      trapId: 'bridge_0',
      trapType: 'bridge',
      worldPos: { x: plank0X, y: TEST_LAYOUT.bridgeY, z: 0 },
    });

    // Advance past 0.24s and let gravity drop plank 0
    for (let i = 0; i < 36; i += 1) {
      physics.step(dt, (subDt) => {
        traps.step(subDt, { x: plank0X + 20, y: TEST_LAYOUT.bridgeY, z: 0 }, false, vi.fn());
      });
    }

    expect(traps.getPlankState(0)).toBe('falling');
    expect(traps.getPlankY(0)).toBeLessThan(initialY - 0.5);

    // Reset restores all 6 planks to intact state and initial Y
    traps.reset();
    for (let i = 0; i < TEST_LAYOUT.bridgePlanks; i += 1) {
      expect(traps.getPlankState(i)).toBe('intact');
      expect(traps.getPlankY(i)).toBeCloseTo(initialY, 5);
    }

    traps.dispose();
  });

  it('triggers Hidden Spring Trap once with 14.5 impulse and BOING!! label until reset', async () => {
    const physics = await PhysicsWorld.create();
    worlds.push(physics);

    const bus = new EventBus();
    const traps = new TrapController(physics, bus, TEST_LAYOUT);
    const onTrap = vi.fn();
    const onLaunch = vi.fn();
    bus.on('TRAP_TRIGGERED', onTrap);

    const springPos = { x: TEST_LAYOUT.springX, y: TEST_LAYOUT.springY, z: 0 };
    traps.step(PHYSICS_CONSTANTS.fixed_dt, springPos, true, onLaunch);
    traps.step(PHYSICS_CONSTANTS.fixed_dt, springPos, true, onLaunch);

    expect(traps.isSpringTriggered()).toBe(true);
    expect(onLaunch).toHaveBeenCalledTimes(1);
    expect(onLaunch).toHaveBeenCalledWith(14.5);
    expect(onTrap).toHaveBeenCalledTimes(1);
    expect(onTrap).toHaveBeenCalledWith({
      trapId: 'spring_1',
      trapType: 'spring',
      worldPos: springPos,
      label: 'BOING!!',
    });

    traps.reset();
    expect(traps.isSpringTriggered()).toBe(false);
    traps.step(PHYSICS_CONSTANTS.fixed_dt, springPos, true, onLaunch);
    expect(onLaunch).toHaveBeenCalledTimes(2);

    traps.dispose();
  });

  it('verifies Stage 1 parTimeSeconds 3-star Gold Express vs 2-star vs 1-star outcomes', () => {
    expect(computeStarRating(3, 3, 10.5, TEST_LAYOUT.parTimeSeconds)).toBe(3);
    expect(computeStarRating(3, 3, 12.0, TEST_LAYOUT.parTimeSeconds)).toBe(3);
    expect(computeStarRating(3, 3, 13.2, TEST_LAYOUT.parTimeSeconds)).toBe(2);
    expect(computeStarRating(2, 3, 9.0, TEST_LAYOUT.parTimeSeconds)).toBe(1);
    expect(computeStarRating(0, 3, 9.0, TEST_LAYOUT.parTimeSeconds)).toBe(0);
  });
});
