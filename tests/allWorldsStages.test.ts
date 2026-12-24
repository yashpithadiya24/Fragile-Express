import { describe, expect, it } from 'vitest';
import type { ExtendedTrapType, StageDefinition } from '../src/data/world1Stages';
import { loadAllWorlds, loadWorldStages } from '../src/data/worldRegistry';
import type { TrackBiome } from '../src/systems/TrackCodec';

const EXPECTED_BIOMES: Record<number, TrackBiome> = {
  1: 'canyon',
  2: 'rooftop',
  3: 'harbor',
  4: 'construction',
  5: 'glacier',
  6: 'volcano',
};

function assertStageIntegrity(stage: StageDefinition): void {
  const minTrapX = stage.startX + 10;
  const maxTrapX = stage.finishX - 6;

  expect(Number.isFinite(stage.finishX)).toBe(true);
  expect(stage.finishX).toBeGreaterThan(stage.startX + 50);
  expect(Number.isFinite(stage.parTimeSeconds)).toBe(true);
  expect(stage.parTimeSeconds).toBeGreaterThan(0);
  expect(Number.isFinite(stage.fallY)).toBe(true);
  expect(stage.segments.length).toBeGreaterThan(0);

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
    expect(w.xEnd).toBeGreaterThan(w.xStart);
    expect(w.xStart).toBeGreaterThanOrEqual(minTrapX);
    expect(w.xEnd).toBeLessThanOrEqual(maxTrapX);
  }

  for (const ss of stage.seesaws) {
    expect(Number.isFinite(ss.x)).toBe(true);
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
    if (ext.beltSpeed !== undefined) {
      expect(Number.isFinite(ext.beltSpeed)).toBe(true);
      expect(ext.beltSpeed).not.toBe(0);
    }
    if (ext.periodSec !== undefined) {
      expect(Number.isFinite(ext.periodSec)).toBe(true);
      expect(ext.periodSec).toBeGreaterThan(0);
    }
    if (ext.tellDelaySec !== undefined) {
      expect(Number.isFinite(ext.tellDelaySec)).toBe(true);
      expect(ext.tellDelaySec).toBeGreaterThan(0);
    }
    if (ext.frictionMult !== undefined) {
      expect(Number.isFinite(ext.frictionMult)).toBe(true);
      expect(ext.frictionMult).toBeGreaterThan(0);
    }
    if (ext.maxTouches !== undefined) {
      expect(Number.isFinite(ext.maxTouches)).toBe(true);
      expect(ext.maxTouches).toBeGreaterThanOrEqual(1);
    }
  }
}

describe('All 60 Campaign Stages (Worlds 1-6)', () => {
  it('loads 60 unique stages with 10 per world and matching biomes', async () => {
    const all = await loadAllWorlds();
    expect(all).toHaveLength(60);

    const seenIds = new Set<string>();
    const countsByWorld = new Map<number, number>();

    all.forEach((stage, i) => {
      const worldNum = Math.floor(i / 10) + 1;
      const stageInWorld = (i % 10) + 1;
      expect(stage.world).toBe(worldNum);
      expect(stage.index).toBe(i + 1);
      expect(stage.id).toBe(`w${worldNum}-s${stageInWorld}`);
      expect(seenIds.has(stage.id)).toBe(false);
      seenIds.add(stage.id);

      countsByWorld.set(worldNum, (countsByWorld.get(worldNum) ?? 0) + 1);
      expect(stage.biome ?? 'canyon').toBe(EXPECTED_BIOMES[worldNum]);
    });

    for (let w = 1; w <= 6; w += 1) {
      expect(countsByWorld.get(w)).toBe(10);
    }
  });

  it('includes signature extended traps in Worlds 4, 5, and 6', async () => {
    const collectTypes = (stages: StageDefinition[]): Set<ExtendedTrapType> => {
      const types = new Set<ExtendedTrapType>();
      for (const s of stages) {
        for (const t of s.extendedTraps ?? []) types.add(t.type);
      }
      return types;
    };

    const w4Types = collectTypes(await loadWorldStages(4));
    expect(w4Types.has('conveyor')).toBe(true);
    expect(w4Types.has('glass_panel')).toBe(true);
    expect(w4Types.has('wrecking_ball')).toBe(true);

    const w5Types = collectTypes(await loadWorldStages(5));
    expect(w5Types.has('ice_patch')).toBe(true);
    expect(w5Types.has('falling_icicle')).toBe(true);

    const w6Types = collectTypes(await loadWorldStages(6));
    expect(w6Types.has('lava_geyser')).toBe(true);
  });

  it('defines Stage 60 boss course "The Royal Banquet Gauntlet" with parTime 60 and multi-trap mix', async () => {
    const world6 = await loadWorldStages(6);
    const boss = world6[9];
    expect(boss.id).toBe('w6-s10');
    expect(boss.index).toBe(60);
    expect(boss.name).toBe('The Royal Banquet Gauntlet');
    expect(boss.parTimeSeconds).toBe(60);
    expect(boss.finishX).toBeGreaterThanOrEqual(320);

    expect(boss.bridges.length).toBeGreaterThan(0);
    expect(boss.springs.length).toBeGreaterThan(0);
    expect(boss.winds.length).toBeGreaterThan(0);
    expect(boss.seesaws.length).toBeGreaterThan(0);

    const distinctExt = new Set((boss.extendedTraps ?? []).map((t) => t.type));
    expect(distinctExt.size).toBeGreaterThanOrEqual(6);
  });

  it('enforces structural and runway safety bounds across all 60 stages', async () => {
    const all = await loadAllWorlds();
    for (const stage of all) {
      assertStageIntegrity(stage);
    }
  });
});
