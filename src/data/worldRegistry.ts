import type { TrackBiome } from '../systems/TrackCodec';
import { WORLD1_STAGES, type StageDefinition } from './world1Stages';

export interface WorldMeta {
  worldNumber: number;
  name: string;
  biome: TrackBiome;
  stageCount: number;
  unlockVehicleId: string;
  unlockStage: number;
}

/**
 * Metadata catalog for all 6 Fragile Express worlds (Stages 1-60).
 */
export const WORLD_CATALOG: readonly WorldMeta[] = [
  {
    worldNumber: 1,
    name: 'Sunlit Canyon',
    biome: 'canyon',
    stageCount: 10,
    unlockVehicleId: 'fireworks_van',
    unlockStage: 5,
  },
  {
    worldNumber: 2,
    name: 'Rooftop Highway',
    biome: 'rooftop',
    stageCount: 10,
    unlockVehicleId: 'aquarium_pickup',
    unlockStage: 12,
  },
  {
    worldNumber: 3,
    name: 'Gusty Harbor',
    biome: 'harbor',
    stageCount: 10,
    unlockVehicleId: 'skyscraper_van',
    unlockStage: 25,
  },
  {
    worldNumber: 4,
    name: 'Neon Construction Site',
    biome: 'construction',
    stageCount: 10,
    unlockVehicleId: 'bouncy_bus',
    unlockStage: 34,
  },
  {
    worldNumber: 5,
    name: 'Glacier Ridge',
    biome: 'glacier',
    stageCount: 10,
    unlockVehicleId: 'piano_flatbed',
    unlockStage: 45,
  },
  {
    worldNumber: 6,
    name: 'Volcano Express',
    biome: 'volcano',
    stageCount: 10,
    unlockVehicleId: 'crown_limo',
    unlockStage: 60,
  },
];

const stageCache = new Map<number, StageDefinition[]>();

/**
 * Returns metadata for a 1-based world number (1..6), or null if invalid.
 */
export function getWorldMeta(worldNumber: number): WorldMeta | null {
  if (!Number.isInteger(worldNumber)) return null;
  return WORLD_CATALOG.find((entry) => entry.worldNumber === worldNumber) ?? null;
}

/**
 * Lazy-loads stages for Worlds 2-6 via dynamic import() to protect the initial boot budget.
 * World 1 is always statically available; loaded worlds are cached in memory.
 */
export async function loadWorldStages(worldNumber: number): Promise<StageDefinition[]> {
  if (!Number.isInteger(worldNumber) || worldNumber < 1 || worldNumber > 6) {
    return [];
  }

  const cached = stageCache.get(worldNumber);
  if (cached) return cached;

  let loaded: readonly StageDefinition[] = [];
  if (worldNumber === 1) {
    loaded = WORLD1_STAGES;
  } else if (worldNumber === 2) {
    const mod = await import('./worlds/world2Rooftop');
    loaded = mod.WORLD2_STAGES;
  } else if (worldNumber === 3) {
    const mod = await import('./worlds/world3Harbor');
    loaded = mod.WORLD3_STAGES;
  } else if (worldNumber === 4) {
    const mod = await import('./worlds/world4Construction');
    loaded = mod.WORLD4_STAGES;
  } else if (worldNumber === 5) {
    const mod = await import('./worlds/world5Glacier');
    loaded = mod.WORLD5_STAGES;
  } else {
    const mod = await import('./worlds/world6Volcano');
    loaded = mod.WORLD6_STAGES;
  }

  const stages = [...loaded];
  stageCache.set(worldNumber, stages);
  return stages;
}

/**
 * Lazy-loads and concatenates all 60 stages across Worlds 1-6 in order.
 */
export async function loadAllWorlds(): Promise<StageDefinition[]> {
  const worlds = await Promise.all([1, 2, 3, 4, 5, 6].map((n) => loadWorldStages(n)));
  return worlds.flat();
}
