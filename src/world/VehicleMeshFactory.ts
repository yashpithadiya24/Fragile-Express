import * as THREE from 'three';

export interface TeaMopedVisuals {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  rearWheel: THREE.Group;
  frontWheel: THREE.Group;
  cargoMount: THREE.Group;
  cargoSegments: THREE.Group[];
  shadowMesh: THREE.Mesh;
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
  parent.add(mesh);
  return mesh;
}

function makeWheel(
  tireMat: THREE.Material,
  hubMat: THREE.Material,
  spokeMat: THREE.Material,
): THREE.Group {
  const wheel = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), tireMat);
  tire.rotation.x = Math.PI * 0.5;
  tire.castShadow = true;
  wheel.add(tire);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.24, 8), hubMat);
  hub.rotation.x = Math.PI * 0.5;
  wheel.add(hub);

  addBox(wheel, [0.28, 0.05, 0.25], [0, 0, 0], spokeMat, false);
  return wheel;
}

function makeTeacupSegment(
  trimColor: string,
  withTray: boolean,
  porcelainMat: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  if (withTray) {
    const tray = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.32, 0.06, 10),
      new THREE.MeshLambertMaterial({ color: '#CBD5E1' }),
    );
    tray.position.y = 0.03;
    tray.castShadow = true;
    group.add(tray);
  }

  const cupY = withTray ? 0.19 : 0.13;
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.26, 10), porcelainMat);
  cup.position.y = cupY;
  cup.castShadow = true;
  group.add(cup);

  const trim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.205, 0.195, 0.05, 10),
    new THREE.MeshLambertMaterial({ color: trimColor }),
  );
  trim.position.y = cupY + 0.07;
  group.add(trim);

  addBox(group, [0.1, 0.14, 0.05], [-0.21, cupY, 0], porcelainMat, false);
  return group;
}

function makeCakeSegment(): THREE.Group {
  const group = new THREE.Group();
  const sponge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.24, 0.2, 10),
    new THREE.MeshLambertMaterial({ color: '#FEF3C7' }),
  );
  sponge.position.y = 0.1;
  sponge.castShadow = true;
  group.add(sponge);

  const frosting = new THREE.Mesh(
    new THREE.CylinderGeometry(0.23, 0.23, 0.06, 10),
    new THREE.MeshLambertMaterial({ color: '#F8FAFC' }),
  );
  frosting.position.y = 0.22;
  group.add(frosting);

  const berry = new THREE.Mesh(
    new THREE.ConeGeometry(0.08, 0.12, 6),
    new THREE.MeshLambertMaterial({ color: '#F43F5E' }),
  );
  berry.position.y = 0.31;
  group.add(berry);
  return group;
}

function disposeObject3D(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const mat of mats) {
        mat.dispose();
      }
    }
  });
}

/**
 * Builds low-poly procedural Three.js visuals for the Tea Moped, cargo stack, and blob shadow.
 */
export function createTeaMopedVisuals(cargoSlots = 3): TeaMopedVisuals {
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const heroYellow = new THREE.MeshLambertMaterial({ color: '#FACC15' });
  const darkTrim = new THREE.MeshLambertMaterial({ color: '#1E293B' });
  const rackSteel = new THREE.MeshLambertMaterial({ color: '#475569' });
  const headlightMat = new THREE.MeshLambertMaterial({
    color: '#FEF08A',
    emissive: '#FEF08A',
    emissiveIntensity: 0.4,
  });
  const tireMat = new THREE.MeshLambertMaterial({ color: '#111827' });
  const hubMat = new THREE.MeshLambertMaterial({ color: '#E2E8F0' });
  const porcelainMat = new THREE.MeshLambertMaterial({ color: '#F8FAFC' });

  addBox(chassisGroup, [1.35, 0.24, 0.54], [0, -0.02, 0], heroYellow);
  addBox(chassisGroup, [0.32, 0.68, 0.48], [0.56, 0.26, 0], heroYellow, true, -0.22);
  addBox(chassisGroup, [0.75, 0.3, 0.52], [-0.36, 0.14, 0], heroYellow);
  addBox(chassisGroup, [0.58, 0.14, 0.42], [-0.18, 0.34, 0], darkTrim);
  addBox(chassisGroup, [0.12, 0.42, 0.12], [0.48, 0.64, 0], darkTrim, false, -0.2);
  addBox(chassisGroup, [0.1, 0.08, 0.68], [0.44, 0.84, 0], darkTrim, false);
  addBox(chassisGroup, [0.56, 0.06, 0.46], [-0.56, 0.34, 0], rackSteel);

  const headlight = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 8), headlightMat);
  headlight.rotation.z = Math.PI * 0.5;
  headlight.position.set(0.73, 0.44, 0);
  chassisGroup.add(headlight);

  const cargoMount = new THREE.Group();
  cargoMount.position.set(-0.56, 0.37, 0);
  chassisGroup.add(cargoMount);

  const cargoSegments: THREE.Group[] = [];
  let parentGroup: THREE.Group = cargoMount;
  const segmentHeights = [0.32, 0.26, 0.3];

  for (let i = 0; i < cargoSlots; i += 1) {
    const segment =
      i === 0
        ? makeTeacupSegment('#38BDF8', true, porcelainMat)
        : i === 1
          ? makeTeacupSegment('#F59E0B', false, porcelainMat)
          : makeCakeSegment();
    if (i > 0) {
      segment.position.y = segmentHeights[Math.min(i - 1, segmentHeights.length - 1)];
    }
    parentGroup.add(segment);
    cargoSegments.push(segment);
    parentGroup = segment;
  }

  const rearWheel = makeWheel(tireMat, hubMat, darkTrim);
  rearWheel.position.set(-0.8, -0.24, 0);
  root.add(rearWheel);

  const frontWheel = makeWheel(tireMat, hubMat, darkTrim);
  frontWheel.position.set(0.8, -0.24, 0);
  root.add(frontWheel);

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

  return {
    root,
    chassisGroup,
    rearWheel,
    frontWheel,
    cargoMount,
    cargoSegments,
    shadowMesh,
    dispose: () => {
      disposeObject3D(root);
      disposeObject3D(shadowMesh);
    },
  };
}
