import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { WORLD1_STAGES, type RoadSegmentSpec, type StageDefinition } from '../data/world1Stages';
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

export interface BuiltTrack {
  stage: StageDefinition;
  group: THREE.Group;
  dispose: () => void;
}

function addTerrainBox(
  physics: PhysicsWorld,
  bodies: RAPIER.RigidBody[],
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
  const { body } = physics.createStaticBox(
    x,
    y,
    width * 0.5,
    height * 0.5,
    depth * 0.5,
    angleZ,
    0.9,
  );
  bodies.push(body);

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), sideMat);
  mesh.position.set(x, y, 0);
  mesh.rotation.z = angleZ;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  group.add(mesh);

  const capHeight = 0.14;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(width, capHeight, depth + 0.04), topMat);
  const offset = height * 0.5 - capHeight * 0.5;
  cap.position.set(x - Math.sin(angleZ) * offset, y + Math.cos(angleZ) * offset, 0);
  cap.rotation.z = angleZ;
  cap.castShadow = false;
  cap.receiveShadow = true;
  group.add(cap);
}

function addRoadSegment(
  physics: PhysicsWorld,
  bodies: RAPIER.RigidBody[],
  group: THREE.Group,
  seg: RoadSegmentSpec,
  topMat: THREE.Material,
  sideMat: THREE.Material,
): void {
  const dx = seg.xEnd - seg.xStart;
  const dy = seg.yEnd - seg.yStart;
  const overlap = Math.abs(dy) > 0.001 ? 0.12 : 0.04;
  const length = Math.hypot(dx, dy) + overlap;
  const angleZ = Math.atan2(dy, dx);
  const thickness = 2.0;
  const midX = (seg.xStart + seg.xEnd) * 0.5;
  const midY = (seg.yStart + seg.yEnd) * 0.5;
  const cx = midX + Math.sin(angleZ) * (thickness * 0.5);
  const cy = midY - Math.cos(angleZ) * (thickness * 0.5);
  addTerrainBox(physics, bodies, group, cx, cy, length, thickness, 4.4, angleZ, topMat, sideMat);
}

function addArch(group: THREE.Group, x: number, groundY: number, checkered: boolean): void {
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

function getGroundYAt(segments: readonly RoadSegmentSpec[], x: number): number {
  for (const seg of segments) {
    if (x >= seg.xStart && x <= seg.xEnd) {
      const t = (x - seg.xStart) / Math.max(0.001, seg.xEnd - seg.xStart);
      return seg.yStart + (seg.yEnd - seg.yStart) * t;
    }
  }
  return 0;
}

function addCanyonScenery(group: THREE.Group, stage: StageDefinition): void {
  const span = Math.max(60, stage.finishX - stage.startX + 40);
  const centerX = (stage.startX + stage.finishX) * 0.5;
  const river = new THREE.Mesh(
    new THREE.PlaneGeometry(span, 20),
    new THREE.MeshLambertMaterial({ color: '#0EA5E9' }),
  );
  river.rotation.x = -Math.PI * 0.5;
  river.position.set(centerX, stage.fallY - 1.0, -2);
  group.add(river);

  const count = Math.max(5, Math.ceil(span / 22));
  const mesaGeo = new THREE.BoxGeometry(1, 1, 1);
  const mesaMat = new THREE.MeshLambertMaterial({ color: '#FFFFFF' });
  const mesas = new THREE.InstancedMesh(mesaGeo, mesaMat, count);
  const dummy = new THREE.Object3D();
  const mesaColor = new THREE.Color();

  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const mx = stage.startX - 4 + t * (stage.finishX - stage.startX + 12);
    const my = -1.5 + (i % 2) * 1.0;
    const mz = -22 - (i % 3) * 5;
    dummy.position.set(mx, my, mz);
    dummy.scale.set(11 + (i % 3) * 2.2, 8 + (i % 2) * 3.5, 6 + (i % 3));
    dummy.updateMatrix();
    mesas.setMatrixAt(i, dummy.matrix);
    mesas.setColorAt(i, mesaColor.set(i % 2 === 0 ? '#C26D3A' : '#D97706'));
  }

  mesas.instanceMatrix.needsUpdate = true;
  if (mesas.instanceColor) mesas.instanceColor.needsUpdate = true;
  group.add(mesas);
}

/**
 * Builds any World 1 StageDefinition into Rapier static bodies and Three.js meshes.
 */
export function buildStage(
  stage: StageDefinition,
  physics: PhysicsWorld,
  scene?: THREE.Scene,
): BuiltTrack {
  const group = new THREE.Group();
  const bodies: RAPIER.RigidBody[] = [];
  const sandTop = new THREE.MeshLambertMaterial({ color: '#F59E0B' });
  const canyonWall = new THREE.MeshLambertMaterial({ color: '#D97706' });

  for (const seg of stage.segments) {
    addRoadSegment(physics, bodies, group, seg, sandTop, canyonWall);
  }

  addArch(group, stage.startX, getGroundYAt(stage.segments, stage.startX), false);
  addArch(group, stage.finishX, getGroundYAt(stage.segments, stage.finishX), true);
  addCanyonScenery(group, stage);
  scene?.add(group);

  const dispose = (): void => {
    scene?.remove(group);
    for (const body of bodies) {
      if (body.isValid()) {
        physics.raw.removeRigidBody(body);
      }
    }
    bodies.length = 0;

    const disposedMats = new Set<THREE.Material>();
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (!disposedMats.has(mat)) {
            disposedMats.add(mat);
            mat.dispose();
          }
        }
      }
    });
  };

  return { stage, group, dispose };
}

/**
 * Compatibility wrapper building Stage 1 with the legacy Stage1Layout contract.
 */
export function buildStage1(physics: PhysicsWorld, scene?: THREE.Scene): Stage1Build {
  const s1 = WORLD1_STAGES[0];
  const built = buildStage(s1, physics, scene);
  const bridge = s1.bridges[0];
  const spring = s1.springs[0];

  const layout: Stage1Layout = {
    startX: s1.startX,
    startY: s1.startY,
    finishX: s1.finishX,
    fallY: s1.fallY,
    parTimeSeconds: s1.parTimeSeconds,
    bridgeStartX: bridge?.startX ?? 34,
    bridgePlanks: bridge?.planks ?? 6,
    bridgeY: bridge?.y ?? 1.4,
    springX: spring?.x ?? 58,
    springY: spring?.y ?? 1.4,
  };

  return { layout, group: built.group, dispose: built.dispose };
}
