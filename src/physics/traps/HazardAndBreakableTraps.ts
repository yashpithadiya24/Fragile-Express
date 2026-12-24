import * as THREE from 'three';
import type { EventBus } from '../../core/EventBus';
import type { ExtendedTrapConfig } from '../../data/world1Stages';
import { disposeTrapGroup, type ExtendedTrapEffect } from './ExtendedTrapsController';

interface GlassPanelTrap {
  kind: 'glass_panel'; id: string; x: number; width: number; maxTouches: number;
  touchCount: number; wasInside: boolean; shattered: boolean;
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial;
}

interface WreckingBallTrap {
  kind: 'wrecking_ball'; id: string; x: number; periodSec: number;
  chainLen: number; pivotY: number; pivot: THREE.Group; hitCooldown: number;
}

interface FallingIcicleTrap {
  kind: 'falling_icicle'; id: string; x: number; tellDelaySec: number;
  state: 'idle' | 'shaking' | 'falling' | 'landed';
  shakeTimer: number; icicleY: number; fallVelY: number; hitIssued: boolean; mesh: THREE.Mesh;
}

interface LavaGeyserTrap {
  kind: 'lava_geyser'; id: string; x: number; width: number; periodSec: number;
  coreMat: THREE.MeshBasicMaterial; column: THREE.Mesh; hitCooldown: number;
}

type HazardTrap = GlassPanelTrap | WreckingBallTrap | FallingIcicleTrap | LavaGeyserTrap;

/**
 * Manages Phase 4 dynamic/timing hazard traps: glass_panel, wrecking_ball, falling_icicle, lava_geyser.
 */
export class HazardAndBreakableTraps {
  private readonly scene: THREE.Scene;
  private readonly bus: EventBus;
  private readonly groundY: number;
  private readonly group = new THREE.Group();
  private readonly traps: HazardTrap[] = [];
  private elapsed = 0;

  constructor(scene: THREE.Scene, bus: EventBus, configs: readonly ExtendedTrapConfig[], groundY = 0) {
    this.scene = scene;
    this.bus = bus;
    this.groundY = groundY;
    configs.forEach((cfg, idx) => {
      if (cfg.type === 'glass_panel') this.buildGlass(cfg, idx);
      else if (cfg.type === 'wrecking_ball') this.buildWreckingBall(cfg, idx);
      else if (cfg.type === 'falling_icicle') this.buildIcicle(cfg, idx);
      else if (cfg.type === 'lava_geyser') this.buildGeyser(cfg, idx);
    });
    this.scene.add(this.group);
  }

  private buildGlass(cfg: ExtendedTrapConfig, idx: number): void {
    const width = cfg.width ?? 4.5;
    const mat = new THREE.MeshLambertMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.1, 3.8), mat);
    mesh.position.set(cfg.x, this.groundY + 0.05, 0);
    this.group.add(mesh);
    this.traps.push({
      kind: 'glass_panel', id: `glass_panel_${idx}`, x: cfg.x, width, maxTouches: cfg.maxTouches ?? 1,
      touchCount: 0, wasInside: false, shattered: false, mesh, mat,
    });
  }

  private buildWreckingBall(cfg: ExtendedTrapConfig, idx: number): void {
    const chainLen = 3.8;
    const pivotY = this.groundY + 5.6;
    const anchor = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.6), new THREE.MeshLambertMaterial({ color: 0x475569 }));
    anchor.position.set(cfg.x, pivotY, 0);
    const pivot = new THREE.Group();
    pivot.position.set(cfg.x, pivotY, 0);
    const chain = new THREE.Mesh(new THREE.BoxGeometry(0.12, chainLen, 0.12), new THREE.MeshLambertMaterial({ color: 0x64748b }));
    chain.position.set(0, -chainLen * 0.5, 0);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 8), new THREE.MeshLambertMaterial({ color: 0x1e293b }));
    ball.position.set(0, -chainLen, 0);
    pivot.add(chain, ball);
    this.group.add(anchor, pivot);
    this.traps.push({
      kind: 'wrecking_ball', id: `wrecking_ball_${idx}`, x: cfg.x,
      periodSec: cfg.periodSec ?? 2.4, chainLen, pivotY, pivot, hitCooldown: 0,
    });
  }

  private buildIcicle(cfg: ExtendedTrapConfig, idx: number): void {
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.6, 6), new THREE.MeshLambertMaterial({ color: 0xbae6fd }));
    mesh.rotation.x = Math.PI;
    mesh.position.set(cfg.x, this.groundY + 6.5, 0);
    this.group.add(mesh);
    this.traps.push({
      kind: 'falling_icicle', id: `falling_icicle_${idx}`, x: cfg.x, tellDelaySec: cfg.tellDelaySec ?? 0.6,
      state: 'idle', shakeTimer: 0, icicleY: this.groundY + 6.5, fallVelY: 0, hitIssued: false, mesh,
    });
  }

  private buildGeyser(cfg: ExtendedTrapConfig, idx: number): void {
    const width = cfg.width ?? 2.6;
    const vent = new THREE.Mesh(new THREE.BoxGeometry(width, 0.18, 3.2), new THREE.MeshLambertMaterial({ color: 0x292524 }));
    vent.position.set(cfg.x, this.groundY + 0.09, 0);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0x9a3412 });
    const core = new THREE.Mesh(new THREE.BoxGeometry(width * 0.65, 0.22, 2.2), coreMat);
    core.position.set(cfg.x, this.groundY + 0.12, 0);
    const column = new THREE.Mesh(
      new THREE.CylinderGeometry(width * 0.35, width * 0.45, 5.2, 8),
      new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 }),
    );
    column.position.set(cfg.x, this.groundY + 2.6, 0);
    column.visible = false;
    this.group.add(vent, core, column);
    this.traps.push({
      kind: 'lava_geyser', id: `lava_geyser_${idx}`, x: cfg.x, width,
      periodSec: cfg.periodSec ?? 3.0, coreMat, column, hitCooldown: 0,
    });
  }

  update(dt: number, vehiclePos: { x: number; y: number }, outEffect: ExtendedTrapEffect): void {
    this.elapsed += dt;
    const { x: vx, y: vy } = vehiclePos;
    for (const trap of this.traps) {
      if (trap.kind === 'glass_panel') this.stepGlass(trap, vx, vy, outEffect);
      else if (trap.kind === 'wrecking_ball') this.stepBall(trap, dt, vx, vy, outEffect);
      else if (trap.kind === 'falling_icicle') this.stepIcicle(trap, dt, vx, vy, outEffect);
      else this.stepGeyser(trap, dt, vx, outEffect);
    }
  }

  private stepGlass(trap: GlassPanelTrap, vx: number, vy: number, out: ExtendedTrapEffect): void {
    const inside = Math.abs(vx - trap.x) <= trap.width * 0.5 && Math.abs(vy - this.groundY) <= 2.5;
    if (!trap.shattered && inside && !trap.wasInside) {
      trap.touchCount += 1;
      if (trap.touchCount <= trap.maxTouches) {
        trap.mat.color.setHex(0xfbbf24);
        trap.mat.opacity = 0.8;
      } else {
        trap.shattered = true;
        trap.mesh.visible = false;
        out.cargoHit = true;
        out.impulseY -= 3.5;
        this.emitHit(trap.id, 'glass_panel', trap.x, this.groundY, 'SHATTER!');
      }
    }
    trap.wasInside = inside;
  }

  private stepBall(trap: WreckingBallTrap, dt: number, vx: number, vy: number, out: ExtendedTrapEffect): void {
    trap.hitCooldown = Math.max(0, trap.hitCooldown - dt);
    const phase = (this.elapsed * 2 * Math.PI) / trap.periodSec;
    const angle = Math.sin(phase) * 0.85;
    trap.pivot.rotation.z = angle;
    const bx = trap.x + Math.sin(angle) * trap.chainLen;
    const by = trap.pivotY - Math.cos(angle) * trap.chainLen;
    if (Math.hypot(bx - vx, by - (vy + 1.3)) < 1.35 && trap.hitCooldown <= 0) {
      out.cargoHit = true;
      out.cargoTorque += 4.5 * Math.sign(Math.cos(phase) || 1);
      trap.hitCooldown = 0.65;
      this.emitHit(trap.id, 'wrecking_ball', bx, by, 'BONK!');
    }
  }

  private stepIcicle(trap: FallingIcicleTrap, dt: number, vx: number, vy: number, out: ExtendedTrapEffect): void {
    if (trap.state === 'idle' && trap.x - vx <= 9 && trap.x - vx >= -2) {
      trap.state = 'shaking';
    } else if (trap.state === 'shaking') {
      trap.shakeTimer += dt;
      trap.mesh.position.x = trap.x + Math.sin(trap.shakeTimer * 45) * 0.14;
      if (trap.shakeTimer >= trap.tellDelaySec) {
        trap.state = 'falling';
        trap.mesh.position.x = trap.x;
      }
    } else if (trap.state === 'falling') {
      trap.fallVelY -= 19.6 * dt;
      trap.icicleY += trap.fallVelY * dt;
      trap.mesh.position.y = trap.icicleY;
      if (!trap.hitIssued && Math.abs(vx - trap.x) < 1.3 && Math.abs(trap.icicleY - (vy + 1.0)) < 1.2) {
        trap.hitIssued = true;
        out.cargoHit = true;
        this.emitHit(trap.id, 'falling_icicle', trap.x, trap.icicleY, 'CRACK!');
      }
      if (trap.icicleY <= this.groundY) {
        trap.icicleY = this.groundY;
        trap.mesh.position.y = this.groundY;
        trap.state = 'landed';
      }
    }
  }

  private stepGeyser(trap: LavaGeyserTrap, dt: number, vx: number, out: ExtendedTrapEffect): void {
    trap.hitCooldown = Math.max(0, trap.hitCooldown - dt);
    const cycle = this.elapsed % trap.periodSec;
    const eruptStart = trap.periodSec - Math.min(0.9, trap.periodSec * 0.35);
    const tellStart = eruptStart - Math.min(0.6, trap.periodSec * 0.25);
    const erupting = cycle >= eruptStart;
    trap.coreMat.color.setHex(erupting ? 0xfef08a : cycle >= tellStart ? 0xf97316 : 0x9a3412);
    trap.column.visible = erupting;
    if (!erupting) return;
    trap.column.scale.y = 0.8 + Math.sin(this.elapsed * 24) * 0.15;
    if (Math.abs(vx - trap.x) <= trap.width * 0.5 && trap.hitCooldown <= 0) {
      out.impulseY += 12.5;
      out.cargoHit = true;
      trap.hitCooldown = 0.65;
      this.emitHit(trap.id, 'lava_geyser', trap.x, this.groundY, 'ERUPTION!');
    }
  }

  private emitHit(trapId: string, trapType: string, x: number, y: number, label: string): void {
    this.bus.emit('TRAP_TRIGGERED', { trapId, trapType, worldPos: { x, y, z: 0 }, label });
  }

  reset(): void {
    this.elapsed = 0;
    for (const trap of this.traps) {
      if (trap.kind === 'glass_panel') {
        trap.touchCount = 0; trap.wasInside = false; trap.shattered = false;
        trap.mesh.visible = true; trap.mat.color.setHex(0x38bdf8); trap.mat.opacity = 0.55;
      } else if (trap.kind === 'wrecking_ball') {
        trap.hitCooldown = 0; trap.pivot.rotation.z = 0;
      } else if (trap.kind === 'falling_icicle') {
        trap.state = 'idle'; trap.shakeTimer = 0; trap.fallVelY = 0;
        trap.icicleY = this.groundY + 6.5; trap.hitIssued = false;
        trap.mesh.position.set(trap.x, trap.icicleY, 0);
      } else {
        trap.hitCooldown = 0; trap.column.visible = false; trap.coreMat.color.setHex(0x9a3412);
      }
    }
  }

  getCount(): number { return this.traps.length; }

  dispose(): void { disposeTrapGroup(this.scene, this.group); }
}
