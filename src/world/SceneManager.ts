import * as THREE from 'three';

const SKY_COLOR = '#38BDF8';
const FOG_COLOR = '#FEF3C7';
const FOG_NEAR = 45;
const FOG_FAR = 150;

/**
 * Owns the Three.js scene, renderer, Sunlit Canyon atmosphere, and shadow-casting sun light.
 */
export class SceneManager {
  readonly scene: THREE.Scene;
  readonly renderer: THREE.WebGLRenderer;

  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunLight: THREE.DirectionalLight;
  private maxPixelRatio = 2;

  constructor(canvas: HTMLCanvasElement) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(SKY_COLOR);
    this.scene.fog = new THREE.Fog(FOG_COLOR, FOG_NEAR, FOG_FAR);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = canvas.clientWidth || window.innerWidth || 1280;
    const height = canvas.clientHeight || window.innerHeight || 720;
    this.renderer.setSize(width, height, false);

    this.hemiLight = new THREE.HemisphereLight(0xbae6fd, 0xd97706, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 90;
    this.sunLight.shadow.camera.left = -24;
    this.sunLight.shadow.camera.right = 24;
    this.sunLight.shadow.camera.top = 18;
    this.sunLight.shadow.camera.bottom = -14;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.04;

    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
    this.updateSunTarget(0);
  }

  resize(width: number, height: number): void {
    const safeWidth = Math.max(1, Math.floor(width));
    const safeHeight = Math.max(1, Math.floor(height));
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.maxPixelRatio));
    this.renderer.setSize(safeWidth, safeHeight, false);
  }

  setPixelRatio(dpr: number): void {
    if (!Number.isFinite(dpr)) return;
    this.maxPixelRatio = Math.max(0.75, Math.min(2, dpr));
    this.renderer.setPixelRatio(this.maxPixelRatio);
  }

  getDrawCalls(): number {
    return this.renderer.info.render.calls;
  }

  updateSunTarget(x: number): void {
    this.sunLight.position.set(x + 16, 26, 18);
    this.sunLight.target.position.set(x, 0, 0);
    this.sunLight.target.updateMatrixWorld();
  }

  render(camera: THREE.Camera): void {
    this.renderer.render(this.scene, camera);
  }

  dispose(): void {
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const materials = Array.isArray(obj.material)
          ? obj.material
          : [obj.material];
        for (const mat of materials) {
          mat.dispose();
        }
      }
    });
    this.sunLight.shadow.map?.dispose();
    this.renderer.dispose();
  }
}
