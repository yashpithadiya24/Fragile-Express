import * as THREE from 'three';
import { getVehicleSpec, type VehicleId, type VehicleSpec } from '../data/vehicleCatalog';

export interface VehicleModelRig {
  root: THREE.Group;
  cargoGroup: THREE.Group;
  cargoPieces: THREE.Object3D[];
  wheels: THREE.Object3D[];
  dispose: () => void;
}

function mat(color: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.65, metalness: 0.1, ...extra });
}

function box(
  parent: THREE.Object3D,
  size: [number, number, number],
  pos: [number, number, number],
  material: THREE.Material,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...pos);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeWheel(radius: number, tireMat: THREE.Material, hubMat: THREE.Material): THREE.Group {
  const wheel = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.24, 12), tireMat);
  tire.rotation.x = Math.PI * 0.5;
  tire.castShadow = true;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.48, radius * 0.48, 0.26, 8), hubMat);
  hub.rotation.x = Math.PI * 0.5;
  wheel.add(tire, hub);
  return wheel;
}

function buildChassis(
  spec: VehicleSpec,
  primary: THREE.Material,
  accent: THREE.Material,
  dark: THREE.Material,
  glass: THREE.Material,
): { body: THREE.Group; cargoAnchor: [number, number, number]; wheelY: number; wheelR: number } {
  const body = new THREE.Group();
  const len = Math.max(1.4, spec.wheelbase * 0.92);

  if (spec.id === 'tea_moped' || spec.id === 'pizza_trike') {
    box(body, [len * 0.85, 0.24, 0.56], [0, 0, 0], primary);
    box(body, [0.3, 0.62, 0.46], [len * 0.36, 0.26, 0], primary);
    box(body, [0.54, 0.14, 0.42], [-0.14, 0.22, 0], dark);
    box(body, [0.12, 0.34, 0.64], [len * 0.32, 0.62, 0], dark);
    return { body, cargoAnchor: [-len * 0.32, 0.24, 0], wheelY: -0.22, wheelR: 0.32 };
  }

  if (spec.id === 'aquarium_pickup' || spec.id === 'piano_flatbed') {
    box(body, [len, 0.28, 0.96], [0, 0, 0], primary);
    box(body, [len * 0.34, 0.56, 0.92], [len * 0.28, 0.4, 0], primary);
    box(body, [0.12, 0.3, 0.82], [len * 0.44, 0.46, 0], glass);
    box(body, [len * 0.54, 0.1, 0.92], [-len * 0.2, 0.18, 0], accent);
    return { body, cargoAnchor: [-len * 0.22, 0.25, 0], wheelY: -0.26, wheelR: 0.36 };
  }

  if (spec.id === 'crown_limo') {
    box(body, [len * 1.05, 0.34, 0.98], [0, 0.04, 0], primary);
    box(body, [len * 0.62, 0.38, 0.92], [0.1, 0.38, 0], primary);
    box(body, [len * 0.48, 0.22, 0.94], [0.14, 0.42, 0], glass);
    box(body, [len * 1.06, 0.08, 1.02], [0, -0.08, 0], accent);
    return { body, cargoAnchor: [-len * 0.28, 0.24, 0], wheelY: -0.24, wheelR: 0.35 };
  }

  // Vans & buses: fireworks_van, skyscraper_van, bouncy_bus
  box(body, [len, 0.32, 0.98], [0, 0, 0], primary);
  box(body, [len * 0.38, 0.68, 0.94], [len * 0.26, 0.46, 0], primary);
  box(body, [0.14, 0.34, 0.84], [len * 0.44, 0.54, 0], glass);
  box(body, [len * 0.56, 0.1, 0.94], [-len * 0.2, 0.2, 0], accent);
  return { body, cargoAnchor: [-len * 0.2, 0.28, 0], wheelY: -0.26, wheelR: 0.36 };
}

function buildCargoPiece(
  id: VehicleId,
  index: number,
  primary: THREE.Material,
  accent: THREE.Material,
  dark: THREE.Material,
  glass: THREE.Material,
): { piece: THREE.Group; stepY: number } {
  const g = new THREE.Group();
  if (id === 'tea_moped') {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.15, 0.26, 10), mat(0xf8fafc));
    cup.position.y = 0.13;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.21, 0.06, 10), index === 2 ? mat(0xf43f5e) : accent);
    rim.position.y = 0.24;
    g.add(cup, rim);
    return { piece: g, stepY: 0.28 };
  }
  if (id === 'fireworks_van') {
    box(g, [0.68, 0.34, 0.68], [0, 0.17, 0], index % 2 === 0 ? primary : accent);
    const fuse = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 6), mat(0xfde047));
    fuse.position.set(0.18, 0.42, 0);
    g.add(fuse);
    return { piece: g, stepY: 0.35 };
  }
  if (id === 'aquarium_pickup') {
    box(g, [0.88, 0.28, 0.72], [0, 0.14, 0], glass);
    if (index === 1) {
      const fish = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), accent);
      fish.position.set(0, 0.14, 0);
      g.add(fish);
    }
    return { piece: g, stepY: 0.28 };
  }
  if (id === 'pizza_trike') {
    box(g, [0.62, 0.16, 0.62], [0, 0.08, 0], index % 2 === 0 ? accent : primary);
    box(g, [0.64, 0.03, 0.64], [0, 0.15, 0], mat(0xef4444));
    return { piece: g, stepY: 0.18 };
  }
  if (id === 'skyscraper_van') {
    box(g, [0.64, 0.26, 0.64], [0, 0.13, 0], mat(0x64748b));
    box(g, [0.66, 0.08, 0.52], [0, 0.14, 0], accent);
    return { piece: g, stepY: 0.27 };
  }
  if (id === 'bouncy_bus') {
    box(g, [0.76, 0.28, 0.76], [0, 0.14, 0], index % 2 === 0 ? primary : accent);
    if (index === 3) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.36, 8), accent);
      spire.position.y = 0.44;
      g.add(spire);
    }
    return { piece: g, stepY: 0.29 };
  }
  if (id === 'piano_flatbed') {
    box(g, [0.95 - index * 0.14, 0.24, 0.78], [0, 0.12, 0], dark);
    if (index === 0) box(g, [0.22, 0.08, 0.72], [0.42, 0.14, 0], accent);
    return { piece: g, stepY: 0.25 };
  }
  // crown_limo
  const tier = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28 - index * 0.04, 0),
    index === 2 ? mat(0x38bdf8) : accent,
  );
  tier.position.y = 0.22;
  g.add(tier);
  return { piece: g, stepY: 0.34 };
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
  const glass = mat(0xbae6fd, { transparent: true, opacity: 0.6 });
  const tireMat = mat(0x111827);
  const hubMat = mat(0xe2e8f0);

  const { body, cargoAnchor, wheelY, wheelR } = buildChassis(spec, primary, accent, dark, glass);
  root.add(body);

  const wheels: THREE.Object3D[] = [];
  const halfWb = spec.wheelbase * 0.42;
  const wheelCoords: [number, number][] =
    spec.id === 'pizza_trike'
      ? [[-halfWb, -0.26], [-halfWb, 0.26], [halfWb, 0]]
      : [[-halfWb, 0], [halfWb, 0]];
  for (const [wx, wz] of wheelCoords) {
    const wheel = makeWheel(wheelR, tireMat, hubMat);
    wheel.position.set(wx, wheelY, wz);
    root.add(wheel);
    wheels.push(wheel);
  }

  const cargoGroup = new THREE.Group();
  cargoGroup.position.set(...cargoAnchor);
  root.add(cargoGroup);

  const cargoPieces: THREE.Object3D[] = [];
  let cursorY = 0;
  for (let i = 0; i < spec.cargoSlots; i += 1) {
    const { piece, stepY } = buildCargoPiece(spec.id, i, primary, accent, dark, glass);
    piece.position.y = cursorY;
    cursorY += stepY;
    cargoGroup.add(piece);
    cargoPieces.push(piece);
  }

  const dispose = (): void => {
    const mats = new Set<THREE.Material>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const list = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of list) mats.add(m);
      }
    });
    for (const m of mats) m.dispose();
  };

  return { root, cargoGroup, cargoPieces, wheels, dispose };
}
