import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../core/EventBus';
import { PhysicsWorld } from '../../physics/PhysicsWorld';
import { StageTrapsManager } from '../../physics/StageTrapsManager';
import { ExtendedTrapsController } from '../../physics/traps/ExtendedTrapsController';
import { buildStage } from '../../world/TrackBuilder';
import { decodeTrackCode, TRACK_BIOMES } from '../TrackCodec';
import {
  GRID_SNAP_UNITS,
  MAX_CREATOR_BUMPS,
  MAX_CREATOR_PIECES,
  SAFE_FINISH_MARGIN_UNITS,
  SAFE_SPAWN_UNITS,
  TrackCreatorModel,
  type CreatorPieceKind,
} from '../TrackCreatorModel';

const ALL_KINDS: CreatorPieceKind[] = ['bump', 'bridge', 'spring', 'wind', 'seesaw', 'conveyor', 'ice'];

describe('TrackCreatorModel', () => {
  it('enforces max 20 bumps and max 40 total pieces', () => {
    const model = new TrackCreatorModel(false);
    expect(model.getStats()).toEqual({ totalPieces: 0, bumpCount: 0, trapCount: 0, remainingPieces: 40 });

    for (let i = 0; i < MAX_CREATOR_BUMPS; i += 1) {
      expect(model.addPiece('bump', 400 + i * 75)).not.toBeNull();
    }
    expect(model.addPiece('bump', 1900)).toBeNull();
    expect(model.getStats().bumpCount).toBe(20);

    for (let i = 0; i < MAX_CREATOR_PIECES - MAX_CREATOR_BUMPS; i += 1) {
      expect(model.addPiece('spring', 400 + i * 75)).not.toBeNull();
    }
    expect(model.addPiece('bridge', 1200)).toBeNull();
    expect(model.getStats()).toEqual({ totalPieces: 40, bumpCount: 20, trapCount: 20, remainingPieces: 0 });
  });

  it('auto-places pieces cleanly, supports remove/clear, and sanitizes metadata', () => {
    const model = new TrackCreatorModel(false);
    model.setName('   ');
    expect(model.getName()).toBe('Custom Express');
    model.setName('  Alpine Rush Extra Long Title Beyond 24  ');
    expect(model.getName().length).toBeLessThanOrEqual(24);
    model.setParTime(120);
    expect(model.getParTime()).toBe(90);

    const a = model.addPiece('spring');
    const b = model.addPiece('bridge');
    expect(a && b && a.x !== b.x).toBe(true);
    expect(model.removePiece(a!.id)).toBe(true);
    expect(model.removePiece('missing')).toBe(false);
    expect(model.getPieces()).toHaveLength(1);
    model.clearPieces();
    expect(model.getPieces()).toHaveLength(0);
  });

  it('clamps and snaps movePiece to 25-unit grid and re-clamps on setLength', () => {
    const model = new TrackCreatorModel(false);
    model.setLength(2000);
    const p = model.addPiece('spring', 813);
    expect(p).not.toBeNull();
    expect(p!.x).toBe(825);
    expect(p!.x % GRID_SNAP_UNITS).toBe(0);

    expect(model.movePiece('missing', 500)).toBe(false);
    expect(model.movePiece(p!.id, 100)).toBe(true);
    expect(model.getPieces()[0].x).toBe(SAFE_SPAWN_UNITS);

    expect(model.movePiece(p!.id, 1950)).toBe(true);
    expect(model.getPieces()[0].x).toBe(2000 - SAFE_FINISH_MARGIN_UNITS);

    model.setLength(1600);
    expect(model.getPieces()[0].x).toBe(1600 - SAFE_FINISH_MARGIN_UNITS);
  });

  it('round-trips exportCode -> decodeTrackCode across all 7 piece kinds and all 6 biomes', () => {
    for (const biome of TRACK_BIOMES) {
      const model = new TrackCreatorModel(false);
      model.setName(`Track ${biome}`);
      model.setBiome(biome);
      model.setLength(3000);
      model.setParTime(22);
      ALL_KINDS.forEach((kind, idx) => {
        expect(model.addPiece(kind, 450 + idx * 300)).not.toBeNull();
      });

      const code = model.exportCode();
      const decoded = decodeTrackCode(code);
      expect(decoded.ok).toBe(true);
      if (decoded.ok) {
        expect(decoded.track.t).toBe(biome);
        expect(decoded.track.b).toHaveLength(1);
        expect(decoded.track.tr).toHaveLength(6);
      }

      const imported = new TrackCreatorModel(false);
      expect(imported.loadFromTrackCode(code)).toEqual({ ok: true });
      expect(imported.getBiome()).toBe(biome);
      expect(imported.getPieces()).toHaveLength(7);
    }

    const bad = new TrackCreatorModel(false);
    expect(bad.loadFromTrackCode('NOT_A_CODE').ok).toBe(false);
    expect(bad.loadFromTrackCode('FE1-invalid!!!').ok).toBe(false);
  });

  it('exports valid FE1- codes and StageDefinitions for all 3 presets', () => {
    const model = new TrackCreatorModel(true);
    for (const preset of ['starter', 'stunt', 'troll'] as const) {
      model.loadPreset(preset);
      const code = model.exportCode();
      const decoded = decodeTrackCode(code);
      expect(decoded.ok).toBe(true);

      const stage = model.toStageDefinition(`preset-${preset}`);
      expect(stage.finishX).toBeGreaterThan(stage.startX);
      expect(stage.segments.length).toBeGreaterThan(0);
    }
  });

  it('builds and disposes a 7-piece custom track with zero Rapier or Three.js leaks', async () => {
    const model = new TrackCreatorModel(false);
    model.setName('All 7 Mix');
    model.setBiome('volcano');
    model.setLength(3400);
    ALL_KINDS.forEach((kind, idx) => {
      model.addPiece(kind, 450 + idx * 350);
    });

    const stage = model.toStageDefinition('creator-int-1');
    expect(stage.biome).toBe('volcano');
    expect(stage.bridges).toHaveLength(1);
    expect(stage.springs).toHaveLength(1);
    expect(stage.winds).toHaveLength(1);
    expect(stage.seesaws).toHaveLength(1);
    expect(stage.extendedTraps).toHaveLength(2);

    const physics = await PhysicsWorld.create();
    const scene = new THREE.Scene();
    const bus = new EventBus();
    const track = buildStage(stage, physics, scene);
    const traps = new StageTrapsManager(stage, physics, bus, scene);
    const ext = new ExtendedTrapsController(scene, bus, stage.extendedTraps ?? [], 0);

    for (let i = 0; i < 15; i += 1) {
      physics.step(1 / 120, () => {});
      traps.step(1 / 60, { x: 20 + i * 2, y: 0.5, z: 0 }, true, () => {});
      ext.update(1 / 60, { x: 20 + i * 2, y: 0.5 }, true);
    }

    ext.dispose();
    traps.dispose();
    track.dispose();
    expect(physics.raw.bodies.len()).toBe(0);
    expect(physics.raw.colliders.len()).toBe(0);
    expect(scene.children.length).toBe(0);
    physics.dispose();
  });
});
