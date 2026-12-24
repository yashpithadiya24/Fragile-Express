import * as THREE from 'three';
import type { EventBus } from '../../core/EventBus';
import type { ExtendedTrapConfig } from '../../data/world1Stages';
import { disposeTrapGroup, type ExtendedTrapEffect } from './ExtendedTrapsController';

interface UpdraftTrap {
  kind: 'ac_updraft';
  x: number;
  width: number;
  force: number;
  ribbons: THREE.Mesh[];
}

interface FakeFinishTrap {
  kind: 'fake_finish';
  id: string;
  x: number;
  width: number;
  force: number;
  banner: THREE.Mesh;
  triggered: boolean;
  flyTimer: number;
}

interface ConveyorTrap {
  kind: 'conveyor';
  x: number;
  width: number;
  beltSpeed: number;
  chevrons: THREE.Mesh[];
}

interface IcePatchTrap {
  kind: 'ice_patch';
  x: number;
  width: number;
  frictionMult: number;
}

type AirSurfaceTrap = UpdraftTrap | FakeFinishTrap | ConveyorTrap | IcePatchTrap;

/**
 * Manages Phase 4 air & surface traps: ac_updraft, fake_finish, conveyor, and ice_patch.
 */
export class AirAndSurfaceTraps {
  private readonly scene: THREE.Scene;
  private readonly bus: EventBus;
  private readonly groundY: number;
  private readonly group = new THREE.Group();
  private readonly traps: AirSurfaceTrap[] = [];
  private elapsed = 0;

  constructor(scene: THREE.Scene, bus: EventBus, configs: readonly ExtendedTrapConfig[], groundY = 0) {
    this.scene = scene;
    this.bus = bus;
    this.groundY = groundY;

    configs.forEach((cfg, idx) => {
      if (cfg.type === 'ac_updraft') this.buildUpdraft(cfg);
      else if (cfg.type === 'fake_finish') this.buildFakeFinish(cfg, idx);
      else if (cfg.type === 'conveyor') this.buildConveyor(cfg);
      else if (cfg.type === 'ice_patch') this.buildIcePatch(cfg);
    });

    this.scene.add(this.group);
  }

  private buildUpdraft(cfg: ExtendedTrapConfig): void {
    const width = cfg.width ?? 3.5;
    const force = cfg.force ?? 11.0;
    const vent = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.14, 3.2),
      new THREE.MeshLambertMaterial({ color: 0x475569 }),
    );
    vent.position.set(cfg.x, this.groundY + 0.07, 0);
    this.group.add(vent);

    const ribbons: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i += 1) {
      const ribbon = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 1.4, 0.18),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0x67e8f9 : 0xf8fafc,
          transparent: true,
          opacity: 0.55,
        }),
      );
      ribbon.position.set(cfg.x + (i - 1) * (width * 0.28), this.groundY + 1.0 + i * 1.1, (i - 1) * 0.5);
      this.group.add(ribbon);
      ribbons.push(ribbon);
    }
    this.traps.push({ kind: 'ac_updraft', x: cfg.x, width, force, ribbons });
  }

  private buildFakeFinish(cfg: ExtendedTrapConfig, idx: number): void {
    const width = cfg.width ?? 2.2;
    const force = cfg.force ?? 13.0;
    const poleMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    for (const z of [-1.6, 1.6]) {
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.4, 0.16), poleMat);
      pole.position.set(cfg.x, this.groundY + 1.7, z);
      this.group.add(pole);
    }

    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.75, 3.4),
      new THREE.MeshLambertMaterial({ color: 0xfacc15 }),
    );
    banner.position.set(cfg.x, this.groundY + 2.8, 0);
    this.group.add(banner);

    this.traps.push({
      kind: 'fake_finish',
      id: `fake_finish_${idx}`,
      x: cfg.x,
      width,
      force,
      banner,
      triggered: false,
      flyTimer: 0,
    });
  }

  private buildConveyor(cfg: ExtendedTrapConfig): void {
    const width = cfg.width ?? 6.0;
    const beltSpeed = cfg.beltSpeed ?? -7.5;
    const belt = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.14, 3.6),
      new THREE.MeshLambertMaterial({ color: 0x1e293b }),
    );
    belt.position.set(cfg.x, this.groundY + 0.07, 0);
    this.group.add(belt);

    const chevrons: THREE.Mesh[] = [];
    const count = Math.max(3, Math.floor(width / 1.4));
    const chevronMat = new THREE.MeshLambertMaterial({ color: 0xf59e0b });
    for (let i = 0; i < count; i += 1) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 3.0), chevronMat);
      const frac = (i + 0.5) / count - 0.5;
      bar.position.set(cfg.x + frac * width, this.groundY + 0.16, 0);
      this.group.add(bar);
      chevrons.push(bar);
    }
    this.traps.push({ kind: 'conveyor', x: cfg.x, width, beltSpeed, chevrons });
  }

  private buildIcePatch(cfg: ExtendedTrapConfig): void {
    const width = cfg.width ?? 6.0;
    const frictionMult = cfg.frictionMult ?? 0.18;
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.08, 3.8),
      new THREE.MeshLambertMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.65 }),
    );
    slab.position.set(cfg.x, this.groundY + 0.04, 0);
    this.group.add(slab);
    this.traps.push({ kind: 'ice_patch', x: cfg.x, width, frictionMult });
  }

  update(dt: number, vehiclePos: { x: number; y: number }, isGrounded: boolean, outEffect: ExtendedTrapEffect): void {
    this.elapsed += dt;
    const vx = vehiclePos.x;
    const vy = vehiclePos.y;

    for (const trap of this.traps) {
      const halfW = trap.width * 0.5;
      const inX = vx >= trap.x - halfW && vx <= trap.x + halfW;

      if (trap.kind === 'ac_updraft') {
        trap.ribbons.forEach((ribbon, idx) => {
          const cycle = ((this.elapsed * 2.2 + idx * 0.33) % 1) * 4.2;
          ribbon.position.y = this.groundY + 0.8 + cycle;
        });
        if (inX && vy < this.groundY + 8) {
          outEffect.forceY += trap.force;
          outEffect.cargoTorque += 0.45 * Math.sin(this.elapsed * 6);
        }
      } else if (trap.kind === 'fake_finish') {
        if (!trap.triggered && inX) {
          trap.triggered = true;
          outEffect.impulseY += trap.force;
          this.bus.emit('TRAP_TRIGGERED', {
            trapId: trap.id,
            trapType: 'fake_finish',
            worldPos: { x: trap.x, y: this.groundY, z: 0 },
            label: 'GOTCHA!',
          });
        }
        if (trap.triggered) {
          trap.flyTimer += dt;
          trap.banner.position.y = this.groundY + 2.8 + trap.flyTimer * 8;
          trap.banner.rotation.z = trap.flyTimer * 4.5;
        } else {
          trap.banner.rotation.x = Math.sin(this.elapsed * 5) * 0.08;
        }
      } else if (trap.kind === 'conveyor') {
        const dir = Math.sign(trap.beltSpeed) || -1;
        const span = Math.max(1, trap.width);
        trap.chevrons.forEach((bar, idx) => {
          const offset = (((idx / trap.chevrons.length) * span + this.elapsed * trap.beltSpeed) % span + span) % span;
          bar.position.x = trap.x - span * 0.5 + offset;
          bar.rotation.y = dir > 0 ? 0 : Math.PI;
        });
        if (isGrounded && inX) outEffect.forceX += trap.beltSpeed;
      } else if (trap.kind === 'ice_patch') {
        if (isGrounded && inX) outEffect.frictionMult = Math.min(outEffect.frictionMult, trap.frictionMult);
      }
    }
  }

  reset(): void {
    this.elapsed = 0;
    for (const trap of this.traps) {
      if (trap.kind === 'fake_finish') {
        trap.triggered = false;
        trap.flyTimer = 0;
        trap.banner.position.set(trap.x, this.groundY + 2.8, 0);
        trap.banner.rotation.set(0, 0, 0);
      }
    }
  }

  getCount(): number {
    return this.traps.length;
  }

  dispose(): void {
    disposeTrapGroup(this.scene, this.group);
  }
}
