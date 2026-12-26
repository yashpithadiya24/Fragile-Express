import * as THREE from 'three';

export type GhostSkin = 'cyan' | 'diamond';

const GHOST_SKIN_PALETTES: Record<
  GhostSkin,
  {
    fillColor: number;
    fillOpacity: number;
    edgeColor: number;
    edgeOpacity: number;
    streakOpacity: number;
  }
> = {
  cyan: {
    fillColor: 0x22d3ee,
    fillOpacity: 0.42,
    edgeColor: 0x67e8f9,
    edgeOpacity: 0.75,
    streakOpacity: 0.5,
  },
  diamond: {
    fillColor: 0xe0f2fe,
    fillOpacity: 0.52,
    edgeColor: 0xffffff,
    edgeOpacity: 0.92,
    streakOpacity: 0.72,
  },
};

function addGhostPart(
  parent: THREE.Group,
  geometry: THREE.BufferGeometry,
  fillMat: THREE.Material,
  edgeMat: THREE.LineBasicMaterial,
  pos: [number, number, number],
  rotX = 0,
  rotZ = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, fillMat);
  mesh.position.set(...pos);
  mesh.rotation.set(rotX, 0, rotZ);
  mesh.castShadow = false;
  mesh.receiveShadow = false;

  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry), edgeMat);
  mesh.add(edges);
  parent.add(mesh);
  return mesh;
}

/**
 * Translucent scooter + helmeted courier rider + stacked cargo Ghost silhouette with speed trails.
 */
export class GhostVisual {
  private readonly scene: THREE.Scene;
  private readonly root = new THREE.Group();
  private readonly fillMat: THREE.MeshBasicMaterial;
  private readonly edgeMat: THREE.LineBasicMaterial;
  private readonly streakMat: THREE.MeshBasicMaterial;
  private skin: GhostSkin = 'cyan';
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    const palette = GHOST_SKIN_PALETTES.cyan;
    this.fillMat = new THREE.MeshBasicMaterial({
      color: palette.fillColor,
      transparent: true,
      opacity: palette.fillOpacity,
      depthWrite: false,
    });
    this.edgeMat = new THREE.LineBasicMaterial({
      color: palette.edgeColor,
      transparent: true,
      opacity: palette.edgeOpacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.streakMat = new THREE.MeshBasicMaterial({
      color: palette.edgeColor,
      transparent: true,
      opacity: palette.streakOpacity,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // Scooter chassis deck, front shield, rear tail & handlebars
    addGhostPart(this.root, new THREE.BoxGeometry(1.32, 0.22, 0.5), this.fillMat, this.edgeMat, [0, -0.02, 0]);
    addGhostPart(this.root, new THREE.BoxGeometry(0.3, 0.64, 0.44), this.fillMat, this.edgeMat, [0.54, 0.26, 0], 0, -0.22);
    addGhostPart(this.root, new THREE.BoxGeometry(0.68, 0.26, 0.46), this.fillMat, this.edgeMat, [-0.36, 0.14, 0]);
    addGhostPart(this.root, new THREE.BoxGeometry(0.1, 0.36, 0.62), this.fillMat, this.edgeMat, [0.46, 0.72, 0], 0, -0.18);

    // Rear & front wheels
    addGhostPart(this.root, new THREE.CylinderGeometry(0.32, 0.32, 0.2, 12), this.fillMat, this.edgeMat, [-0.8, -0.24, 0], Math.PI * 0.5);
    addGhostPart(this.root, new THREE.CylinderGeometry(0.32, 0.32, 0.2, 12), this.fillMat, this.edgeMat, [0.8, -0.24, 0], Math.PI * 0.5);

    // Stacked ghost cargo silhouette on rear rack
    addGhostPart(this.root, new THREE.CylinderGeometry(0.2, 0.16, 0.22, 8), this.fillMat, this.edgeMat, [-0.56, 0.52, 0]);
    addGhostPart(this.root, new THREE.CylinderGeometry(0.2, 0.16, 0.22, 8), this.fillMat, this.edgeMat, [-0.56, 0.76, 0]);

    // Helmeted courier rider silhouette leaning toward handlebars
    addGhostPart(this.root, new THREE.BoxGeometry(0.26, 0.42, 0.32), this.fillMat, this.edgeMat, [-0.08, 0.56, 0], 0, -0.18);
    addGhostPart(this.root, new THREE.BoxGeometry(0.32, 0.09, 0.28), this.fillMat, this.edgeMat, [0.16, 0.64, 0], 0, -0.26);
    addGhostPart(this.root, new THREE.SphereGeometry(0.175, 10, 8), this.fillMat, this.edgeMat, [-0.02, 0.94, 0]);

    // 3 tiny trailing speed-streak planes behind rear wheel
    const streakSpecs: [number, number, number][] = [
      [-1.38, 0.08, 0.52],
      [-1.56, -0.06, 0.38],
      [-1.44, -0.2, 0.28],
    ];
    for (const [sx, sy, len] of streakSpecs) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.045), this.streakMat);
      plane.position.set(sx, sy, 0);
      this.root.add(plane);
    }

    this.root.position.set(0, 0, -0.05);
    this.scene.add(this.root);
  }

  setPose(x: number, y: number, pitch: number): void {
    if (this.disposed) return;
    this.root.position.set(x, y, -0.05);
    this.root.rotation.z = pitch;
  }

  setSkin(skin: GhostSkin): void {
    if (this.disposed) return;
    this.skin = skin === 'diamond' ? 'diamond' : 'cyan';
    const palette = GHOST_SKIN_PALETTES[this.skin];
    this.fillMat.color.setHex(palette.fillColor);
    this.fillMat.opacity = palette.fillOpacity;
    this.edgeMat.color.setHex(palette.edgeColor);
    this.edgeMat.opacity = palette.edgeOpacity;
    this.streakMat.color.setHex(palette.edgeColor);
    this.streakMat.opacity = palette.streakOpacity;
  }

  getSkin(): GhostSkin {
    return this.skin;
  }

  setVisible(visible: boolean): void {
    if (this.disposed) return;
    this.root.visible = visible;
  }

  getGroup(): THREE.Group {
    return this.root;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.scene.remove(this.root);
    const geos = new Set<THREE.BufferGeometry>();
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
        geos.add(obj.geometry);
      }
    });
    for (const g of geos) g.dispose();
    this.fillMat.dispose();
    this.edgeMat.dispose();
    this.streakMat.dispose();
  }
}
