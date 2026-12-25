/**
 * Tunable Drive Mad x Level Devil driving-feel constants and helpers.
 */
export const WHEELIE_LAUNCH_TORQUE = 0.24;
export const WHEELIE_SPEED_CUTOFF = 9.5;
export const AIR_PITCH_RESPONSE_MULT = 1.22;

export const THROTTLE_RAMP_RATE = 5.5;
export const BRAKE_RAMP_RATE = 4.2;
export const RELEASE_DECAY_RATE = 8.0;
export const MAX_CARGO_ACCEL_TORQUE_CLAMP = 14.0;
export const CARGO_OVERLOAD_GRACE_S = 0.22;
export const LEVEL_LANDING_PITCH_RAD = 0.28;
export const BAD_LANDING_PITCH_RAD = 0.48;

export const SUSPENSION_BOUNCE_TUNE = Object.freeze({
  stiffnessMult: 1.08,
  dampingMult: 0.9,
});

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Smoothly ramps control input toward target without 1-frame cargo whiplash.
 */
export function rampControlInput(current: number, target: number, dt: number): number {
  const cur = Number.isFinite(current) ? clamp(current, -1, 1) : 0;
  if (!Number.isFinite(dt) || dt <= 0) {
    return cur;
  }
  const tgt = Number.isFinite(target) ? clamp(target, -1, 1) : 0;
  if (cur === tgt) {
    return tgt;
  }

  const rate =
    tgt === 0
      ? RELEASE_DECAY_RATE
      : tgt < 0 || cur * tgt < 0
        ? BRAKE_RAMP_RATE
        : THROTTLE_RAMP_RATE;
  const maxStep = rate * dt;
  const delta = tgt - cur;
  return Math.abs(delta) <= maxStep ? tgt : cur + Math.sign(delta) * maxStep;
}

/**
 * Scales cargo landing shock: cushions clean level landings (0.38x) and punishes steep dives (1.15x).
 */
export function computeLandingShockFactor(chassisPitchRad: number): number {
  const absPitch = Number.isFinite(chassisPitchRad) ? Math.abs(chassisPitchRad) : 0;
  if (absPitch <= LEVEL_LANDING_PITCH_RAD) {
    return 0.38;
  }
  if (absPitch > BAD_LANDING_PITCH_RAD) {
    return 1.15;
  }
  const t = (absPitch - LEVEL_LANDING_PITCH_RAD) / (BAD_LANDING_PITCH_RAD - LEVEL_LANDING_PITCH_RAD);
  return 0.38 + t * (1.0 - 0.38);
}

/**
 * Computes subtle nose-up wheelie kick when accelerating from low speed on the ground.
 */
export function computeWheelieTorque(
  throttle: number,
  speed: number,
  grounded: boolean,
): number {
  if (!grounded || !Number.isFinite(throttle) || !Number.isFinite(speed) || throttle <= 0) {
    return 0;
  }
  const forwardSpeed = Math.max(0, speed);
  if (forwardSpeed >= WHEELIE_SPEED_CUTOFF) {
    return 0;
  }
  const throttleFactor = Math.min(1, throttle);
  const speedFade = 1 - forwardSpeed / WHEELIE_SPEED_CUTOFF;
  return WHEELIE_LAUNCH_TORQUE * throttleFactor * speedFade;
}

/**
 * Computes downward landing impact magnitude on airborne -> grounded transition.
 */
export function computeLandingImpact(
  prevAirborne: boolean,
  nowGrounded: boolean,
  verticalSpeed: number,
): number {
  if (!prevAirborne || !nowGrounded || !Number.isFinite(verticalSpeed)) {
    return 0;
  }
  return Math.max(0, -verticalSpeed);
}
