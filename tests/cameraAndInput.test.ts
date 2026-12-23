import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/EventBus';
import { InputManager } from '../src/core/InputManager';
import { CameraRig } from '../src/world/CameraRig';

function distanceToTarget(
  rig: CameraRig,
  targetX: number,
  targetY: number,
): number {
  const target = new THREE.Vector3(targetX, targetY, 0);
  return rig.camera.position.distanceTo(target);
}

describe('CameraRig', () => {
  it('increases camera distance by 1.35x in 9:16 portrait vs 16:9 landscape', () => {
    const bus = new EventBus();
    const rig = new CameraRig(bus, 1280, 720);

    expect(rig.isPortrait).toBe(false);
    rig.snapTo(0, 0);
    const landscapeDist = distanceToTarget(rig, 0, 1.4);

    rig.onResize(390, 844);
    expect(rig.isPortrait).toBe(true);
    rig.snapTo(0, 0);
    const portraitDist = distanceToTarget(rig, 0, 1.4);

    expect(portraitDist / landscapeDist).toBeCloseTo(1.35, 4);
    rig.dispose();
  });

  it('shifts X ahead of target when velocity.x > 0 and zooms out when airborne', () => {
    const bus = new EventBus();
    const stationaryRig = new CameraRig(bus, 1280, 720);
    const movingAirRig = new CameraRig(bus, 1280, 720);

    stationaryRig.snapTo(10, 2);
    movingAirRig.snapTo(10, 2);

    for (let i = 0; i < 60; i += 1) {
      stationaryRig.update(1 / 60, { x: 10, y: 2 }, { x: 0, y: 0 }, true);
      movingAirRig.update(1 / 60, { x: 10, y: 2 }, { x: 16, y: 3 }, false);
    }

    expect(movingAirRig.camera.position.x).toBeGreaterThan(
      stationaryRig.camera.position.x + 2.5,
    );

    const groundedDist = stationaryRig.camera.position.distanceTo(
      new THREE.Vector3(10, 3.4, 0),
    );
    const movingLookX = 10 + 16 * 0.25;
    const airborneDist = movingAirRig.camera.position.distanceTo(
      new THREE.Vector3(movingLookX, 3.4, 0),
    );
    expect(airborneDist / groundedDist).toBeCloseTo(1.15, 2);

    stationaryRig.dispose();
    movingAirRig.dispose();
  });

  it('applies CAMERA_SHAKE trauma and decays back toward 0', () => {
    const bus = new EventBus();
    const rig = new CameraRig(bus, 1280, 720);
    rig.snapTo(0, 0);

    bus.emit('CAMERA_SHAKE', { trauma: 0.8 });
    expect(rig.currentTrauma).toBeCloseTo(0.8, 5);

    rig.update(0.05, { x: 0, y: 0 }, { x: 0, y: 0 }, true);
    expect(rig.currentTrauma).toBeLessThan(0.8);
    expect(rig.currentTrauma).toBeGreaterThan(0.6);

    for (let i = 0; i < 30; i += 1) {
      rig.update(0.05, { x: 0, y: 0 }, { x: 0, y: 0 }, true);
    }
    expect(rig.currentTrauma).toBe(0);

    rig.dispose();
    expect(bus.listenerCount('CAMERA_SHAKE')).toBe(0);
  });
});

describe('InputManager', () => {
  it('initializes safely in Node and disposes cleanly', () => {
    const bus = new EventBus();
    const input = new InputManager(bus);

    expect(input.getState()).toEqual({ gas: false, brake: false, throttle: 0 });
    input.dispose();
    input.dispose();
  });
});
