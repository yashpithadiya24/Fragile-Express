import * as THREE from 'three';

type TellMaterial = THREE.MeshStandardMaterial | THREE.MeshLambertMaterial;

interface SavedEmissiveState {
  colorHex: number;
  intensity: number;
}

const HIGH_CONTRAST_CLASS = 'fe-high-contrast';
const HIGH_CONTRAST_EMISSIVE_HEX = 0xfacc15;
const HIGH_CONTRAST_EMISSIVE_INTENSITY = 0.65;
const TRAP_TELL_NAME_REGEX =
  /trap|spring|bridge|wind|seesaw|conveyor|glass|wreck|icicle|lava|hazard|fake/i;

function isTellMaterial(mat: unknown): mat is TellMaterial {
  return (
    mat instanceof THREE.MeshStandardMaterial ||
    mat instanceof THREE.MeshLambertMaterial
  );
}

function isTrapTellMesh(mesh: THREE.Mesh): boolean {
  if (mesh.userData?.isTrapTell === true) {
    return true;
  }
  return typeof mesh.name === 'string' && TRAP_TELL_NAME_REGEX.test(mesh.name);
}

/**
 * Non-invasive visual accessibility helper boosting emissive contrast on trap tells.
 */
export class HighContrastTellManager {
  private enabled = false;
  private savedEmissive = new WeakMap<TellMaterial, SavedEmissiveState>();

  setEnabled(enabled: boolean, sceneRoot?: THREE.Object3D): void {
    this.enabled = Boolean(enabled);
    this.syncBodyClass();
    if (sceneRoot) {
      this.applyToScene(sceneRoot);
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  applyToScene(sceneRoot: THREE.Object3D): void {
    sceneRoot.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];

      if (this.enabled) {
        if (!isTrapTellMesh(obj)) return;
        for (const mat of materials) {
          if (!isTellMaterial(mat)) continue;
          if (!this.savedEmissive.has(mat)) {
            this.savedEmissive.set(mat, {
              colorHex: mat.emissive.getHex(),
              intensity: mat.emissiveIntensity,
            });
          }
          mat.emissive.setHex(HIGH_CONTRAST_EMISSIVE_HEX);
          mat.emissiveIntensity = HIGH_CONTRAST_EMISSIVE_INTENSITY;
        }
        return;
      }

      for (const mat of materials) {
        if (!isTellMaterial(mat)) continue;
        const saved = this.savedEmissive.get(mat);
        if (!saved) continue;
        mat.emissive.setHex(saved.colorHex);
        mat.emissiveIntensity = saved.intensity;
        this.savedEmissive.delete(mat);
      }
    });
  }

  dispose(sceneRoot?: THREE.Object3D): void {
    this.enabled = false;
    this.syncBodyClass();
    if (sceneRoot) {
      this.applyToScene(sceneRoot);
    }
    this.savedEmissive = new WeakMap<TellMaterial, SavedEmissiveState>();
  }

  private syncBodyClass(): void {
    if (typeof document === 'undefined' || !document.body?.classList) {
      return;
    }
    if (this.enabled) {
      document.body.classList.add(HIGH_CONTRAST_CLASS);
    } else {
      document.body.classList.remove(HIGH_CONTRAST_CLASS);
    }
  }
}
