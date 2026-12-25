import type RAPIER from '@dimforge/rapier3d-compat';
import { getVehicleSpec, type VehicleSpec } from '../data/gameConfig';
import {
  AIR_PITCH_RESPONSE_MULT,
  computeLandingImpact,
  computeWheelieTorque,
  rampControlInput,
  SUSPENSION_BOUNCE_TUNE,
} from './DrivingFeelConfig';
import type { PhysicsWorld } from './PhysicsWorld';

export interface VehicleTelemetry {
  accelX: number;
  chassisSlope: number;
  landingImpact: number;
  grounded: boolean;
  wheelCompression: [number, number];
  wheelSpin: number;
  groundY: number;
}

const SUSPENSION_REST_LENGTH = 0.56;
const SUSPENSION_MOUNT_Y = -0.14;
const WHEEL_RADIUS = 0.32;
const CHASSIS_HALF_H = 0.24;
const CHASSIS_HALF_D = 0.44;
const MAX_ANG_VEL = 6.5;

/**
 * 2-wheel raycast spring-damper vehicle rig with air-pitch torque on 2.5D XY plane.
 */
export class VehicleRig {
  readonly spec: VehicleSpec;

  private readonly physics: PhysicsWorld;
  private readonly body: RAPIER.RigidBody;
  private readonly collider: RAPIER.Collider;
  private readonly halfWheelbase: number;

  private prevCompression: [number, number] = [0, 0];
  private wheelCompression: [number, number] = [0, 0];
  private prevVx = 0;
  private accelX = 0;
  private landingImpact = 0;
  private wasGrounded = false;
  private grounded = false;
  private wheelSpin = 0;
  private groundY = 0;
  private smoothedDrive = 0;
  private disposed = false;

  constructor(physics: PhysicsWorld, x = 0, y = 0.9, vehicleId = 'tea_moped') {
    const spec = getVehicleSpec(vehicleId);
    if (!spec) {
      throw new Error(`Unknown vehicle spec: ${vehicleId}`);
    }
    this.physics = physics;
    this.spec = spec;
    this.halfWheelbase = spec.wheelbase * 0.5;

    const created = physics.createDynamic2DBox(
      x,
      y,
      this.halfWheelbase + 0.08,
      CHASSIS_HALF_H,
      CHASSIS_HALF_D,
      2.0,
    );
    this.body = created.body;
    this.collider = created.collider;
    this.body.setLinearDamping(0.15);
    this.body.setAngularDamping(3.2);
    this.groundY = y - 0.7;
  }

  getCollider(): RAPIER.Collider {
    return this.collider;
  }

  getPosition(): { x: number; y: number; z: number } {
    const p = this.body.translation();
    return { x: p.x, y: p.y, z: p.z };
  }

  getVelocity(): { x: number; y: number; z: number } {
    const v = this.body.linvel();
    return { x: v.x, y: v.y, z: v.z };
  }

  getPitch(): number {
    const rot = this.body.rotation();
    let angle = 2 * Math.atan2(rot.z, rot.w);
    if (angle > Math.PI) angle -= Math.PI * 2;
    if (angle < -Math.PI) angle += Math.PI * 2;
    return angle;
  }

  isGrounded(): boolean {
    return this.grounded;
  }

  getTelemetry(): VehicleTelemetry {
    return {
      accelX: this.accelX,
      chassisSlope: this.getPitch(),
      landingImpact: this.landingImpact,
      grounded: this.grounded,
      wheelCompression: [this.wheelCompression[0], this.wheelCompression[1]],
      wheelSpin: this.wheelSpin,
      groundY: this.groundY,
    };
  }

  applyVerticalLaunch(impulse: number): void {
    if (!this.disposed) {
      this.body.applyImpulse({ x: 0, y: impulse * this.body.mass(), z: 0 }, true);
    }
  }

  step(dt: number, throttle: number): void {
    if (this.disposed || !Number.isFinite(dt) || dt <= 0) {
      return;
    }

    const rawThrottle = Number.isFinite(throttle) ? Math.max(-1, Math.min(1, throttle)) : 0;
    this.smoothedDrive = rampControlInput(this.smoothedDrive, rawThrottle, dt);
    const drive = this.smoothedDrive;
    const pos = this.body.translation();
    const vel = this.body.linvel();
    const pitch = this.getPitch();
    const cos = Math.cos(pitch);
    const sin = Math.sin(pitch);
    const mass = this.body.mass();
    const stiffness = mass * 50 * SUSPENSION_BOUNCE_TUNE.stiffnessMult;
    const damping = mass * 8.2 * SUSPENSION_BOUNCE_TUNE.dampingMult;
    const wheelOffsets = [-this.halfWheelbase, this.halfWheelbase];

    let hitCount = 0;
    let avgNx = 0;
    let avgNy = 0;
    let avgHitY = 0;

    for (let i = 0; i < 2; i += 1) {
      const lx = wheelOffsets[i];
      const wx = pos.x + lx * cos - SUSPENSION_MOUNT_Y * sin;
      const wy = pos.y + lx * sin + SUSPENSION_MOUNT_Y * cos;
      const hit = this.physics.castRay(wx, wy, sin, -cos, SUSPENSION_REST_LENGTH, this.collider);

      if (hit) {
        const comp = SUSPENSION_REST_LENGTH - hit.toi;
        const compVel = (comp - this.prevCompression[i]) / dt;
        this.prevCompression[i] = comp;
        this.wheelCompression[i] = comp;

        const force = Math.min(mass * 120, Math.max(0, comp * stiffness + compVel * damping));
        const imp = force * dt;
        this.body.applyImpulseAtPoint({ x: -sin * imp, y: cos * imp, z: 0 }, { x: wx, y: wy, z: 0 }, true);

        hitCount += 1;
        avgNx += hit.normalX;
        avgNy += hit.normalY;
        avgHitY += wy - cos * hit.toi;
      } else {
        this.prevCompression[i] = 0;
        this.wheelCompression[i] = 0;
      }
    }

    this.grounded = hitCount > 0;
    this.landingImpact = computeLandingImpact(!this.wasGrounded, this.grounded, vel.y);
    this.wasGrounded = this.grounded;

    if (hitCount > 0) {
      const inv = 1 / hitCount;
      this.groundY = avgHitY * inv;
      const tanX = avgNy * inv;
      const tanY = -avgNx * inv;
      const vTan = vel.x * tanX + vel.y * tanY;
      this.wheelSpin += (vTan * dt) / WHEEL_RADIUS;

      const canAccelerate =
        (drive > 0 && vTan < this.spec.max_speed) ||
        (drive < 0 && vTan > -this.spec.max_speed * 0.55);
      const driveImp =
        Math.abs(drive) > 0.01
          ? canAccelerate
            ? drive * this.spec.accel * dt * mass
            : 0
          : -vTan * 2.5 * dt * mass;
      if (driveImp !== 0) {
        this.body.applyImpulse({ x: tanX * driveImp, y: tanY * driveImp, z: 0 }, true);
      }
    } else {
      const shadowHit = this.physics.castRay(pos.x, pos.y, 0, -1, 15, this.collider);
      if (shadowHit) {
        this.groundY = pos.y - shadowHit.toi;
      }
    }

    const pitchInput = this.grounded ? drive : rawThrottle;
    const wheelie = computeWheelieTorque(drive, vel.x, this.grounded);
    if (pitchInput !== 0 || wheelie !== 0) {
      const torqueScale = this.grounded ? 0.18 : 0.36 * AIR_PITCH_RESPONSE_MULT;
      const netTorque = pitchInput * this.spec.pitch_torque * torqueScale + wheelie * this.spec.pitch_torque;
      this.body.applyTorqueImpulse({ x: 0, y: 0, z: netTorque * dt * mass }, true);
    }

    const angVel = this.body.angvel();
    if (Math.abs(angVel.z) > MAX_ANG_VEL) {
      this.body.setAngvel({ x: 0, y: 0, z: Math.sign(angVel.z) * MAX_ANG_VEL }, true);
    }

    this.accelX = (vel.x - this.prevVx) / dt;
    this.prevVx = vel.x;
  }

  reset(x = 0, y = 0.9): void {
    if (this.disposed) return;
    this.body.setTranslation({ x, y, z: 0 }, true);
    this.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.prevCompression = [0, 0];
    this.wheelCompression = [0, 0];
    this.prevVx = 0;
    this.accelX = 0;
    this.landingImpact = 0;
    this.wasGrounded = false;
    this.grounded = false;
    this.wheelSpin = 0;
    this.groundY = y - 0.7;
    this.smoothedDrive = 0;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.body.isValid()) {
      this.physics.raw.removeRigidBody(this.body);
    }
  }
}
