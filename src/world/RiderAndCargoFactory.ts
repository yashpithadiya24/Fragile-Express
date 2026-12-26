import * as THREE from 'three';

function addPart(
  parent: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  pos: [number, number, number],
  rotZ = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.z = rotZ;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function buildCourierRider(compactCab = false): THREE.Group {
  const rider = new THREE.Group();
  rider.name = 'courier-rider';

  const helmetMat = new THREE.MeshLambertMaterial({ color: '#FACC15' });
  const visorMat = new THREE.MeshLambertMaterial({ color: '#0F172A' });
  const skinMat = new THREE.MeshLambertMaterial({ color: '#FDBA74' });
  const shirtMat = new THREE.MeshLambertMaterial({ color: '#F97316' });
  const satchelMat = new THREE.MeshLambertMaterial({ color: '#D97706' });
  const jeansMat = new THREE.MeshLambertMaterial({ color: '#1D4ED8' });
  const bootMat = new THREE.MeshLambertMaterial({ color: '#1E293B' });

  if (compactCab) {
    addPart(rider, new THREE.BoxGeometry(0.28, 0.24, 0.34), shirtMat, [0, 0.12, 0], -0.1);
    addPart(rider, new THREE.SphereGeometry(0.14, 10, 8), skinMat, [0.02, 0.34, 0]);
    addPart(rider, new THREE.SphereGeometry(0.165, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), helmetMat, [0.01, 0.37, 0], -0.12);
    addPart(rider, new THREE.BoxGeometry(0.12, 0.06, 0.22), visorMat, [0.12, 0.36, 0], -0.08);
    return rider;
  }

  // Torso leaning slightly toward handlebars
  addPart(rider, new THREE.BoxGeometry(0.28, 0.42, 0.34), shirtMat, [-0.03, 0.26, 0], -0.18);
  // Courier satchel on camera-facing +Z hip
  addPart(rider, new THREE.BoxGeometry(0.22, 0.2, 0.1), satchelMat, [-0.08, 0.16, 0.2], -0.12);

  // Legs (left/right thigh + shin + boot)
  const thighGeo = new THREE.BoxGeometry(0.32, 0.13, 0.13);
  const shinGeo = new THREE.BoxGeometry(0.12, 0.3, 0.12);
  const bootGeo = new THREE.BoxGeometry(0.18, 0.1, 0.13);
  for (const side of [-1, 1]) {
    addPart(rider, thighGeo, jeansMat, [0.1, 0.06, side * 0.13], -0.16);
    addPart(rider, shinGeo, jeansMat, [0.22, -0.1, side * 0.14], 0.15);
    addPart(rider, bootGeo, bootMat, [0.25, -0.25, side * 0.14]);
  }

  // Arms reaching forward to grips
  const armGeo = new THREE.BoxGeometry(0.34, 0.095, 0.095);
  const handGeo = new THREE.SphereGeometry(0.055, 8, 6);
  for (const side of [-1, 1]) {
    addPart(rider, armGeo, shirtMat, [0.19, 0.34, side * 0.2], -0.28);
    addPart(rider, handGeo, skinMat, [0.35, 0.29, side * 0.22]);
  }

  // Head + bright yellow helmet + dark visor + front brim
  addPart(rider, new THREE.SphereGeometry(0.145, 10, 8), skinMat, [0.02, 0.57, 0]);
  addPart(rider, new THREE.SphereGeometry(0.175, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), helmetMat, [0, 0.6, 0], -0.12);
  addPart(rider, new THREE.BoxGeometry(0.11, 0.04, 0.24), helmetMat, [0.15, 0.62, 0], -0.15);
  addPart(rider, new THREE.BoxGeometry(0.11, 0.065, 0.22), visorMat, [0.13, 0.57, 0], -0.08);
  return rider;
}

export function buildSpringCargoMount(): THREE.Group {
  const mount = new THREE.Group();
  mount.name = 'spring-cargo-mount';

  const baseMat = new THREE.MeshLambertMaterial({ color: '#475569' });
  const coilMat = new THREE.MeshLambertMaterial({ color: '#E2E8F0' });
  const trayMat = new THREE.MeshLambertMaterial({ color: '#CBD5E1' });

  addPart(mount, new THREE.BoxGeometry(0.52, 0.04, 0.42), baseMat, [0, 0.02, 0]);
  const ringGeo = new THREE.TorusGeometry(0.135, 0.024, 6, 14);
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(ringGeo, coilMat);
    ring.rotation.x = Math.PI * 0.5;
    ring.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.14;
    ring.position.set(0, 0.055 + i * 0.04, 0);
    ring.castShadow = true;
    mount.add(ring);
  }
  addPart(mount, new THREE.BoxGeometry(0.54, 0.045, 0.44), trayMat, [0, 0.22, 0]);
  return mount;
}

export function buildStyledCargoSegment(vehicleId: string, index: number, total: number): THREE.Group {
  const seg = new THREE.Group();
  seg.name = `cargo-seg-${vehicleId}-${index}`;
  const whiteMat = new THREE.MeshLambertMaterial({ color: '#F8FAFC' });
  const accentMat = new THREE.MeshLambertMaterial({ color: '#FACC15' });
  let stackHeight = 0.25;

  if (vehicleId === 'tea_moped') {
    const saucerGeo = new THREE.CylinderGeometry(0.24, 0.16, 0.03, 12);
    addPart(seg, saucerGeo, whiteMat, [0, 0.015, 0]);
    if (index === total - 1 && total >= 2) {
      const cakeBase = new THREE.MeshLambertMaterial({ color: '#FFF1F2' });
      const berryStripe = new THREE.MeshLambertMaterial({ color: '#F472B6' });
      const flameMat = new THREE.MeshLambertMaterial({ color: '#FDE047', emissive: '#F59E0B', emissiveIntensity: 0.9 });
      addPart(seg, new THREE.CylinderGeometry(0.21, 0.22, 0.15, 12), cakeBase, [0, 0.1, 0]);
      addPart(seg, new THREE.CylinderGeometry(0.22, 0.22, 0.04, 12), berryStripe, [0, 0.11, 0]);
      const candleColors = ['#38BDF8', '#FACC15', '#FB7185'];
      const candleGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.09, 6);
      const flameGeo = new THREE.ConeGeometry(0.02, 0.04, 6);
      for (let c = 0; c < 3; c++) {
        const cx = (c - 1) * 0.075;
        const cz = (c % 2 === 0 ? 1 : -1) * 0.04;
        addPart(seg, candleGeo, new THREE.MeshLambertMaterial({ color: candleColors[c] }), [cx, 0.22, cz]);
        addPart(seg, flameGeo, flameMat, [cx, 0.285, cz]);
      }
      stackHeight = 0.28;
    } else {
      const cupColors = ['#F9A8D4', '#67E8F9', '#FEF3C7', '#C4B5FD'];
      const cupMat = new THREE.MeshLambertMaterial({ color: cupColors[index % cupColors.length] });
      const teaMat = new THREE.MeshLambertMaterial({ color: '#B45309' });
      addPart(seg, new THREE.CylinderGeometry(0.175, 0.125, 0.19, 12), cupMat, [0, 0.125, 0]);
      addPart(seg, new THREE.CylinderGeometry(0.14, 0.14, 0.02, 10), teaMat, [0, 0.215, 0]);
      const side = index % 2 === 0 ? 1 : -1;
      addPart(seg, new THREE.TorusGeometry(0.055, 0.016, 6, 10), cupMat, [side * 0.18, 0.13, 0]);
      stackHeight = 0.23;
    }
  } else if (vehicleId === 'fireworks_van') {
    const crateColors = ['#EF4444', '#F59E0B', '#8B5CF6', '#14B8A6'];
    const crateMat = new THREE.MeshLambertMaterial({ color: crateColors[index % crateColors.length] });
    addPart(seg, new THREE.BoxGeometry(0.46, 0.2, 0.42), crateMat, [0, 0.1, 0]);
    addPart(seg, new THREE.BoxGeometry(0.48, 0.04, 0.44), accentMat, [0, 0.1, 0]);
    for (const rx of [-0.11, 0.11]) {
      addPart(seg, new THREE.CylinderGeometry(0.03, 0.03, 0.14, 8), whiteMat, [rx, 0.22, 0]);
      addPart(seg, new THREE.ConeGeometry(0.045, 0.09, 8), new THREE.MeshLambertMaterial({ color: '#DC2626' }), [rx, 0.31, 0]);
    }
    stackHeight = 0.24;
  } else if (vehicleId === 'aquarium_pickup') {
    const glassMat = new THREE.MeshLambertMaterial({ color: '#67E8F9', transparent: true, opacity: 0.42 });
    const waterMat = new THREE.MeshLambertMaterial({ color: '#0EA5E9', transparent: true, opacity: 0.35 });
    const frameMat = new THREE.MeshLambertMaterial({ color: '#0284C7' });
    const fishMat = new THREE.MeshLambertMaterial({ color: '#FB923C' });
    addPart(seg, new THREE.BoxGeometry(0.56, 0.26, 0.46), glassMat, [0, 0.13, 0]);
    addPart(seg, new THREE.BoxGeometry(0.5, 0.21, 0.4), waterMat, [0, 0.125, 0]);
    addPart(seg, new THREE.BoxGeometry(0.58, 0.03, 0.48), frameMat, [0, 0.015, 0]);
    addPart(seg, new THREE.BoxGeometry(0.58, 0.03, 0.48), frameMat, [0, 0.245, 0]);
    addPart(seg, new THREE.SphereGeometry(0.065, 8, 6), fishMat, [0.02, 0.13, 0.04]);
    addPart(seg, new THREE.ConeGeometry(0.045, 0.07, 4), fishMat, [-0.07, 0.13, 0.04], Math.PI * 0.5);
    addPart(seg, new THREE.SphereGeometry(0.024, 6, 6), whiteMat, [0.1, 0.19, 0.08]);
    stackHeight = 0.26;
  } else if (vehicleId === 'pizza_trike') {
    const boxColors = ['#FFFFFF', '#FEE2E2', '#DCFCE7'];
    addPart(seg, new THREE.BoxGeometry(0.5, 0.1, 0.46), new THREE.MeshLambertMaterial({ color: boxColors[index % 3] }), [(index % 2 === 0 ? 1 : -1) * 0.02, 0.05, 0]);
    addPart(seg, new THREE.BoxGeometry(0.51, 0.025, 0.15), new THREE.MeshLambertMaterial({ color: '#EF4444' }), [0, 0.095, 0.08]);
    addPart(seg, new THREE.BoxGeometry(0.51, 0.025, 0.15), new THREE.MeshLambertMaterial({ color: '#22C55E' }), [0, 0.095, -0.08]);
    if (index === total - 1) {
      const steamMat = new THREE.MeshLambertMaterial({ color: '#F8FAFC', transparent: true, opacity: 0.7 });
      addPart(seg, new THREE.SphereGeometry(0.045, 6, 6), steamMat, [-0.04, 0.16, 0]);
      addPart(seg, new THREE.SphereGeometry(0.06, 6, 6), steamMat, [0.03, 0.23, 0]);
    }
    stackHeight = 0.12;
  } else if (vehicleId === 'skyscraper_van') {
    const stoneMat = new THREE.MeshLambertMaterial({ color: index % 2 === 0 ? '#94A3B8' : '#CBD5E1' });
    const winMat = new THREE.MeshLambertMaterial({ color: '#FEF08A', emissive: '#FDE047', emissiveIntensity: 0.55 });
    addPart(seg, new THREE.BoxGeometry(0.44, 0.25, 0.42), stoneMat, [0, 0.125, 0]);
    for (const wx of [-0.1, 0.1]) {
      addPart(seg, new THREE.BoxGeometry(0.11, 0.11, 0.44), winMat, [wx, 0.13, 0]);
    }
    if (index === total - 1) {
      addPart(seg, new THREE.CylinderGeometry(0.015, 0.025, 0.18, 6), stoneMat, [0, 0.34, 0]);
    }
    stackHeight = 0.25;
  } else if (vehicleId === 'bouncy_bus') {
    const colors = ['#EF4444', '#FACC15', '#3B82F6'];
    const cMat = new THREE.MeshLambertMaterial({ color: colors[index % 3] });
    const topMat = new THREE.MeshLambertMaterial({ color: colors[(index + 1) % 3] });
    addPart(seg, new THREE.BoxGeometry(0.46, 0.18, 0.44), cMat, [0, 0.09, 0]);
    const pillarGeo = new THREE.CylinderGeometry(0.065, 0.075, 0.18, 8);
    for (const tx of [-0.18, 0.18]) {
      addPart(seg, pillarGeo, topMat, [tx, 0.11, 0.18]);
      addPart(seg, pillarGeo, topMat, [tx, 0.11, -0.18]);
    }
    if (index === total - 1) {
      for (const tx of [-0.18, 0.18]) {
        addPart(seg, new THREE.ConeGeometry(0.08, 0.12, 8), cMat, [tx, 0.26, 0.18]);
        addPart(seg, new THREE.ConeGeometry(0.08, 0.12, 8), cMat, [tx, 0.26, -0.18]);
      }
    }
    stackHeight = 0.19;
  } else if (vehicleId === 'piano_flatbed') {
    const ebonyMat = new THREE.MeshLambertMaterial({ color: '#111827' });
    addPart(seg, new THREE.BoxGeometry(0.68, 0.18, 0.56), ebonyMat, [0, 0.09, 0]);
    addPart(seg, new THREE.BoxGeometry(0.24, 0.04, 0.48), whiteMat, [0.24, 0.08, 0]);
    addPart(seg, new THREE.CylinderGeometry(0.015, 0.015, 0.18, 6), accentMat, [0.1, 0.24, 0.14], -0.4);
    addPart(seg, new THREE.BoxGeometry(0.56, 0.035, 0.52), ebonyMat, [-0.04, 0.24, 0], 0.25);
    stackHeight = 0.24;
  } else {
    // crown_limo + fallback
    const crownMat = new THREE.MeshLambertMaterial({ color: '#FACC15', emissive: '#CA8A04', emissiveIntensity: 0.25 });
    const rubyMat = new THREE.MeshLambertMaterial({ color: '#EF4444' });
    const sapphireMat = new THREE.MeshLambertMaterial({ color: '#3B82F6' });
    addPart(seg, new THREE.CylinderGeometry(0.24, 0.2, 0.14, 8), crownMat, [0, 0.07, 0]);
    for (let s = 0; s < 4; s++) {
      const a = (s * Math.PI) / 2;
      addPart(seg, new THREE.ConeGeometry(0.06, 0.13, 4), crownMat, [Math.cos(a) * 0.18, 0.2, Math.sin(a) * 0.18]);
    }
    addPart(seg, new THREE.OctahedronGeometry(0.048, 0), rubyMat, [0, 0.08, 0.22]);
    addPart(seg, new THREE.OctahedronGeometry(0.044, 0), sapphireMat, [0.22, 0.08, 0]);
    stackHeight = 0.22;
  }

  seg.userData.stackHeight = stackHeight;
  return seg;
}
