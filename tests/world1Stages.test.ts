import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { getWorld1Stage, WORLD1_STAGES } from '../src/data/world1Stages';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { buildStage, buildStage1 } from '../src/world/TrackBuilder';

describe('WORLD1_STAGES catalog', () => {
  it('defines 10 escalating stages w1-s1..w1-s10 with valid metadata and clamped lookup', () => {
    expect(WORLD1_STAGES).toHaveLength(10);

    const seenIds = new Set<string>();
    WORLD1_STAGES.forEach((stage, idx) => {
      const expectedIndex = idx + 1;
      expect(stage.world).toBe(1);
      expect(stage.index).toBe(expectedIndex);
      expect(stage.id).toBe(`w1-s${expectedIndex}`);
      expect(seenIds.has(stage.id)).toBe(false);
      seenIds.add(stage.id);

      expect(stage.name.length).toBeGreaterThan(0);
      expect(stage.finishX).toBeGreaterThan(stage.startX);
      expect(stage.parTimeSeconds).toBeGreaterThanOrEqual(8);
      expect(Number.isFinite(stage.fallY)).toBe(true);
      expect(stage.segments.length).toBeGreaterThan(0);

      for (const seg of stage.segments) {
        expect(Number.isFinite(seg.xStart)).toBe(true);
        expect(Number.isFinite(seg.xEnd)).toBe(true);
        expect(Number.isFinite(seg.yStart)).toBe(true);
        expect(Number.isFinite(seg.yEnd)).toBe(true);
        expect(seg.xEnd).toBeGreaterThan(seg.xStart);
      }
    });

    expect(getWorld1Stage(0).id).toBe('w1-s1');
    expect(getWorld1Stage(11).id).toBe('w1-s10');
    expect(getWorld1Stage(Number.NaN).id).toBe('w1-s1');
    expect(getWorld1Stage(5).id).toBe('w1-s5');
  });
});

describe('TrackBuilder buildStage and dispose', () => {
  const worlds: PhysicsWorld[] = [];

  afterEach(() => {
    while (worlds.length > 0) {
      worlds.pop()?.dispose();
    }
  });

  it('builds and disposes all 10 stages cleanly, restoring Rapier collider count to baseline', async () => {
    const physics = await PhysicsWorld.create();
    worlds.push(physics);

    const baselineBodies = physics.raw.bodies.len();
    const baselineColliders = physics.raw.colliders.len();

    for (const stage of WORLD1_STAGES) {
      const scene = new THREE.Scene();
      const built = buildStage(stage, physics, scene);

      expect(built.stage.id).toBe(stage.id);
      expect(scene.children).toContain(built.group);
      expect(physics.raw.colliders.len()).toBe(baselineColliders + stage.segments.length);
      expect(physics.raw.bodies.len()).toBe(baselineBodies + stage.segments.length);

      let roadMeshesChecked = 0;
      built.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.receiveShadow) {
          expect(obj.castShadow).toBe(false);
          roadMeshesChecked += 1;
        }
      });
      expect(roadMeshesChecked).toBe(stage.segments.length * 2);

      built.dispose();
      expect(scene.children).not.toContain(built.group);
      expect(physics.raw.colliders.len()).toBe(baselineColliders);
      expect(physics.raw.bodies.len()).toBe(baselineBodies);
    }
  });

  it('preserves buildStage1 compatibility wrapper without scene argument', async () => {
    const physics = await PhysicsWorld.create();
    worlds.push(physics);

    const baselineColliders = physics.raw.colliders.len();
    const s1 = buildStage1(physics);

    expect(s1.layout).toEqual({
      startX: 0,
      startY: 0.9,
      finishX: 90,
      fallY: -5.5,
      parTimeSeconds: 12.0,
      bridgeStartX: 34,
      bridgePlanks: 6,
      bridgeY: 1.4,
      springX: 58,
      springY: 1.4,
    });
    expect(physics.raw.colliders.len()).toBeGreaterThan(baselineColliders);

    s1.dispose();
    expect(physics.raw.colliders.len()).toBe(baselineColliders);
  });
});
