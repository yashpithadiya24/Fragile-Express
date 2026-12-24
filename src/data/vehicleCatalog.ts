import rawConfig from './vehicles_and_traps.json';

export type VehicleId =
  | 'tea_moped'
  | 'fireworks_van'
  | 'aquarium_pickup'
  | 'pizza_trike'
  | 'skyscraper_van'
  | 'bouncy_bus'
  | 'piano_flatbed'
  | 'crown_limo';

export type VehicleTraitId =
  | 'agile_air_pitch'
  | 'crate_boost_on_loss'
  | 'slosh_impact_damping'
  | 'wind_gyro_resist'
  | 'coin_bonus_35pct'
  | 'soft_landing_bounce'
  | 'musical_impact_chords'
  | 'endgame_gold_trail';

export interface VehicleSpec {
  id: VehicleId;
  name: string;
  unlockStage: number;
  coinCost: number;
  wheelbase: number;
  maxSpeed: number;
  accel: number;
  pitchTorque: number;
  cargoSlots: number;
  cargoTiltLimitRad: number;
  trait: VehicleTraitId;
  primaryColor: number;
  accentColor: number;
  cargoLabel: string;
  traitDescription: string;
  speedRating: number;
  stabilityRating: number;
}

interface VehicleUiMeta {
  primaryColor: number;
  accentColor: number;
  cargoLabel: string;
  traitDescription: string;
  speedRating: number;
  stabilityRating: number;
}

const VEHICLE_UI_META: Record<VehicleId, VehicleUiMeta> = {
  tea_moped: {
    primaryColor: 0xfacc15,
    accentColor: 0x38bdf8,
    cargoLabel: 'Porcelain Teacups + Cake',
    traitDescription: 'Snappy air-pitch control; agile wheelbase',
    speedRating: 7,
    stabilityRating: 6,
  },
  fireworks_van: {
    primaryColor: 0xef4444,
    accentColor: 0xfacc15,
    cargoLabel: 'Sparking Boom Crates',
    traitDescription: 'Exploding lost crate gives a forward boost!',
    speedRating: 9,
    stabilityRating: 5,
  },
  aquarium_pickup: {
    primaryColor: 0x06b6d4,
    accentColor: 0xf97316,
    cargoLabel: 'Glass Tank + Goldfish',
    traitDescription: 'Heavy sloshing water dampens sudden jolts',
    speedRating: 6,
    stabilityRating: 9,
  },
  pizza_trike: {
    primaryColor: 0xf97316,
    accentColor: 0xf8fafc,
    cargoLabel: '12-Box Pizza Tower',
    traitDescription: 'Self-righting gyro resists mild wind gusts',
    speedRating: 8,
    stabilityRating: 7,
  },
  skyscraper_van: {
    primaryColor: 0x3b82f6,
    accentColor: 0xfde047,
    cargoLabel: 'Mini 5-Story Building',
    traitDescription: 'Extreme height; huge coin multiplier (+35%)',
    speedRating: 6,
    stabilityRating: 5,
  },
  bouncy_bus: {
    primaryColor: 0x8b5cf6,
    accentColor: 0xec4899,
    cargoLabel: 'Inflatable Castle',
    traitDescription: 'Absorbs hard landings; extra bouncy on springs',
    speedRating: 7,
    stabilityRating: 8,
  },
  piano_flatbed: {
    primaryColor: 0x1e293b,
    accentColor: 0xf8fafc,
    cargoLabel: 'Glossy Grand Piano',
    traitDescription: 'Plays dramatic piano chords on bumps & hits',
    speedRating: 8,
    stabilityRating: 6,
  },
  crown_limo: {
    primaryColor: 0xf59e0b,
    accentColor: 0xfef08a,
    cargoLabel: 'Giant Crystal Crown',
    traitDescription: 'Prestige endgame vehicle with gold trail',
    speedRating: 10,
    stabilityRating: 8,
  },
};

/**
 * Full 8-vehicle catalog backed by schemas/vehicles_and_traps.json.
 */
export const VEHICLE_CATALOG: readonly VehicleSpec[] = rawConfig.vehicles.map((raw) => {
  const id = raw.id as VehicleId;
  const meta = VEHICLE_UI_META[id];
  return {
    id,
    name: raw.name,
    unlockStage: raw.unlock_stage,
    coinCost: raw.coin_cost,
    wheelbase: raw.wheelbase,
    maxSpeed: raw.max_speed,
    accel: raw.accel,
    pitchTorque: raw.pitch_torque,
    cargoSlots: raw.cargo_slots,
    cargoTiltLimitRad: raw.cargo_tilt_limit_rad,
    trait: raw.trait as VehicleTraitId,
    ...meta,
  };
});

const catalogById = new Map<string, VehicleSpec>(VEHICLE_CATALOG.map((v) => [v.id, v]));

export const MAX_STABILIZER_TIER = 3;
export const STABILIZER_UPGRADE_COSTS = [200, 450, 900] as const;

export const GARAGE_PAINT_SWATCHES: readonly { id: string; name: string; hex: number }[] = [
  { id: 'hero_yellow', name: 'Hero Yellow', hex: 0xfacc15 },
  { id: 'hero_red', name: 'Hero Red', hex: 0xef4444 },
  { id: 'hero_cyan', name: 'Hero Cyan', hex: 0x06b6d4 },
  { id: 'mint', name: 'Mint', hex: 0x10b981 },
  { id: 'royal_purple', name: 'Royal Purple', hex: 0x8b5cf6 },
  { id: 'obsidian', name: 'Obsidian', hex: 0x1e293b },
];

/**
 * Returns the VehicleSpec for id, falling back to tea_moped if unknown.
 */
export function getVehicleSpec(id: string): VehicleSpec {
  return catalogById.get(id) ?? VEHICLE_CATALOG[0];
}

/**
 * Returns effective cargo tilt limit (rad) after applying clamped stabilizer tiers [0..3].
 */
export function getEffectiveTiltLimit(spec: VehicleSpec, stabilizerTier: number): number {
  const tier = Number.isFinite(stabilizerTier)
    ? Math.max(0, Math.min(MAX_STABILIZER_TIER, Math.floor(stabilizerTier)))
    : 0;
  return spec.cargoTiltLimitRad + tier * 0.045;
}

/**
 * Returns the coin cost for the next stabilizer tier, or null if already maxed.
 */
export function getStabilizerUpgradeCost(currentTier: number): number | null {
  const tier = Number.isFinite(currentTier) ? Math.max(0, Math.floor(currentTier)) : 0;
  if (tier >= MAX_STABILIZER_TIER) return null;
  return STABILIZER_UPGRADE_COSTS[tier];
}
