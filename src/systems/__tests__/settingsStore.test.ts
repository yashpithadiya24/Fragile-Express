import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../core/EventBus';
import { CameraRig } from '../../world/CameraRig';
import { HighContrastTellManager } from '../../world/HighContrastTellManager';
import {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  SettingsStore,
  type SettingsStorage,
} from '../SettingsStore';

function createMemoryStorage(): SettingsStorage {
  const map = new Map<string, string>();
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); } };
}

describe('SettingsStore', () => {
  it('loads default values when storage is empty', () => {
    const store = new SettingsStore(undefined, createMemoryStorage());
    expect(store.getAll()).toEqual(DEFAULT_SETTINGS);
    expect(store.getShakeScale()).toBe(1.0);
  });

  it('persists settings round-trip across instances', () => {
    const storage = createMemoryStorage();
    const s1 = new SettingsStore(undefined, storage);
    s1.setReducedShake(true);
    s1.setHighContrastTells(true);
    s1.setAudioMuted(true);
    s1.setHidePedalsOnKeyboard(true);
    expect(s1.setMirrorMode(true, true)).toBe(true);

    const s2 = new SettingsStore(undefined, storage);
    expect(s2.getAll()).toEqual({
      reducedShake: true, highContrastTells: true, audioMuted: true, hidePedalsOnKeyboard: true, mirrorMode: true,
    });
    expect(s2.getShakeScale()).toBe(0.2);

    s2.resetDefaults();
    expect(new SettingsStore(undefined, storage).getAll()).toEqual(DEFAULT_SETTINGS);
  });

  it('falls back gracefully on corrupt JSON and throwing Safari private-mode storage', () => {
    const corruptStorage = createMemoryStorage();
    corruptStorage.setItem(SETTINGS_STORAGE_KEY, '{bad json');
    expect(new SettingsStore(undefined, corruptStorage).getAll()).toEqual(DEFAULT_SETTINGS);

    corruptStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ reducedShake: 'yes', audioMuted: 1, highContrastTells: true }));
    expect(new SettingsStore(undefined, corruptStorage).getAll()).toEqual({ ...DEFAULT_SETTINGS, highContrastTells: true });

    const throwingStorage: SettingsStorage = {
      getItem: () => { throw new Error('SecurityError'); },
      setItem: () => { throw new Error('SecurityError'); },
    };
    const resilient = new SettingsStore(undefined, throwingStorage);
    expect(resilient.getAll()).toEqual(DEFAULT_SETTINGS);
    expect(() => resilient.setAudioMuted(true)).not.toThrow();
    expect(resilient.getAll().audioMuted).toBe(true);
  });

  it('returns 1.0 shake scale normally and 0.2 when reducedShake is true', () => {
    const store = new SettingsStore(undefined, createMemoryStorage());
    expect(store.getShakeScale()).toBe(1.0);
    store.setReducedShake(true);
    expect(store.getShakeScale()).toBe(0.2);
    store.setReducedShake(false);
    expect(store.getShakeScale()).toBe(1.0);
  });

  it('enforces the Mirror Mode 180-star unlock gate', () => {
    const storage = createMemoryStorage();
    const bus = new EventBus();
    const store = new SettingsStore(bus, storage);

    expect(store.setMirrorMode(true, false)).toBe(false);
    expect(store.getAll().mirrorMode).toBe(false);

    expect(store.setMirrorMode(true, true)).toBe(true);
    expect(store.getAll().mirrorMode).toBe(true);

    const reloaded = new SettingsStore(bus, storage);
    expect(reloaded.getAll().mirrorMode).toBe(true);
    expect(reloaded.setMirrorMode(true, false)).toBe(false);
    expect(reloaded.getAll().mirrorMode).toBe(false);
    expect(new SettingsStore(bus, storage).getAll().mirrorMode).toBe(false);
  });

  it('emits SETTINGS_CHANGED with exact changedKey and snapshot only on change', () => {
    const bus = new EventBus();
    const spy = vi.fn();
    bus.on('SETTINGS_CHANGED', spy);
    const store = new SettingsStore(bus, createMemoryStorage());

    store.setHighContrastTells(true);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenLastCalledWith({ changedKey: 'highContrastTells', settings: { ...DEFAULT_SETTINGS, highContrastTells: true } });

    store.setHighContrastTells(true);
    expect(spy).toHaveBeenCalledTimes(1);

    store.resetDefaults();
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy).toHaveBeenLastCalledWith({ changedKey: 'all', settings: DEFAULT_SETTINGS });
  });
});

describe('CameraRig shakeScale', () => {
  it('clamps shakeScale to [0, 1] and scales shake amplitude with reducedShake', () => {
    const bus = new EventBus();
    const store = new SettingsStore(bus, createMemoryStorage());
    const baselineRig = new CameraRig(new EventBus(), 1280, 720);
    const fullRig = new CameraRig(bus, 1280, 720);
    const reducedRig = new CameraRig(bus, 1280, 720);

    fullRig.setShakeScale(1.8);
    expect(fullRig.getShakeScale()).toBe(1);
    reducedRig.setShakeScale(-0.4);
    expect(reducedRig.getShakeScale()).toBe(0);
    reducedRig.setShakeScale(Number.NaN);
    expect(reducedRig.getShakeScale()).toBe(0);

    store.setReducedShake(true);
    reducedRig.setShakeScale(store.getShakeScale());
    expect(reducedRig.getShakeScale()).toBe(0.2);

    baselineRig.snapTo(0, 0);
    fullRig.snapTo(0, 0);
    reducedRig.snapTo(0, 0);

    bus.emit('CAMERA_SHAKE', { trauma: 0.8 });
    baselineRig.update(1 / 60, { x: 0, y: 0 }, { x: 0, y: 0 }, true);
    fullRig.update(1 / 60, { x: 0, y: 0 }, { x: 0, y: 0 }, true);
    reducedRig.update(1 / 60, { x: 0, y: 0 }, { x: 0, y: 0 }, true);

    const fullDisp = fullRig.camera.position.distanceTo(baselineRig.camera.position);
    const reducedDisp = reducedRig.camera.position.distanceTo(baselineRig.camera.position);
    expect(fullDisp).toBeGreaterThan(0);
    expect(reducedDisp / fullDisp).toBeCloseTo(0.2, 5);

    baselineRig.dispose();
    fullRig.dispose();
    reducedRig.dispose();
  });
});

describe('HighContrastTellManager', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('boosts trap meshes, leaves non-trap meshes untouched, and restores on disable/dispose', () => {
    const classes = new Set<string>();
    vi.stubGlobal('document', { body: { classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c) } } });

    const scene = new THREE.Scene();
    const taggedMat = new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0x112233, emissiveIntensity: 0.2 });
    const taggedMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), taggedMat);
    taggedMesh.name = 'custom_marker';
    taggedMesh.userData = { isTrapTell: true };

    const namedMat = new THREE.MeshLambertMaterial({ color: 0x92400e, emissive: 0x050505, emissiveIntensity: 0.4 });
    const namedMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), namedMat);
    namedMesh.name = 'bridge_plank_0';

    const roadMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x220000, emissiveIntensity: 0.1 });
    const roadMesh = new THREE.Mesh(new THREE.BoxGeometry(4, 1, 4), roadMat);
    roadMesh.name = 'canyon_road_0';

    scene.add(taggedMesh, namedMesh, roadMesh);
    const manager = new HighContrastTellManager();

    manager.setEnabled(true, scene);
    expect(manager.isEnabled()).toBe(true);
    expect(classes.has('fe-high-contrast')).toBe(true);
    expect(taggedMat.emissive.getHex()).toBe(0xfacc15);
    expect(taggedMat.emissiveIntensity).toBe(0.65);
    expect(namedMat.emissive.getHex()).toBe(0xfacc15);
    expect(namedMat.emissiveIntensity).toBe(0.65);
    expect(roadMat.emissive.getHex()).toBe(0x220000);
    expect(roadMat.emissiveIntensity).toBe(0.1);

    manager.applyToScene(scene);
    manager.setEnabled(false, scene);
    expect(manager.isEnabled()).toBe(false);
    expect(classes.has('fe-high-contrast')).toBe(false);
    expect(taggedMat.emissive.getHex()).toBe(0x112233);
    expect(taggedMat.emissiveIntensity).toBe(0.2);
    expect(namedMat.emissive.getHex()).toBe(0x050505);
    expect(namedMat.emissiveIntensity).toBe(0.4);

    manager.setEnabled(true, scene);
    expect(taggedMat.emissive.getHex()).toBe(0xfacc15);
    manager.dispose(scene);
    expect(manager.isEnabled()).toBe(false);
    expect(classes.has('fe-high-contrast')).toBe(false);
    expect(taggedMat.emissive.getHex()).toBe(0x112233);
    expect(namedMat.emissive.getHex()).toBe(0x050505);
  });
});
