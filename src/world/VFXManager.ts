import * as THREE from 'three';
import type { EventBus, Vec3 } from '../core/EventBus';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  spin: number;
  life: number;
  maxLife: number;
  size: number;
}

const MAX_PARTICLES = 80;
const GRAVITY_Y = -18;
const SHARD_COLORS = ['#F8FAFC', '#FACC15', '#F43F5E'];
const SPARK_COLORS = ['#F59E0B', '#FEF3C7', '#FFFFFF'];
const CONFETTI_COLORS = ['#FACC15', '#22D3EE', '#F43F5E', '#4ADE80', '#A855F7'];

/**
 * Single-draw-call InstancedMesh particle pool for shards, sparks, and finish confetti.
 */
export class VFXManager {
  private readonly scene: THREE.Scene;
  private readonly mesh: THREE.InstancedMesh;
  private readonly particles: Particle[];
  private readonly dummy = new THREE.Object3D();
  private readonly tempColor = new THREE.Color();
  private readonly unsubs: Array<() => void> = [];
  private cursor = 0;
  private disposed = false;

  constructor(bus: EventBus, scene: THREE.Scene) {
    this.scene = scene;
    const geo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    const mat = new THREE.MeshLambertMaterial({ color: '#FFFFFF' });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX_PARTICLES);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    this.particles = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      spin: 0,
      life: 0,
      maxLife: 1,
      size: 1,
    }));

    this.clear();
    this.scene.add(this.mesh);

    this.unsubs.push(
      bus.on('CARGO_HIT', ({ worldPos }) => {
        this.spawnBurst(worldPos, 18, SHARD_COLORS, 7.5, 0.75, 1.0);
      }),
      bus.on('TRAP_TRIGGERED', ({ trapType, worldPos }) => {
        if (trapType === 'spring') {
          this.spawnBurst(worldPos, 12, SPARK_COLORS, 8.5, 0.5, 0.8);
        }
      }),
      bus.on('RUN_WIN', () => {
        this.spawnBurst(
          { x: 90, y: 4.6, z: 0 },
          40,
          CONFETTI_COLORS,
          10.5,
          1.35,
          1.1,
        );
      }),
    );
  }

  update(dt: number): void {
    if (this.disposed || !Number.isFinite(dt) || dt <= 0) {
      return;
    }

    let dirty = false;
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      const p = this.particles[i];
      if (!p.active) continue;

      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.hideInstance(i);
        continue;
      }

      p.vy += GRAVITY_Y * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rx += p.spin * dt;
      p.ry += p.spin * 0.8 * dt;

      const scale = p.size * Math.max(0.05, p.life / p.maxLife);
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.rx, p.ry, 0);
      this.dummy.scale.set(scale, scale, scale);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }

    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  clear(): void {
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      this.particles[i].active = false;
      this.hideInstance(i);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const unsub of this.unsubs) unsub();
    this.unsubs.length = 0;
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }

  private spawnBurst(
    origin: Vec3,
    count: number,
    palette: readonly string[],
    speed: number,
    life: number,
    size: number,
  ): void {
    if (this.disposed) return;

    for (let i = 0; i < count; i += 1) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;
      const p = this.particles[idx];

      const angle = (i / count) * Math.PI * 2 + (idx % 5) * 0.21;
      const spread = 0.45 + ((idx * 7) % 10) * 0.08;
      p.active = true;
      p.x = origin.x;
      p.y = origin.y + 0.3;
      p.z = origin.z + (((idx % 3) - 1) * 0.18);
      p.vx = Math.cos(angle) * speed * spread;
      p.vy = (0.55 + ((idx * 3) % 7) * 0.12) * speed;
      p.vz = Math.sin(angle) * speed * 0.35;
      p.rx = angle;
      p.ry = angle * 0.5;
      p.spin = (idx % 2 === 0 ? 1 : -1) * 8;
      p.life = life;
      p.maxLife = life;
      p.size = size;

      this.tempColor.set(palette[idx % palette.length]);
      this.mesh.setColorAt(idx, this.tempColor);
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.scale.set(size, size, size);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(idx, this.dummy.matrix);
    }

    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  private hideInstance(index: number): void {
    this.dummy.position.set(0, -100, 0);
    this.dummy.scale.set(0, 0, 0);
    this.dummy.updateMatrix();
    this.mesh.setMatrixAt(index, this.dummy.matrix);
  }
}
