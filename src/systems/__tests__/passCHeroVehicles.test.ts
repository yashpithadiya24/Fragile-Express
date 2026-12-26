import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../core/EventBus';
import { VEHICLE_CATALOG } from '../../data/vehicleCatalog';
import { CameraRig } from '../../world/CameraRig';
import { GhostVisual } from '../../world/GhostVisual';
import { buildCourierRider, buildSpringCargoMount, buildStyledCargoSegment } from '../../world/RiderAndCargoFactory';
import { SKY_DOME_RADIUS, SkyAndClouds } from '../../world/SkyAndClouds';
import { createTeaMopedVisuals, createVehicleVisuals } from '../../world/VehicleMeshFactory';

function disposeObject(root: THREE.Object3D): number {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  let meshes = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshes += 1;
      geos.add(obj.geometry);
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of list) mats.add(m);
    }
  });
  for (const g of geos) g.dispose();
  for (const m of mats) m.dispose();
  return meshes;
}

describe('Phase 5.5 Pass C Hero Vehicles, Rider, Ghost & Sky Polish', () => {
  it('RiderAndCargoFactory builds courier riders, spring mount, and styled cargo for all 8 vehicles', () => {
    const fullRider = buildCourierRider(false);
    const cabRider = buildCourierRider(true);
    const springMount = buildSpringCargoMount();

    expect(fullRider.name).toBe('courier-rider');
    expect(cabRider.name).toBe('courier-rider');
    expect(springMount.name).toBe('spring-cargo-mount');
    expect(disposeObject(fullRider)).toBeGreaterThanOrEqual(12);
    expect(disposeObject(cabRider)).toBeGreaterThanOrEqual(4);
    expect(disposeObject(springMount)).toBeGreaterThanOrEqual(6);

    for (const spec of VEHICLE_CATALOG) {
      for (let i = 0; i < spec.cargoSlots; i += 1) {
        const seg = buildStyledCargoSegment(spec.id, i, spec.cargoSlots);
        expect(seg.name).toBe(`cargo-seg-${spec.id}-${i}`);
        expect(disposeObject(seg)).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('VehicleMeshFactory builds all 8 vehicles with rider + styled cargo and handles setCargoCount/syncPose/dispose', () => {
    const moped = createTeaMopedVisuals(3);
    expect(moped.root.getObjectByName('courier-rider')).toBeDefined();
    expect(moped.root.getObjectByName('spring-cargo-mount')).toBeDefined();
    expect(moped.cargoSegments).toHaveLength(3);

    moped.setCargoCount(1);
    expect(moped.cargoSegments[0].visible).toBe(true);
    expect(moped.cargoSegments[1].visible).toBe(false);
    moped.setBodyColor('#22C55E');
    moped.syncPose(5, 1.5, 0.16, 2.5, [0.1, 0.22, 0.35]);
    expect(moped.root.position.x).toBeCloseTo(5, 5);
    expect(moped.riderGroup.rotation.z).toBeLessThan(0);
    expect(() => moped.dispose()).not.toThrow();

    for (const spec of VEHICLE_CATALOG) {
      const visuals = createVehicleVisuals(spec.id);
      expect(visuals.root.getObjectByName('courier-rider')).toBeDefined();
      expect(visuals.root.getObjectByName('spring-cargo-mount')).toBeDefined();
      expect(visuals.cargoSegments).toHaveLength(spec.cargoSlots);
      visuals.setCargoCount(2);
      expect(visuals.cargoSegments[0].visible).toBe(true);
      expect(visuals.cargoSegments[spec.cargoSlots - 1].visible).toBe(spec.cargoSlots <= 2);
      visuals.syncPose(3, 1, -0.12, 1.8);
      expect(visuals.root.rotation.z).toBeCloseTo(-0.12, 5);
      expect(() => visuals.dispose()).not.toThrow();
    }
  });

  it('GhostVisual builds scooter+rider+streaks silhouette, swaps cyan/diamond in place, and disposes cleanly', () => {
    const scene = new THREE.Scene();
    const ghost = new GhostVisual(scene);
    const group = ghost.getGroup();
    const childCount = group.children.length;

    // Scooter chassis + wheels + cargo + rider + 3 trailing speed-streak planes
    expect(childCount).toBeGreaterThanOrEqual(13);
    const streakPlanes = group.children.filter(
      (c) => c instanceof THREE.Mesh && c.geometry instanceof THREE.PlaneGeometry && c.position.x < -1.0,
    );
    expect(streakPlanes).toHaveLength(3);

    ghost.setSkin('diamond');
    expect(ghost.getSkin()).toBe('diamond');
    expect(group.children.length).toBe(childCount);
    const firstMesh = group.children[0] as THREE.Mesh;
    expect((firstMesh.material as THREE.MeshBasicMaterial).color.getHex()).toBe(0xe0f2fe);

    ghost.setSkin('cyan');
    expect(group.children.length).toBe(childCount);
    expect((firstMesh.material as THREE.MeshBasicMaterial).color.getHex()).toBe(0x22d3ee);

    ghost.dispose();
    expect(scene.children.length).toBe(0);
  });

  it('SkyAndClouds dome fits inside CameraRig camera.far and positions clouds in y = 8..16', () => {
    const bus = new EventBus();
    const rig = new CameraRig(bus, 1280, 720);
    const sky = new SkyAndClouds('canyon');

    expect(SKY_DOME_RADIUS).toBeLessThan(rig.camera.far);
    expect(rig.camera.far).toBeGreaterThanOrEqual(300);

    const cloudMesh = sky.getGroup().children.find((c) => c instanceof THREE.InstancedMesh) as THREE.InstancedMesh;
    expect(cloudMesh).toBeDefined();
    const mat = new THREE.Matrix4();
    for (let i = 0; i < cloudMesh.count; i += 1) {
      cloudMesh.getMatrixAt(i, mat);
      const y = mat.elements[13];
      expect(y).toBeGreaterThanOrEqual(8);
      expect(y).toBeLessThanOrEqual(16);
    }

    sky.dispose();
  });
});
