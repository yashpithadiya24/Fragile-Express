import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { Vec3 } from '../core/EventBus';
import { getTrapSpec } from '../data/gameConfig';
import type { SeesawTrapSpec, WindTrapSpec } from '../data/world1Stages';
import type { PhysicsWorld } from './PhysicsWorld';

interface WindRibbon {
  mesh: THREE.Mesh;
  xStart: number;
  xEnd: number;
  direction: 1 | -1;
  speed: number;
}

interface SeesawInstance {
  spec: SeesawTrapSpec;
  body: RAPIER.RigidBody;
  angle: number;
  angVel: number;
  mesh?: THREE.Mesh;
}

const SEESAW_HALF_H = 0.18;
const SEESAW_HALF_D = 1.4;

/**
 * Manages Crosswind Gust Zones (rotational torque + wind ribbons) and
 * Dynamic Seesaw Planks (kinematic tilting planks with spring restoring torque).
 */
export class WindAndSeesawTraps {
  private readonly physics: PhysicsWorld;
  private readonly winds: readonly WindTrapSpec[];
  private readonly scene?: THREE.Scene;
  private readonly windTorqueForce: number;
  private readonly maxSeesawAngle: number;
  private readonly group = new THREE.Group();
  private readonly ribbons: WindRibbon[] = [];
  private readonly seesaws: SeesawInstance[] = [];
  private disposed = false;

  constructor(
    physics: PhysicsWorld,
    winds: readonly WindTrapSpec[],
    seesaws: readonly SeesawTrapSpec[],
    scene?: THREE.Scene,
  ) {
    this.physics = physics;
    this.winds = winds;
    this.scene = scene;
    this.windTorqueForce = getTrapSpec('wind_gust')?.torque_force ?? 2.6;
    this.maxSeesawAngle = getTrapSpec('seesaw')?.max_angle_rad ?? 0.28;

    this.buildSeesaws(seesaws);
    if (this.scene) {
      this.buildWindRibbons();
      this.scene.add(this.group);
    }
  }

  step(dt: number, vehiclePos: Vec3, vehicleGrounded: boolean): { windTorque: number } {
    if (this.disposed || !Number.isFinite(dt) || dt <= 0) {
      return { windTorque: 0 };
    }

    let windTorque = 0;
    for (const wind of this.winds) {
      const inX = vehiclePos.x >= wind.xStart && vehiclePos.x <= wind.xEnd;
      const inY = vehiclePos.y >= wind.y - 1.5 && vehiclePos.y <= wind.y + 7.5;
      if (inX && inY) {
        windTorque += wind.direction * this.windTorqueForce;
      }
    }

    for (const seesaw of this.seesaws) {
      const halfLen = seesaw.spec.length * 0.5;
      const dx = vehiclePos.x - seesaw.spec.x;
      const onPlank =
        vehicleGrounded &&
        Math.abs(dx) <= halfLen &&
        Math.abs(vehiclePos.y - seesaw.spec.y) < 1.8;

      const driveAccel = onPlank ? -dx * 2.2 : 0;
      const springRestore = -seesaw.angle * 3.8 - seesaw.angVel * 4.2;
      seesaw.angVel += (driveAccel + springRestore) * dt;
      seesaw.angle += seesaw.angVel * dt;

      if (seesaw.angle > this.maxSeesawAngle) {
        seesaw.angle = this.maxSeesawAngle;
        if (seesaw.angVel > 0) seesaw.angVel = 0;
      } else if (seesaw.angle < -this.maxSeesawAngle) {
        seesaw.angle = -this.maxSeesawAngle;
        if (seesaw.angVel < 0) seesaw.angVel = 0;
      }

      const halfAngle = seesaw.angle * 0.5;
      seesaw.body.setNextKinematicRotation({
        x: 0,
        y: 0,
        z: Math.sin(halfAngle),
        w: Math.cos(halfAngle),
      });
    }

    return { windTorque };
  }

  syncVisuals(dt: number): void {
    if (!this.scene || this.disposed) return;

    for (const seesaw of this.seesaws) {
      if (seesaw.mesh) {
        seesaw.mesh.rotation.z = seesaw.angle;
      }
    }

    const stepDt = Math.max(0, Number.isFinite(dt) ? dt : 0);
    for (const ribbon of this.ribbons) {
      const span = Math.max(1, ribbon.xEnd - ribbon.xStart);
      let nextX = ribbon.mesh.position.x + ribbon.direction * ribbon.speed * stepDt;
      if (ribbon.direction > 0 && nextX > ribbon.xEnd) {
        nextX = ribbon.xStart + ((nextX - ribbon.xStart) % span);
      } else if (ribbon.direction < 0 && nextX < ribbon.xStart) {
        nextX = ribbon.xEnd - ((ribbon.xStart - nextX) % span);
      }
      ribbon.mesh.position.x = nextX;
    }
  }

  getSeesawAngles(): number[] {
    return this.seesaws.map((s) => s.angle);
  }

  reset(): void {
    if (this.disposed) return;
    for (const seesaw of this.seesaws) {
      seesaw.angle = 0;
      seesaw.angVel = 0;
      seesaw.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
      seesaw.body.setNextKinematicRotation({ x: 0, y: 0, z: 0, w: 1 });
      if (seesaw.mesh) {
        seesaw.mesh.rotation.z = 0;
      }
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    for (const seesaw of this.seesaws) {
      if (seesaw.body.isValid()) {
        this.physics.raw.removeRigidBody(seesaw.body);
      }
    }
    this.seesaws.length = 0;
    this.ribbons.length = 0;

    if (this.scene) {
      this.scene.remove(this.group);
      const mats = new Set<THREE.Material>();
      this.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const list = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of list) {
            if (!mats.has(mat)) {
              mats.add(mat);
              mat.dispose();
            }
          }
        }
      });
    }
  }

  private buildSeesaws(specs: readonly SeesawTrapSpec[]): void {
    const plankMat = this.scene ? new THREE.MeshLambertMaterial({ color: '#F97316' }) : null;
    const fulcrumMat = this.scene ? new THREE.MeshLambertMaterial({ color: '#1E293B' }) : null;

    for (const spec of specs) {
      const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(spec.x, spec.y, 0);
      const body = this.physics.raw.createRigidBody(bodyDesc);
      const colliderDesc = RAPIER.ColliderDesc.cuboid(
        spec.length * 0.5,
        SEESAW_HALF_H,
        SEESAW_HALF_D,
      ).setFriction(0.9);
      this.physics.raw.createCollider(colliderDesc, body);

      let mesh: THREE.Mesh | undefined;
      if (this.scene && plankMat && fulcrumMat) {
        mesh = new THREE.Mesh(
          new THREE.BoxGeometry(spec.length, SEESAW_HALF_H * 2, SEESAW_HALF_D * 2),
          plankMat,
        );
        mesh.position.set(spec.x, spec.y, 0);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        const fulcrum = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.0, 2.4), fulcrumMat);
        fulcrum.position.set(spec.x, spec.y - 0.68, 0);
        fulcrum.castShadow = true;
        this.group.add(mesh, fulcrum);
      }

      this.seesaws.push({ spec, body, angle: 0, angVel: 0, mesh });
    }
  }

  private buildWindRibbons(): void {
    if (this.winds.length === 0) return;
    const ribbonMat = new THREE.MeshBasicMaterial({
      color: '#BAE6FD',
      transparent: true,
      opacity: 0.55,
    });

    for (const wind of this.winds) {
      const span = Math.max(1, wind.xEnd - wind.xStart);
      for (let i = 0; i < 5; i += 1) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.06, 0.14), ribbonMat);
        mesh.position.set(
          wind.xStart + ((i + 0.5) / 5) * span,
          wind.y + 0.7 + (i % 3) * 1.1,
          (i % 2 === 0 ? -1 : 1) * (0.6 + (i % 3) * 0.4),
        );
        this.group.add(mesh);
        this.ribbons.push({
          mesh,
          xStart: wind.xStart,
          xEnd: wind.xEnd,
          direction: wind.direction,
          speed: 9 + (i % 3) * 2.5,
        });
      }
    }
  }
}
