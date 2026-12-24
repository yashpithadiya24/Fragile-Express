import type {
  BridgeTrapSpec,
  RoadSegmentSpec,
  SeesawTrapSpec,
  SpringTrapSpec,
  StageDefinition,
  WindTrapSpec,
} from '../data/world1Stages';
import type { TrackBiome, TrackBumpV1, TrackCodeV1, TrackTrapV1 } from './TrackCodec';

/** Scale factor mapping TrackCodeV1 units [1600..5000] onto 3D World 1 stage meters [64..200]. */
export const TRACK_UNITS_PER_METER = 25;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function buildSegmentedRoad(
  startEdge: number,
  endEdge: number,
  gaps: Array<[number, number]>,
  bumps: readonly TrackBumpV1[],
): RoadSegmentSpec[] {
  const sortedGaps = [...gaps].sort((a, b) => a[0] - b[0]);
  const solidSpans: Array<[number, number]> = [];
  let cursor = startEdge;

  for (const [gStart, gEnd] of sortedGaps) {
    if (gStart > cursor + 0.1) solidSpans.push([cursor, gStart]);
    cursor = Math.max(cursor, gEnd);
  }
  if (endEdge > cursor + 0.1) solidSpans.push([cursor, endEdge]);

  const segments: RoadSegmentSpec[] = [];
  const sortedBumps = [...bumps].sort((a, b) => a.x - b.x);

  for (const [sStart, sEnd] of solidSpans) {
    let x = sStart;
    for (const bump of sortedBumps) {
      const bx = bump.x / TRACK_UNITS_PER_METER;
      const bw = Math.max(1.5, bump.w / TRACK_UNITS_PER_METER);
      const bh = clamp(bump.h / TRACK_UNITS_PER_METER, -1.5, 3.0);
      const bStart = bx - bw * 0.5;
      const bEnd = bx + bw * 0.5;
      if (bStart < x + 0.2 || bEnd > sEnd - 0.2 || Math.abs(bh) < 0.05) continue;

      if (bStart > x + 0.05) segments.push({ xStart: x, xEnd: bStart, yStart: 0, yEnd: 0 });
      segments.push({ xStart: bStart, xEnd: bx, yStart: 0, yEnd: bh });
      segments.push({ xStart: bx, xEnd: bEnd, yStart: bh, yEnd: 0 });
      x = bEnd;
    }
    if (sEnd > x + 0.05) segments.push({ xStart: x, xEnd: sEnd, yStart: 0, yEnd: 0 });
  }

  return segments.length > 0 ? segments : [{ xStart: startEdge, xEnd: endEdge, yStart: 0, yEnd: 0 }];
}

/**
 * Converts a validated TrackCodeV1 into a runnable StageDefinition for TrackBuilder / StageRunner.
 */
export function trackCodeToStageDefinition(
  track: TrackCodeV1,
  stageId = 'custom-track',
): StageDefinition {
  const lengthMeters = track.l / TRACK_UNITS_PER_METER;
  const finishX = Number(lengthMeters.toFixed(2));
  const parTimeSeconds = track.p ?? clamp(Math.round(lengthMeters / 7.2), 5, 90);

  const bridges: BridgeTrapSpec[] = [];
  const springs: SpringTrapSpec[] = [];
  const winds: WindTrapSpec[] = [];
  const seesaws: SeesawTrapSpec[] = [];
  const gaps: Array<[number, number]> = [];

  track.tr.forEach((trap, idx) => {
    const xM = trap.x / TRACK_UNITS_PER_METER;
    const wM = trap.w !== undefined ? trap.w / TRACK_UNITS_PER_METER : undefined;

    if (trap.type === 'bridge') {
      const planks = trap.planks ?? 6;
      bridges.push({ id: `${stageId}_bridge_${idx}`, startX: xM, y: 0, planks });
      gaps.push([xM, xM + planks * 2.0]);
    } else if (trap.type === 'spring') {
      springs.push({ id: `${stageId}_spring_${idx}`, x: xM, y: 0, hidden: trap.hidden });
    } else if (trap.type === 'wind') {
      const width = Math.max(4, wM ?? 18);
      const direction: 1 | -1 = (trap.force ?? 1) < 0 ? -1 : 1;
      winds.push({ id: `${stageId}_wind_${idx}`, xStart: xM, xEnd: xM + width, y: 0, direction });
    } else if (trap.type === 'seesaw') {
      const length = clamp(wM ?? 11, 5, 16);
      seesaws.push({ id: `${stageId}_seesaw_${idx}`, x: xM, y: 0, length });
      gaps.push([xM - length * 0.5 - 0.5, xM + length * 0.5 + 0.5]);
    }
    // Phase 4 trap types ('conveyor', 'ice') are intentionally ignored in Phase 3 without throwing.
  });

  const segments = buildSegmentedRoad(-6, finishX + 10, gaps, track.b ?? []);

  return {
    id: stageId,
    index: 1,
    world: 1,
    name: track.n.trim(),
    startX: 0,
    startY: 0.9,
    finishX,
    fallY: -5.5,
    parTimeSeconds,
    segments,
    bridges,
    springs,
    winds,
    seesaws,
  };
}

/**
 * Exports a World 1 StageDefinition into a schema-valid TrackCodeV1 object.
 */
export function stageDefinitionToTrackCode(
  stage: StageDefinition,
  biome: TrackBiome = 'canyon',
): TrackCodeV1 {
  const lengthUnits = clamp(Math.round((stage.finishX - stage.startX) * TRACK_UNITS_PER_METER), 1600, 5000);
  const par = clamp(Number(stage.parTimeSeconds.toFixed(1)), 5, 90);
  const name = stage.name.trim().slice(0, 24) || 'Custom Track';

  const bumps: TrackBumpV1[] = [];
  for (const seg of stage.segments) {
    if (bumps.length >= 20) break;
    if (Math.abs(seg.yEnd - seg.yStart) > 0.05) {
      bumps.push({
        x: Math.round(((seg.xStart + seg.xEnd) * 0.5) * TRACK_UNITS_PER_METER),
        w: Math.max(1, Math.round((seg.xEnd - seg.xStart) * TRACK_UNITS_PER_METER)),
        h: Math.round((seg.yEnd - seg.yStart) * TRACK_UNITS_PER_METER),
      });
    }
  }

  const traps: TrackTrapV1[] = [];
  for (const b of stage.bridges) {
    if (traps.length < 40) traps.push({ type: 'bridge', x: Math.round(b.startX * TRACK_UNITS_PER_METER), planks: clamp(Math.round(b.planks), 3, 16) });
  }
  for (const s of stage.springs) {
    if (traps.length < 40) traps.push({ type: 'spring', x: Math.round(s.x * TRACK_UNITS_PER_METER), ...(s.hidden !== undefined ? { hidden: s.hidden } : {}) });
  }
  for (const w of stage.winds) {
    if (traps.length < 40) traps.push({ type: 'wind', x: Math.round(w.xStart * TRACK_UNITS_PER_METER), w: Math.max(1, Math.round((w.xEnd - w.xStart) * TRACK_UNITS_PER_METER)), force: w.direction });
  }
  for (const ss of stage.seesaws) {
    if (traps.length < 40) traps.push({ type: 'seesaw', x: Math.round(ss.x * TRACK_UNITS_PER_METER), w: Math.max(1, Math.round(ss.length * TRACK_UNITS_PER_METER)) });
  }

  return {
    n: name,
    t: biome,
    l: lengthUnits,
    p: par,
    ...(bumps.length > 0 ? { b: bumps } : {}),
    tr: traps,
  };
}
