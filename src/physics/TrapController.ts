import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { EventBus, Vec3 } from '../core/EventBus';
import { getTrapSpec } from '../data/gameConfig';
import type { Stage1Layout } from '../world/TrackBuilder';
import type { PhysicsWorld } from './PhysicsWorld';

type PlankState = 'intact' | 'armed' | 'falling';

interface BridgePlank {
  index: number;
  x: number;
  initialY: number;
  halfW: number;
  body: RAPIER.RigidBody;
  state: PlankState;
  armTimer: number;
  mesh?: THREE.Mesh;
}

const PLANK_COLOR_INTACT = '#92400E';
const PLANK_COLOR_ARMED = '#F59E0B';
const PLANK_HALF_H = 0.14;
const PLANK_HALF_D = 1.3;

/**
 * Manages Stage 1 interactive hazards: 6-plank Collapsing Bridge and Hidden Spring Trap.
 */
export class TrapController {
  private readonly physics: PhysicsWorld;
  private readonly bus: EventBus;
  private readonly layout: Stage1Layout;
  private readonly scene?: THREE.Scene;
  private readonly dropDelayS: number;
  private readonly springImpulse: number;
  private readonly planks: BridgePlank[] = [];
  private readonly trapGroup = new THREE.Group();

  private springCoilMesh?: THREE.Mesh;
  private springPadMesh?: THREE.Mesh;
  private springTriggered = false;
  private springAnimTimer = 0;
  private disposed = false;

  constructor(physics: PhysicsWorld, bus: EventBus, layout: Stage1Layout, scene?: THREE.Scene) {
    this.physics = physics;
    this.bus = bus;
    this.layout = layout;
    this.scene = scene;
    this.dropDelayS = getTrapSpec('bridge')?.drop_delay_s ?? 0.24;
    this.springImpulse = getTrapSpec('spring')?.launch_impulse ?? 14.5;

    this.buildBridgePlanks();
    if (this.scene) {
      this.buildSpringVisuals();
      this.scene.add(this.trapGroup);
    }
  }

  getPlankY(index: number): number {
    return this.planks[index]?.body.translation().y ?? 0;
  }

  getPlankState(index: number): PlankState {
    return this.planks[index]?.state ?? 'intact';
  }

  isSpringTriggered(): boolean {
    return this.springTriggered;
  }

  step(dt: number, vehiclePos: Vec3, vehicleGrounded: boolean, onSpringLaunch: (impulse: number) => void): void {
    if (this.disposed || !Number.isFinite(dt) || dt <= 0) return;

    for (const plank of this.planks) {
      this.stepPlank(plank, dt, vehiclePos, vehicleGrounded);
    }

    if (!this.springTriggered) {
      const nearX = Math.abs(vehiclePos.x - this.layout.springX) <= 1.1;
      const nearY = vehiclePos.y >= this.layout.springY - 0.5 && vehiclePos.y <= this.layout.springY + 1.5;
      if (nearX && nearY) {
        this.springTriggered = true;
        this.springAnimTimer = 0.45;
        onSpringLaunch(this.springImpulse);
        this.bus.emit('TRAP_TRIGGERED', {
          trapId: 'spring_1',
          trapType: 'spring',
          worldPos: { x: this.layout.springX, y: this.layout.springY, z: 0 },
          label: 'BOING!!',
        });
        this.bus.emit('CAMERA_SHAKE', { trauma: 0.35 });
      }
    }
  }

  syncVisuals(dt: number): void {
    if (!this.scene || this.disposed) return;

    for (const plank of this.planks) {
      if (!plank.mesh) continue;
      const pos = plank.body.translation();
      const rot = plank.body.rotation();
      plank.mesh.position.set(pos.x, pos.y, pos.z);
      plank.mesh.quaternion.set(rot.x, rot.y, rot.z, rot.w);
      (plank.mesh.material as THREE.MeshLambertMaterial).color.set(
        plank.state === 'armed' ? PLANK_COLOR_ARMED : PLANK_COLOR_INTACT,
      );
    }

    if (this.springCoilMesh && this.springPadMesh) {
      this.springAnimTimer = Math.max(0, this.springAnimTimer - dt);
      const lift =
        this.springAnimTimer > 0
          ? Math.sin((this.springAnimTimer / 0.45) * Math.PI) * 0.75
          : 0;
      this.springPadMesh.position.y = this.layout.springY + 0.04 + lift;
      this.springCoilMesh.scale.y = 1 + lift * 2.4;
      this.springCoilMesh.position.y = this.layout.springY - 0.1 + lift * 0.5;
    }
  }

  reset(): void {
    if (this.disposed) return;
    for (const plank of this.planks) {
      plank.state = 'intact';
      plank.armTimer = 0;
      plank.body.setBodyType(RAPIER.RigidBodyType.Fixed, true);
      plank.body.setTranslation({ x: plank.x, y: plank.initialY, z: 0 }, true);
      plank.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
      plank.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      plank.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    }
    this.springTriggered = false;
    this.springAnimTimer = 0;
    this.syncVisuals(0);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const plank of this.planks) {
      if (plank.body.isValid()) this.physics.raw.removeRigidBody(plank.body);
    }
    this.planks.length = 0;
    if (this.scene) {
      this.scene.remove(this.trapGroup);
      this.trapGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of mats) mat.dispose();
        }
      });
    }
  }

  private stepPlank(plank: BridgePlank, dt: number, vehiclePos: Vec3, vehicleGrounded: boolean): void {
    if (plank.state === 'intact') {
      const withinX = Math.abs(vehiclePos.x - plank.x) <= plank.halfW + 0.35;
      const nearDeck = Math.abs(vehiclePos.y - this.layout.bridgeY) <= 1.8;
      if (vehicleGrounded && withinX && nearDeck) {
        plank.state = 'armed';
        plank.armTimer = this.dropDelayS;
        this.bus.emit('TRAP_TRIGGERED', {
          trapId: `bridge_${plank.index}`,
          trapType: 'bridge',
          worldPos: { x: plank.x, y: this.layout.bridgeY, z: 0 },
        });
      }
      return;
    }

    if (plank.state === 'armed') {
      plank.armTimer -= dt;
      if (plank.armTimer <= 0) {
        plank.state = 'falling';
        plank.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
        plank.body.setLinvel({ x: 0, y: -1.4, z: 0 }, true);
        plank.body.setAngvel({ x: 0, y: 0, z: plank.index % 2 === 0 ? -1.1 : 1.1 }, true);
      }
    }
  }

  private buildBridgePlanks(): void {
    const stepX = 12 / this.layout.bridgePlanks;
    const halfW = stepX * 0.48;
    const initialY = this.layout.bridgeY - PLANK_HALF_H;

    for (let i = 0; i < this.layout.bridgePlanks; i += 1) {
      const x = this.layout.bridgeStartX + (i + 0.5) * stepX;
      const bodyDesc = RAPIER.RigidBodyDesc.fixed()
        .setTranslation(x, initialY, 0)
        .enabledTranslations(true, true, false)
        .enabledRotations(false, false, true);
      const body = this.physics.raw.createRigidBody(bodyDesc);
      const colliderDesc = RAPIER.ColliderDesc.cuboid(halfW, PLANK_HALF_H, PLANK_HALF_D)
        .setDensity(1.0)
        .setFriction(0.85);
      this.physics.raw.createCollider(colliderDesc, body);

      let mesh: THREE.Mesh | undefined;
      if (this.scene) {
        mesh = new THREE.Mesh(
          new THREE.BoxGeometry(halfW * 2, PLANK_HALF_H * 2, PLANK_HALF_D * 2),
          new THREE.MeshLambertMaterial({ color: PLANK_COLOR_INTACT }),
        );
        mesh.position.set(x, initialY, 0);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.trapGroup.add(mesh);
      }
      this.planks.push({ index: i, x, initialY, halfW, body, state: 'intact', armTimer: 0, mesh });
    }
  }

  private buildSpringVisuals(): void {
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.08, 2.2),
      new THREE.MeshLambertMaterial({ color: '#111827' }),
    );
    pad.position.set(this.layout.springX, this.layout.springY + 0.04, 0);
    pad.receiveShadow = true;
    this.springPadMesh = pad;

    const stripeMat = new THREE.MeshLambertMaterial({ color: '#F59E0B' });
    for (const offset of [-0.55, 0, 0.55]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 2.22), stripeMat);
      stripe.position.set(offset, 0.01, 0);
      pad.add(stripe);
    }

    const coil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.28, 10),
      new THREE.MeshLambertMaterial({ color: '#E2E8F0' }),
    );
    coil.position.set(this.layout.springX, this.layout.springY - 0.1, 0);
    this.springCoilMesh = coil;
    this.trapGroup.add(coil, pad);
  }
}
