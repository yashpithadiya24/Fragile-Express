import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../src/core/EventBus';
import { getVehicleSpec, PHYSICS_CONSTANTS } from '../src/data/gameConfig';
import { CargoStack } from '../src/physics/CargoStack';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { VehicleRig } from '../src/physics/VehicleRig';

describe('CargoStack', () => {
  it('tilts past cargo_tilt_limit_rad under sustained accel/slope and emits hitstop + shake', () => {
    const bus = new EventBus();
    const spec = getVehicleSpec('tea_moped')!;
    const cargo = new CargoStack(bus, spec);

    const onHit = vi.fn();
    const onHitstop = vi.fn();
    const onShake = vi.fn();
    bus.on('CARGO_HIT', onHit);
    bus.on('HITSTOP_REQUEST', onHitstop);
    bus.on('CAMERA_SHAKE', onShake);

    const dt = PHYSICS_CONSTANTS.fixed_dt;
    for (let i = 0; i < 60 && cargo.getRemaining() === 3; i += 1) {
      cargo.step(dt, {
        accelX: 24,
        chassisSlope: -0.45,
        landingImpact: 0,
        worldPos: { x: 5, y: 1, z: 0 },
      });
    }

    expect(cargo.getRemaining()).toBe(2);
    expect(cargo.isInvulnerable()).toBe(true);
    expect(onHit).toHaveBeenCalledTimes(1);
    expect(onHit).toHaveBeenCalledWith({
      remaining: 2,
      total: 3,
      worldPos: { x: 5, y: 1, z: 0 },
      reason: 'tilt',
    });
    expect(onHitstop).toHaveBeenCalledWith({
      durationMs: PHYSICS_CONSTANTS.cargo_hitstop_ms,
    });
    expect(onShake).toHaveBeenCalledWith({ trauma: 0.45 });
  });

  it('prevents consecutive double-damage during the 0.65s invulnerability window', () => {
    const bus = new EventBus();
    const spec = getVehicleSpec('tea_moped')!;
    const cargo = new CargoStack(bus, spec);

    const onHit = vi.fn();
    bus.on('CARGO_HIT', onHit);

    const dt = PHYSICS_CONSTANTS.fixed_dt;
    // First hard impact
    cargo.step(dt, {
      accelX: 0,
      chassisSlope: 0,
      landingImpact: 16,
      worldPos: { x: 1, y: 1, z: 0 },
    });
    expect(cargo.getRemaining()).toBe(2);
    expect(cargo.isInvulnerable()).toBe(true);

    // Repeated impacts during 0.5s (< 0.65s invuln) must not decrement cargo again
    for (let i = 0; i < 60; i += 1) {
      cargo.step(dt, {
        accelX: 0,
        chassisSlope: 0,
        landingImpact: 18,
        worldPos: { x: 1, y: 1, z: 0 },
      });
    }
    expect(onHit).toHaveBeenCalledTimes(1);
    expect(cargo.getRemaining()).toBe(2);

    // After 0.65s elapses, next heavy impact triggers damage
    for (let i = 0; i < 24; i += 1) {
      cargo.step(dt, {
        accelX: 0,
        chassisSlope: 0,
        landingImpact: 0,
        worldPos: { x: 1, y: 1, z: 0 },
      });
    }
    expect(cargo.isInvulnerable()).toBe(false);

    cargo.step(dt, {
      accelX: 0,
      chassisSlope: 0,
      landingImpact: 16,
      worldPos: { x: 2, y: 1, z: 0 },
    });
    expect(onHit).toHaveBeenCalledTimes(2);
    expect(cargo.getRemaining()).toBe(1);
  });

  it('emits CARGO_HIT (impact) and CARGO_SHATTERED when final cargo breaks', () => {
    const bus = new EventBus();
    const spec = getVehicleSpec('tea_moped')!;
    const cargo = new CargoStack(bus, spec);

    const hits: Array<{ remaining: number; reason: string }> = [];
    const onShattered = vi.fn();
    bus.on('CARGO_HIT', ({ remaining, reason }) => hits.push({ remaining, reason }));
    bus.on('CARGO_SHATTERED', onShattered);

    const dt = PHYSICS_CONSTANTS.fixed_dt;
    for (let hitNum = 0; hitNum < 3; hitNum += 1) {
      cargo.step(dt, {
        accelX: 0,
        chassisSlope: 0,
        landingImpact: 15,
        worldPos: { x: hitNum + 1, y: 2, z: 0 },
      });
      if (hitNum < 2) {
        for (let i = 0; i < 84; i += 1) {
          cargo.step(dt, {
            accelX: 0,
            chassisSlope: 0,
            landingImpact: 0,
            worldPos: { x: hitNum + 1, y: 2, z: 0 },
          });
        }
      }
    }

    expect(hits).toEqual([
      { remaining: 2, reason: 'impact' },
      { remaining: 1, reason: 'impact' },
      { remaining: 0, reason: 'impact' },
    ]);
    expect(onShattered).toHaveBeenCalledTimes(1);
    expect(onShattered).toHaveBeenCalledWith({ worldPos: { x: 3, y: 2, z: 0 } });
  });
});

describe('VehicleRig', () => {
  const worlds: PhysicsWorld[] = [];

  afterEach(() => {
    while (worlds.length > 0) {
      worlds.pop()?.dispose();
    }
  });

  it('lands on static ground, drives in +X under throttle = 1, and stays locked at z === 0', async () => {
    const physics = await PhysicsWorld.create();
    worlds.push(physics);

    physics.createStaticBox(30, -0.5, 50, 0.5, 3, 0, 0.9);
    const vehicle = new VehicleRig(physics, 0, 0.9, 'tea_moped');

    // Settle onto ground
    for (let i = 0; i < 40; i += 1) {
      physics.step(1 / 60, (dt) => vehicle.step(dt, 0));
    }
    expect(vehicle.isGrounded()).toBe(true);

    const startX = vehicle.getPosition().x;
    // Drive forward with full gas for 1 second
    for (let i = 0; i < 60; i += 1) {
      physics.step(1 / 60, (dt) => vehicle.step(dt, 1));
    }

    const endPos = vehicle.getPosition();
    const endVel = vehicle.getVelocity();
    expect(endPos.x).toBeGreaterThan(startX + 4);
    expect(endVel.x).toBeGreaterThan(4);
    expect(endPos.z).toBe(0);

    vehicle.dispose();
  });
});
