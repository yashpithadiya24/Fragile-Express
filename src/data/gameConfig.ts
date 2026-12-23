import rawConfig from './vehicles_and_traps.json';

export interface PhysicsConstants {
  readonly fixed_dt: number;
  readonly max_frame_dt: number;
  readonly gravity_y: number;
  readonly instant_restart_ms: number;
  readonly cargo_hitstop_ms: number;
  readonly cargo_invuln_s: number;
}

export interface VehicleSpec {
  readonly id: string;
  readonly name: string;
  readonly unlock_stage: number;
  readonly coin_cost: number;
  readonly wheelbase: number;
  readonly max_speed: number;
  readonly accel: number;
  readonly pitch_torque: number;
  readonly cargo_slots: number;
  readonly cargo_tilt_limit_rad: number;
  readonly trait: string;
}

export interface TrapSpec {
  readonly id: string;
  readonly world_intro: number;
  readonly tell: string;
  readonly drop_delay_s?: number;
  readonly launch_impulse?: number;
  readonly lift_force?: number;
  readonly torque_force?: number;
  readonly max_angle_rad?: number;
  readonly belt_speed?: number;
  readonly max_touches?: number;
  readonly period_s?: number;
  readonly friction_mult?: number;
  readonly tell_delay_s?: number;
  readonly cycle_s?: number;
}

export interface GameConfigData {
  readonly version: string;
  readonly physics_constants: PhysicsConstants;
  readonly vehicles: readonly VehicleSpec[];
  readonly traps: readonly TrapSpec[];
}

export const gameConfig: GameConfigData = rawConfig;
export const PHYSICS_CONSTANTS: PhysicsConstants = gameConfig.physics_constants;
export const VEHICLES: readonly VehicleSpec[] = gameConfig.vehicles;
export const TRAPS: readonly TrapSpec[] = gameConfig.traps;

const vehicleById = new Map<string, VehicleSpec>(
  VEHICLES.map((vehicle) => [vehicle.id, vehicle]),
);

const trapById = new Map<string, TrapSpec>(
  TRAPS.map((trap) => [trap.id, trap]),
);

/**
 * Look up a vehicle specification by its unique identifier.
 */
export function getVehicleSpec(id: string): VehicleSpec | undefined {
  return vehicleById.get(id);
}

/**
 * Look up a trap specification by its unique identifier.
 */
export function getTrapSpec(id: string): TrapSpec | undefined {
  return trapById.get(id);
}
