import * as THREE from 'three';
import { getVehicleSpec, type VehicleId } from '../data/vehicleCatalog';
import { createVehicleModel, type VehicleModelRig } from './VehicleModels';

/**
 * On-demand 3D vehicle turntable preview; creates WebGLRenderer only while the Garage is open.
 */
export class GarageTurntable {
  private readonly container: HTMLElement;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private plinth: THREE.Mesh | null = null;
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
      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(280, 170, false);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(36, 280 / 170, 0.1, 40);
      camera.position.set(3.2, 1.9, 4.1);
      camera.lookAt(0, 0.45, 0);

      const hemi = new THREE.HemisphereLight(0xf8fafc, 0x334155, 1.1);
      const sun = new THREE.DirectionalLight(0xfffbeb, 1.4);
      sun.position.set(4, 6, 4);
      scene.add(hemi, sun);

      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(1.75, 1.85, 0.18, 24),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, flatShading: true, roughness: 0.75 }),
      );
      plinth.position.set(0, -0.66, 0);
      scene.add(plinth);

      this.renderer = renderer;
      this.scene = scene;
      this.camera = camera;
      this.plinth = plinth;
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
    rig.root.position.set(0, -0.02, 0);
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
    if (this.plinth) {
      this.scene?.remove(this.plinth);
      this.plinth.geometry.dispose();
      (this.plinth.material as THREE.Material).dispose();
      this.plinth = null;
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
