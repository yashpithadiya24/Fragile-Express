import type { StorageLike } from '../core/SaveManager';
import {
  getEffectiveTiltLimit,
  getStabilizerUpgradeCost,
  getVehicleSpec,
  MAX_STABILIZER_TIER,
  VEHICLE_CATALOG,
  type VehicleId,
  type VehicleSpec,
} from '../data/vehicleCatalog';

export type VehicleAccessState = 'owned' | 'purchasable' | 'stage_locked';

export interface GarageState {
  selectedVehicleId: VehicleId;
  unlockedIds: VehicleId[];
  stabilizerTiers: Partial<Record<VehicleId, number>>;
  paints: Partial<Record<VehicleId, number>>;
}

const GARAGE_STORAGE_KEY = 'fragile_express_garage_v1';
const VALID_IDS = new Set<string>(VEHICLE_CATALOG.map((v) => v.id));

function createDefaultState(): GarageState {
  return {
    selectedVehicleId: 'tea_moped',
    unlockedIds: ['tea_moped'],
    stabilizerTiers: {},
    paints: {},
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

function sanitizeState(raw: unknown): GarageState {
  const base = createDefaultState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<GarageState>;

  if (Array.isArray(obj.unlockedIds)) {
    const valid = obj.unlockedIds.filter((id): id is VehicleId => typeof id === 'string' && VALID_IDS.has(id));
    if (!valid.includes('tea_moped')) valid.unshift('tea_moped');
    base.unlockedIds = [...new Set(valid)];
  }
  if (typeof obj.selectedVehicleId === 'string' && base.unlockedIds.includes(obj.selectedVehicleId as VehicleId)) {
    base.selectedVehicleId = obj.selectedVehicleId as VehicleId;
  }
  if (obj.stabilizerTiers && typeof obj.stabilizerTiers === 'object') {
    for (const [id, tier] of Object.entries(obj.stabilizerTiers)) {
      if (VALID_IDS.has(id) && typeof tier === 'number' && Number.isFinite(tier)) {
        base.stabilizerTiers[id as VehicleId] = Math.max(0, Math.min(MAX_STABILIZER_TIER, Math.floor(tier)));
      }
    }
  }
  if (obj.paints && typeof obj.paints === 'object') {
    for (const [id, hex] of Object.entries(obj.paints)) {
      if (VALID_IDS.has(id) && typeof hex === 'number' && Number.isInteger(hex) && hex >= 0 && hex <= 0xffffff) {
        base.paints[id as VehicleId] = hex;
      }
    }
  }
  return base;
}

/**
 * Persistent store for vehicle unlocks, active selection, 3-tier stabilizer upgrades, and paint overrides.
 */
export class GarageStore {
  private readonly storage: StorageLike | null;
  private state: GarageState;

  constructor(storage?: StorageLike | null) {
    this.storage = storage === undefined ? getDefaultStorage() : storage;
    this.state = this.load();
  }

  getSelectedVehicleId(): VehicleId {
    return this.state.selectedVehicleId;
  }

  isUnlocked(id: VehicleId, highestCompletedStage: number): boolean {
    if (id === 'tea_moped' || this.state.unlockedIds.includes(id)) return true;
    const spec = getVehicleSpec(id);
    return spec.coinCost === 0 && highestCompletedStage >= spec.unlockStage;
  }

  isStageUnlocked(id: VehicleId, highestCompletedStage: number): boolean {
    return id === 'tea_moped' || highestCompletedStage >= getVehicleSpec(id).unlockStage;
  }

  getAccessState(id: VehicleId, highestCompletedStage: number): VehicleAccessState {
    if (this.isUnlocked(id, highestCompletedStage)) return 'owned';
    return this.isStageUnlocked(id, highestCompletedStage) ? 'purchasable' : 'stage_locked';
  }

  syncStageUnlocks(highestCompletedStage: number): boolean {
    let changed = false;
    for (const spec of VEHICLE_CATALOG) {
      if (spec.coinCost === 0 && highestCompletedStage >= spec.unlockStage && !this.state.unlockedIds.includes(spec.id)) {
        this.state.unlockedIds.push(spec.id);
        changed = true;
      }
    }
    if (changed) this.persist();
    return changed;
  }

  selectVehicle(id: VehicleId, highestCompletedStage: number): boolean {
    if (!this.isUnlocked(id, highestCompletedStage)) return false;
    if (!this.state.unlockedIds.includes(id)) this.state.unlockedIds.push(id);
    this.state.selectedVehicleId = id;
    this.persist();
    return true;
  }

  unlockVehicle(
    id: VehicleId,
    highestCompletedStage: number,
    spendCoins: (cost: number) => boolean,
  ): { ok: boolean; error?: string } {
    const spec = getVehicleSpec(id);
    if (this.isUnlocked(id, highestCompletedStage)) {
      if (!this.state.unlockedIds.includes(id)) {
        this.state.unlockedIds.push(id);
        this.persist();
      }
      return { ok: true };
    }

    if (spec.unlockStage > 1 && highestCompletedStage < spec.unlockStage) {
      return { ok: false, error: `Requires Stage ${spec.unlockStage}` };
    }
    if (spec.coinCost > 0 && !spendCoins(spec.coinCost)) {
      return { ok: false, error: 'Not enough coins' };
    }

    this.state.unlockedIds.push(id);
    this.persist();
    return { ok: true };
  }

  getStabilizerTier(id: VehicleId): number {
    return this.state.stabilizerTiers[id] ?? 0;
  }

  upgradeStabilizer(
    id: VehicleId,
    spendCoins: (cost: number) => boolean,
  ): { ok: boolean; newTier: number; error?: string } {
    const currentTier = this.getStabilizerTier(id);
    const cost = getStabilizerUpgradeCost(currentTier);
    if (cost === null) {
      return { ok: false, newTier: currentTier, error: 'Max tier reached' };
    }
    if (!spendCoins(cost)) {
      return { ok: false, newTier: currentTier, error: 'Not enough coins' };
    }

    const newTier = currentTier + 1;
    this.state.stabilizerTiers[id] = newTier;
    this.persist();
    return { ok: true, newTier };
  }

  getPaint(id: VehicleId): number | undefined {
    return this.state.paints[id];
  }

  setPaint(id: VehicleId, hex?: number): void {
    if (hex === undefined) {
      delete this.state.paints[id];
    } else {
      this.state.paints[id] = hex;
    }
    this.persist();
  }

  getEffectiveConfig(id: VehicleId): {
    spec: VehicleSpec;
    stabilizerTier: number;
    tiltLimitRad: number;
    paint?: number;
  } {
    const spec = getVehicleSpec(id);
    const stabilizerTier = this.getStabilizerTier(id);
    return {
      spec,
      stabilizerTier,
      tiltLimitRad: getEffectiveTiltLimit(spec, stabilizerTier),
      paint: this.getPaint(id),
    };
  }

  private load(): GarageState {
    try {
      const raw = this.storage?.getItem(GARAGE_STORAGE_KEY);
      if (!raw) return createDefaultState();
      return sanitizeState(JSON.parse(raw));
    } catch {
      return createDefaultState();
    }
  }

  private persist(): void {
    try {
      this.storage?.setItem(GARAGE_STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore blocked storage in restricted browser contexts.
    }
  }
}
