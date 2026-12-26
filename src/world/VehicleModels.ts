import * as THREE from 'three';
import { getVehicleSpec, type VehicleId, type VehicleSpec } from '../data/vehicleCatalog';
import { buildCourierRider, buildSpringCargoMount, buildStyledCargoSegment } from './RiderAndCargoFactory';

export interface VehicleModelRig {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  riderGroup: THREE.Group;
  cargoGroup: THREE.Group;
  cargoPieces: THREE.Object3D[];
  wheels: THREE.Object3D[];
  setCargoCount: (remaining: number) => void;
  setBodyColor: (color: THREE.ColorRepresentation) => void;
  syncPose: (x: number, y: number, pitch: number, wheelSpin?: number) => void;
  dispose: () => void;
}

function mat(color: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.58, metalness: 0.12, ...extra });
}

function box(
  parent: THREE.Object3D,
  size: [number, number, number],
  pos: [number, number, number],
  material: THREE.Material,
  rotZ = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...pos);
  mesh.rotation.z = rotZ;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeWheel(radius: number, tireMat: THREE.Material, hubMat: THREE.Material, rimMat: THREE.Material): THREE.Group {
  const wheel = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.24, 14), tireMat);
  tire.rotation.x = Math.PI * 0.5;
  tire.castShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.72, radius * 0.085, 6, 14), rimMat);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.46, radius * 0.46, 0.26, 10), hubMat);
  hub.rotation.x = Math.PI * 0.5;
  wheel.add(tire, rim, hub);
  box(wheel, [radius * 0.85, radius * 0.16, 0.27], [0, 0, 0], rimMat);
  return wheel;
}

function addLights(
  body: THREE.Object3D,
  frontX: number,
  frontY: number,
  rearX: number,
  rearY: number,
  headMat: THREE.Material,
  tailMat: THREE.Material,
): void {
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.09, 8), headMat);
  head.rotation.z = Math.PI * 0.5;
  head.position.set(frontX, frontY, 0);
  body.add(head);
  box(body, [0.08, 0.1, 0.32], [rearX, rearY, 0], tailMat);
}

interface ChassisLayout {
  body: THREE.Group;
  riderPos: [number, number, number];
  compactCab: boolean;
  cargoAnchor: [number, number, number];
  wheelY: number;
  wheelR: number;
}

function buildChassis(
  spec: VehicleSpec,
  primary: THREE.Material,
  accent: THREE.Material,
  dark: THREE.Material,
  glass: THREE.Material,
  headMat: THREE.Material,
  tailMat: THREE.Material,
): ChassisLayout {
  const body = new THREE.Group();
  const len = Math.max(1.4, spec.wheelbase * 0.92);

  if (spec.id === 'tea_moped' || spec.id === 'pizza_trike') {
    box(body, [len * 0.84, 0.22, 0.54], [0, -0.02, 0], primary);
    box(body, [0.3, 0.64, 0.48], [len * 0.35, 0.26, 0], primary, -0.22);
    box(body, [0.68, 0.24, 0.48], [-len * 0.22, 0.12, 0], primary);
    box(body, [0.48, 0.12, 0.4], [-0.08, 0.28, 0], dark);
    box(body, [0.1, 0.38, 0.12], [len * 0.3, 0.62, 0], dark, -0.2);
    box(body, [0.09, 0.07, 0.66], [len * 0.28, 0.82, 0], dark);
    box(body, [0.44, 0.12, 0.38], [len * 0.38, -0.04, 0], accent, -0.15);
    addLights(body, len * 0.48, 0.46, -len * 0.52, 0.18, headMat, tailMat);
    return { body, riderPos: [-0.06, 0.34, 0], compactCab: false, cargoAnchor: [-len * 0.36, 0.26, 0], wheelY: -0.24, wheelR: 0.32 };
  }

  if (spec.id === 'crown_limo') {
    box(body, [len * 1.04, 0.3, 0.98], [0, 0.02, 0], primary);
    box(body, [len * 0.56, 0.08, 0.92], [len * 0.1, 0.56, 0], primary);
    box(body, [len * 0.48, 0.26, 0.84], [len * 0.12, 0.39, 0], glass);
    box(body, [len * 1.06, 0.08, 1.02], [0, -0.09, 0], accent);
    addLights(body, len * 0.53, 0.12, -len * 0.53, 0.14, headMat, tailMat);
    return { body, riderPos: [len * 0.26, 0.2, 0.06], compactCab: true, cargoAnchor: [-len * 0.28, 0.18, 0], wheelY: -0.25, wheelR: 0.35 };
  }

  // Pickups, flatbeds, vans & buses with open-window cab and rear cargo deck
  const isTruck = spec.id === 'aquarium_pickup' || spec.id === 'piano_flatbed';
  const roofY = isTruck ? 0.72 : 0.78;
  box(body, [len, isTruck ? 0.26 : 0.28, 0.98], [0, 0, 0], primary);
  box(body, [len * 0.36, 0.26, 0.94], [len * 0.27, 0.25, 0], primary);
  box(body, [len * 0.36, 0.08, 0.95], [len * 0.25, roofY, 0], primary);
  box(body, [0.09, roofY - 0.36, 0.9], [len * 0.1, (roofY + 0.36) * 0.5, 0], primary);
  box(body, [0.1, 0.35, 0.84], [len * 0.43, 0.54, 0], glass, -0.15);
  box(body, [len * 0.55, 0.09, 0.94], [-len * 0.21, 0.19, 0], accent);
  box(body, [0.35, 0.12, 1.02], [-len * 0.34, -0.02, 0], dark);
  box(body, [0.35, 0.12, 1.02], [len * 0.34, -0.02, 0], dark);
  addLights(body, len * 0.5, 0.12, -len * 0.5, 0.14, headMat, tailMat);
  return {
    body,
    riderPos: [len * 0.26, isTruck ? 0.28 : 0.32, 0.06],
    compactCab: true,
    cargoAnchor: [-len * 0.23, isTruck ? 0.23 : 0.24, 0],
    wheelY: -0.26,
    wheelR: 0.36,
  };
}

/**
 * Creates a stylized low-poly 3D model rig for any of the 8 unlockable vehicles.
 */
export function createVehicleModel(vehicleId: VehicleId, paintOverride?: number): VehicleModelRig {
  const spec = getVehicleSpec(vehicleId);
  const root = new THREE.Group();
  const primary = mat(paintOverride ?? spec.primaryColor);
  const accent = mat(spec.accentColor);
  const dark = mat(0x1e293b);
  const rimMat = mat(0x94a3b8, { metalness: 0.35, roughness: 0.4 });
  const glass = mat(0xbae6fd, { transparent: true, opacity: 0.48 });
  const tireMat = mat(0x111827);
  const hubMat = mat(0xe2e8f0);
  const headMat = mat(0xfef08a, { emissive: 0xfde047, emissiveIntensity: 0.65 });
  const tailMat = mat(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 0.5 });

  const { body, riderPos, compactCab, cargoAnchor, wheelY, wheelR } = buildChassis(
    spec, primary, accent, dark, glass, headMat, tailMat,
  );
  root.add(body);

  const riderGroup = buildCourierRider(compactCab);
  riderGroup.position.set(...riderPos);
  body.add(riderGroup);

  const wheels: THREE.Object3D[] = [];
  const halfWb = spec.wheelbase * 0.42;
  const wheelCoords: [number, number][] =
    spec.id === 'pizza_trike' ? [[-halfWb, -0.26], [-halfWb, 0.26], [halfWb, 0]] : [[-halfWb, 0], [halfWb, 0]];
  for (const [wx, wz] of wheelCoords) {
    const wheel = makeWheel(wheelR, tireMat, hubMat, rimMat);
    wheel.position.set(wx, wheelY, wz);
    root.add(wheel);
    wheels.push(wheel);
  }

  const cargoGroup = new THREE.Group();
  cargoGroup.position.set(...cargoAnchor);
  root.add(cargoGroup);
  cargoGroup.add(buildSpringCargoMount());

  const cargoPieces: THREE.Object3D[] = [];
  let cursorY = 0.245;
  for (let i = 0; i < spec.cargoSlots; i += 1) {
    const seg = buildStyledCargoSegment(spec.id, i, spec.cargoSlots);
    seg.position.y = cursorY;
    cursorY += (seg.userData.stackHeight as number) || 0.24;
    cargoGroup.add(seg);
    cargoPieces.push(seg);
  }

  const dispose = (): void => {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        geos.add(obj.geometry);
        const list = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of list) mats.add(m);
      }
    });
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
  };

  return {
    root,
    chassisGroup: body,
    riderGroup,
    cargoGroup,
    cargoPieces,
    wheels,
    setCargoCount: (n: number) => cargoPieces.forEach((p, i) => { p.visible = i < n; }),
    setBodyColor: (c: THREE.ColorRepresentation) => { primary.color.set(c); },
    syncPose: (x: number, y: number, pitch: number, wheelSpin = 0) => {
      root.position.set(x, y, 0);
      root.rotation.z = pitch;
      for (const w of wheels) w.rotation.z = -wheelSpin;
      riderGroup.rotation.z = THREE.MathUtils.clamp(-pitch * 0.25, -0.2, 0.2);
    },
    dispose,
  };
}
