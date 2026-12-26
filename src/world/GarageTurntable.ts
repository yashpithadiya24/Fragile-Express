import * as THREE from 'three';
import { getVehicleSpec, type VehicleId } from '../data/vehicleCatalog';
import { createVehicleModel, type VehicleModelRig } from './VehicleModels';

export interface WorkshopStudioHandle {
  group: THREE.Group;
  dispose: () => void;
}

const STUDIO_BG_HEX = 0xf3dfc8;

function addStudioMesh(
  group: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  pos: [number, number, number],
  rotX = 0,
  rotY = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...pos);
  mesh.rotation.set(rotX, rotY, 0);
  group.add(mesh);
  return mesh;
}

/**
 * Builds the lightweight Sunlit Workshop turntable plinth and background corner props (< 10 meshes).
 */
export function buildWorkshopStudio(): WorkshopStudioHandle {
  const group = new THREE.Group();
  group.name = 'sunlit-workshop-studio';

  const rimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, flatShading: true, roughness: 0.72 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, flatShading: true, roughness: 0.65 });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide });
  const creamWallMat = new THREE.MeshLambertMaterial({ color: 0xfde6c4 });
  const mintWallMat = new THREE.MeshLambertMaterial({ color: 0xccf3e8 });
  const benchMat = new THREE.MeshLambertMaterial({ color: 0xb45309 });
  const crateMat = new THREE.MeshLambertMaterial({ color: 0xd6a15c });

  // Two-tier beveled turntable pedestal + white showroom bay ring (3 meshes)
  addStudioMesh(group, new THREE.CylinderGeometry(1.88, 1.98, 0.14, 24), rimMat, [0, -0.7, 0]);
  addStudioMesh(group, new THREE.CylinderGeometry(1.68, 1.74, 0.08, 24), deckMat, [0, -0.61, 0]);
  addStudioMesh(group, new THREE.RingGeometry(1.36, 1.48, 28), lineMat, [0, -0.565, 0], -Math.PI * 0.5);

  // Warm peach back wall, soft mint side wall, corner workbench & 3 delivery crates (9 meshes total)
  addStudioMesh(group, new THREE.BoxGeometry(10.5, 5.2, 0.12), creamWallMat, [0, 1.4, -3.5]);
  addStudioMesh(group, new THREE.BoxGeometry(0.12, 5.2, 7.2), mintWallMat, [-4.0, 1.4, -0.3]);
  addStudioMesh(group, new THREE.BoxGeometry(1.5, 0.72, 0.75), benchMat, [-2.75, -0.4, -2.2], 0, 0.15);
  addStudioMesh(group, new THREE.BoxGeometry(0.55, 0.52, 0.55), crateMat, [2.15, -0.48, -2.2], 0, 0.2);
  addStudioMesh(group, new THREE.BoxGeometry(0.48, 0.44, 0.48), crateMat, [2.72, -0.52, -2.35], 0, -0.15);
  addStudioMesh(group, new THREE.BoxGeometry(0.42, 0.4, 0.42), crateMat, [2.36, -0.02, -2.24], 0, -0.25);

  const dispose = (): void => {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        geos.add(obj.geometry);
        const list = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of list) mats.add(m);
      }
    });
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
  };

  return { group, dispose };
}

/**
 * On-demand 3D vehicle turntable preview in a sunlit workshop showroom; mounts WebGL only while open.
 */
export class GarageTurntable {
  private readonly container: HTMLElement;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private studio: WorkshopStudioHandle | null = null;
  private activeRig: VehicleModelRig | null = null;
  private rafId: number | null = null;
  private lastTickMs = 0;

  constructor(container: HTMLElement) {
    this.container = container;
  }

  mount(vehicleId: VehicleId, paintOverride?: number): void {
    this.dispose();
    this.container.innerHTML = '';

    try {
      const renderer = new THREE.WebGLRenderer({ alpha: false, antialias: true, powerPreference: 'low-power' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(280, 176, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(STUDIO_BG_HEX);

      const camera = new THREE.PerspectiveCamera(36, 280 / 176, 0.1, 40);
      camera.position.set(3.35, 1.95, 4.35);
      camera.lookAt(0, 0.35, 0);

      const hemi = new THREE.HemisphereLight(0xfff7ed, 0xd6b89c, 1.15);
      const sun = new THREE.DirectionalLight(0xfffbeb, 1.38);
      sun.position.set(4, 6, 4);
      const rim = new THREE.DirectionalLight(0xbae6fd, 0.45);
      rim.position.set(-4, 3, -3);
      scene.add(hemi, sun, rim);

      const studio = buildWorkshopStudio();
      scene.add(studio.group);

      this.renderer = renderer;
      this.scene = scene;
      this.camera = camera;
      this.studio = studio;
      this.container.appendChild(renderer.domElement);

      this.showVehicle(vehicleId, paintOverride);
      this.lastTickMs = performance.now();
      this.rafId = requestAnimationFrame(this.tick);
    } catch {
      const badge = document.createElement('div');
      badge.className = 'garage-turntable-fallback';
      badge.textContent = `3D Preview: ${getVehicleSpec(vehicleId).name}`;
      this.container.appendChild(badge);
    }
  }

  showVehicle(vehicleId: VehicleId, paintOverride?: number): void {
    if (!this.scene) {
      const fallback = this.container.querySelector('.garage-turntable-fallback');
      if (fallback) fallback.textContent = `3D Preview: ${getVehicleSpec(vehicleId).name}`;
      return;
    }

    if (this.activeRig) {
      this.scene.remove(this.activeRig.root);
      this.activeRig.dispose();
      this.activeRig = null;
    }

    const rig = createVehicleModel(vehicleId, paintOverride);
    rig.root.position.set(0, 0.02, 0);
    this.scene.add(rig.root);
    this.activeRig = rig;
    this.renderFrame();
  }

  dispose(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.activeRig) {
      this.scene?.remove(this.activeRig.root);
      this.activeRig.dispose();
      this.activeRig = null;
    }
    if (this.studio) {
      this.scene?.remove(this.studio.group);
      this.studio.dispose();
      this.studio = null;
    }
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.domElement.remove();
      this.renderer = null;
    }
    this.scene = null;
    this.camera = null;
    this.container.innerHTML = '';
  }

  private readonly tick = (nowMs: number): void => {
    const dt = Math.min(0.05, Math.max(0, (nowMs - this.lastTickMs) / 1000));
    this.lastTickMs = nowMs;
    if (this.activeRig) {
      this.activeRig.root.rotation.y += dt * 0.85;
    }
    this.renderFrame();
    if (this.renderer) {
      this.rafId = requestAnimationFrame(this.tick);
    }
  };

  private renderFrame(): void {
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }
}
