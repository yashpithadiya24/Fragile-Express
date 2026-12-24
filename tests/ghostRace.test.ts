import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../src/core/EventBus';
import { SaveManager, type StorageLike } from '../src/core/SaveManager';
import { createParGhostRecording, GhostRaceController } from '../src/systems/GhostRaceController';
import { encodeGhost, GHOST_SAMPLE_HZ, GHOST_VERSION } from '../src/systems/GhostRecorder';
import { GhostVisual } from '../src/world/GhostVisual';

function createMemoryStorage(): StorageLike {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
}

describe('GhostVisual', () => {
  it('creates translucent cyan silhouette (#22d3ee, opacity 0.42), updates pose, visibility, and disposes cleanly', () => {
    const scene = new THREE.Scene();
    const visual = new GhostVisual(scene);
    const group = visual.getGroup();

    expect(scene.children).toContain(group);
    expect(group.children.length).toBeGreaterThanOrEqual(4);

    const firstMesh = group.children[0] as THREE.Mesh;
    const mat = firstMesh.material as THREE.MeshBasicMaterial;
    expect(mat.color.getHex()).toBe(0x22d3ee);
    expect(mat.transparent).toBe(true);
    expect(mat.opacity).toBeCloseTo(0.42, 4);
    expect(firstMesh.castShadow).toBe(false);
    expect(firstMesh.receiveShadow).toBe(false);

    visual.setPose(14.5, 2.25, -0.35);
    expect(group.position.x).toBeCloseTo(14.5, 5);
    expect(group.position.y).toBeCloseTo(2.25, 5);
    expect(group.position.z).toBeCloseTo(-0.05, 5);
    expect(group.rotation.z).toBeCloseTo(-0.35, 5);

    visual.setVisible(false);
    expect(group.visible).toBe(false);
    visual.setVisible(true);
    expect(group.visible).toBe(true);

    visual.dispose();
    expect(scene.children).not.toContain(group);
  });
});

describe('GhostRaceController', () => {
  it('falls back to Par Ghost pacing from startX to finishX over parTime when no PB exists', () => {
    const par = createParGhostRecording(0, 90, 2.0, 12.0);
    expect(par.frames[0].x).toBeCloseTo(0, 4);
    expect(par.frames[par.frames.length - 1].x).toBeCloseTo(90, 4);

    const scene = new THREE.Scene();
    const save = new SaveManager(createMemoryStorage());
    const bus = new EventBus();
    const onGhostUpdate = vi.fn();
    bus.on('GHOST_UPDATE', onGhostUpdate);

    const ctrl = new GhostRaceController(scene, save, bus);
    ctrl.startStage('w1-s1', 0, 90, 2.0, 12.0);

    expect(ctrl.getMode()).toBe('par');
    const atStart = ctrl.update(0.08, 0, { x: 0, y: 2.0, pitch: 0 });
    expect(atStart.mode).toBe('par');
    expect(atStart.ghostX).toBeCloseTo(0, 3);
    expect(atStart.ghostProgress).toBeCloseTo(0, 3);

    const atEnd = ctrl.update(0.08, 12.0, { x: 90, y: 2.0, pitch: 0 });
    expect(atEnd.ghostX).toBeCloseTo(90, 2);
    expect(atEnd.ghostProgress).toBeCloseTo(1, 3);
    expect(onGhostUpdate).toHaveBeenLastCalledWith({ progress: 1, mode: 'par', active: true });

    ctrl.dispose();
  });

  it('uses saved PB ghost when present and enforces faster-only PB overwrite rules', () => {
    const scene = new THREE.Scene();
    const storage = createMemoryStorage();
    const save = new SaveManager(storage);
    const bus = new EventBus();

    const savedPb = encodeGhost({
      version: GHOST_VERSION,
      sampleHz: GHOST_SAMPLE_HZ,
      duration: 10.0,
      cargoRemaining: 3,
      frames: [
        { x: 0, y: 2.0, pitch: 0 },
        { x: 45, y: 2.5, pitch: 0.1 },
        { x: 90, y: 2.0, pitch: 0 },
      ],
    });
    save.saveGhost('w1-s1', savedPb);

    const ctrl = new GhostRaceController(scene, save, bus);
    ctrl.startStage('w1-s1', 0, 90, 2.0, 12.0);
    expect(ctrl.getMode()).toBe('pb');

    // Plays saved PB frame at t=0.08s (x = 45) rather than par ghost
    const tick = ctrl.update(0.08, 0.08, { x: 1, y: 2.0, pitch: 0 });
    expect(tick.mode).toBe('pb');
    expect(tick.ghostX).toBeCloseTo(45, 2);

    // Slower run (11.5s > 10.0s) must NOT overwrite existing PB
    expect(ctrl.onRunWin(11.5, 3, { x: 90, y: 2.0, pitch: 0 })).toBe(false);
    expect(save.getGhost('w1-s1')).toBe(savedPb);

    // Faster run (8.5s < 10.0s) MUST overwrite PB and become active PB
    ctrl.restartRun();
    ctrl.update(0.08, 0.08, { x: 12, y: 2.1, pitch: 0.05 });
    expect(ctrl.onRunWin(8.5, 3, { x: 90, y: 2.0, pitch: 0 })).toBe(true);
    expect(save.getGhost('w1-s1')).not.toBe(savedPb);

    // First-ever PB save on a fresh stage with no existing PB
    ctrl.startStage('w1-s2', 0, 98, 2.0, 13.5);
    expect(ctrl.getMode()).toBe('par');
    ctrl.update(0.08, 0.08, { x: 5, y: 2.0, pitch: 0 });
    expect(ctrl.onRunWin(12.2, 3, { x: 98, y: 2.0, pitch: 0 })).toBe(true);
    expect(ctrl.getMode()).toBe('pb');

    ctrl.dispose();
  });

  it('reuses scene group across restartRun() with zero leaks and cleans up on dispose()', () => {
    const scene = new THREE.Scene();
    const save = new SaveManager(createMemoryStorage());
    const bus = new EventBus();
    const ctrl = new GhostRaceController(scene, save, bus);

    ctrl.startStage('w1-s1', 0, 90, 2.0, 12.0);
    const childCountAfterStart = scene.children.length;
    expect(childCountAfterStart).toBe(1);

    ctrl.update(0.08, 4.0, { x: 30, y: 2.0, pitch: 0 });
    ctrl.restartRun();
    expect(scene.children.length).toBe(childCountAfterStart);

    const resetSample = ctrl.update(0.08, 0, { x: 0, y: 2.0, pitch: 0 });
    expect(resetSample.ghostProgress).toBeCloseTo(0, 3);

    ctrl.dispose();
    expect(scene.children).toHaveLength(0);
    expect(ctrl.getMode()).toBe('none');
  });
});
