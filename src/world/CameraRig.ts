import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';

const FOV_DEG = 38;
const NEAR_PLANE = 0.5;
const FAR_PLANE = 320;
const BASE_DISTANCE = 16;
const PORTRAIT_DISTANCE_MULT = 1.35;
const AIR_OR_SPEED_ZOOM = 1.15;
const HIGH_SPEED_THRESHOLD = 12;
const LOOK_AHEAD_FACTOR = 0.25;
const YAW_RAD = THREE.MathUtils.degToRad(12);
const PITCH_RAD = THREE.MathUtils.degToRad(10);
const LOOK_HEIGHT_OFFSET = 1.4;
const TRAUMA_DECAY_PER_SEC = 1.8;

export interface CameraTarget {
  x: number;
  y: number;
}

/**
 * Side-3/4 look-ahead camera rig with portrait pullback, speed/air zoom, and trauma shake.
 */
export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;

  private portrait: boolean;
  private currentLookX = 0;
  private currentLookY = LOOK_HEIGHT_OFFSET;
  private currentLookAheadX = 0;
  private currentDistance = BASE_DISTANCE;
  private trauma = 0;
  private shakeTime = 0;
  private shakeScale = 1;
  private readonly lookAtVec = new THREE.Vector3();
  private readonly unsubscribeShake: () => void;

  constructor(bus: EventBus, width = 1280, height = 720) {
    const aspect = height > 0 ? width / height : 16 / 9;
    this.portrait = aspect < 1;
    this.camera = new THREE.PerspectiveCamera(
      FOV_DEG,
      aspect,
      NEAR_PLANE,
      FAR_PLANE,
    );

    this.unsubscribeShake = bus.on('CAMERA_SHAKE', ({ trauma }) => {
      if (Number.isFinite(trauma) && trauma > 0) {
        this.trauma = Math.min(1, this.trauma + trauma);
      }
    });

    this.snapTo(0, 0);
  }

  get isPortrait(): boolean {
    return this.portrait;
  }

  get currentTrauma(): number {
    return this.trauma;
  }

  setShakeScale(scale: number): void {
    if (Number.isNaN(scale)) return;
    this.shakeScale = Math.max(0, Math.min(1, scale));
  }

  getShakeScale(): number {
    return this.shakeScale;
  }

  onResize(width: number, height: number): void {
    const safeHeight = Math.max(1, height);
    const aspect = Math.max(0.1, width / safeHeight);
    this.portrait = aspect < 1;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  snapTo(x: number, y: number): void {
    this.currentLookX = x;
    this.currentLookY = y + LOOK_HEIGHT_OFFSET;
    this.currentLookAheadX = 0;
    this.currentDistance =
      BASE_DISTANCE * (this.portrait ? PORTRAIT_DISTANCE_MULT : 1);
    this.trauma = 0;
    this.applyCameraTransform(0, 0);
  }

  update(
    dt: number,
    target: CameraTarget,
    velocity: CameraTarget,
    grounded: boolean,
  ): void {
    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0;

    const desiredAheadX = velocity.x * LOOK_AHEAD_FACTOR;
    const isHighSpeed = Math.abs(velocity.x) >= HIGH_SPEED_THRESHOLD;
    const dynamicZoom = !grounded || isHighSpeed ? AIR_OR_SPEED_ZOOM : 1;
    const portraitMult = this.portrait ? PORTRAIT_DISTANCE_MULT : 1;
    const desiredDistance = BASE_DISTANCE * dynamicZoom * portraitMult;

    if (safeDt > 0) {
      const posLerp = 1 - Math.exp(-8 * safeDt);
      const aheadLerp = 1 - Math.exp(-5 * safeDt);
      const zoomLerp = 1 - Math.exp(-4 * safeDt);

      this.currentLookAheadX = THREE.MathUtils.lerp(
        this.currentLookAheadX,
        desiredAheadX,
        aheadLerp,
      );
      this.currentLookX = THREE.MathUtils.lerp(
        this.currentLookX,
        target.x + this.currentLookAheadX,
        posLerp,
      );
      this.currentLookY = THREE.MathUtils.lerp(
        this.currentLookY,
        target.y + LOOK_HEIGHT_OFFSET,
        posLerp,
      );
      this.currentDistance = THREE.MathUtils.lerp(
        this.currentDistance,
        desiredDistance,
        zoomLerp,
      );

      if (this.trauma > 0) {
        this.trauma = Math.max(0, this.trauma - TRAUMA_DECAY_PER_SEC * safeDt);
        this.shakeTime += safeDt * 45;
      }
    }

    const shakeMag = this.trauma * this.trauma * 0.65 * this.shakeScale;
    const shakeX = shakeMag * Math.sin(this.shakeTime * 1.3);
    const shakeY = shakeMag * Math.cos(this.shakeTime * 1.7);

    this.applyCameraTransform(shakeX, shakeY);
  }

  dispose(): void {
    this.unsubscribeShake();
  }

  private applyCameraTransform(shakeX: number, shakeY: number): void {
    const horizDist = this.currentDistance * Math.cos(PITCH_RAD);
    const offsetX = -Math.sin(YAW_RAD) * horizDist;
    const offsetY = Math.sin(PITCH_RAD) * this.currentDistance;
    const offsetZ = Math.cos(YAW_RAD) * horizDist;

    this.lookAtVec.set(this.currentLookX, this.currentLookY, 0);
    this.camera.position.set(
      this.currentLookX + offsetX + shakeX,
      this.currentLookY + offsetY + shakeY,
      offsetZ,
    );
    this.camera.lookAt(this.lookAtVec);
  }
}
