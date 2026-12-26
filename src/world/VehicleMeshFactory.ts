import * as THREE from 'three';
import type { VehicleId } from '../data/vehicleCatalog';
import { buildCourierRider, buildSpringCargoMount, buildStyledCargoSegment } from './RiderAndCargoFactory';
import { createVehicleModel } from './VehicleModels';

export interface TeaMopedVisuals {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  riderGroup: THREE.Group;
  rearWheel: THREE.Group;
  frontWheel: THREE.Group;
  cargoMount: THREE.Group;
  cargoSegments: THREE.Group[];
  shadowMesh: THREE.Mesh;
  setCargoCount: (remaining: number) => void;
  setBodyColor: (color: THREE.ColorRepresentation) => void;
  syncPose: (x: number, y: number, pitch: number, wheelSpin?: number, cargoAngles?: number[]) => void;
  dispose: () => void;
}

function addBox(
  parent: THREE.Object3D,
  size: [number, number, number],
  pos: [number, number, number],
  mat: THREE.Material,
  castShadow = true,
  rotZ = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
  mesh.position.set(...pos);
  mesh.rotation.z = rotZ;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeWheel(
  tireMat: THREE.Material,
  hubMat: THREE.Material,
  rimMat: THREE.Material,
): THREE.Group {
  const wheel = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14), tireMat);
  tire.rotation.x = Math.PI * 0.5;
  tire.castShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.028, 6, 14), rimMat);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.24, 10), hubMat);
  hub.rotation.x = Math.PI * 0.5;
  wheel.add(tire, rim, hub);
  addBox(wheel, [0.27, 0.05, 0.25], [0, 0, 0], rimMat, false);
  return wheel;
}

function makeShadowMesh(): THREE.Mesh {
  const shadowMesh = new THREE.Mesh(
    new THREE.CircleGeometry(1.15, 16),
    new THREE.MeshBasicMaterial({
      color: '#0f172a',
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    }),
  );
  shadowMesh.rotation.x = -Math.PI * 0.5;
  shadowMesh.position.set(0, 0.02, 0);
  return shadowMesh;
}

function disposeTree(obj: THREE.Object3D): void {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      geos.add(child.geometry);
      const list = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of list) mats.add(m);
    }
  });
  for (const g of geos) g.dispose();
  for (const m of mats) m.dispose();
}

/**
 * Builds stylized procedural Three.js visuals for the hero Tea Moped with chained leaning cargo.
 */
export function createTeaMopedVisuals(cargoSlots = 3): TeaMopedVisuals {
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const heroRed = new THREE.MeshLambertMaterial({ color: '#EF4444' });
  const accentCream = new THREE.MeshLambertMaterial({ color: '#FACC15' });
  const darkTrim = new THREE.MeshLambertMaterial({ color: '#1E293B' });
  const rackSteel = new THREE.MeshLambertMaterial({ color: '#64748B' });
  const headlightMat = new THREE.MeshLambertMaterial({
    color: '#FEF08A',
    emissive: '#FDE047',
    emissiveIntensity: 0.6,
  });
  const taillightMat = new THREE.MeshLambertMaterial({
    color: '#EF4444',
    emissive: '#DC2626',
    emissiveIntensity: 0.5,
  });
  const tireMat = new THREE.MeshLambertMaterial({ color: '#111827' });
  const hubMat = new THREE.MeshLambertMaterial({ color: '#E2E8F0' });

  // Scooter deck, sculpted front apron + rounded fender, rear cowling, seat, handlebars & lights
  addBox(chassisGroup, [1.35, 0.22, 0.54], [0, -0.02, 0], heroRed);
  addBox(chassisGroup, [0.3, 0.68, 0.48], [0.55, 0.26, 0], heroRed, true, -0.22);
  addBox(chassisGroup, [0.46, 0.12, 0.4], [0.68, -0.04, 0], accentCream, true, -0.15);
  addBox(chassisGroup, [0.74, 0.28, 0.5], [-0.36, 0.14, 0], heroRed);
  addBox(chassisGroup, [0.52, 0.14, 0.42], [-0.14, 0.32, 0], darkTrim);
  addBox(chassisGroup, [0.11, 0.4, 0.12], [0.48, 0.64, 0], darkTrim, false, -0.2);
  addBox(chassisGroup, [0.1, 0.08, 0.68], [0.44, 0.84, 0], darkTrim, false);
  addBox(chassisGroup, [0.54, 0.05, 0.44], [-0.56, 0.34, 0], rackSteel);
  addBox(chassisGroup, [0.08, 0.1, 0.28], [-0.76, 0.16, 0], taillightMat, false);

  const headlight = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 10), headlightMat);
  headlight.rotation.z = Math.PI * 0.5;
  headlight.position.set(0.73, 0.44, 0);
  chassisGroup.add(headlight);

  const riderGroup = buildCourierRider(false);
  riderGroup.position.set(-0.08, 0.38, 0);
  chassisGroup.add(riderGroup);

  const cargoMount = new THREE.Group();
  cargoMount.position.set(-0.56, 0.36, 0);
  chassisGroup.add(cargoMount);
  cargoMount.add(buildSpringCargoMount());

  const cargoSegments: THREE.Group[] = [];
  let parentGroup: THREE.Group = cargoMount;
  let prevStep = 0.24;

  for (let i = 0; i < cargoSlots; i += 1) {
    const segment = buildStyledCargoSegment('tea_moped', i, cargoSlots);
    segment.position.y = prevStep;
    prevStep = (segment.userData.stackHeight as number) || 0.25;
    parentGroup.add(segment);
    cargoSegments.push(segment);
    parentGroup = segment;
  }

  const rearWheel = makeWheel(tireMat, hubMat, rackSteel);
  rearWheel.position.set(-0.8, -0.24, 0);
  root.add(rearWheel);

  const frontWheel = makeWheel(tireMat, hubMat, rackSteel);
  frontWheel.position.set(0.8, -0.24, 0);
  root.add(frontWheel);

  const shadowMesh = makeShadowMesh();

  const setCargoCount = (remaining: number): void => {
    for (let i = 0; i < cargoSegments.length; i += 1) {
      cargoSegments[i].visible = i < remaining;
    }
  };

  const setBodyColor = (color: THREE.ColorRepresentation): void => {
    heroRed.color.set(color);
  };

  const syncPose = (
    x: number,
    y: number,
    pitch: number,
    wheelSpin = 0,
    cargoAngles: number[] = [],
  ): void => {
    root.position.set(x, y, 0);
    root.rotation.z = pitch;
    rearWheel.rotation.z = -wheelSpin;
    frontWheel.rotation.z = -wheelSpin;
    riderGroup.rotation.z = THREE.MathUtils.clamp(-pitch * 0.25, -0.2, 0.2);
    shadowMesh.position.set(x, 0.02, 0);
    for (let i = 0; i < cargoSegments.length; i += 1) {
      const a = cargoAngles[i] ?? 0;
      cargoSegments[i].rotation.z = i === 0 ? a : a - (cargoAngles[i - 1] ?? 0);
    }
  };

  return {
    root,
    chassisGroup,
    riderGroup,
    rearWheel,
    frontWheel,
    cargoMount,
    cargoSegments,
    shadowMesh,
    setCargoCount,
    setBodyColor,
    syncPose,
    dispose: () => {
      disposeTree(root);
      disposeTree(shadowMesh);
    },
  };
}

/**
 * Builds runtime visuals for any of the 8 catalog vehicles via VehicleModels.
 */
export function createVehicleVisuals(vehicleId: VehicleId, paintOverride?: number): TeaMopedVisuals {
  if (vehicleId === 'tea_moped' && paintOverride === undefined) {
    return createTeaMopedVisuals(3);
  }
  const rig = createVehicleModel(vehicleId, paintOverride);
  const shadowMesh = makeShadowMesh();
  const rearWheel = (rig.wheels[0] as THREE.Group) ?? new THREE.Group();
  const frontWheel = (rig.wheels[rig.wheels.length - 1] as THREE.Group) ?? rearWheel;
  const cargoSegments = rig.cargoPieces.filter((p): p is THREE.Group => p instanceof THREE.Group);

  return {
    root: rig.root,
    chassisGroup: rig.chassisGroup,
    riderGroup: rig.riderGroup,
    rearWheel,
    frontWheel,
    cargoMount: rig.cargoGroup,
    cargoSegments,
    shadowMesh,
    setCargoCount: rig.setCargoCount,
    setBodyColor: rig.setBodyColor,
    syncPose: (x, y, pitch, wheelSpin = 0, cargoAngles = []) => {
      rig.syncPose(x, y, pitch, wheelSpin);
      shadowMesh.position.set(x, 0.02, 0);
      for (let i = 0; i < cargoSegments.length; i += 1) {
        cargoSegments[i].rotation.z = cargoAngles[i] ?? 0;
      }
    },
    dispose: () => {
      rig.dispose();
      disposeTree(shadowMesh);
    },
  };
}
