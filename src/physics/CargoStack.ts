import type { EventBus, Vec3 } from '../core/EventBus';
import { PHYSICS_CONSTANTS, type VehicleSpec } from '../data/gameConfig';
import {
  CARGO_OVERLOAD_GRACE_S,
  computeLandingShockFactor,
  MAX_CARGO_ACCEL_TORQUE_CLAMP,
} from './DrivingFeelConfig';

export interface CargoStepInput {
  accelX: number;
  chassisSlope: number;
  landingImpact: number;
  windTorque?: number;
  worldPos: Vec3;
}

const INERTIA_GAIN = 0.65 * 0.78;
const GRAVITY_GAIN = 22.0;
const SPRING_STIFFNESS = 28.0;
const SPRING_DAMPING = 4.2;
const WHIP_STIFFNESS = 14.0;
const WHIP_DAMPING = 1.6;
const IMPACT_THRESHOLD = 11.5;
const LANDING_SHOCK_GAIN = 0.75;
const MAX_ANGLE_RAD = 1.35;
const VISUAL_LEAN_MULT = 1.12;
const CLOSE_CALL_PEAK = 0.78;
const CLOSE_CALL_RECOVER = 0.38;
const CLOSE_CALL_COOLDOWN_S = 3.0;
const LANDING_EVENT_MIN = 2.5;

/**
 * Pure articulated spring-damper solver for the fragile cargo stack.
 */
export class CargoStack {
  private readonly bus: EventBus;
  private readonly spec: VehicleSpec;
  private readonly total: number;
  private readonly angles: number[];
  private readonly visualAngles: number[];
  private readonly angVels: number[];

  private remaining: number;
  private invulnTimer = 0;
  private overloadTimer = 0;
  private peakDangerRatio = 0;
  private closeCallCooldown = 0;

  constructor(bus: EventBus, spec: VehicleSpec) {
    this.bus = bus;
    this.spec = spec;
    this.total = Math.max(1, spec.cargo_slots);
    this.remaining = this.total;
    this.angles = new Array<number>(this.total).fill(0);
    this.visualAngles = new Array<number>(this.total).fill(0);
    this.angVels = new Array<number>(this.total).fill(0);
  }

  getRemaining(): number {
    return this.remaining;
  }

  getTotal(): number {
    return this.total;
  }

  getAngles(): readonly number[] {
    return this.visualAngles;
  }

  getDangerRatio(): number {
    if (this.remaining <= 0) return 1;
    const topAngle = this.angles[this.remaining - 1] ?? 0;
    const limit = Math.max(0.001, this.spec.cargo_tilt_limit_rad);
    return Math.max(0, Math.min(1, Math.abs(topAngle) / limit));
  }

  isInvulnerable(): boolean {
    return this.invulnTimer > 0;
  }

  reset(): void {
    this.remaining = this.total;
    this.invulnTimer = 0;
    this.overloadTimer = 0;
    this.peakDangerRatio = 0;
    this.closeCallCooldown = 0;
    this.angles.fill(0);
    this.visualAngles.fill(0);
    this.angVels.fill(0);
  }

  step(dt: number, input: CargoStepInput): void {
    if (!Number.isFinite(dt) || dt <= 0) {
      return;
    }

    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    }
    if (this.closeCallCooldown > 0) {
      this.closeCallCooldown = Math.max(0, this.closeCallCooldown - dt);
    }

    if (this.remaining <= 0) {
      return;
    }

    if (input.landingImpact > LANDING_EVENT_MIN) {
      this.bus.emit('VEHICLE_LANDED', {
        intensity: input.landingImpact,
        worldPos: { ...input.worldPos },
      });
    }

    const windTorque = input.windTorque ?? 0;
    const shockFactor = computeLandingShockFactor(input.chassisSlope);
    const activeCount = this.remaining;

    for (let i = 0; i < activeCount; i += 1) {
      const angle = this.angles[i];
      const angVel = this.angVels[i];
      const heightScale = 1 + i * 0.14;

      const impulseShock =
        input.landingImpact > 0
          ? input.landingImpact * LANDING_SHOCK_GAIN * shockFactor * (i % 2 === 0 ? 1 : -0.8)
          : 0;
      const rawAccelTorque = -input.accelX * INERTIA_GAIN * heightScale;
      const accelTorque = Math.max(
        -MAX_CARGO_ACCEL_TORQUE_CLAMP,
        Math.min(MAX_CARGO_ACCEL_TORQUE_CLAMP, rawAccelTorque),
      );

      const externalTorque =
        accelTorque +
        input.chassisSlope * GRAVITY_GAIN * heightScale +
        windTorque +
        impulseShock;

      const restoring = -SPRING_STIFFNESS * angle - SPRING_DAMPING * angVel;
      const whip =
        i > 0
          ? (this.angles[i - 1] - angle) * WHIP_STIFFNESS +
            (this.angVels[i - 1] - angVel) * WHIP_DAMPING
          : 0;

      const angAccel = externalTorque + restoring + whip;
      const nextVel = angVel + angAccel * dt;
      const nextAngle = Math.max(
        -MAX_ANGLE_RAD,
        Math.min(MAX_ANGLE_RAD, angle + nextVel * dt),
      );

      this.angVels[i] = nextVel;
      this.angles[i] = nextAngle;
      this.visualAngles[i] = nextAngle * VISUAL_LEAN_MULT;
    }

    const topIndex = activeCount - 1;
    const topAngle = this.angles[topIndex];
    const dangerRatio = this.getDangerRatio();
    if (dangerRatio > this.peakDangerRatio) {
      this.peakDangerRatio = dangerRatio;
    }

    const absTop = Math.abs(topAngle);
    const tiltLimit = this.spec.cargo_tilt_limit_rad;
    if (absTop > tiltLimit) {
      this.overloadTimer += dt;
    } else {
      this.overloadTimer = Math.max(0, this.overloadTimer - dt * 2.2);
    }

    const impactHit = input.landingImpact * (0.65 + 0.35 * shockFactor) > IMPACT_THRESHOLD;
    const tiltHit = absTop > tiltLimit * 1.45 || this.overloadTimer >= CARGO_OVERLOAD_GRACE_S;

    if (this.invulnTimer <= 0 && (impactHit || tiltHit)) {
      const reason: 'tilt' | 'impact' = impactHit ? 'impact' : 'tilt';
      this.remaining -= 1;
      this.invulnTimer = PHYSICS_CONSTANTS.cargo_invuln_s;
      this.overloadTimer = 0;
      this.peakDangerRatio = 0;

      for (let i = 0; i < this.total; i += 1) {
        this.angles[i] *= 0.45;
        this.visualAngles[i] = this.angles[i] * VISUAL_LEAN_MULT;
        this.angVels[i] *= 0.45;
      }

      this.bus.emit('CARGO_HIT', {
        remaining: this.remaining,
        total: this.total,
        worldPos: { ...input.worldPos },
        reason,
      });
      this.bus.emit('HITSTOP_REQUEST', {
        durationMs: PHYSICS_CONSTANTS.cargo_hitstop_ms,
      });
      this.bus.emit('CAMERA_SHAKE', { trauma: 0.45 });

      if (this.remaining === 0) {
        this.bus.emit('CARGO_SHATTERED', { worldPos: { ...input.worldPos } });
      }
      return;
    }

    if (this.peakDangerRatio > CLOSE_CALL_PEAK && dangerRatio < CLOSE_CALL_RECOVER) {
      if (this.closeCallCooldown <= 0) {
        this.bus.emit('CLOSE_CALL', { peakRatio: this.peakDangerRatio });
        this.closeCallCooldown = CLOSE_CALL_COOLDOWN_S;
      }
      this.peakDangerRatio = 0;
    }
  }
}
