import * as THREE from 'three';
import type { PhysicsWorld } from '../physics/PhysicsWorld';

export interface Stage1Layout {
  startX: number;
  startY: number;
  finishX: number;
  fallY: number;
  parTimeSeconds: number;
  bridgeStartX: number;
  bridgePlanks: number;
  bridgeY: number;
  springX: number;
  springY: number;
}

export interface Stage1Build {
  layout: Stage1Layout;
  group: THREE.Group;
  dispose: () => void;
}

function addTerrainBox(
  physics: PhysicsWorld,
  group: THREE.Group,
  x: number,
  y: number,
  width: number,
  height: number,
  depth: number,
  angleZ: number,
  topMat: THREE.Material,
  sideMat: THREE.Material,
): void {
  physics.createStaticBox(x, y, width * 0.5, height * 0.5, depth * 0.5, angleZ, 0.9);

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), sideMat);
  mesh.position.set(x, y, 0);
  mesh.rotation.z = angleZ;
  mesh.receiveShadow = true;
  group.add(mesh);

  const capHeight = 0.14;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(width, capHeight, depth + 0.04), topMat);
  const offset = height * 0.5 - capHeight * 0.5;
  cap.position.set(
    x - Math.sin(angleZ) * offset,
    y + Math.cos(angleZ) * offset,
    0,
  );
  cap.rotation.z = angleZ;
  cap.receiveShadow = true;
  group.add(cap);
}

function addRampSegment(
  physics: PhysicsWorld,
  group: THREE.Group,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  topMat: THREE.Material,
  sideMat: THREE.Material,
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.hypot(dx, dy) + 0.12;
  const angleZ = Math.atan2(dy, dx);
  const thickness = 2.0;
  const midX = (x1 + x2) * 0.5;
  const midY = (y1 + y2) * 0.5;
  const cx = midX + Math.sin(angleZ) * (thickness * 0.5);
  const cy = midY - Math.cos(angleZ) * (thickness * 0.5);

  addTerrainBox(physics, group, cx, cy, length, thickness, 4.4, angleZ, topMat, sideMat);
}

function addArch(
  group: THREE.Group,
  x: number,
  groundY: number,
  checkered: boolean,
): void {
  const postMat = new THREE.MeshLambertMaterial({ color: '#1E293B' });
  for (const z of [-2.0, 2.0]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.2, 0.28), postMat);
    post.position.set(x, groundY + 2.1, z);
    post.castShadow = true;
    group.add(post);
  }

  if (!checkered) {
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.85, 4.4),
      new THREE.MeshLambertMaterial({ color: '#FACC15' }),
    );
    banner.position.set(x, groundY + 3.9, 0);
    banner.castShadow = true;
    group.add(banner);
    return;
  }

  const darkMat = new THREE.MeshLambertMaterial({ color: '#111827' });
  const lightMat = new THREE.MeshLambertMaterial({ color: '#F8FAFC' });
  const cols = 8;
  const cellZ = 4.4 / cols;
  for (let c = 0; c < cols; c += 1) {
    for (let r = 0; r < 2; r += 1) {
      const tile = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.45, cellZ),
        (c + r) % 2 === 0 ? darkMat : lightMat,
      );
      tile.position.set(x, groundY + 3.65 + r * 0.45, -2.2 + (c + 0.5) * cellZ);
      tile.castShadow = true;
      group.add(tile);
    }
  }
}

function addCanyonScenery(group: THREE.Group): void {
  const river = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 18),
    new THREE.MeshLambertMaterial({ color: '#0EA5E9' }),
  );
  river.rotation.x = -Math.PI * 0.5;
  river.position.set(40, -6.5, -2);
  group.add(river);

  const mesaGeo = new THREE.BoxGeometry(1, 1, 1);
  const mesaMat = new THREE.MeshLambertMaterial({ color: '#FFFFFF' });
  const specs: Array<[number, number, number, number, number, number, string]> = [
    [4, -1.5, -22, 11, 8, 6, '#C26D3A'],
    [22, -0.5, -28, 13, 11, 7, '#D97706'],
    [42, -2.0, -34, 16, 9, 8, '#C26D3A'],
    [64, -0.5, -26, 12, 12, 6, '#D97706'],
    [86, -1.5, -24, 14, 9, 7, '#C26D3A'],
  ];

  const mesas = new THREE.InstancedMesh(mesaGeo, mesaMat, specs.length);
  const dummy = new THREE.Object3D();
  const mesaColor = new THREE.Color();
  specs.forEach(([x, y, z, sx, sy, sz, color], i) => {
    dummy.position.set(x, y, z);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    mesas.setMatrixAt(i, dummy.matrix);
    mesas.setColorAt(i, mesaColor.set(color));
  });
  mesas.instanceMatrix.needsUpdate = true;
  if (mesas.instanceColor) {
    mesas.instanceColor.needsUpdate = true;
  }
  group.add(mesas);
}

/**
 * Builds Stage 1 ("Sunlit Canyon") static terrain, ramp, canyon river, scenery, and arches.
 */
export function buildStage1(physics: PhysicsWorld, scene: THREE.Scene): Stage1Build {
  const layout: Stage1Layout = {
    startX: 0,
    startY: 0.9,
    finishX: 90,
    fallY: -5.5,
    parTimeSeconds: 12.0,
    bridgeStartX: 34,
    bridgePlanks: 6,
    bridgeY: 1.4,
    springX: 58,
    springY: 1.4,
  };

  const group = new THREE.Group();
  const sandTop = new THREE.MeshLambertMaterial({ color: '#F59E0B' });
  const canyonWall = new THREE.MeshLambertMaterial({ color: '#D97706' });

  // 1. Starting flat runway (x: -6 .. 16, top y = 0)
  addTerrainBox(physics, group, 5, -1.0, 22, 2.0, 4.4, 0, sandTop, canyonWall);
  addArch(group, -2, 0, false);

  // 2. Gentle warm-up ramp (x: 16 .. 24 -> y = 1.4) + landing deck (x: 24 .. 34)
  addRampSegment(physics, group, 16, 0, 24, 1.4, sandTop, canyonWall);
  addTerrainBox(physics, group, 29, 0.4, 10.1, 2.0, 4.4, 0, sandTop, canyonWall);

  // 3. Mid-road section (x: 46 .. 73, top y = 1.4) containing Hidden Spring at x = 58
  addTerrainBox(physics, group, 59.5, 0.4, 27.1, 2.0, 4.4, 0, sandTop, canyonWall);

  // 4. Final gentle crest (x: 73 .. 82) + finish straight (x: 82 .. 98, top y = 1.4)
  addRampSegment(physics, group, 73, 1.4, 77.5, 1.85, sandTop, canyonWall);
  addRampSegment(physics, group, 77.5, 1.85, 82, 1.4, sandTop, canyonWall);
  addTerrainBox(physics, group, 90, 0.4, 16.1, 2.0, 4.4, 0, sandTop, canyonWall);
  addArch(group, layout.finishX, 1.4, true);

  addCanyonScenery(group);
  scene.add(group);

  const dispose = (): void => {
    scene.remove(group);
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          mat.dispose();
        }
      }
    });
  };

  return { layout, group, dispose };
}
