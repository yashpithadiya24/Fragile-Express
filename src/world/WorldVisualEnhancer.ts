import * as THREE from 'three';
import type { BridgeTrapSpec, SpringTrapSpec, StageDefinition } from '../data/world1Stages';
import { buildBiomeScenery, disposeGroup } from './BiomeScenery';
import { SkyAndClouds } from './SkyAndClouds';

const CURB_PALETTES: Record<string, [number, number]> = {
  canyon: [0xe2a86b, 0x92400e],
  rooftop: [0xf43f5e, 0x14b8a6],
  harbor: [0xf43f5e, 0x14b8a6],
  construction: [0xfacc15, 0xef4444],
  glacier: [0xf8fafc, 0x7dd3fc],
  volcano: [0x44403c, 0xf59e0b],
};

const ROAD_DECK_COLORS: Record<string, number> = {
  canyon: 0xc88a3b,
  rooftop: 0x4b5563,
  construction: 0x4b5563,
  harbor: 0x64748b,
  glacier: 0x94a3b8,
  volcano: 0x334155,
};

const DASH_BIOMES = new Set(['rooftop', 'harbor', 'construction']);
const FOAM_COUNT = 24;

function isDescendantOf(node: THREE.Object3D, parent: THREE.Object3D): boolean {
  for (let cur = node.parent; cur; cur = cur.parent) {
    if (cur === parent) return true;
  }
  return false;
}

/** Non-invasive visual enhancer: Sky Dome, sculpted scenery, curbs, bridge ropes, and water foam. */
export class WorldVisualEnhancer {
  private readonly scene: THREE.Scene;
  private readonly skyAndClouds = new SkyAndClouds('canyon');
  private readonly stageGroup = new THREE.Group();
  private readonly dummy = new THREE.Object3D();

  private foamMesh: THREE.InstancedMesh | null = null;
  private readonly foamBaseX = new Float32Array(FOAM_COUNT);
  private readonly foamZ = new Float32Array(FOAM_COUNT);
  private readonly foamScaleX = new Float32Array(FOAM_COUNT);
  private foamY = -6.47;
  private foamSpan = 100;
  private foamMinX = -10;
  private foamPhase = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.scene.add(this.skyAndClouds.getGroup(), this.stageGroup);
  }

  syncStage(stage: StageDefinition): void {
    if (this.disposed) return;
    disposeGroup(this.stageGroup);
    this.foamMesh = null;

    const biome = stage.biome ?? 'canyon';
    const waterY = stage.fallY - 1.0;
    this.skyAndClouds.setBiome(biome);
    this.styleTrackMeshes(biome);
    this.stageGroup.add(buildBiomeScenery(biome, stage.startX, stage.finishX, waterY));
    this.addRoadCurbs(stage, biome);
    this.addBridgeDressing(stage.bridges);
    this.addSpringHazardTrim(stage.springs);
    this.addWaterFoam(stage, biome, waterY);
  }

  update(dt: number, cameraX = 0): void {
    if (this.disposed) return;
    this.skyAndClouds.update(dt, cameraX);
    if (!this.foamMesh) return;

    if (Number.isFinite(dt) && dt > 0) this.foamPhase += Math.min(dt, 0.1) * 1.6;
    for (let i = 0; i < FOAM_COUNT; i += 1) {
      const offset = ((this.foamBaseX[i] - this.foamMinX + this.foamPhase) % this.foamSpan + this.foamSpan) % this.foamSpan;
      this.dummy.position.set(this.foamMinX + offset, this.foamY, this.foamZ[i]);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(this.foamScaleX[i], 0.03, 0.28);
      this.dummy.updateMatrix();
      this.foamMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.foamMesh.instanceMatrix.needsUpdate = true;
  }

  getStageGroup(): THREE.Group { return this.stageGroup; }
  getSkyAndClouds(): SkyAndClouds { return this.skyAndClouds; }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    disposeGroup(this.stageGroup);
    this.scene.remove(this.stageGroup);
    this.skyAndClouds.dispose();
    this.foamMesh = null;
  }

  private styleTrackMeshes(biome: string): void {
    const tmpMat = new THREE.Matrix4();
    const tmpPos = new THREE.Vector3();
    const skyGroup = this.skyAndClouds.getGroup();
    const deckHex = ROAD_DECK_COLORS[biome] ?? ROAD_DECK_COLORS.canyon;

    this.scene.traverse((obj) => {
      if (obj === this.stageGroup || obj === skyGroup || isDescendantOf(obj, this.stageGroup) || isDescendantOf(obj, skyGroup)) return;
      if (obj instanceof THREE.InstancedMesh && obj.geometry instanceof THREE.BoxGeometry && obj.count > 0) {
        obj.getMatrixAt(0, tmpMat);
        if (tmpPos.setFromMatrixPosition(tmpMat).z < -10) obj.visible = false;
      } else if (obj instanceof THREE.Mesh && !(obj instanceof THREE.InstancedMesh) && obj.geometry instanceof THREE.BoxGeometry) {
        if (obj.position.z < -4) { obj.visible = false; return; }
        if (!obj.castShadow && obj.receiveShadow && Math.abs(obj.position.z) < 0.1) {
          const mat = obj.material as THREE.MeshLambertMaterial;
          if (mat?.color) {
            const h = obj.geometry.parameters.height;
            mat.color.setHex(deckHex);
            if (h > 1.0) mat.color.multiplyScalar(0.82);
          }
        }
      }
    });
  }

  private addRoadCurbs(stage: StageDefinition, biome: string): void {
    const segs = stage.segments;
    if (segs.length === 0) return;

    const palette = CURB_PALETTES[biome] ?? CURB_PALETTES.canyon;
    const curbMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.16, 0.16), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), segs.length * 2);
    const col = new THREE.Color();

    for (let i = 0; i < segs.length; i += 1) {
      const s = segs[i];
      const len = Math.hypot(s.xEnd - s.xStart, s.yEnd - s.yStart);
      const angle = Math.atan2(s.yEnd - s.yStart, s.xEnd - s.xStart);
      const midX = (s.xStart + s.xEnd) * 0.5 - Math.sin(angle) * 0.06;
      const midY = (s.yStart + s.yEnd) * 0.5 + Math.cos(angle) * 0.06;
      for (let side = 0; side < 2; side += 1) {
        const idx = i * 2 + side;
        this.dummy.position.set(midX, midY, side === 0 ? 2.26 : -2.26);
        this.dummy.rotation.set(0, 0, angle);
        this.dummy.scale.set(len, 1, 1);
        this.dummy.updateMatrix();
        curbMesh.setMatrixAt(idx, this.dummy.matrix);
        curbMesh.setColorAt(idx, col.setHex(palette[(i + side) % 2]));
      }
    }
    curbMesh.instanceMatrix.needsUpdate = true;
    if (curbMesh.instanceColor) curbMesh.instanceColor.needsUpdate = true;
    this.stageGroup.add(curbMesh);

    if (!DASH_BIOMES.has(biome)) return;
    const dashes: Array<{ x: number; y: number; angle: number }> = [];
    for (const s of segs) {
      const steps = Math.floor(Math.hypot(s.xEnd - s.xStart, s.yEnd - s.yStart) / 4);
      const angle = Math.atan2(s.yEnd - s.yStart, s.xEnd - s.xStart);
      for (let k = 0; k < steps; k += 1) {
        const t = (k + 0.5) / Math.max(1, steps);
        dashes.push({ x: s.xStart + (s.xEnd - s.xStart) * t, y: s.yStart + (s.yEnd - s.yStart) * t + 0.02, angle });
      }
    }
    if (dashes.length === 0) return;
    const dashMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.03, 0.16), new THREE.MeshBasicMaterial({ color: 0xf8fafc }), dashes.length);
    dashes.forEach((d, idx) => {
      this.dummy.position.set(d.x, d.y, 0); this.dummy.rotation.set(0, 0, d.angle); this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix(); dashMesh.setMatrixAt(idx, this.dummy.matrix);
    });
    dashMesh.instanceMatrix.needsUpdate = true;
    this.stageGroup.add(dashMesh);
  }

  private addBridgeDressing(bridges: readonly BridgeTrapSpec[]): void {
    if (bridges.length === 0) return;
    const postMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.13, 1.35, 6), new THREE.MeshLambertMaterial({ color: 0x78350f, flatShading: true }), bridges.length * 6);
    const ropeMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.06, 0.06), new THREE.MeshLambertMaterial({ color: 0xd6b88d }), bridges.length * 4);

    bridges.forEach((b, bi) => {
      const width = b.planks * 2.0;
      const halfW = width * 0.5;
      [b.startX + 0.15, b.startX + halfW, b.startX + width - 0.15].forEach((px, pi) => {
        for (let side = 0; side < 2; side += 1) {
          this.dummy.position.set(px, b.y + 0.45, side === 0 ? 1.44 : -1.44);
          this.dummy.rotation.set(0, 0, 0); this.dummy.scale.set(1, 1, 1); this.dummy.updateMatrix();
          postMesh.setMatrixAt(bi * 6 + pi * 2 + side, this.dummy.matrix);
        }
      });
      const sagAngle = Math.atan2(0.18, Math.max(0.5, halfW));
      for (let seg = 0; seg < 2; seg += 1) {
        const cx = b.startX + (seg === 0 ? halfW * 0.5 : width - halfW * 0.5);
        for (let side = 0; side < 2; side += 1) {
          this.dummy.position.set(cx, b.y + 0.94, side === 0 ? 1.44 : -1.44);
          this.dummy.rotation.set(0, 0, seg === 0 ? -sagAngle : sagAngle); this.dummy.scale.set(halfW, 1, 1); this.dummy.updateMatrix();
          ropeMesh.setMatrixAt(bi * 4 + seg * 2 + side, this.dummy.matrix);
        }
      }
    });

    postMesh.instanceMatrix.needsUpdate = true;
    ropeMesh.instanceMatrix.needsUpdate = true;
    this.stageGroup.add(postMesh, ropeMesh);
  }

  private addSpringHazardTrim(springs: readonly SpringTrapSpec[]): void {
    if (springs.length === 0) return;
    // 6 alternating yellow/black caution-stripe trim blocks per spring in 1 InstancedMesh draw call
    const trimMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.68, 0.05, 0.16), new THREE.MeshBasicMaterial({ color: 0xffffff }), springs.length * 6);
    const col = new THREE.Color();
    const xOffsets = [-0.66, 0, 0.66];
    let idx = 0;
    for (const s of springs) {
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k += 1) {
          this.dummy.position.set(s.x + xOffsets[k], s.y + 0.025, side * 1.24);
          this.dummy.rotation.set(0, 0, 0); this.dummy.scale.set(1, 1, 1); this.dummy.updateMatrix();
          trimMesh.setMatrixAt(idx, this.dummy.matrix);
          trimMesh.setColorAt(idx, col.setHex((k + (side > 0 ? 1 : 0)) % 2 === 0 ? 0xfacc15 : 0x111827));
          idx += 1;
        }
      }
    }
    trimMesh.instanceMatrix.needsUpdate = true;
    if (trimMesh.instanceColor) trimMesh.instanceColor.needsUpdate = true;
    this.stageGroup.add(trimMesh);
  }

  private addWaterFoam(stage: StageDefinition, biome: string, waterY: number): void {
    this.foamMinX = stage.startX - 20;
    this.foamSpan = Math.max(80, stage.finishX - stage.startX + 45);
    this.foamY = waterY + 0.03;
    const mat = new THREE.MeshBasicMaterial({ color: biome === 'volcano' ? 0xfb923c : 0xe0f2fe, transparent: true, opacity: 0.72 });
    this.foamMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, FOAM_COUNT);
    for (let i = 0; i < FOAM_COUNT; i += 1) {
      this.foamBaseX[i] = this.foamMinX + (i / FOAM_COUNT) * this.foamSpan;
      this.foamZ[i] = -1.5 - (i % 5) * 2.2;
      this.foamScaleX[i] = 1.6 + (i % 3) * 0.8;
    }
    this.stageGroup.add(this.foamMesh);
    this.update(0, stage.startX);
  }
}
