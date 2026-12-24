import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../src/core/EventBus';
import { PHYSICS_CONSTANTS } from '../src/data/gameConfig';
import { WORLD1_STAGES } from '../src/data/world1Stages';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { StageTrapsManager } from '../src/physics/StageTrapsManager';
import { WindAndSeesawTraps } from '../src/physics/WindAndSeesawTraps';

describe('WindAndSeesawTraps', () => {
  const worlds: PhysicsWorld[] = [];

  afterEach(() => {
    while (worlds.length > 0) {
      worlds.pop()?.dispose();
    }
  });

  it('returns direction * 2.6 inside crosswind bounds and 0 outside bounds', async () => {
    const physics = await PhysicsWorld.create();
    worlds.push(physics);

    const traps = new WindAndSeesawTraps(
      physics,
      [{ id: 'w1', xStart: 20, xEnd: 35, y: 1.5, direction: -1 }],
      [],
    );

    const dt = PHYSICS_CONSTANTS.fixed_dt;
    expect(traps.step(dt, { x: 19.9, y: 2.0, z: 0 }, true).windTorque).toBe(0);
    expect(traps.step(dt, { x: 25, y: 1.5, z: 0 }, true).windTorque).toBeCloseTo(-2.6, 5);
    expect(traps.step(dt, { x: 25, y: 9.0, z: 0 }, false).windTorque).toBeCloseTo(-2.6, 5);
    expect(traps.step(dt, { x: 25, y: 9.1, z: 0 }, false).windTorque).toBe(0);
    expect(traps.step(dt, { x: 35.1, y: 2.0, z: 0 }, true).windTorque).toBe(0);

    traps.dispose();
  });

  it('tilts seesaw in opposite directions for left vs right weight, clamps to +-0.28, and resets to 0', async () => {
    const physics = await PhysicsWorld.create();
    worlds.push(physics);

    const traps = new WindAndSeesawTraps(
      physics,
      [],
      [{ id: 's1', x: 50, y: 1.6, length: 11 }],
    );
    const dt = PHYSICS_CONSTANTS.fixed_dt;

    // Weight on right (+X) tilts right end down (negative Z angle)
    for (let i = 0; i < 180; i += 1) {
      physics.step(dt, (subDt) => {
        traps.step(subDt, { x: 54.5, y: 1.6, z: 0 }, true);
      });
    }
    const rightAngle = traps.getSeesawAngles()[0];
    expect(rightAngle).toBeLessThan(0);
    expect(rightAngle).toBeGreaterThanOrEqual(-0.28);

    traps.reset();
    expect(traps.getSeesawAngles()[0]).toBe(0);

    // Weight on left (-X) tilts left end down (positive Z angle)
    for (let i = 0; i < 180; i += 1) {
      physics.step(dt, (subDt) => {
        traps.step(subDt, { x: 45.5, y: 1.6, z: 0 }, true);
      });
    }
    const leftAngle = traps.getSeesawAngles()[0];
    expect(leftAngle).toBeGreaterThan(0);
    expect(leftAngle).toBeLessThanOrEqual(0.28);

    traps.reset();
    expect(traps.getSeesawAngles()[0]).toBe(0);
    traps.dispose();
  });
});

describe('StageTrapsManager', () => {
  const worlds: PhysicsWorld[] = [];

  afterEach(() => {
    while (worlds.length > 0) {
      worlds.pop()?.dispose();
    }
  });

  it('builds Stage 10 traps, triggers wind/spring/bridge, resets, and restores Rapier body count on dispose', async () => {
    const physics = await PhysicsWorld.create();
    worlds.push(physics);

    const bus = new EventBus();
    const scene = new THREE.Scene();
    const stage10 = WORLD1_STAGES[9];
    const baselineBodies = physics.raw.bodies.len();
    const baselineColliders = physics.raw.colliders.len();

    const manager = new StageTrapsManager(stage10, physics, bus, scene);
    expect(physics.raw.bodies.len()).toBe(
      baselineBodies + stage10.bridges[0].planks + stage10.seesaws.length,
    );

    const onTrap = vi.fn();
    const onLaunch = vi.fn();
    bus.on('TRAP_TRIGGERED', onTrap);

    const dt = PHYSICS_CONSTANTS.fixed_dt;
    const bridge = stage10.bridges[0];
    const wind = stage10.winds[0];
    const spring = stage10.springs[0];

    // Step inside wind zone
    const windResult = manager.step(dt, { x: (wind.xStart + wind.xEnd) * 0.5, y: wind.y, z: 0 }, true, onLaunch);
    expect(windResult.windTorque).toBeCloseTo(wind.direction * 2.6, 5);

    // Trigger spring
    manager.step(dt, { x: spring.x, y: spring.y, z: 0 }, true, onLaunch);
    expect(onLaunch).toHaveBeenCalledTimes(1);
    expect(onLaunch).toHaveBeenCalledWith(14.5);

    // Trigger bridge plank 0 and advance past 0.24s drop delay
    const plank0X = bridge.startX + 1.0;
    for (let i = 0; i < 36; i += 1) {
      physics.step(dt, (subDt) => {
        manager.step(subDt, { x: plank0X, y: bridge.y, z: 0 }, true, onLaunch);
      });
    }
    expect(manager.getBridgePlankStates()[0]).toBe('falling');

    manager.syncVisuals(dt);
    manager.reset();
    expect(manager.getBridgePlankStates().every((s) => s === 'intact')).toBe(true);
    expect(manager.getSeesawAngles()).toEqual([0]);

    // Spring can fire again after reset
    manager.step(dt, { x: spring.x, y: spring.y, z: 0 }, true, onLaunch);
    expect(onLaunch).toHaveBeenCalledTimes(2);

    manager.dispose();
    expect(physics.raw.bodies.len()).toBe(baselineBodies);
    expect(physics.raw.colliders.len()).toBe(baselineColliders);
    expect(scene.children).toHaveLength(0);
  });
});
