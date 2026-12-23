import RAPIER from '@dimforge/rapier3d-compat';
import { PHYSICS_CONSTANTS } from '../data/gameConfig';

export interface StepResult {
  steps: number;
  clampedDt: number;
  alpha: number;
}

export interface PhysicsBox {
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
}

export interface RaycastHit {
  toi: number;
  collider: RAPIER.Collider;
  normalX: number;
  normalY: number;
}

/**
 * Rapier3D WASM physics world wrapper enforcing fixed 120Hz stepping,
 * dt clamping for 144Hz/background-tab safety, and 2.5D XY plane locking.
 */
export class PhysicsWorld {
  private static initPromise: Promise<void> | null = null;

  private world: RAPIER.World;
  private accumulator = 0;
  private isPaused = false;
  private disposed = false;

  private constructor(world: RAPIER.World) {
    this.world = world;
  }

  /**
   * Initialize Rapier3D WASM once (idempotent) and construct a new PhysicsWorld.
   */
  static async create(): Promise<PhysicsWorld> {
    if (!PhysicsWorld.initPromise) {
      PhysicsWorld.initPromise = RAPIER.init();
    }
    await PhysicsWorld.initPromise;

    const world = PhysicsWorld.createRapierWorld();
    return new PhysicsWorld(world);
  }

  private static createRapierWorld(): RAPIER.World {
    const world = new RAPIER.World({
      x: 0,
      y: PHYSICS_CONSTANTS.gravity_y,
      z: 0,
    });
    world.timestep = PHYSICS_CONSTANTS.fixed_dt;
    return world;
  }

  get raw(): RAPIER.World {
    return this.world;
  }

  get rapier(): typeof RAPIER {
    return RAPIER;
  }

  get paused(): boolean {
    return this.isPaused;
  }

  setPaused(paused: boolean): void {
    this.isPaused = paused;
  }

  /**
   * Advance the simulation using a clamped frame delta and fixed 1/120s substeps.
   */
  step(rawDt: number, onSubstep?: (fixedDt: number) => void): StepResult {
    const fixedDt = PHYSICS_CONSTANTS.fixed_dt;

    if (this.disposed || this.isPaused || !Number.isFinite(rawDt) || rawDt <= 0) {
      return {
        steps: 0,
        clampedDt: 0,
        alpha: this.accumulator / fixedDt,
      };
    }

    const clampedDt = Math.min(PHYSICS_CONSTANTS.max_frame_dt, rawDt);
    this.accumulator += clampedDt;

    let steps = 0;
    while (this.accumulator >= fixedDt) {
      onSubstep?.(fixedDt);
      this.world.step();
      this.accumulator -= fixedDt;
      steps += 1;
    }

    return {
      steps,
      clampedDt,
      alpha: this.accumulator / fixedDt,
    };
  }

  /**
   * Create a static box collider aligned on the XY gameplay plane.
   */
  createStaticBox(
    x: number,
    y: number,
    halfW: number,
    halfH: number,
    halfD = 1,
    angleZ = 0,
    friction?: number,
  ): PhysicsBox {
    const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, 0);
    if (angleZ !== 0) {
      const halfAngle = angleZ * 0.5;
      bodyDesc.setRotation({
        x: 0,
        y: 0,
        z: Math.sin(halfAngle),
        w: Math.cos(halfAngle),
      });
    }

    const body = this.world.createRigidBody(bodyDesc);
    const colliderDesc = RAPIER.ColliderDesc.cuboid(halfW, halfH, halfD);
    if (friction !== undefined) {
      colliderDesc.setFriction(friction);
    }

    const collider = this.world.createCollider(colliderDesc, body);
    return { body, collider };
  }

  /**
   * Create a dynamic box locked to 2.5D XY translation and Z-axis rotation.
   */
  createDynamic2DBox(
    x: number,
    y: number,
    halfW: number,
    halfH: number,
    halfD = 0.5,
    density = 1,
  ): PhysicsBox {
    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y, 0)
      .enabledTranslations(true, true, false)
      .enabledRotations(false, false, true);

    const body = this.world.createRigidBody(bodyDesc);
    const colliderDesc = RAPIER.ColliderDesc.cuboid(halfW, halfH, halfD).setDensity(
      density,
    );
    const collider = this.world.createCollider(colliderDesc, body);

    return { body, collider };
  }

  /**
   * Cast a 2D ray in the XY plane (z = 0) and return the closest hit with normal.
   */
  castRay(
    originX: number,
    originY: number,
    dirX: number,
    dirY: number,
    maxToi: number,
    excludeCollider?: RAPIER.Collider,
  ): RaycastHit | null {
    if (this.disposed) {
      return null;
    }

    const ray = new RAPIER.Ray(
      { x: originX, y: originY, z: 0 },
      { x: dirX, y: dirY, z: 0 },
    );

    const hit = this.world.castRayAndGetNormal(
      ray,
      maxToi,
      true,
      undefined,
      undefined,
      excludeCollider,
    );

    if (!hit) {
      return null;
    }

    return {
      toi: hit.timeOfImpact,
      collider: hit.collider,
      normalX: hit.normal.x,
      normalY: hit.normal.y,
    };
  }

  /**
   * Reset the physics simulation by freeing and recreating the underlying WASM world.
   */
  reset(): void {
    if (!this.disposed) {
      this.world.free();
    }
    this.world = PhysicsWorld.createRapierWorld();
    this.accumulator = 0;
    this.disposed = false;
  }

  /**
   * Free the underlying Rapier WASM world safely once.
   */
  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.world.free();
    this.disposed = true;
  }
}
