import type {
  BridgeTrapSpec,
  ExtendedTrapConfig,
  RoadSegmentSpec,
  SeesawTrapSpec,
  SpringTrapSpec,
  StageDefinition,
  WindTrapSpec,
} from '../data/world1Stages';

export const MIRROR_ID_SUFFIX = ':mirror';
const MIRROR_NAME_SUFFIX = ' (Mirror)';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function getGroundYAt(segments: readonly RoadSegmentSpec[], x: number): number {
  for (const seg of segments) {
    if (x >= seg.xStart && x <= seg.xEnd) {
      const span = Math.max(0.001, seg.xEnd - seg.xStart);
      const t = (x - seg.xStart) / span;
      return seg.yStart + (seg.yEnd - seg.yStart) * t;
    }
  }
  return 0;
}

export function isMirroredStageId(stageId: string): boolean {
  return stageId.endsWith(MIRROR_ID_SUFFIX);
}

export function getBaseStageId(stageId: string): string {
  return isMirroredStageId(stageId)
    ? stageId.slice(0, -MIRROR_ID_SUFFIX.length)
    : stageId;
}

/**
 * Deterministically mirrors a StageDefinition across its playable span while keeping
 * start -> finish left-to-right so TrackBuilder, StageRunner, and traps run natively.
 */
export function createMirroredStage(stage: StageDefinition): StageDefinition {
  const span = Math.max(2, stage.finishX - stage.startX);
  const padStart = Math.min(10, span * 0.15);
  const padEnd = Math.min(8, span * 0.15);
  const safeStart = stage.startX + padStart;
  const safeFinish = Math.max(safeStart + 1, stage.finishX - padEnd);
  const mirrorSum = safeStart + safeFinish;

  const segments: RoadSegmentSpec[] = stage.segments
    .map((seg) => ({
      xStart: mirrorSum - seg.xEnd,
      xEnd: mirrorSum - seg.xStart,
      yStart: seg.yEnd,
      yEnd: seg.yStart,
    }))
    .sort((a, b) => a.xStart - b.xStart || a.xEnd - b.xEnd);

  const bridges: BridgeTrapSpec[] = stage.bridges
    .map((b) => {
      const width = b.planks * 2.0;
      const maxStart = Math.max(safeStart, safeFinish - width);
      return {
        ...b,
        startX: clamp(mirrorSum - (b.startX + width), safeStart, maxStart),
      };
    })
    .sort((a, b) => a.startX - b.startX);

  const springs: SpringTrapSpec[] = stage.springs
    .map((s) => ({
      ...s,
      x: clamp(mirrorSum - s.x, safeStart, safeFinish),
    }))
    .sort((a, b) => a.x - b.x);

  const winds: WindTrapSpec[] = stage.winds
    .map((w) => {
      const width = Math.max(0.5, w.xEnd - w.xStart);
      const maxStart = Math.max(safeStart, safeFinish - width);
      const xStart = clamp(mirrorSum - w.xEnd, safeStart, maxStart);
      return {
        ...w,
        xStart,
        xEnd: xStart + width,
        direction: (w.direction === 1 ? -1 : 1) as 1 | -1,
      };
    })
    .sort((a, b) => a.xStart - b.xStart);

  const seesaws: SeesawTrapSpec[] = stage.seesaws
    .map((ss) => {
      const half = ss.length * 0.5;
      const minCenter = Math.min(safeFinish, safeStart + half);
      const maxCenter = Math.max(minCenter, safeFinish - half);
      return {
        ...ss,
        x: clamp(mirrorSum - ss.x, minCenter, maxCenter),
      };
    })
    .sort((a, b) => a.x - b.x);

  const extendedTraps: ExtendedTrapConfig[] | undefined = stage.extendedTraps
    ? stage.extendedTraps
        .map((ext) => {
          const cloned: ExtendedTrapConfig = { ...ext };
          if (ext.type === 'fake_finish') {
            const maxFakeX = Math.max(safeStart, Math.min(safeFinish, stage.finishX - 6.5));
            cloned.x = clamp(mirrorSum - ext.x, safeStart, maxFakeX);
          } else if (ext.width !== undefined && ext.width > 0) {
            const half = ext.width * 0.5;
            const minCenter = Math.min(safeFinish, safeStart + half);
            const maxCenter = Math.max(minCenter, safeFinish - half);
            cloned.x = clamp(mirrorSum - ext.x, minCenter, maxCenter);
          } else {
            cloned.x = clamp(mirrorSum - ext.x, safeStart, safeFinish);
          }

          if (cloned.type === 'conveyor' && cloned.beltSpeed !== undefined) {
            cloned.beltSpeed = cloned.beltSpeed === 0 ? 0 : -cloned.beltSpeed;
          }
          return cloned;
        })
        .sort((a, b) => a.x - b.x)
    : undefined;

  const origGroundY = getGroundYAt(stage.segments, stage.startX);
  const mirroredGroundY = getGroundYAt(segments, stage.startX);
  const startClearance = Math.max(0.9, stage.startY - origGroundY);

  return {
    ...stage,
    id: isMirroredStageId(stage.id) ? stage.id : `${stage.id}${MIRROR_ID_SUFFIX}`,
    name: stage.name.endsWith(MIRROR_NAME_SUFFIX) ? stage.name : `${stage.name}${MIRROR_NAME_SUFFIX}`,
    startY: Number((mirroredGroundY + startClearance).toFixed(4)),
    segments,
    bridges,
    springs,
    winds,
    seesaws,
    ...(extendedTraps !== undefined ? { extendedTraps } : {}),
  };
}
