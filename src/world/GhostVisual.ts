import * as THREE from 'three';

export type GhostSkin = 'cyan' | 'diamond';

const GHOST_SKIN_PALETTES: Record<
  GhostSkin,
  { fillColor: number; fillOpacity: number; edgeColor: number; edgeOpacity: number }
> = {
  cyan: {
    fillColor: 0x22d3ee,
    fillOpacity: 0.42,
    edgeColor: 0x67e8f9,
    edgeOpacity: 0.75,
  },
  diamond: {
    fillColor: 0xe0f2fe,
    fillOpacity: 0.52,
    edgeColor: 0xffffff,
    edgeOpacity: 0.92,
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
): void {
  const mesh = new THREE.Mesh(geometry, fillMat);
  mesh.position.set(...pos);
  mesh.rotation.set(rotX, 0, rotZ);
  mesh.castShadow = false;
  mesh.receiveShadow = false;

  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry), edgeMat);
  mesh.add(edges);
  parent.add(mesh);
}

/**
 * Lightweight translucent Cyan Ghost silhouette matching the Tea Moped + cargo proportions.
 */
export class GhostVisual {
  private readonly scene: THREE.Scene;
  private readonly root = new THREE.Group();
  private readonly fillMat: THREE.MeshBasicMaterial;
  private readonly edgeMat: THREE.LineBasicMaterial;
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

    addGhostPart(this.root, new THREE.BoxGeometry(1.35, 0.24, 0.54), this.fillMat, this.edgeMat, [0, -0.02, 0]);
    addGhostPart(this.root, new THREE.BoxGeometry(0.32, 0.68, 0.48), this.fillMat, this.edgeMat, [0.56, 0.26, 0], 0, -0.22);
    addGhostPart(this.root, new THREE.BoxGeometry(0.75, 0.3, 0.52), this.fillMat, this.edgeMat, [-0.36, 0.14, 0]);
    addGhostPart(this.root, new THREE.BoxGeometry(0.42, 0.65, 0.42), this.fillMat, this.edgeMat, [-0.56, 0.68, 0]);
    addGhostPart(this.root, new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10), this.fillMat, this.edgeMat, [-0.8, -0.24, 0], Math.PI * 0.5);
    addGhostPart(this.root, new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10), this.fillMat, this.edgeMat, [0.8, -0.24, 0], Math.PI * 0.5);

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
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
        obj.geometry.dispose();
      }
    });
    this.fillMat.dispose();
    this.edgeMat.dispose();
  }
}
