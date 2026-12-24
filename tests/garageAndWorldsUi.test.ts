import { describe, expect, it } from 'vitest';
import { SaveManager, type StorageLike } from '../src/core/SaveManager';
import { getVehicleSpec } from '../src/data/vehicleCatalog';
import { GarageStore } from '../src/systems/GarageStore';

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

function seedCoins(save: SaveManager, targetCoins: number): void {
  while (save.getData().coins < targetCoins) {
    save.recordStageWin('w1-s1', 1, 3, 10, 3); // +175 coins per win
  }
}

describe('GarageStore & SaveManager Economy', () => {
  it('defaults to tea_moped and blocks selecting locked vehicles', () => {
    const store = new GarageStore(createMemoryStorage());
    expect(store.getSelectedVehicleId()).toBe('tea_moped');
    expect(store.isUnlocked('tea_moped', 0)).toBe(true);
    expect(store.isUnlocked('fireworks_van', 1)).toBe(false);
    expect(store.selectVehicle('fireworks_van', 1)).toBe(false);
    expect(store.getSelectedVehicleId()).toBe('tea_moped');
  });

  it('enforces stage gates and coin deduction on unlockVehicle, including free crown_limo at stage 60', () => {
    const save = new SaveManager(createMemoryStorage());
    seedCoins(save, 525); // 3 wins = 525 coins
    const garage = new GarageStore(createMemoryStorage());

    // Blocked when highestCompletedStage < 5
    const tooEarly = garage.unlockVehicle('fireworks_van', 4, (c) => save.spendCoins(c));
    expect(tooEarly.ok).toBe(false);
    expect(save.getData().coins).toBe(525);

    // Succeeds when stage >= 5 and coins >= 450, deducting exactly 450 coins
    const unlocked = garage.unlockVehicle('fireworks_van', 5, (c) => save.spendCoins(c));
    expect(unlocked.ok).toBe(true);
    expect(save.getData().coins).toBe(75);
    expect(garage.selectVehicle('fireworks_van', 5)).toBe(true);
    expect(garage.getSelectedVehicleId()).toBe('fireworks_van');

    // Fails cleanly when coins are insufficient (aquarium_pickup costs 900)
    const noCoins = garage.unlockVehicle('aquarium_pickup', 12, (c) => save.spendCoins(c));
    expect(noCoins).toEqual({ ok: false, error: 'Not enough coins' });
    expect(save.getData().coins).toBe(75);

    // crown_limo unlocks automatically at stage 60 with 0 coin cost
    expect(garage.isUnlocked('crown_limo', 59)).toBe(false);
    expect(garage.isUnlocked('crown_limo', 60)).toBe(true);
    expect(garage.selectVehicle('crown_limo', 60)).toBe(true);
    expect(garage.getSelectedVehicleId()).toBe('crown_limo');
  });

  it('progresses 3-tier stabilizer upgrades 0 -> 1 -> 2 -> 3 -> reject 4 and increases tiltLimitRad', () => {
    const save = new SaveManager(createMemoryStorage());
    seedCoins(save, 2000);
    const garage = new GarageStore(createMemoryStorage());
    const baseTilt = getVehicleSpec('tea_moped').cargoTiltLimitRad;

    const u1 = garage.upgradeStabilizer('tea_moped', (c) => save.spendCoins(c));
    expect(u1).toEqual({ ok: true, newTier: 1 });
    const u2 = garage.upgradeStabilizer('tea_moped', (c) => save.spendCoins(c));
    expect(u2).toEqual({ ok: true, newTier: 2 });
    const u3 = garage.upgradeStabilizer('tea_moped', (c) => save.spendCoins(c));
    expect(u3).toEqual({ ok: true, newTier: 3 });

    const u4 = garage.upgradeStabilizer('tea_moped', (c) => save.spendCoins(c));
    expect(u4).toEqual({ ok: false, newTier: 3, error: 'Max tier reached' });

    // Total spent: 200 + 450 + 900 = 1550
    const cfg = garage.getEffectiveConfig('tea_moped');
    expect(cfg.stabilizerTier).toBe(3);
    expect(cfg.tiltLimitRad).toBeCloseTo(baseTilt + 0.135, 6);
  });

  it('persists paint swatches across instances and survives throwing storage', () => {
    const mem = createMemoryStorage();
    const g1 = new GarageStore(mem);
    g1.setPaint('tea_moped', 0xef4444);

    const g2 = new GarageStore(mem);
    expect(g2.getPaint('tea_moped')).toBe(0xef4444);

    const throwingStorage: StorageLike = {
      getItem: () => {
        throw new Error('Blocked');
      },
      setItem: () => {
        throw new Error('Blocked');
      },
    };
    const resilient = new GarageStore(throwingStorage);
    expect(() => resilient.setPaint('tea_moped', 0x10b981)).not.toThrow();
    expect(resilient.getPaint('tea_moped')).toBe(0x10b981);
  });

  it('SaveManager.spendCoins deducts accurately, refuses overspending, and persists', () => {
    const mem = createMemoryStorage();
    const save = new SaveManager(mem);
    save.recordStageWin('w1-s1', 1, 3, 10, 3); // 175 coins
    expect(save.getHighestCompletedStageNumber()).toBe(1);

    expect(save.spendCoins(75)).toBe(true);
    expect(save.getData().coins).toBe(100);
    expect(save.spendCoins(101)).toBe(false);
    expect(save.getData().coins).toBe(100);
    expect(save.spendCoins(-5)).toBe(false);

    const reloaded = new SaveManager(mem);
    expect(reloaded.getData().coins).toBe(100);
  });
});
