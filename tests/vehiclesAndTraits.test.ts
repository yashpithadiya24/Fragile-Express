import { describe, expect, it } from 'vitest';
import {
  GARAGE_PAINT_SWATCHES,
  getEffectiveTiltLimit,
  getStabilizerUpgradeCost,
  getVehicleSpec,
  MAX_STABILIZER_TIER,
  STABILIZER_UPGRADE_COSTS,
  VEHICLE_CATALOG,
} from '../src/data/vehicleCatalog';
import {
  applyCoinTraitMultiplier,
  getVehicleTraitModifiers,
  onCargoLostTraitEffect,
} from '../src/systems/VehicleTraitEngine';
import { createVehicleModel } from '../src/world/VehicleModels';

describe('VehicleCatalog & Stabilizer Upgrades', () => {
  it('defines all 8 vehicles with expected unlock stages and safe fallback', () => {
    expect(VEHICLE_CATALOG).toHaveLength(8);
    expect(VEHICLE_CATALOG.map((v) => v.unlockStage)).toEqual([1, 5, 12, 18, 25, 34, 45, 60]);
    expect(GARAGE_PAINT_SWATCHES).toHaveLength(6);
    expect(getVehicleSpec('unknown_vehicle_xyz').id).toBe('tea_moped');
  });

  it('computes linear stabilizer tilt upgrades and upgrade costs', () => {
    const moped = getVehicleSpec('tea_moped');
    const base = moped.cargoTiltLimitRad;

    expect(getEffectiveTiltLimit(moped, 0)).toBeCloseTo(base, 6);
    expect(getEffectiveTiltLimit(moped, 1)).toBeCloseTo(base + 0.045, 6);
    expect(getEffectiveTiltLimit(moped, 3)).toBeCloseTo(base + 0.135, 6);
    expect(getEffectiveTiltLimit(moped, 9)).toBeCloseTo(base + MAX_STABILIZER_TIER * 0.045, 6);
    expect(getEffectiveTiltLimit(moped, -2)).toBeCloseTo(base, 6);

    expect(STABILIZER_UPGRADE_COSTS).toEqual([200, 450, 900]);
    expect(getStabilizerUpgradeCost(0)).toBe(200);
    expect(getStabilizerUpgradeCost(1)).toBe(450);
    expect(getStabilizerUpgradeCost(2)).toBe(900);
    expect(getStabilizerUpgradeCost(3)).toBeNull();
    expect(getStabilizerUpgradeCost(5)).toBeNull();
  });
});

describe('VehicleTraitEngine (8 Signature Traits)', () => {
  it('applies exact modifiers and cargo-loss/coin effects across all 8 vehicles', () => {
    const teaMoped = getVehicleSpec('tea_moped');
    expect(getVehicleTraitModifiers(teaMoped).airPitchMult).toBe(1.15);

    const fireworksVan = getVehicleSpec('fireworks_van');
    expect(onCargoLostTraitEffect(fireworksVan)).toEqual({ forwardBoostImpulse: 4.5, playChord: false });

    const aquariumPickup = getVehicleSpec('aquarium_pickup');
    expect(getVehicleTraitModifiers(aquariumPickup).impactDampingMult).toBe(0.72);

    const pizzaTrike = getVehicleSpec('pizza_trike');
    expect(getVehicleTraitModifiers(pizzaTrike).windResistMult).toBe(0.55);

    const skyscraperVan = getVehicleSpec('skyscraper_van');
    expect(getVehicleTraitModifiers(skyscraperVan).coinRewardMult).toBe(1.35);
    expect(applyCoinTraitMultiplier(100, skyscraperVan)).toBe(135);

    const bouncyBus = getVehicleSpec('bouncy_bus');
    expect(getVehicleTraitModifiers(bouncyBus).springBounceMult).toBe(1.25);
    expect(getVehicleTraitModifiers(bouncyBus).impactDampingMult).toBe(0.75);

    const pianoFlatbed = getVehicleSpec('piano_flatbed');
    expect(getVehicleTraitModifiers(pianoFlatbed).playPianoChords).toBe(true);
    expect(onCargoLostTraitEffect(pianoFlatbed)).toEqual({ forwardBoostImpulse: 0, playChord: true });

    const crownLimo = getVehicleSpec('crown_limo');
    expect(getVehicleTraitModifiers(crownLimo).emitGoldTrail).toBe(true);
  });
});

describe('Procedural 3D VehicleModels', () => {
  it('builds all 8 vehicles with matching cargoSlots, wheels, paintOverride, and clean dispose()', () => {
    for (const spec of VEHICLE_CATALOG) {
      const rig = createVehicleModel(spec.id);
      expect(rig.cargoPieces).toHaveLength(spec.cargoSlots);
      expect(rig.wheels.length).toBeGreaterThanOrEqual(2);
      expect(rig.root.children).toContain(rig.cargoGroup);
      expect(() => rig.dispose()).not.toThrow();

      const customRig = createVehicleModel(spec.id, 0x10b981);
      expect(customRig.cargoPieces).toHaveLength(spec.cargoSlots);
      expect(() => customRig.dispose()).not.toThrow();
    }
  });
});
