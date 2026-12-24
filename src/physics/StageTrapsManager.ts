import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { EventBus, Vec3 } from '../core/EventBus';
import { getTrapSpec } from '../data/gameConfig';
import type { BridgeTrapSpec, SpringTrapSpec, StageDefinition } from '../data/world1Stages';
import type { PhysicsWorld } from './PhysicsWorld';
import { WindAndSeesawTraps } from './WindAndSeesawTraps';

type PlankState = 'intact' | 'armed' | 'falling';

interface BridgePlank {
  trapId: string;
  index: number;
  x: number;
  bridgeY: number;
  initialY: number;
  halfW: number;
  body: RAPIER.RigidBody;
  state: PlankState;
  armTimer: number;
  mesh?: THREE.Mesh;
}

interface SpringInstance {
  spec: SpringTrapSpec;
  triggered: boolean;
  animTimer: number;
  padMesh?: THREE.Mesh;
  coilMesh?: THREE.Mesh;
}

const PLANK_COLOR_INTACT = '#92400E';
const PLANK_COLOR_ARMED = '#F59E0B';
const PLANK_HALF_H = 0.14;
const PLANK_HALF_D = 1.3;

/** Manages arbitrary stage trap arrays (bridges, springs, winds, seesaws) for any StageDefinition. */
export class StageTrapsManager {
  private readonly physics: PhysicsWorld;
  private readonly bus: EventBus;
  private readonly scene?: THREE.Scene;
  private readonly dropDelayS: number;
  private readonly springImpulse: number;
  private readonly trapGroup = new THREE.Group();
  private readonly planks: BridgePlank[] = [];
  private readonly springs: SpringInstance[] = [];
  private readonly windAndSeesaw: WindAndSeesawTraps;
  private disposed = false;

  constructor(stage: StageDefinition, physics: PhysicsWorld, bus: EventBus, scene?: THREE.Scene) {
    this.physics = physics;
    this.bus = bus;
    this.scene = scene;
    this.dropDelayS = getTrapSpec('bridge')?.drop_delay_s ?? 0.24;
    this.springImpulse = getTrapSpec('spring')?.launch_impulse ?? 14.5;

    for (const bridge of stage.bridges) this.buildBridge(bridge);
    for (const spring of stage.springs) this.buildSpring(spring);
    this.windAndSeesaw = new WindAndSeesawTraps(physics, stage.winds, stage.seesaws, scene);
    this.scene?.add(this.trapGroup);
  }

  step(
    dt: number,
    vehiclePos: Vec3,
    vehicleGrounded: boolean,
    onSpringLaunch: (impulse: number) => void,
  ): { windTorque: number } {
    if (this.disposed || !Number.isFinite(dt) || dt <= 0) return { windTorque: 0 };

    for (const plank of this.planks) this.stepPlank(plank, dt, vehiclePos, vehicleGrounded);

    for (const spring of this.springs) {
      if (spring.triggered) continue;
      const nearX = Math.abs(vehiclePos.x - spring.spec.x) <= 1.1;
      const nearY = vehiclePos.y >= spring.spec.y - 0.5 && vehiclePos.y <= spring.spec.y + 1.5;
      if (nearX && nearY) {
        spring.triggered = true;
        spring.animTimer = 0.45;
        onSpringLaunch(this.springImpulse);
        this.bus.emit('TRAP_TRIGGERED', {
          trapId: spring.spec.id,
          trapType: 'spring',
          worldPos: { x: spring.spec.x, y: spring.spec.y, z: 0 },
          label: 'BOING!!',
        });
        this.bus.emit('CAMERA_SHAKE', { trauma: 0.35 });
      }
    }

    return this.windAndSeesaw.step(dt, vehiclePos, vehicleGrounded);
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

    const stepDt = Math.max(0, Number.isFinite(dt) ? dt : 0);
    for (const spring of this.springs) {
      if (!spring.padMesh || !spring.coilMesh) continue;
      spring.animTimer = Math.max(0, spring.animTimer - stepDt);
      const lift = spring.animTimer > 0 ? Math.sin((spring.animTimer / 0.45) * Math.PI) * 0.75 : 0;
      spring.padMesh.position.y = spring.spec.y + 0.04 + lift;
      spring.coilMesh.scale.y = 1 + lift * 2.4;
      spring.coilMesh.position.y = spring.spec.y - 0.1 + lift * 0.5;
    }

    this.windAndSeesaw.syncVisuals(dt);
  }

  getSeesawAngles(): number[] { return this.windAndSeesaw.getSeesawAngles(); }
  getBridgePlankStates(): PlankState[] { return this.planks.map((p) => p.state); }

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
    for (const spring of this.springs) {
      spring.triggered = false;
      spring.animTimer = 0;
    }
    this.windAndSeesaw.reset();
    this.syncVisuals(0);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.windAndSeesaw.dispose();
    for (const plank of this.planks) {
      if (plank.body.isValid()) this.physics.raw.removeRigidBody(plank.body);
    }
    this.planks.length = 0;
    this.springs.length = 0;
    if (!this.scene) return;
    this.scene.remove(this.trapGroup);
    const mats = new Set<THREE.Material>();
    this.trapGroup.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.geometry.dispose();
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of list) if (!mats.has(mat)) { mats.add(mat); mat.dispose(); }
    });
  }

  private stepPlank(plank: BridgePlank, dt: number, vehiclePos: Vec3, vehicleGrounded: boolean): void {
    if (plank.state === 'intact') {
      const withinX = Math.abs(vehiclePos.x - plank.x) <= plank.halfW + 0.35;
      const nearDeck = Math.abs(vehiclePos.y - plank.bridgeY) <= 1.8;
      if (vehicleGrounded && withinX && nearDeck) {
        plank.state = 'armed';
        plank.armTimer = this.dropDelayS;
        this.bus.emit('TRAP_TRIGGERED', {
          trapId: `${plank.trapId}_${plank.index}`,
          trapType: 'bridge',
          worldPos: { x: plank.x, y: plank.bridgeY, z: 0 },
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

  private buildBridge(spec: BridgeTrapSpec): void {
    const stepX = 2.0;
    const halfW = stepX * 0.48;
    const initialY = spec.y - PLANK_HALF_H;
    for (let i = 0; i < spec.planks; i += 1) {
      const x = spec.startX + (i + 0.5) * stepX;
      const bodyDesc = RAPIER.RigidBodyDesc.fixed()
        .setTranslation(x, initialY, 0)
        .enabledTranslations(true, true, false)
        .enabledRotations(false, false, true);
      const body = this.physics.raw.createRigidBody(bodyDesc);
      const col = RAPIER.ColliderDesc.cuboid(halfW, PLANK_HALF_H, PLANK_HALF_D).setDensity(1.0).setFriction(0.85);
      this.physics.raw.createCollider(col, body);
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
      this.planks.push({
        trapId: spec.id, index: i, x, bridgeY: spec.y, initialY, halfW, body, state: 'intact', armTimer: 0, mesh,
      });
    }
  }

  private buildSpring(spec: SpringTrapSpec): void {
    let padMesh: THREE.Mesh | undefined;
    let coilMesh: THREE.Mesh | undefined;
    if (this.scene) {
      padMesh = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 2.2), new THREE.MeshLambertMaterial({ color: '#111827' }));
      padMesh.position.set(spec.x, spec.y + 0.04, 0);
      padMesh.receiveShadow = true;
      const stripeMat = new THREE.MeshLambertMaterial({ color: '#F59E0B' });
      for (const offset of [-0.55, 0, 0.55]) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 2.22), stripeMat);
        stripe.position.set(offset, 0.01, 0);
        padMesh.add(stripe);
      }
      coilMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.28, 10),
        new THREE.MeshLambertMaterial({ color: '#E2E8F0' }),
      );
      coilMesh.position.set(spec.x, spec.y - 0.1, 0);
      this.trapGroup.add(coilMesh, padMesh);
    }
    this.springs.push({ spec, triggered: false, animTimer: 0, padMesh, coilMesh });
  }
}
