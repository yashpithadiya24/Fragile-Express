import * as THREE from 'three';
import type { EventBus } from '../../core/EventBus';
import type { ExtendedTrapConfig } from '../../data/world1Stages';
import { AirAndSurfaceTraps } from './AirAndSurfaceTraps';
import { HazardAndBreakableTraps } from './HazardAndBreakableTraps';

export interface ExtendedTrapEffect {
  forceX: number;
  forceY: number;
  impulseY: number;
  cargoTorque: number;
  frictionMult: number;
  cargoHit: boolean;
}

/**
 * Removes a trap group from the scene and disposes all child geometries and materials.
 */
export function disposeTrapGroup(scene: THREE.Scene, group: THREE.Group): void {
  scene.remove(group);
  const mats = new Set<THREE.Material>();
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of list) mats.add(mat);
    }
  });
  for (const mat of mats) mat.dispose();
}

function createNeutralEffect(): ExtendedTrapEffect {
  return {
    forceX: 0,
    forceY: 0,
    impulseY: 0,
    cargoTorque: 0,
    frictionMult: 1.0,
    cargoHit: false,
  };
}

/**
 * Facade orchestrating all 8 Phase 4 extended traps with instant reset and zero-leak disposal.
 */
export class ExtendedTrapsController {
  private readonly airAndSurface: AirAndSurfaceTraps;
  private readonly hazards: HazardAndBreakableTraps;
  private disposed = false;

  constructor(
    scene: THREE.Scene,
    eventBus: EventBus,
    traps: readonly ExtendedTrapConfig[],
    groundY = 0,
  ) {
    this.airAndSurface = new AirAndSurfaceTraps(scene, eventBus, traps, groundY);
    this.hazards = new HazardAndBreakableTraps(scene, eventBus, traps, groundY);
  }

  /**
   * Advances trap timers/visuals and accumulates deterministic physics/cargo effects for one step.
   */
  update(dt: number, vehiclePos: { x: number; y: number }, isGrounded = true): ExtendedTrapEffect {
    const effect = createNeutralEffect();
    if (this.disposed || !Number.isFinite(dt) || dt <= 0) {
      return effect;
    }

    this.airAndSurface.update(dt, vehiclePos, isGrounded, effect);
    this.hazards.update(dt, vehiclePos, effect);
    return effect;
  }

  /**
   * Instantly resets all traps for 0.2s stage restart.
   */
  reset(): void {
    if (this.disposed) return;
    this.airAndSurface.reset();
    this.hazards.reset();
  }

  /**
   * Returns total number of managed extended trap instances.
   */
  getTrapCount(): number {
    return this.airAndSurface.getCount() + this.hazards.getCount();
  }

  /**
   * Removes all trap groups from the scene and disposes all geometries and materials.
   */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.airAndSurface.dispose();
    this.hazards.dispose();
  }
}
