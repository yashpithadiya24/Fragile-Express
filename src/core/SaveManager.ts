import { getVehicleSpec } from '../data/gameConfig';
import { WORLD1_STAGES } from '../data/world1Stages';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface StageSaveRecord {
  stars: number;
  bestTime: number;
}

export interface SaveData {
  highestUnlockedStage: number;
  coins: number;
  stages: Record<string, StageSaveRecord>;
  unlockedVehicles: string[];
  ghosts?: Record<string, string>;
}

export interface StageWinOutcome {
  coinsEarned: number;
  unlockedVehicleName?: string;
}

const STORAGE_KEY = 'fragile_express_save_v1';
const MAX_WORLD1_STAGE = WORLD1_STAGES.length;

function createDefaultSave(): SaveData {
  return {
    highestUnlockedStage: 1,
    coins: 0,
    stages: {},
    unlockedVehicles: ['tea_moped'],
  };
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeSave(raw: unknown): SaveData {
  const base = createDefaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<SaveData>;

  if (typeof obj.highestUnlockedStage === 'number' && Number.isFinite(obj.highestUnlockedStage)) {
    base.highestUnlockedStage = Math.max(1, Math.min(MAX_WORLD1_STAGE, Math.floor(obj.highestUnlockedStage)));
  }
  if (typeof obj.coins === 'number' && Number.isFinite(obj.coins) && obj.coins >= 0) {
    base.coins = Math.floor(obj.coins);
  }
  if (Array.isArray(obj.unlockedVehicles)) {
    const valid = obj.unlockedVehicles.filter((id): id is string => typeof id === 'string' && id.length > 0);
    if (!valid.includes('tea_moped')) valid.unshift('tea_moped');
    base.unlockedVehicles = [...new Set(valid)];
  }
  if (obj.stages && typeof obj.stages === 'object') {
    for (const [id, rec] of Object.entries(obj.stages)) {
      if (!rec || typeof rec !== 'object') continue;
      const r = rec as Partial<StageSaveRecord>;
      if (
        typeof r.stars === 'number' && Number.isFinite(r.stars) &&
        typeof r.bestTime === 'number' && Number.isFinite(r.bestTime)
      ) {
        base.stages[id] = {
          stars: Math.max(0, Math.min(3, Math.floor(r.stars))),
          bestTime: Math.max(0, r.bestTime),
        };
      }
    }
  }
  if (obj.ghosts && typeof obj.ghosts === 'object') {
    const ghosts: Record<string, string> = {};
    for (const [id, val] of Object.entries(obj.ghosts)) {
      if (typeof val === 'string' && val.length > 0) ghosts[id] = val;
    }
    if (Object.keys(ghosts).length > 0) base.ghosts = ghosts;
  }
  return base;
}

/**
 * Safe persistence manager for stage unlocks, best stars/times, coins, and vehicle unlocks.
 */
export class SaveManager {
  private readonly storage: StorageLike | null;
  private data: SaveData;

  constructor(storage?: StorageLike | null) {
    this.storage = storage === undefined ? getDefaultStorage() : storage;
    this.data = this.load();
  }

  getData(): SaveData {
    const stagesCopy: Record<string, StageSaveRecord> = {};
    for (const [id, rec] of Object.entries(this.data.stages)) {
      stagesCopy[id] = { ...rec };
    }
    const copy: SaveData = {
      highestUnlockedStage: this.data.highestUnlockedStage,
      coins: this.data.coins,
      stages: stagesCopy,
      unlockedVehicles: [...this.data.unlockedVehicles],
    };
    if (this.data.ghosts && Object.keys(this.data.ghosts).length > 0) {
      copy.ghosts = { ...this.data.ghosts };
    }
    return copy;
  }

  saveGhost(stageId: string, encodedGhost: string): boolean {
    if (!stageId || !encodedGhost) return false;
    const prevGhosts = this.data.ghosts ? { ...this.data.ghosts } : undefined;
    this.data.ghosts = { ...(this.data.ghosts ?? {}), [stageId]: encodedGhost };
    if (!this.persist()) {
      this.data.ghosts = prevGhosts;
      return false;
    }
    return true;
  }

  getGhost(stageId: string): string | null {
    return this.data.ghosts?.[stageId] ?? null;
  }

  getTotalStars(): number {
    let total = 0;
    for (const rec of Object.values(this.data.stages)) {
      total += rec.stars;
    }
    return total;
  }

  spendCoins(amount: number): boolean {
    if (!Number.isFinite(amount) || amount < 0) return false;
    const cost = Math.floor(amount);
    if (cost === 0) return true;
    if (this.data.coins < cost) return false;
    this.data.coins -= cost;
    this.persist();
    return true;
  }

  getHighestCompletedStageNumber(): number {
    let maxCompleted = Math.max(0, this.data.highestUnlockedStage - 1);
    for (const [id, rec] of Object.entries(this.data.stages)) {
      if (rec.stars <= 0) continue;
      const match = /^w(\d+)-s(\d+)$/.exec(id);
      if (match) {
        const num = (Number(match[1]) - 1) * 10 + Number(match[2]);
        if (num > maxCompleted) maxCompleted = num;
      }
    }
    return maxCompleted;
  }

  recordStageWin(
    stageId: string,
    stageIndex: number,
    stars: number,
    timeSeconds: number,
    cargoRemaining: number,
  ): StageWinOutcome {
    const safeCargo = Math.max(0, Math.floor(cargoRemaining));
    const safeStars = Math.max(0, Math.min(3, Math.floor(stars)));
    const safeTime = Math.max(0, Number.isFinite(timeSeconds) ? timeSeconds : 0);
    const coinsEarned = 50 + 25 * safeCargo + (safeStars === 3 ? 50 : 0);

    const prev = this.data.stages[stageId];
    this.data.stages[stageId] = {
      stars: prev ? Math.max(prev.stars, safeStars) : safeStars,
      bestTime: prev ? Math.min(prev.bestTime, safeTime) : safeTime,
    };

    this.data.coins += coinsEarned;
    this.data.highestUnlockedStage = Math.min(
      MAX_WORLD1_STAGE,
      Math.max(this.data.highestUnlockedStage, Math.floor(stageIndex) + 1),
    );

    let unlockedVehicleName: string | undefined;
    if (stageIndex >= 5 && !this.data.unlockedVehicles.includes('fireworks_van')) {
      this.data.unlockedVehicles.push('fireworks_van');
      unlockedVehicleName = getVehicleSpec('fireworks_van')?.name ?? 'Fireworks Van';
    }

    this.persist();
    return { coinsEarned, unlockedVehicleName };
  }

  resetAll(): void {
    this.data = createDefaultSave();
    try {
      this.storage?.removeItem?.(STORAGE_KEY);
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore blocked storage in Safari private/iframe contexts.
    }
  }

  private load(): SaveData {
    try {
      const raw = this.storage?.getItem(STORAGE_KEY);
      if (!raw) return createDefaultSave();
      return sanitizeSave(JSON.parse(raw));
    } catch {
      return createDefaultSave();
    }
  }

  private persist(): boolean {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.data));
      return true;
    } catch {
      return false;
    }
  }
}
