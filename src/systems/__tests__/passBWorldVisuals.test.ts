import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../core/EventBus';
import { Phase5RuntimeBridge } from '../../core/Phase5RuntimeBridge';
import { WORLD1_STAGES } from '../../data/world1Stages';
import { loadWorldStages } from '../../data/worldRegistry';
import { PhysicsWorld } from '../../physics/PhysicsWorld';
import { buildBiomeScenery, disposeGroup } from '../../world/BiomeScenery';
import { SKY_BIOME_PALETTES, SkyAndClouds } from '../../world/SkyAndClouds';
import { buildStage } from '../../world/TrackBuilder';
import { WorldVisualEnhancer } from '../../world/WorldVisualEnhancer';

function countDrawMeshes(root: THREE.Object3D): number {
  let count = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.visible) count += 1;
  });
  return count;
}

describe('SkyAndClouds', () => {
  it('switches across all 6 biomes, drifts clouds around anchorX, and disposes cleanly', () => {
    const sky = new SkyAndClouds('canyon');
    const group = sky.getGroup();
    expect(group.children).toHaveLength(2);

    for (const biome of Object.keys(SKY_BIOME_PALETTES)) {
      sky.setBiome(biome);
      sky.update(0.016, 42);
    }

    expect(group.children[0].position.x).toBe(42);
    sky.dispose();
  });
});

describe('BiomeScenery', () => {
  it('builds deterministic sculpted scenery for all 6 biomes and disposes all resources', () => {
    for (const biome of ['canyon', 'rooftop', 'harbor', 'construction', 'glacier', 'volcano']) {
      const group = buildBiomeScenery(biome, 0, 140, -6.5);
      const meshCount = countDrawMeshes(group);
      expect(meshCount).toBeGreaterThanOrEqual(2);
      expect(meshCount).toBeLessThanOrEqual(8);

      disposeGroup(group);
      expect(group.children).toHaveLength(0);
    }
  });
});

describe('WorldVisualEnhancer & Bridge Integration', () => {
  it('enhances Canyon Stage 1 and Rooftop Stage 1, hides legacy mesa boxes, and disposes with zero leaks', async () => {
    const physics = await PhysicsWorld.create();
    const scene = new THREE.Scene();
    const s1 = WORLD1_STAGES[0];
    const w2 = await loadWorldStages(2);
    const r1 = w2[0];

    const built1 = buildStage(s1, physics, scene);
    const enhancer = new WorldVisualEnhancer(scene);
    enhancer.syncStage(s1);
    enhancer.update(0.016, 25);

    // Legacy TrackBuilder mesa InstancedMesh is hidden while roads remain visible
    let hiddenMesaCount = 0;
    let visibleRoadMeshes = 0;
    built1.group.traverse((obj) => {
      if (obj instanceof THREE.InstancedMesh && !obj.visible) hiddenMesaCount += 1;
      else if (obj instanceof THREE.Mesh && obj.visible) visibleRoadMeshes += 1;
    });
    expect(hiddenMesaCount).toBe(1);
    expect(visibleRoadMeshes).toBeGreaterThan(0);

    // Total enhanced scene meshes stay lean well under 60 draw calls
    const stage1DrawCount = countDrawMeshes(enhancer.getStageGroup()) + countDrawMeshes(enhancer.getSkyAndClouds().getGroup());
    expect(stage1DrawCount).toBeGreaterThan(5);
    expect(stage1DrawCount).toBeLessThan(20);

    // Switch to Rooftop Stage 1 cleanly without leaking previous stage group
    built1.dispose();
    const built2 = buildStage(r1, physics, scene);
    enhancer.syncStage(r1);
    enhancer.update(0.016, 40);
    const rooftopDraws = countDrawMeshes(enhancer.getStageGroup()) + countDrawMeshes(enhancer.getSkyAndClouds().getGroup());
    expect(rooftopDraws).toBeLessThan(20);

    enhancer.dispose();
    built2.dispose();
    expect(scene.children).toHaveLength(0);
    expect(physics.raw.bodies.len()).toBe(0);
    physics.dispose();
  });

  it('wires WorldVisualEnhancer through Phase5RuntimeBridge and cleans up on dispose', () => {
    const bus = new EventBus();
    const scene = new THREE.Scene();
    const bridge = new Phase5RuntimeBridge({
      bus,
      saveManager: { getStageStars: () => 0 },
      sceneManager: { scene, setPixelRatio: () => {}, getDrawCalls: () => 18 },
    });

    const enhancer = bridge.getWorldVisualEnhancer();
    expect(enhancer).not.toBeNull();
    bridge.onStageSynced(WORLD1_STAGES[0]);
    bridge.sampleFrame(16, 15);
    expect(countDrawMeshes(enhancer!.getStageGroup())).toBeGreaterThan(0);

    bridge.dispose();
    expect(scene.children).toHaveLength(0);
    expect(bus.listenerCount()).toBe(0);
  });
});
