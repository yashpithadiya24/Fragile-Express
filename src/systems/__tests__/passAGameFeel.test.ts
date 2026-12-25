import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../core/EventBus';
import { computeStarRating } from '../../core/GameState';
import { Phase5RuntimeBridge } from '../../core/Phase5RuntimeBridge';
import { SaveManager, type StorageLike } from '../../core/SaveManager';
import { getVehicleSpec, PHYSICS_CONSTANTS } from '../../data/gameConfig';
import { CargoStack } from '../../physics/CargoStack';
import {
  computeLandingImpact,
  computeLandingShockFactor,
  computeWheelieTorque,
  rampControlInput,
  WHEELIE_LAUNCH_TORQUE,
} from '../../physics/DrivingFeelConfig';
import { PhysicsWorld } from '../../physics/PhysicsWorld';
import { VehicleRig } from '../../physics/VehicleRig';
import { ComicPopupOverlay } from '../../ui/ComicPopupOverlay';
import { VFXManager } from '../../world/VFXManager';
import { GarageStore } from '../GarageStore';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
  };
}

describe('Garage Unlock Sync Fix', () => {
  it('marks Fireworks Van purchasable after Stage 5 and auto-unlocks Crown Limo at Stage 60', () => {
    const save = new SaveManager(createMemoryStorage());
    for (let s = 1; s <= 5; s += 1) {
      save.recordStageWin(`w1-s${s}`, s, 3, 10, 3); // >= 450 coins + stage 5 cleared
    }
    const highest = save.getHighestCompletedStageNumber();
    expect(highest).toBe(5);

    const garage = new GarageStore(createMemoryStorage());
    expect(garage.getAccessState('fireworks_van', 4)).toBe('stage_locked');
    expect(garage.getAccessState('fireworks_van', highest)).toBe('purchasable');
    expect(garage.getAccessState('aquarium_pickup', highest)).toBe('stage_locked');

    const buyRes = garage.unlockVehicle('fireworks_van', highest, (c) => save.spendCoins(c));
    expect(buyRes.ok).toBe(true);
    expect(garage.getAccessState('fireworks_van', highest)).toBe('owned');

    // Stage 60 auto-unlocks Crown Limo (0 coins)
    expect(garage.syncStageUnlocks(59)).toBe(false);
    expect(garage.syncStageUnlocks(60)).toBe(true);
    expect(garage.getAccessState('crown_limo', 60)).toBe('owned');
    expect(garage.selectVehicle('crown_limo', 60)).toBe(true);
  });
});

describe('CargoStack Tension & Close Call', () => {
  it('emits CLOSE_CALL after peaking > 0.78 and recovering < 0.38 with 3s cooldown, never on shatter', () => {
    const bus = new EventBus();
    const spec = getVehicleSpec('tea_moped')!;
    const cargo = new CargoStack(bus, spec);
    const closeCalls: number[] = [];
    bus.on('CLOSE_CALL', ({ peakRatio }) => closeCalls.push(peakRatio));

    const dt = PHYSICS_CONSTANTS.fixed_dt;
    // Tilt cargo past 0.78 danger without crossing 1.0 (equilibrium ~0.58 rad < 0.72 limit)
    for (let i = 0; i < 60 && cargo.getDangerRatio() <= 0.8; i += 1) {
      cargo.step(dt, { accelX: -11, chassisSlope: 0.25, landingImpact: 0, worldPos: { x: 10, y: 1, z: 0 } });
    }
    expect(cargo.getDangerRatio()).toBeGreaterThan(0.78);
    expect(cargo.getRemaining()).toBe(3);

    // Recover upright smoothly below 0.38 without taking a hit
    for (let i = 0; i < 180 && cargo.getDangerRatio() >= 0.38; i += 1) {
      cargo.step(dt, { accelX: 0, chassisSlope: 0, landingImpact: 0, worldPos: { x: 12, y: 1, z: 0 } });
    }
    expect(cargo.getRemaining()).toBe(3);
    expect(cargo.getDangerRatio()).toBeLessThan(0.38);
    expect(closeCalls).toHaveLength(1);
    expect(closeCalls[0]).toBeGreaterThan(0.78);

    // Immediate second peak/recovery within 3s cooldown does not emit
    for (let i = 0; i < 60 && cargo.getDangerRatio() <= 0.8; i += 1) {
      cargo.step(dt, { accelX: -11, chassisSlope: 0.25, landingImpact: 0, worldPos: { x: 14, y: 1, z: 0 } });
    }
    for (let i = 0; i < 180 && cargo.getDangerRatio() >= 0.38; i += 1) {
      cargo.step(dt, { accelX: 0, chassisSlope: 0, landingImpact: 0, worldPos: { x: 16, y: 1, z: 0 } });
    }
    expect(closeCalls).toHaveLength(1);

    // Shattering all cargo does not emit CLOSE_CALL
    for (let h = 0; h < 3; h += 1) {
      cargo.step(dt, { accelX: 0, chassisSlope: 0, landingImpact: 15, worldPos: { x: 20, y: 1, z: 0 } });
      for (let i = 0; i < 90; i += 1) cargo.step(dt, { accelX: 0, chassisSlope: 0, landingImpact: 0, worldPos: { x: 20, y: 1, z: 0 } });
    }
    expect(cargo.getRemaining()).toBe(0);
    expect(closeCalls).toHaveLength(1);
  });
});

describe('DrivingFeelConfig & VehicleRig', () => {
  it('computes bounded wheelie torque and landing impacts, and drives cleanly in Rapier', async () => {
    expect(computeWheelieTorque(1, 0, true)).toBeCloseTo(WHEELIE_LAUNCH_TORQUE, 5);
    expect(computeWheelieTorque(1, 15, true)).toBe(0);
    expect(computeWheelieTorque(-1, 0, true)).toBe(0);
    expect(computeWheelieTorque(1, 0, false)).toBe(0);

    expect(computeLandingImpact(false, true, -10)).toBe(0);
    expect(computeLandingImpact(true, false, -10)).toBe(0);
    expect(computeLandingImpact(true, true, 4)).toBe(0);
    expect(computeLandingImpact(true, true, -9.5)).toBeCloseTo(9.5, 5);

    const physics = await PhysicsWorld.create();
    physics.createStaticBox(40, -0.5, 60, 0.5, 3, 0, 0.9);
    const rig = new VehicleRig(physics, 0, 0.9, 'tea_moped');
    for (let i = 0; i < 30; i += 1) physics.step(1 / 60, (dt) => rig.step(dt, 0));
    for (let i = 0; i < 90; i += 1) physics.step(1 / 60, (dt) => rig.step(dt, 1));
    expect(rig.getPosition().x).toBeGreaterThan(8);
    expect(Math.abs(rig.getPitch())).toBeLessThan(1.0);
    rig.dispose();
    physics.dispose();
  });

  it('ramps throttle/brake smoothly, cushions level landings, grants 0.22s grace, and enforces 3-star cargo rules', () => {
    const r1 = rampControlInput(0, 1, 0.05);
    expect(r1).toBeGreaterThan(0);
    expect(r1).toBeLessThan(1);
    const r2 = rampControlInput(1, -1, 0.05);
    expect(r2).toBeLessThan(1);
    expect(r2).toBeGreaterThan(-1);

    expect(computeLandingShockFactor(0.1)).toBeCloseTo(0.38, 4);
    expect(computeLandingShockFactor(0.6)).toBeGreaterThanOrEqual(1.0);

    const bus = new EventBus();
    const spec = getVehicleSpec('tea_moped')!;
    const dt = PHYSICS_CONSTANTS.fixed_dt;

    // Brief ~0.10s spike past tiltLimit survives via 0.22s wobble-save grace when recovered
    const graceCargo = new CargoStack(bus, spec);
    for (let i = 0; i < 60 && graceCargo.getDangerRatio() < 1.0; i += 1) {
      graceCargo.step(dt, { accelX: -17, chassisSlope: 0.35, landingImpact: 0, worldPos: { x: 4, y: 1, z: 0 } });
    }
    expect(graceCargo.getDangerRatio()).toBe(1);
    for (let i = 0; i < 10; i += 1) {
      graceCargo.step(dt, { accelX: -10, chassisSlope: 0.22, landingImpact: 0, worldPos: { x: 5, y: 1, z: 0 } });
    }
    expect(graceCargo.getRemaining()).toBe(3);
    for (let i = 0; i < 60; i += 1) {
      graceCargo.step(dt, { accelX: 0, chassisSlope: 0, landingImpact: 0, worldPos: { x: 6, y: 1, z: 0 } });
    }
    expect(graceCargo.getRemaining()).toBe(3);

    // Holding past tiltLimit >= 0.25s shatters
    const failCargo = new CargoStack(bus, spec);
    for (let i = 0; i < 90 && failCargo.getRemaining() === 3; i += 1) {
      failCargo.step(dt, { accelX: -20, chassisSlope: 0.42, landingImpact: 0, worldPos: { x: 5, y: 1, z: 0 } });
    }
    expect(failCargo.getRemaining()).toBe(2);

    // Level ramp landing (0.1 rad) survives 12 m/s better than steep nose-dive (0.6 rad)
    const levelCargo = new CargoStack(bus, spec);
    const diveCargo = new CargoStack(bus, spec);
    levelCargo.step(dt, { accelX: 0, chassisSlope: 0.1, landingImpact: 12, worldPos: { x: 8, y: 1, z: 0 } });
    diveCargo.step(dt, { accelX: 0, chassisSlope: 0.6, landingImpact: 12, worldPos: { x: 8, y: 1, z: 0 } });
    expect(levelCargo.getRemaining()).toBe(3);
    expect(diveCargo.getRemaining()).toBe(2);

    // Star-rating audit: losing cargo prevents 3-star completion even under par time
    expect(computeStarRating(2, 3, 5, 12)).toBe(1);
    expect(computeStarRating(3, 3, 12, 12)).toBe(3);
    expect(computeStarRating(3, 3, 12.1, 12)).toBe(2);
    const save = new SaveManager(createMemoryStorage());
    expect(save.recordStageWin('w1-s1', 1, computeStarRating(2, 3, 5, 12), 5, 2).coinsEarned).toBe(100);
    expect(save.recordStageWin('w1-s2', 2, computeStarRating(3, 3, 10, 12), 10, 3).coinsEarned).toBe(175);
  });
});

describe('VFXManager Dust & ComicPopupOverlay', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('spawns dust/landing bursts in 1 draw call and safely disposes ComicPopupOverlay in Node & DOM', () => {
    const bus = new EventBus();
    const scene = new THREE.Scene();
    const vfx = new VFXManager(bus, scene);
    expect(scene.children).toHaveLength(1);

    vfx.spawnDustPuff(2, 1, 0, -1);
    vfx.spawnLandingBurst(5, 1, 0, 9);
    vfx.update(0.016);
    expect(scene.children).toHaveLength(1);
    vfx.dispose();
    expect(scene.children).toHaveLength(0);

    // Node safety (no document)
    const nodePopup = new ComicPopupOverlay();
    expect(() => { nodePopup.setReducedMotion(true); nodePopup.show('BOING!!', 'boing'); nodePopup.dispose(); }).not.toThrow();

    // DOM cap (max 3 simultaneous) & Phase5RuntimeBridge popup wiring
    const children: unknown[] = [];
    const classes = new Set<string>();
    const makeEl = (tag: string) => {
      const node = {
        tag, className: '', textContent: '', style: { color: '' },
        classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c) },
        setAttribute: vi.fn(),
        appendChild: (c: unknown) => { children.push(c); return c; },
        remove: () => { const i = children.indexOf(node); if (i >= 0) children.splice(i, 1); },
        get ownerDocument() { return docStub; },
      };
      return node;
    };
    const rootStub = makeEl('div');
    const docStub = { createElement: (t: string) => makeEl(t), getElementById: () => rootStub, body: rootStub };

    const popup = new ComicPopupOverlay(rootStub as unknown as HTMLElement);
    popup.setReducedMotion(true);
    expect(classes.has('fe-reduced-motion')).toBe(true);
    popup.show('A', 'boing'); popup.show('B', 'crash'); popup.show('C', 'close_call'); popup.show('D', 'boost');
    expect(children).toHaveLength(4); // layer + 3 capped popups
    popup.dispose();

    const bridge = new Phase5RuntimeBridge({ bus, saveManager: { getStageStars: () => 0 } });
    expect(() => {
      bus.emit('TRAP_TRIGGERED', { trapId: 'sp', trapType: 'spring', worldPos: { x: 1, y: 1, z: 0 } });
      bus.emit('CARGO_HIT', { remaining: 2, total: 3, worldPos: { x: 1, y: 1, z: 0 }, reason: 'tilt' });
      bus.emit('CLOSE_CALL', { peakRatio: 0.85 });
    }).not.toThrow();
    bridge.dispose();
  });
});
