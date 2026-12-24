import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { StageDefinition } from '../src/data/world1Stages';
import { getWorldMeta, loadWorldStages, WORLD_CATALOG } from '../src/data/worldRegistry';
import { TRACK_BIOMES } from '../src/systems/TrackCodec';
import { applyBiomeTheme, BIOME_THEMES, getBiomeTheme } from '../src/world/BiomeThemes';

function assertSafeStageTraps(stage: StageDefinition): void {
  const minTrapX = stage.startX + 14;
  const maxTrapX = stage.finishX - 4;

  expect(stage.finishX).toBeGreaterThan(stage.startX + 60);
  expect(stage.parTimeSeconds).toBeGreaterThanOrEqual(10);
  expect(stage.parTimeSeconds).toBeLessThanOrEqual(32);
  expect(Number.isFinite(stage.fallY)).toBe(true);
  expect(stage.segments.length).toBeGreaterThan(0);

  const firstSeg = stage.segments[0];
  const lastSeg = stage.segments[stage.segments.length - 1];
  expect(firstSeg.xStart).toBeLessThan(stage.startX);
  expect(firstSeg.xEnd).toBeGreaterThanOrEqual(minTrapX);
  expect(lastSeg.xEnd).toBeGreaterThan(stage.finishX);

  for (const seg of stage.segments) {
    expect(Number.isFinite(seg.xStart)).toBe(true);
    expect(Number.isFinite(seg.xEnd)).toBe(true);
    expect(Number.isFinite(seg.yStart)).toBe(true);
    expect(Number.isFinite(seg.yEnd)).toBe(true);
    expect(seg.xEnd).toBeGreaterThan(seg.xStart);
  }

  for (const b of stage.bridges) {
    expect(Number.isFinite(b.startX)).toBe(true);
    expect(Number.isFinite(b.y)).toBe(true);
    expect(b.planks).toBeGreaterThanOrEqual(3);
    expect(b.startX).toBeGreaterThanOrEqual(minTrapX);
    expect(b.startX + b.planks * 2).toBeLessThanOrEqual(maxTrapX);
  }

  for (const s of stage.springs) {
    expect(Number.isFinite(s.x)).toBe(true);
    expect(Number.isFinite(s.y)).toBe(true);
    expect(s.x).toBeGreaterThanOrEqual(minTrapX);
    expect(s.x).toBeLessThanOrEqual(maxTrapX);
  }

  for (const w of stage.winds) {
    expect(Number.isFinite(w.xStart)).toBe(true);
    expect(Number.isFinite(w.xEnd)).toBe(true);
    expect(Number.isFinite(w.y)).toBe(true);
    expect(w.xEnd).toBeGreaterThan(w.xStart);
    expect(w.xStart).toBeGreaterThanOrEqual(minTrapX);
    expect(w.xEnd).toBeLessThanOrEqual(maxTrapX);
  }

  for (const ss of stage.seesaws) {
    expect(Number.isFinite(ss.x)).toBe(true);
    expect(Number.isFinite(ss.y)).toBe(true);
    expect(ss.length).toBeGreaterThan(0);
    expect(ss.x - ss.length * 0.5).toBeGreaterThanOrEqual(minTrapX);
    expect(ss.x + ss.length * 0.5).toBeLessThanOrEqual(maxTrapX);
  }

  for (const ext of stage.extendedTraps ?? []) {
    expect(Number.isFinite(ext.x)).toBe(true);
    expect(ext.x).toBeGreaterThanOrEqual(minTrapX);
    expect(ext.x).toBeLessThanOrEqual(maxTrapX);
    if (ext.width !== undefined) {
      expect(Number.isFinite(ext.width)).toBe(true);
      expect(ext.width).toBeGreaterThan(0);
    }
    if (ext.force !== undefined) {
      expect(Number.isFinite(ext.force)).toBe(true);
      expect(ext.force).toBeGreaterThan(0);
    }
  }
}

describe('BiomeThemes', () => {
  it('defines valid themes for all 6 biomes and applies them to Three.js scenes safely', () => {
    for (const biome of TRACK_BIOMES) {
      const theme = BIOME_THEMES[biome];
      expect(theme).toBeDefined();
      expect(theme.id).toBe(biome);
      expect(theme.name.length).toBeGreaterThan(0);
      expect(theme.fogNear).toBeGreaterThan(0);
      expect(theme.fogFar).toBeGreaterThan(theme.fogNear);

      for (const hex of [
        theme.skyTop,
        theme.skyHorizon,
        theme.fogColor,
        theme.sunColor,
        theme.ambientColor,
        theme.roadColor,
        theme.roadAccentColor,
        theme.propColor,
      ]) {
        expect(Number.isInteger(hex)).toBe(true);
        expect(hex).toBeGreaterThanOrEqual(0);
        expect(hex).toBeLessThanOrEqual(0xffffff);
      }
    }

    expect(getBiomeTheme().id).toBe('canyon');

    const headlessScene = new THREE.Scene();
    const applied = applyBiomeTheme(headlessScene, 'rooftop');
    expect(applied.id).toBe('rooftop');
    expect(headlessScene.background).toBeInstanceOf(THREE.Color);
    expect((headlessScene.background as THREE.Color).getHex()).toBe(BIOME_THEMES.rooftop.skyHorizon);
    expect(headlessScene.fog).toBeInstanceOf(THREE.Fog);
    expect((headlessScene.fog as THREE.Fog).color.getHex()).toBe(BIOME_THEMES.rooftop.fogColor);

    const litScene = new THREE.Scene();
    const hemi = new THREE.HemisphereLight(0x000000, 0x000000, 0.5);
    const sun = new THREE.DirectionalLight(0x000000, 0.5);
    litScene.add(hemi, sun);
    applyBiomeTheme(litScene, 'volcano');
    expect(sun.color.getHex()).toBe(BIOME_THEMES.volcano.sunColor);
    expect(sun.intensity).toBe(BIOME_THEMES.volcano.sunIntensity);
    expect(hemi.color.getHex()).toBe(BIOME_THEMES.volcano.skyTop);
    expect(hemi.groundColor.getHex()).toBe(BIOME_THEMES.volcano.ambientColor);
  });
});

describe('worldRegistry and Worlds 2 & 3', () => {
  it('exposes catalog metadata for all 6 worlds and lazy-loads Worlds 1-3 with caching', async () => {
    expect(WORLD_CATALOG).toHaveLength(6);
    expect(getWorldMeta(1)?.biome).toBe('canyon');
    expect(getWorldMeta(2)?.unlockVehicleId).toBe('aquarium_pickup');
    expect(getWorldMeta(6)?.unlockStage).toBe(60);
    expect(getWorldMeta(0)).toBeNull();
    expect(getWorldMeta(7)).toBeNull();

    for (const worldNum of [1, 2, 3]) {
      const stagesA = await loadWorldStages(worldNum);
      const stagesB = await loadWorldStages(worldNum);
      expect(stagesA).toHaveLength(10);
      expect(stagesB).toBe(stagesA);

      const seen = new Set<string>();
      stagesA.forEach((stage, i) => {
        expect(stage.world).toBe(worldNum);
        expect(stage.id).toBe(`w${worldNum}-s${i + 1}`);
        expect(seen.has(stage.id)).toBe(false);
        seen.add(stage.id);
      });
    }

    expect(await loadWorldStages(-1)).toEqual([]);
    expect(await loadWorldStages(0)).toEqual([]);
    expect(await loadWorldStages(99)).toEqual([]);
  });

  it('validates World 2 Rooftop stages (11-20) with ac_updraft and fake_finish traps', async () => {
    const world2 = await loadWorldStages(2);
    expect(world2).toHaveLength(10);

    let updraftCount = 0;
    let fakeFinishCount = 0;
    world2.forEach((stage, idx) => {
      expect(stage.index).toBe(11 + idx);
      expect(stage.biome).toBe('rooftop');
      assertSafeStageTraps(stage);
      for (const trap of stage.extendedTraps ?? []) {
        if (trap.type === 'ac_updraft') updraftCount += 1;
        if (trap.type === 'fake_finish') fakeFinishCount += 1;
      }
    });

    expect(updraftCount).toBeGreaterThan(0);
    expect(fakeFinishCount).toBeGreaterThan(0);
  });

  it('validates World 3 Harbor stages (21-30) with wind and seesaw traps', async () => {
    const world3 = await loadWorldStages(3);
    expect(world3).toHaveLength(10);

    let windCount = 0;
    let seesawCount = 0;
    world3.forEach((stage, idx) => {
      expect(stage.index).toBe(21 + idx);
      expect(stage.biome).toBe('harbor');
      assertSafeStageTraps(stage);
      windCount += stage.winds.length;
      seesawCount += stage.seesaws.length;
    });

    expect(windCount).toBeGreaterThan(0);
    expect(seesawCount).toBeGreaterThan(0);
  });
});
