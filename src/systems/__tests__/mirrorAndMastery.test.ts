import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../core/EventBus';
import { WORLD1_STAGES, type StageDefinition } from '../../data/world1Stages';
import { loadWorldStages } from '../../data/worldRegistry';
import { PhysicsWorld } from '../../physics/PhysicsWorld';
import { StageTrapsManager } from '../../physics/StageTrapsManager';
import { ExtendedTrapsController } from '../../physics/traps/ExtendedTrapsController';
import { GhostVisual } from '../../world/GhostVisual';
import { buildStage } from '../../world/TrackBuilder';
import {
  evaluateMastery,
  getStreakBadge,
  TOTAL_MASTERY_STARS,
} from '../MasteryTracker';
import {
  createMirroredStage,
  getBaseStageId,
  isMirroredStageId,
  MIRROR_ID_SUFFIX,
} from '../MirrorMode';

function isAscending(values: readonly number[]): boolean {
  for (let i = 1; i < values.length; i += 1) {
    if (values[i] < values[i - 1]) return false;
  }
  return true;
}

describe('MirrorMode', () => {
  it('mirrors without mutating source, handles suffixes idempotently, and reflects bounds/signs', () => {
    const custom: StageDefinition = {
      id: 'w4-test', index: 31, world: 4, biome: 'construction', name: 'Conveyor Bluff',
      startX: 0, startY: 0.9, finishX: 140, fallY: -5.5, parTimeSeconds: 19.5,
      segments: [
        { xStart: -6, xEnd: 20, yStart: 0, yEnd: 0 },
        { xStart: 20, xEnd: 50, yStart: 0, yEnd: 1.5 },
        { xStart: 62, xEnd: 148, yStart: 1.5, yEnd: 1.5 },
      ],
      bridges: [{ id: 'b1', startX: 50, y: 1.5, planks: 6 }],
      springs: [{ id: 'sp1', x: 75, y: 1.5, hidden: true }],
      winds: [{ id: 'wd1', xStart: 28, xEnd: 46, y: 1.5, direction: -1 }],
      seesaws: [{ id: 'ss1', x: 96, y: 1.5, length: 11 }],
      extendedTraps: [
        { type: 'conveyor', x: 68, width: 10, beltSpeed: -7.5 },
        { type: 'fake_finish', x: 130, width: 2.5, force: 13.0 },
      ],
    };
    const snapshot = structuredClone(custom);

    const mirrored = createMirroredStage(custom);
    expect(custom).toEqual(snapshot);
    expect(mirrored.id).toBe(`w4-test${MIRROR_ID_SUFFIX}`);
    expect(mirrored.name).toBe('Conveyor Bluff (Mirror)');
    expect(isMirroredStageId(mirrored.id)).toBe(true);
    expect(getBaseStageId(mirrored.id)).toBe('w4-test');
    expect(getBaseStageId(custom.id)).toBe('w4-test');

    expect(mirrored.parTimeSeconds).toBe(19.5);
    expect(mirrored.biome).toBe('construction');
    expect(mirrored.finishX).toBe(140);
    expect(mirrored.winds[0].direction).toBe(1);
    expect(mirrored.extendedTraps?.find((t) => t.type === 'conveyor')?.beltSpeed).toBe(7.5);

    const fakeFinish = mirrored.extendedTraps?.find((t) => t.type === 'fake_finish');
    expect(fakeFinish).toBeDefined();
    expect(fakeFinish!.x).toBeLessThan(mirrored.finishX - 6);
    expect(fakeFinish!.x).toBeGreaterThanOrEqual(mirrored.startX + 10);

    expect(isAscending(mirrored.segments.map((s) => s.xStart))).toBe(true);
    expect(isAscending(mirrored.extendedTraps!.map((t) => t.x))).toBe(true);

    const doubleMirrored = createMirroredStage(mirrored);
    expect(doubleMirrored.id).toBe(mirrored.id);
    expect(doubleMirrored.name).toBe(mirrored.name);
  });

  it('mirrors real WORLD1_STAGES and World 6 stages cleanly for TrackBuilder & traps', async () => {
    for (const idx of [0, 4, 9]) {
      const m = createMirroredStage(WORLD1_STAGES[idx]);
      expect(isMirroredStageId(m.id)).toBe(true);
      expect(m.finishX).toBe(WORLD1_STAGES[idx].finishX);
      for (const b of m.bridges) {
        expect(b.startX).toBeGreaterThanOrEqual(m.startX + 10);
        expect(b.startX + b.planks * 2).toBeLessThanOrEqual(m.finishX - 8);
      }
      for (const w of m.winds) {
        expect(w.direction).toBe(WORLD1_STAGES[idx].winds[0]?.direction === -1 ? 1 : -1);
      }
    }

    const world6 = await loadWorldStages(6);
    const mirroredBoss = createMirroredStage(world6[9]);
    const fakeFinish = mirroredBoss.extendedTraps?.find((t) => t.type === 'fake_finish');
    expect(fakeFinish && fakeFinish.x < mirroredBoss.finishX - 6).toBe(true);

    const physics = await PhysicsWorld.create();
    const scene = new THREE.Scene();
    const bus = new EventBus();
    const track = buildStage(mirroredBoss, physics, scene);
    const traps = new StageTrapsManager(mirroredBoss, physics, bus, scene);
    const ext = new ExtendedTrapsController(scene, bus, mirroredBoss.extendedTraps ?? [], 0);
    ext.dispose();
    traps.dispose();
    track.dispose();
    expect(physics.raw.bodies.len()).toBe(0);
    expect(scene.children.length).toBe(0);
    physics.dispose();
  });
});

describe('MasteryTracker', () => {
  it('evaluates 0, 30, 179, and 180/180 star mastery crowns and unlocks', () => {
    const empty = evaluateMastery(() => 0);
    expect(empty.totalStars).toBe(0);
    expect(empty.crownedWorldCount).toBe(0);
    expect(empty.hasGrandCrown).toBe(false);
    expect(empty.mirrorModeUnlocked).toBe(false);
    expect(empty.diamondGhostUnlocked).toBe(false);

    const world1Only = evaluateMastery((id) => (id.startsWith('w1-') ? 3 : 0));
    expect(world1Only.totalStars).toBe(30);
    expect(world1Only.crownedWorldCount).toBe(1);
    expect(world1Only.worldCrowns[0]).toEqual({ worldNumber: 1, starsEarned: 30, maxStars: 30, hasCrown: true });
    expect(world1Only.worldCrowns[1].hasCrown).toBe(false);
    expect(world1Only.mirrorModeUnlocked).toBe(false);
    expect(world1Only.diamondGhostUnlocked).toBe(false);

    const almostAll = evaluateMastery((id) => (id === 'w6-s10' ? 2 : 3));
    expect(almostAll.totalStars).toBe(179);
    expect(almostAll.crownedWorldCount).toBe(5);
    expect(almostAll.hasGrandCrown).toBe(false);
    expect(almostAll.mirrorModeUnlocked).toBe(false);
    expect(almostAll.diamondGhostUnlocked).toBe(false);

    const grand = evaluateMastery(() => 99, 30, 60);
    expect(grand.totalStars).toBe(TOTAL_MASTERY_STARS);
    expect(grand.crownedWorldCount).toBe(6);
    expect(grand.worldCrowns.every((w) => w.hasCrown)).toBe(true);
    expect(grand.hasGrandCrown).toBe(true);
    expect(grand.mirrorModeUnlocked).toBe(true);
    expect(grand.diamondGhostUnlocked).toBe(true);
    expect(grand.currentStreakBadge.tier).toBe('platinum');
    expect(grand.bestStreakBadge.tier).toBe('legend');
  });

  it('resolves Daily Streak Badge tiers across all boundary thresholds', () => {
    expect(getStreakBadge(-1).tier).toBe('none');
    expect(getStreakBadge(Number.NaN).tier).toBe('none');
    expect(getStreakBadge(0).tier).toBe('none');
    expect(getStreakBadge(2).tier).toBe('none');
    expect(getStreakBadge(3).tier).toBe('bronze');
    expect(getStreakBadge(6).tier).toBe('bronze');
    expect(getStreakBadge(7).tier).toBe('silver');
    expect(getStreakBadge(14).tier).toBe('gold');
    expect(getStreakBadge(30).tier).toBe('platinum');
    expect(getStreakBadge(60).tier).toBe('legend');
    expect(getStreakBadge(120).tier).toBe('legend');
  });
});

describe('GhostVisual Diamond skin', () => {
  it('switches between cyan and diamond in-place without extra meshes and disposes cleanly', () => {
    const scene = new THREE.Scene();
    const ghost = new GhostVisual(scene);
    const group = ghost.getGroup();
    const initialChildren = group.children.length;

    expect(ghost.getSkin()).toBe('cyan');
    const firstMesh = group.children[0] as THREE.Mesh;
    const fillMat = firstMesh.material as THREE.MeshBasicMaterial;
    const edgeMat = (firstMesh.children[0] as THREE.LineSegments).material as THREE.LineBasicMaterial;
    expect(fillMat.color.getHex()).toBe(0x22d3ee);
    expect(fillMat.opacity).toBeCloseTo(0.42, 4);

    ghost.setSkin('diamond');
    expect(ghost.getSkin()).toBe('diamond');
    expect(group.children.length).toBe(initialChildren);
    expect(fillMat.color.getHex()).toBe(0xe0f2fe);
    expect(fillMat.opacity).toBeCloseTo(0.52, 4);
    expect(edgeMat.color.getHex()).toBe(0xffffff);

    ghost.setSkin('cyan');
    expect(ghost.getSkin()).toBe('cyan');
    expect(fillMat.color.getHex()).toBe(0x22d3ee);
    expect(fillMat.opacity).toBeCloseTo(0.42, 4);

    ghost.dispose();
    expect(scene.children.length).toBe(0);
  });
});
