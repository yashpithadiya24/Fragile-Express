import * as THREE from 'three';

export interface SkyBiomePalette { zenith: number; mid: number; horizon: number; cloudTint: number; }

export const SKY_BIOME_PALETTES: Record<string, SkyBiomePalette> = {
  canyon:       { zenith: 0x2563eb, mid: 0x38bdf8, horizon: 0xfef3c7, cloudTint: 0xffffff },
  rooftop:      { zenith: 0x0284c7, mid: 0x7dd3fc, horizon: 0xe0f2fe, cloudTint: 0xf8fafc },
  harbor:       { zenith: 0x0369a1, mid: 0x38bdf8, horizon: 0xe0f2fe, cloudTint: 0xf0f9ff },
  construction: { zenith: 0x1d4ed8, mid: 0x60a5fa, horizon: 0xfde68a, cloudTint: 0xfefce8 },
  glacier:      { zenith: 0x0284c7, mid: 0xbae6fd, horizon: 0xf8fafc, cloudTint: 0xffffff },
  volcano:      { zenith: 0x7c2d12, mid: 0xea580c, horizon: 0xfde047, cloudTint: 0xfed7aa },
};

export const SKY_DOME_RADIUS = 140;
const CLOUD_GROUPS = 18;
const PUFFS_PER_CLOUD = 3;
const TOTAL_PUFFS = CLOUD_GROUPS * PUFFS_PER_CLOUD;
const CLOUD_SPAN_X = 360;

/** Vertex-colored gradient Sky Dome paired with a 1-draw-call instanced low-poly cloud layer. */
export class SkyAndClouds {
  private readonly group = new THREE.Group();
  private readonly domeGeo: THREE.SphereGeometry;
  private readonly domeMat: THREE.MeshBasicMaterial;
  private readonly domeMesh: THREE.Mesh;
  private readonly cloudGeo: THREE.IcosahedronGeometry;
  private readonly cloudMat: THREE.MeshLambertMaterial;
  private readonly cloudMesh: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();

  private readonly puffOffsetX = new Float32Array(TOTAL_PUFFS);
  private readonly puffY = new Float32Array(TOTAL_PUFFS);
  private readonly puffZ = new Float32Array(TOTAL_PUFFS);
  private readonly puffScaleX = new Float32Array(TOTAL_PUFFS);
  private readonly puffScaleY = new Float32Array(TOTAL_PUFFS);
  private readonly puffScaleZ = new Float32Array(TOTAL_PUFFS);
  private readonly puffSpeed = new Float32Array(TOTAL_PUFFS);
  private driftOffset = 0;

  private readonly tmpZenith = new THREE.Color();
  private readonly tmpMid = new THREE.Color();
  private readonly tmpHorizon = new THREE.Color();
  private readonly tmpVert = new THREE.Color();
  private disposed = false;

  constructor(initialBiome = 'canyon') {
    this.domeGeo = new THREE.SphereGeometry(SKY_DOME_RADIUS, 20, 12);
    const posAttr = this.domeGeo.getAttribute('position');
    this.domeGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(posAttr.count * 3), 3));
    this.domeMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false });
    this.domeMesh = new THREE.Mesh(this.domeGeo, this.domeMat);
    this.domeMesh.renderOrder = -10;
    this.group.add(this.domeMesh);

    this.cloudGeo = new THREE.IcosahedronGeometry(1, 0);
    this.cloudMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      emissive: 0xdbeafe,
      emissiveIntensity: 0.28,
      flatShading: true,
      fog: false,
    });
    this.cloudMesh = new THREE.InstancedMesh(this.cloudGeo, this.cloudMat, TOTAL_PUFFS);
    this.cloudMesh.frustumCulled = false;

    for (let c = 0; c < CLOUD_GROUPS; c += 1) {
      const baseX = (c / CLOUD_GROUPS) * CLOUD_SPAN_X;
      const baseY = 9.0 + (c % 5) * 1.45;
      const baseZ = -26 - (c % 4) * 7;
      const speed = 1.4 + (c % 3) * 0.55;
      const mainScale = 1.7 + (c % 3) * 0.55;
      for (let p = 0; p < PUFFS_PER_CLOUD; p += 1) {
        const idx = c * PUFFS_PER_CLOUD + p;
        const spread = p === 0 ? 0 : p === 1 ? -1.05 : 1.05;
        const scaleMult = p === 0 ? 1.0 : 0.72;
        this.puffOffsetX[idx] = baseX + spread * mainScale * 0.85;
        this.puffY[idx] = baseY + (p === 0 ? 0.35 : -0.15);
        this.puffZ[idx] = baseZ + (p - 1) * 0.6;
        this.puffScaleX[idx] = mainScale * scaleMult * 1.45;
        this.puffScaleY[idx] = mainScale * scaleMult * 0.72;
        this.puffScaleZ[idx] = mainScale * scaleMult * 0.95;
        this.puffSpeed[idx] = speed;
      }
    }

    this.group.add(this.cloudMesh);
    this.setBiome(initialBiome);
    this.update(0, 0);
  }

  setBiome(biome: string): void {
    if (this.disposed) return;
    const palette = SKY_BIOME_PALETTES[biome] ?? SKY_BIOME_PALETTES.canyon;
    this.tmpZenith.setHex(palette.zenith);
    this.tmpMid.setHex(palette.mid);
    this.tmpHorizon.setHex(palette.horizon);
    this.cloudMat.color.setHex(palette.cloudTint);

    const pos = this.domeGeo.getAttribute('position');
    const col = this.domeGeo.getAttribute('color') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i += 1) {
      const ny = Math.max(0, Math.min(1, (pos.getY(i) + 4) / (SKY_DOME_RADIUS * 0.62)));
      if (ny < 0.25) this.tmpVert.lerpColors(this.tmpHorizon, this.tmpMid, ny / 0.25);
      else this.tmpVert.lerpColors(this.tmpMid, this.tmpZenith, (ny - 0.25) / 0.75);
      col.setXYZ(i, this.tmpVert.r, this.tmpVert.g, this.tmpVert.b);
    }
    col.needsUpdate = true;
  }

  update(dt: number, anchorX = 0): void {
    if (this.disposed) return;
    if (Number.isFinite(dt) && dt > 0) this.driftOffset += Math.min(dt, 0.1);
    const cx = Number.isFinite(anchorX) ? anchorX : 0;
    this.domeMesh.position.set(cx, 0, 0);

    const halfSpan = CLOUD_SPAN_X * 0.5;
    for (let i = 0; i < TOTAL_PUFFS; i += 1) {
      const raw = this.puffOffsetX[i] - this.driftOffset * this.puffSpeed[i];
      const rel = ((((raw - cx + halfSpan) % CLOUD_SPAN_X) + CLOUD_SPAN_X) % CLOUD_SPAN_X) - halfSpan;
      this.dummy.position.set(cx + rel, this.puffY[i], this.puffZ[i]);
      this.dummy.scale.set(this.puffScaleX[i], this.puffScaleY[i], this.puffScaleZ[i]);
      this.dummy.rotation.y = (i % 6) * 0.45;
      this.dummy.updateMatrix();
      this.cloudMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.cloudMesh.instanceMatrix.needsUpdate = true;
  }

  getGroup(): THREE.Group { return this.group; }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.group.parent?.remove(this.group);
    this.domeGeo.dispose();
    this.domeMat.dispose();
    this.cloudGeo.dispose();
    this.cloudMat.dispose();
  }
}
