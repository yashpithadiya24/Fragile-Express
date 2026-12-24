import { describe, expect, it } from 'vitest';
import { WORLD1_STAGES } from '../src/data/world1Stages';
import {
  decodeTrackCode,
  encodeTrackCode,
  TRACK_BIOMES,
  TRACK_CODE_MAX_CHARS,
  TRACK_CODE_PREFIX,
  TRACK_TRAP_TYPES,
  validateTrackCodeV1,
  type TrackCodeV1,
} from '../src/systems/TrackCodec';
import {
  stageDefinitionToTrackCode,
  trackCodeToStageDefinition,
} from '../src/systems/TrackStageAdapter';

describe('TrackCodec', () => {
  it('losslessly round-trips all 6 biomes, all 6 trap types, bumps, and Unicode names with URL-safe output', () => {
    for (const biome of TRACK_BIOMES) {
      const track: TrackCodeV1 = {
        n: `Café ${biome} ⚡`,
        t: biome,
        l: 2400,
        p: 18.5,
        b: [{ x: 600, w: 200, h: 45 }],
        tr: TRACK_TRAP_TYPES.map((type, idx) => ({
          type,
          x: 400 + idx * 300,
          w: 250,
          ...(type === 'bridge' ? { planks: 6 } : {}),
          ...(type === 'spring' ? { power: 14.5, hidden: true } : {}),
          ...(type === 'wind' ? { force: -1 } : {}),
        })),
      };

      const encoded = encodeTrackCode(track);
      expect(encoded.startsWith(TRACK_CODE_PREFIX)).toBe(true);
      const body = encoded.slice(TRACK_CODE_PREFIX.length);
      expect(body).toMatch(/^[A-Za-z0-9_-]+$/);
      expect(encoded).not.toContain('+');
      expect(encoded).not.toContain('/');
      expect(encoded).not.toContain('=');

      const decoded = decodeTrackCode(encoded);
      expect(decoded.ok).toBe(true);
      if (decoded.ok) {
        expect(decoded.track).toEqual(track);
      }
    }
  });

  it('rejects all schema constraint violations in validateTrackCodeV1', () => {
    const valid: TrackCodeV1 = { n: 'Valid', t: 'canyon', l: 2250, tr: [] };
    expect(validateTrackCodeV1(valid).valid).toBe(true);

    const invalidCases: unknown[] = [
      null,
      [],
      { t: 'canyon', l: 2250, tr: [] },
      { ...valid, n: '' },
      { ...valid, n: '   ' },
      { ...valid, n: 'A'.repeat(25) },
      { ...valid, t: 'desert' },
      { ...valid, l: 1599 },
      { ...valid, l: 5001 },
      { ...valid, l: Number.NaN },
      { ...valid, p: 4.9 },
      { ...valid, p: 90.1 },
      { ...valid, p: Number.POSITIVE_INFINITY },
      { ...valid, b: Array.from({ length: 21 }, (_, i) => ({ x: i * 50, w: 50, h: 10 })) },
      { ...valid, b: [{ x: 100, w: 0, h: 10 }] },
      { ...valid, b: [{ x: 100, w: Number.NaN, h: 10 }] },
      { ...valid, tr: Array.from({ length: 41 }, (_, i) => ({ type: 'spring', x: i * 50 })) },
      { ...valid, tr: [{ type: 'laser', x: 500 }] },
      { ...valid, tr: [{ type: 'bridge', x: 500, planks: 4.5 }] },
      { ...valid, tr: [{ type: 'bridge', x: 500, planks: 2 }] },
      { ...valid, tr: [{ type: 'bridge', x: 500, planks: 17 }] },
      { ...valid, tr: [{ type: 'spring', x: 500, hidden: 'yes' }] },
      { ...valid, tr: 'not-an-array' },
    ];

    for (const bad of invalidCases) {
      const res = validateTrackCodeV1(bad);
      expect(res.valid).toBe(false);
    }
    expect(() => encodeTrackCode({ ...valid, l: 100 })).toThrow();
  });

  it('never throws on malformed decodeTrackCode inputs and accepts whitespace-padded codes', () => {
    expect(decodeTrackCode('').ok).toBe(false);
    expect(decodeTrackCode('NO_PREFIX_ABC').ok).toBe(false);
    expect(decodeTrackCode('FE1-!!!invalid!!!').ok).toBe(false);
    expect(decodeTrackCode('FE1-YWJj').ok).toBe(false); // valid base64url, invalid JSON ('abc')
    expect(decodeTrackCode('FE1-' + 'A'.repeat(TRACK_CODE_MAX_CHARS)).ok).toBe(false);

    const encoded = encodeTrackCode({ n: 'Padded', t: 'glacier', l: 2000, tr: [{ type: 'ice', x: 500 }] });
    const padded = decodeTrackCode(`  \n${encoded}\t `);
    expect(padded.ok).toBe(true);
    if (padded.ok) {
      expect(padded.track.n).toBe('Padded');
    }
  });
});

describe('TrackStageAdapter', () => {
  it('round-trips World 1 stages through TrackCodeV1 -> FE1- -> StageDefinition and ignores Phase 4 traps', () => {
    for (const stage of [WORLD1_STAGES[0], WORLD1_STAGES[9]]) {
      const codeObj = stageDefinitionToTrackCode(stage, 'canyon');
      const encoded = encodeTrackCode(codeObj);
      const decoded = decodeTrackCode(encoded);
      expect(decoded.ok).toBe(true);
      if (!decoded.ok) continue;

      const converted = trackCodeToStageDefinition(decoded.track, stage.id);
      expect(converted.bridges).toHaveLength(stage.bridges.length);
      expect(converted.springs).toHaveLength(stage.springs.length);
      expect(converted.winds).toHaveLength(stage.winds.length);
      expect(converted.seesaws).toHaveLength(stage.seesaws.length);
      expect(converted.finishX).toBeGreaterThan(converted.startX);
      expect(converted.segments.length).toBeGreaterThan(0);

      for (const seg of converted.segments) {
        expect(seg.xEnd).toBeGreaterThan(seg.xStart);
        expect(Number.isFinite(seg.yStart)).toBe(true);
        expect(Number.isFinite(seg.yEnd)).toBe(true);
      }
    }

    // Forward-compatible Phase 4 traps ('conveyor', 'ice') do not crash adapter
    const futureStage = trackCodeToStageDefinition({
      n: 'Future Mix',
      t: 'volcano',
      l: 2500,
      b: [{ x: 1000, w: 200, h: 35 }],
      tr: [
        { type: 'conveyor', x: 600, w: 150 },
        { type: 'ice', x: 1400, w: 200 },
        { type: 'spring', x: 1800, hidden: false },
      ],
    });
    expect(futureStage.springs).toHaveLength(1);
    expect(futureStage.segments.length).toBeGreaterThan(1);
  });
});
