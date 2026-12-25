/**
 * Tunable Drive Mad x Level Devil driving-feel constants and helpers.
 */
export const WHEELIE_LAUNCH_TORQUE = 0.24;
export const WHEELIE_SPEED_CUTOFF = 9.5;
export const AIR_PITCH_RESPONSE_MULT = 1.22;

export const SUSPENSION_BOUNCE_TUNE = Object.freeze({
  stiffnessMult: 1.08,
  dampingMult: 0.9,
});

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
