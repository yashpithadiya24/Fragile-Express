import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/EventBus';
import { SaveManager, type StorageLike } from '../src/core/SaveManager';
import { VEHICLE_CATALOG } from '../src/data/vehicleCatalog';
import { loadAllWorlds, loadWorldStages } from '../src/data/worldRegistry';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { StageTrapsManager } from '../src/physics/StageTrapsManager';
import { ExtendedTrapsController } from '../src/physics/traps/ExtendedTrapsController';
import { GarageStore } from '../src/systems/GarageStore';
import { getVehicleTraitModifiers } from '../src/systems/VehicleTraitEngine';
import { applyBiomeTheme } from '../src/world/BiomeThemes';
import { buildStage } from '../src/world/TrackBuilder';
import { createVehicleModel } from '../src/world/VehicleModels';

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

describe('Phase 4 Gate Integration (60 Stages, Boss Course, 8 Vehicles)', () => {
  const physicsInstances: PhysicsWorld[] = [];

  afterEach(() => {
    while (physicsInstances.length > 0) {
      physicsInstances.pop()?.dispose();
    }
  });

  it('builds, steps, and disposes all 60 stages with zero Rapier or Three.js leaks', async () => {
    const allStages = await loadAllWorlds();
    expect(allStages).toHaveLength(60);

    for (const stage of allStages) {
      const scene = new THREE.Scene();
      const bus = new EventBus();
      const physics = await PhysicsWorld.create();
      physicsInstances.push(physics);

      applyBiomeTheme(scene, stage.biome);
      const track = buildStage(stage, physics, scene);
      const traps = new StageTrapsManager(stage, physics, bus, scene);
      const ext = new ExtendedTrapsController(scene, bus, stage.extendedTraps ?? [], 0);

      for (let i = 0; i < 10; i += 1) {
        physics.step(1 / 120, () => {});
      }
      ext.update(1 / 60, { x: 20, y: 1.5 }, true);

      ext.dispose();
      traps.dispose();
      track.dispose();

      expect(physics.raw.bodies.len()).toBe(0);
      expect(physics.raw.colliders.len()).toBe(0);
      expect(scene.children.length).toBe(0);

      physics.dispose();
      physicsInstances.pop();
    }
  });

  it('verifies Stage 60 boss course "The Royal Banquet Gauntlet" traps, reset, and clean teardown', async () => {
    const world6 = await loadWorldStages(6);
    const boss = world6[9];
    expect(boss.name).toBe('The Royal Banquet Gauntlet');

    const scene = new THREE.Scene();
    const bus = new EventBus();
    const physics = await PhysicsWorld.create();
    physicsInstances.push(physics);

    applyBiomeTheme(scene, boss.biome);
    const track = buildStage(boss, physics, scene);
    const traps = new StageTrapsManager(boss, physics, bus, scene);
    const ext = new ExtendedTrapsController(scene, bus, boss.extendedTraps ?? [], 0);

    expect(ext.getTrapCount()).toBeGreaterThanOrEqual(8);
    for (let i = 0; i < 12; i += 1) {
      traps.step(1 / 60, { x: 100 + i * 2, y: 1.6, z: 0 }, true, () => {});
      ext.update(1 / 60, { x: 38 + i * 20, y: 1.6 }, true);
    }

    ext.reset();
    traps.reset();
    expect(ext.update(1 / 60, { x: 338, y: 2.8 }, true).impulseY).toBe(13.0);

    ext.dispose();
    traps.dispose();
    track.dispose();
    expect(physics.raw.bodies.len()).toBe(0);
    expect(physics.raw.colliders.len()).toBe(0);
    expect(scene.children.length).toBe(0);
  });

  it('unlocks, upgrades, equips, builds 3D models, and disposes all 8 vehicles end-to-end', () => {
    const save = new SaveManager(createMemoryStorage());
    for (let i = 0; i < 100; i += 1) {
      save.recordStageWin('w1-s1', 1, 3, 10, 3); // 17,500 coins
    }
    const garage = new GarageStore(createMemoryStorage());

    for (const spec of VEHICLE_CATALOG) {
      const unlock = garage.unlockVehicle(spec.id, 60, (cost) => save.spendCoins(cost));
      expect(unlock.ok).toBe(true);
      expect(garage.selectVehicle(spec.id, 60)).toBe(true);

      const upg = garage.upgradeStabilizer(spec.id, (cost) => save.spendCoins(cost));
      expect(upg.ok).toBe(true);
      garage.setPaint(spec.id, 0x06b6d4);

      const cfg = garage.getEffectiveConfig(spec.id);
      expect(cfg.stabilizerTier).toBe(1);
      expect(cfg.tiltLimitRad).toBeGreaterThan(spec.cargoTiltLimitRad);

      const mods = getVehicleTraitModifiers(spec);
      expect(mods.airPitchMult).toBeGreaterThan(0);

      const rig = createVehicleModel(spec.id, cfg.paint);
      expect(rig.cargoPieces).toHaveLength(spec.cargoSlots);
      expect(rig.wheels.length).toBeGreaterThanOrEqual(2);
      rig.dispose();
    }
  });
});
