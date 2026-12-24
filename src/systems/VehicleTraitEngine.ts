import type { VehicleSpec, VehicleTraitId } from '../data/vehicleCatalog';

export interface VehicleRuntimeModifiers {
  airPitchMult: number;
  windResistMult: number;
  impactDampingMult: number;
  springBounceMult: number;
  coinRewardMult: number;
  playPianoChords: boolean;
  emitGoldTrail: boolean;
}

const DEFAULT_MODIFIERS: VehicleRuntimeModifiers = {
  airPitchMult: 1,
  windResistMult: 1,
  impactDampingMult: 1,
  springBounceMult: 1,
  coinRewardMult: 1,
  playPianoChords: false,
  emitGoldTrail: false,
};

const TRAIT_OVERRIDES: Partial<Record<VehicleTraitId, Partial<VehicleRuntimeModifiers>>> = {
  agile_air_pitch: { airPitchMult: 1.15 },
  slosh_impact_damping: { impactDampingMult: 0.72 },
  wind_gyro_resist: { windResistMult: 0.55 },
  coin_bonus_35pct: { coinRewardMult: 1.35 },
  soft_landing_bounce: { impactDampingMult: 0.75, springBounceMult: 1.25 },
  musical_impact_chords: { playPianoChords: true },
  endgame_gold_trail: { emitGoldTrail: true },
};

/**
 * Computes runtime physics, cargo, audio, and economy modifiers for a vehicle's trait.
 */
export function getVehicleTraitModifiers(spec: VehicleSpec): VehicleRuntimeModifiers {
  const override = TRAIT_OVERRIDES[spec.trait];
  if (!override) return { ...DEFAULT_MODIFIERS };
  return { ...DEFAULT_MODIFIERS, ...override };
}

/**
 * Returns one-shot effects triggered when a vehicle loses a cargo piece mid-run.
 */
export function onCargoLostTraitEffect(spec: VehicleSpec): {
  forwardBoostImpulse: number;
  playChord: boolean;
} {
  if (spec.trait === 'crate_boost_on_loss') {
    return { forwardBoostImpulse: 4.5, playChord: false };
  }
  if (spec.trait === 'musical_impact_chords') {
    return { forwardBoostImpulse: 0, playChord: true };
  }
  return { forwardBoostImpulse: 0, playChord: false };
}

/**
 * Applies the vehicle's coin reward multiplier to a stage's base coin payout.
 */
export function applyCoinTraitMultiplier(baseCoins: number, spec: VehicleSpec): number {
  const safeCoins = Number.isFinite(baseCoins) ? Math.max(0, baseCoins) : 0;
  const mult = getVehicleTraitModifiers(spec).coinRewardMult;
  return Math.round(safeCoins * mult);
}
