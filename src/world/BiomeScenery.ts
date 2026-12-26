import * as THREE from 'three';

type InstanceSetup = (idx: number, dummy: THREE.Object3D, color: THREE.Color) => void;

function hash01(seed: number, idx: number): number {
  let x = (Math.imul(seed + 1, 374761393) + Math.imul(idx + 1, 668265263)) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177) | 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967295;
}

function addInstancedBatch(
  group: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, count: number, setup: InstanceSetup,
): void {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color(0xffffff);
  for (let i = 0; i < count; i += 1) {
    dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); color.setHex(0xffffff);
    setup(i, dummy, color);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  group.add(mesh);
}

function buildCanyon(group: THREE.Group, minX: number, span: number): void {
  const mesaCount = Math.max(8, Math.ceil(span / 16));
  const rockMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  const mesaAt = (i: number) => ({
    x: minX + (i / mesaCount) * span + (hash01(1, i) - 0.5) * 8,
    z: -15 - hash01(2, i) * 30,
    h: 6 + hash01(3, i) * 8,
    r: 4.2 + hash01(4, i) * 3.8,
    ry: hash01(5, i) * Math.PI,
  });

  addInstancedBatch(group, new THREE.CylinderGeometry(0.68, 1.0, 1, 7), rockMat, mesaCount, (i, d, c) => {
    const m = mesaAt(i);
    d.position.set(m.x, -3.5 + m.h * 0.5, m.z); d.scale.set(m.r, m.h, m.r * 0.8); d.rotation.y = m.ry;
    c.setHex(i % 2 === 0 ? 0xd97742 : 0xc25e2e);
  });
  addInstancedBatch(group, new THREE.CylinderGeometry(0.54, 0.74, 1, 7), rockMat, mesaCount, (i, d, c) => {
    const m = mesaAt(i);
    d.position.set(m.x, -3.5 + m.h + 1.4, m.z); d.scale.set(m.r * 0.82, 3.0, m.r * 0.68); d.rotation.y = m.ry;
    c.setHex(0xc25e2e);
  });
  addInstancedBatch(group, new THREE.CylinderGeometry(0.62, 0.68, 1, 7), rockMat, mesaCount, (i, d, c) => {
    const m = mesaAt(i);
    d.position.set(m.x, -3.5 + m.h + 3.05, m.z); d.scale.set(m.r * 0.68, 0.7, m.r * 0.56); d.rotation.y = m.ry;
    c.setHex(0xe89b5a);
  });

  const cactusCount = Math.max(10, Math.ceil(span / 12));
  const cactusMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  const ledgeAt = (idx: number) => ({
    x: minX + (idx / cactusCount) * span + hash01(6, idx) * 6,
    z: idx % 2 === 0 ? -6.5 - hash01(7, idx) * 5 : -14 - hash01(8, idx) * 8,
    topY: idx % 2 === 0 ? -0.45 : -0.1,
  });

  addInstancedBatch(group, new THREE.CylinderGeometry(1.1, 1.45, 1, 7), rockMat, cactusCount, (i, d, c) => {
    const l = ledgeAt(i);
    const h = l.topY + 6.5;
    d.position.set(l.x, l.topY - h * 0.5, l.z); d.scale.set(2.2, h, 2.0); d.rotation.y = hash01(13, i) * 3;
    c.setHex(i % 2 === 0 ? 0xc25e2e : 0xb4532a);
  });
  addInstancedBatch(group, new THREE.CylinderGeometry(0.18, 0.22, 1, 6), cactusMat, cactusCount * 3, (i, d, c) => {
    const idx = Math.floor(i / 3); const part = i % 3;
    const l = ledgeAt(idx);
    const h = 1.8 + hash01(9, idx) * 1.1;
    if (part === 0) { d.position.set(l.x, l.topY + h * 0.5 - 0.08, l.z); d.scale.set(1, h, 1); }
    else {
      const side = part === 1 ? -1 : 1;
      d.position.set(l.x + side * 0.32, l.topY + h * (part === 1 ? 0.58 : 0.72), l.z);
      d.scale.set(0.65, h * 0.44, 0.65); d.rotation.z = -side * 0.48;
    }
    c.setHex(idx % 2 === 0 ? 0x16a34a : 0x22c55e);
  });
  addInstancedBatch(group, new THREE.DodecahedronGeometry(1, 0), rockMat, cactusCount, (i, d, c) => {
    const l = ledgeAt(i);
    const s = 0.55 + hash01(12, i) * 0.75;
    d.position.set(l.x + (i % 2 === 0 ? 0.85 : -0.85), l.topY + s * 0.28, l.z + 0.45);
    d.scale.set(s * 1.25, s * 0.72, s); d.rotation.set(hash01(13, i), hash01(14, i), 0);
    c.setHex(i % 2 === 0 ? 0xa85532 : 0x9a4d2a);
  });
}

function buildRooftop(group: THREE.Group, minX: number, span: number): void {
  const count = Math.max(10, Math.ceil(span / 13));
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  const colors = [0x94a3b8, 0xcbd5e1, 0xe29578, 0x64748b];
  const bldg = (i: number) => ({
    x: minX + (i / count) * span, z: -14 - hash01(20, i) * 28,
    h: 10 + hash01(21, i) * 14, w: 6 + hash01(22, i) * 5, depth: 5 + hash01(23, i) * 4,
  });
  addInstancedBatch(group, new THREE.BoxGeometry(1, 1, 1), mat, count, (i, d, c) => {
    const b = bldg(i);
    d.position.set(b.x, -6 + b.h * 0.5, b.z); d.scale.set(b.w, b.h, b.depth); c.setHex(colors[i % colors.length]);
  });
  addInstancedBatch(group, new THREE.BoxGeometry(1, 1, 1), mat, count, (i, d, c) => {
    const b = bldg(i);
    d.position.set(b.x, -6 + b.h + 0.3, b.z); d.scale.set(b.w + 0.4, 0.55, b.depth + 0.4); c.setHex(0xfef08a);
  });
  addInstancedBatch(group, new THREE.CylinderGeometry(0.65, 0.65, 1, 8), mat, Math.ceil(count * 0.7), (i, d, c) => {
    const b = bldg(i);
    d.position.set(b.x, -6 + b.h + 1.4, b.z); d.scale.set(1.2, 1.6, 1.2); c.setHex(0xe2e8f0);
  });
}

function buildHarbor(group: THREE.Group, minX: number, span: number, waterY: number): void {
  const count = Math.max(10, Math.ceil(span / 14));
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  const cols = [0xef4444, 0x14b8a6, 0xfacc15, 0x3b82f6];
  addInstancedBatch(group, new THREE.BoxGeometry(1, 1, 1), mat, count * 2, (i, d, c) => {
    const stack = Math.floor(i / 2); const tier = i % 2;
    d.position.set(minX + (stack / count) * span, -2.5 + tier * 2.3, -12 - (stack % 3) * 6);
    d.scale.set(5.4, 2.2, 2.4); c.setHex(cols[(stack + tier) % cols.length]);
  });
  const cranes = Math.max(4, Math.ceil(count / 2));
  addInstancedBatch(group, new THREE.BoxGeometry(1, 1, 1), mat, cranes, (i, d, c) => {
    d.position.set(minX + (i / cranes) * span + 4, 4.5, -24 - (i % 2) * 8);
    d.scale.set(0.9, 14, 0.9); c.setHex(0xf97316);
  });
  addInstancedBatch(group, new THREE.CylinderGeometry(0.32, 0.5, 1, 6), mat, count, (i, d, c) => {
    d.position.set(minX + (i / count) * span, waterY + 0.65, -5.5 - (i % 3) * 2.5);
    d.scale.set(1, 1.3, 1); c.setHex(i % 2 === 0 ? 0xf43f5e : 0xf8fafc);
  });
}

function buildConstruction(group: THREE.Group, minX: number, span: number): void {
  const count = Math.max(8, Math.ceil(span / 16));
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  addInstancedBatch(group, new THREE.BoxGeometry(1, 1, 1), mat, count, (i, d, c) => {
    d.position.set(minX + (i / count) * span, 2, -16 - (i % 3) * 7); d.scale.set(1.2, 16, 1.2); c.setHex(0xfacc15);
  });
  addInstancedBatch(group, new THREE.BoxGeometry(1, 1, 1), mat, count, (i, d, c) => {
    d.position.set(minX + (i / count) * span + 3, 7.5 + (i % 2) * 2, -16 - (i % 3) * 7);
    d.scale.set(9.5, 0.8, 0.8); c.setHex(i % 2 === 0 ? 0xef4444 : 0xf8fafc);
  });
}

function buildGlacier(group: THREE.Group, minX: number, span: number): void {
  const count = Math.max(10, Math.ceil(span / 14));
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  const peak = (i: number) => ({
    x: minX + (i / count) * span, z: -18 - hash01(31, i) * 26,
    h: 11 + hash01(30, i) * 9, w: 5 + hash01(32, i) * 4,
  });
  addInstancedBatch(group, new THREE.ConeGeometry(1, 1, 6), mat, count, (i, d, c) => {
    const p = peak(i);
    d.position.set(p.x, -4 + p.h * 0.5, p.z); d.scale.set(p.w, p.h, 5); c.setHex(i % 2 === 0 ? 0x38bdf8 : 0x7dd3fc);
  });
  addInstancedBatch(group, new THREE.ConeGeometry(0.65, 1, 6), mat, count, (i, d, c) => {
    const p = peak(i);
    d.position.set(p.x, -4 + p.h * 0.82, p.z); d.scale.set(p.w * 0.45, p.h * 0.36, 2.4); c.setHex(0xf8fafc);
  });
  addInstancedBatch(group, new THREE.ConeGeometry(0.75, 1, 6), mat, count, (i, d, c) => {
    d.position.set(minX + (i / count) * span + 3, 0.5, -5.5 - (i % 3) * 3.5);
    d.scale.set(1.2, 2.6 + (i % 3) * 0.7, 1.2); c.setHex(0x0f766e);
  });
}

function buildVolcano(group: THREE.Group, minX: number, span: number): void {
  const count = Math.max(10, Math.ceil(span / 14));
  const rockMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  const lavaMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const spire = (i: number) => ({
    x: minX + (i / count) * span, z: -16 - hash01(41, i) * 28,
    h: 10 + hash01(40, i) * 10, w: 4.5 + hash01(42, i) * 3.5,
  });
  addInstancedBatch(group, new THREE.ConeGeometry(1, 1, 5), rockMat, count, (i, d, c) => {
    const s = spire(i);
    d.position.set(s.x, -4 + s.h * 0.5, s.z); d.scale.set(s.w, s.h, 4.5); c.setHex(i % 2 === 0 ? 0x292524 : 0x1c1917);
  });
  addInstancedBatch(group, new THREE.ConeGeometry(0.45, 0.8, 5), lavaMat, Math.ceil(count * 0.8), (i, d, c) => {
    const s = spire(i);
    d.position.set(s.x, -4 + s.h * 0.72, s.z + 0.5); d.scale.set(1.6, s.h * 0.45, 1.6); c.setHex(0xfb923c);
  });
}

/** Builds deterministic, flat-shaded low-poly scenery for any of the 6 Fragile Express biomes. */
export function buildBiomeScenery(biome: string, startX: number, finishX: number, waterY: number): THREE.Group {
  const group = new THREE.Group();
  const minX = startX - 25;
  const span = Math.max(80, finishX + 45 - minX);
  if (biome === 'rooftop') buildRooftop(group, minX, span);
  else if (biome === 'harbor') buildHarbor(group, minX, span, waterY);
  else if (biome === 'construction') buildConstruction(group, minX, span);
  else if (biome === 'glacier') buildGlacier(group, minX, span);
  else if (biome === 'volcano') buildVolcano(group, minX, span);
  else buildCanyon(group, minX, span);
  return group;
}

/** Cleanly disposes all unique geometries and materials inside a scenery group. */
export function disposeGroup(group: THREE.Group): void {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (!geos.has(obj.geometry)) { geos.add(obj.geometry); obj.geometry.dispose(); }
    const list = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of list) if (!mats.has(m)) { mats.add(m); m.dispose(); }
  });
  group.clear();
}
