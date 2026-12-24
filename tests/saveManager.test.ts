import { describe, expect, it } from 'vitest';
import { SaveManager, type StorageLike } from '../src/core/SaveManager';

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

describe('SaveManager', () => {
  it('computes exact coin payouts for 3-star, 2-star, and 1-star wins', () => {
    const storage = createMemoryStorage();
    const save = new SaveManager(storage);

    // 3-star with 3 cargo: 50 + 25*3 + 50 = 175
    expect(save.recordStageWin('w1-s1', 1, 3, 10.5, 3)).toEqual({
      coinsEarned: 175,
      unlockedVehicleName: undefined,
    });
    // 2-star with 3 cargo: 50 + 25*3 + 0 = 125
    expect(save.recordStageWin('w1-s2', 2, 2, 14.0, 3)).toEqual({
      coinsEarned: 125,
      unlockedVehicleName: undefined,
    });
    // 1-star with 1 cargo: 50 + 25*1 + 0 = 75
    expect(save.recordStageWin('w1-s3', 3, 1, 16.0, 1)).toEqual({
      coinsEarned: 75,
      unlockedVehicleName: undefined,
    });

    expect(save.getData().coins).toBe(375);
    expect(save.getTotalStars()).toBe(6);
  });

  it('retains best stars/time, unlocks stageIndex + 1 clamped at 10, and unlocks fireworks_van at stage 5', () => {
    const storage = createMemoryStorage();
    const save = new SaveManager(storage);

    save.recordStageWin('w1-s1', 1, 3, 11.2, 3);
    save.recordStageWin('w1-s1', 1, 1, 9.8, 1);
    save.recordStageWin('w1-s1', 1, 2, 13.4, 3);

    const s1 = save.getData().stages['w1-s1'];
    expect(s1).toEqual({ stars: 3, bestTime: 9.8 });
    expect(save.getData().highestUnlockedStage).toBe(2);

    // Clearing stage 5 unlocks Fireworks Van and stage 6
    const stage5Win = save.recordStageWin('w1-s5', 5, 2, 15.0, 3);
    expect(stage5Win).toEqual({
      coinsEarned: 125,
      unlockedVehicleName: 'Fireworks Van',
    });
    expect(save.getData().highestUnlockedStage).toBe(6);
    expect(save.getData().unlockedVehicles).toEqual(['tea_moped', 'fireworks_van']);

    // Clearing stage 5 again does not duplicate fireworks_van or re-announce unlock
    expect(save.recordStageWin('w1-s5', 5, 3, 14.0, 3).unlockedVehicleName).toBeUndefined();
    expect(save.getData().unlockedVehicles).toEqual(['tea_moped', 'fireworks_van']);

    // Clamped at stage 10 for World 1
    save.recordStageWin('w1-s10', 10, 3, 19.0, 3);
    expect(save.getData().highestUnlockedStage).toBe(10);

    // Reloads cleanly from storage
    const reloaded = new SaveManager(storage);
    expect(reloaded.getData().highestUnlockedStage).toBe(10);
    expect(reloaded.getData().unlockedVehicles).toEqual(['tea_moped', 'fireworks_van']);

    reloaded.resetAll();
    expect(reloaded.getData()).toEqual({
      highestUnlockedStage: 1,
      coins: 0,
      stages: {},
      unlockedVehicles: ['tea_moped'],
    });
  });

  it('falls back safely when localStorage throws SecurityError', () => {
    const throwingStorage: StorageLike = {
      getItem: () => {
        throw new DOMException('Blocked', 'SecurityError');
      },
      setItem: () => {
        throw new DOMException('Blocked', 'SecurityError');
      },
      removeItem: () => {
        throw new DOMException('Blocked', 'SecurityError');
      },
    };

    const save = new SaveManager(throwingStorage);
    expect(save.getData().highestUnlockedStage).toBe(1);
    expect(save.recordStageWin('w1-s1', 1, 3, 10.0, 3).coinsEarned).toBe(175);
    expect(save.getData().coins).toBe(175);
    expect(() => save.resetAll()).not.toThrow();
    expect(save.getData().coins).toBe(0);
  });
});
