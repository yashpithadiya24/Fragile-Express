import type { TrackBiome } from '../systems/TrackCodec';
export interface RoadSegmentSpec {
  xStart: number;
  xEnd: number;
  yStart: number;
  yEnd: number;
}

export interface BridgeTrapSpec {
  id: string;
  startX: number;
  y: number;
  planks: number;
}

export interface SpringTrapSpec {
  id: string;
  x: number;
  y: number;
  hidden?: boolean;
}

export interface WindTrapSpec {
  id: string;
  xStart: number;
  xEnd: number;
  y: number;
  direction: 1 | -1;
}

export interface SeesawTrapSpec {
  id: string;
  x: number;
  y: number;
  length: number;
}

export type ExtendedTrapType = 'ac_updraft' | 'fake_finish' | 'conveyor' | 'glass_panel' | 'wrecking_ball' | 'ice_patch' | 'falling_icicle' | 'lava_geyser';
export interface ExtendedTrapConfig {
  type: ExtendedTrapType; x: number; width?: number; force?: number;
  beltSpeed?: number; periodSec?: number; tellDelaySec?: number; frictionMult?: number; maxTouches?: number;
}

export interface StageDefinition {
  id: string;
  index: number;
  world: number;
  name: string;
  startX: number;
  startY: number;
  finishX: number;
  fallY: number;
  parTimeSeconds: number;
  biome?: TrackBiome;
  segments: RoadSegmentSpec[];
  bridges: BridgeTrapSpec[];
  springs: SpringTrapSpec[];
  winds: WindTrapSpec[];
  seesaws: SeesawTrapSpec[];
  extendedTraps?: ExtendedTrapConfig[];
}

const seg = (xStart: number, xEnd: number, yStart: number, yEnd = yStart): RoadSegmentSpec => ({
  xStart,
  xEnd,
  yStart,
  yEnd,
});

export const WORLD1_STAGES: readonly StageDefinition[] = [
  {
    id: 'w1-s1', index: 1, world: 1, name: 'Sunlit Warmup',
    startX: 0, startY: 0.9, finishX: 90, fallY: -5.5, parTimeSeconds: 12.0,
    segments: [
      seg(-6, 16, 0), seg(16, 24, 0, 1.4), seg(24, 34, 1.4),
      seg(46, 73, 1.4), seg(73, 77.5, 1.4, 1.85), seg(77.5, 82, 1.85, 1.4), seg(82, 98, 1.4),
    ],
    bridges: [{ id: 's1_bridge_1', startX: 34, y: 1.4, planks: 6 }],
    springs: [{ id: 's1_spring_1', x: 58, y: 1.4, hidden: true }],
    winds: [], seesaws: [],
  },
  {
    id: 'w1-s2', index: 2, world: 1, name: 'Spring Alley',
    startX: 0, startY: 0.9, finishX: 98, fallY: -5.5, parTimeSeconds: 13.5,
    segments: [seg(-6, 30, 0), seg(30, 36, 0, 1.2), seg(36, 54, 1.2), seg(62, 106, 1.2)],
    bridges: [{ id: 's2_bridge_1', startX: 54, y: 1.2, planks: 4 }],
    springs: [
      { id: 's2_spring_1', x: 22, y: 0, hidden: false },
      { id: 's2_spring_2', x: 78, y: 1.2, hidden: true },
    ],
    winds: [], seesaws: [],
  },
  {
    id: 'w1-s3', index: 3, world: 1, name: 'Twin Bridges',
    startX: 0, startY: 0.9, finishX: 108, fallY: -5.5, parTimeSeconds: 14.5,
    segments: [seg(-6, 22, 0), seg(22, 28, 0, 1.2), seg(28, 32, 1.2), seg(44, 64, 1.2), seg(76, 116, 1.2)],
    bridges: [
      { id: 's3_bridge_1', startX: 32, y: 1.2, planks: 6 },
      { id: 's3_bridge_2', startX: 64, y: 1.2, planks: 6 },
    ],
    springs: [], winds: [], seesaws: [],
  },
  {
    id: 'w1-s4', index: 4, world: 1, name: 'Canyon Rollers',
    startX: 0, startY: 0.9, finishX: 112, fallY: -5.5, parTimeSeconds: 15.0,
    segments: [
      seg(-6, 18, 0), seg(18, 28, 0, 2.0), seg(28, 36, 2.0, 0.6), seg(36, 48, 0.6, 2.4),
      seg(48, 62, 2.4, 1.0), seg(62, 86, 1.0), seg(86, 96, 1.0, 2.2), seg(96, 120, 2.2),
    ],
    bridges: [], springs: [{ id: 's4_spring_1', x: 74, y: 1.0, hidden: true }], winds: [], seesaws: [],
  },
  {
    id: 'w1-s5', index: 5, world: 1, name: 'Gusty Gorge',
    startX: 0, startY: 0.9, finishX: 114, fallY: -5.5, parTimeSeconds: 15.5,
    segments: [seg(-6, 24, 0), seg(24, 34, 0, 1.5), seg(34, 56, 1.5), seg(68, 122, 1.5)],
    bridges: [{ id: 's5_bridge_1', startX: 56, y: 1.5, planks: 6 }],
    springs: [],
    winds: [{ id: 's5_wind_1', xStart: 36, xEnd: 54, y: 1.5, direction: -1 }],
    seesaws: [],
  },
  {
    id: 'w1-s6', index: 6, world: 1, name: 'Seesaw Crossing',
    startX: 0, startY: 0.9, finishX: 118, fallY: -5.5, parTimeSeconds: 16.0,
    segments: [
      seg(-6, 22, 0), seg(22, 32, 0, 1.6), seg(32, 44, 1.6),
      seg(56, 86, 1.6), seg(86, 96, 1.6, 2.6), seg(96, 126, 2.6),
    ],
    bridges: [], springs: [], winds: [],
    seesaws: [{ id: 's6_seesaw_1', x: 50, y: 1.6, length: 11 }],
  },
  {
    id: 'w1-s7', index: 7, world: 1, name: 'Double Trouble',
    startX: 0, startY: 0.9, finishX: 126, fallY: -5.5, parTimeSeconds: 17.5,
    segments: [seg(-6, 24, 0), seg(24, 34, 0, 1.5), seg(34, 42, 1.5), seg(54, 62, 1.5), seg(74, 134, 1.5)],
    bridges: [{ id: 's7_bridge_1', startX: 62, y: 1.5, planks: 6 }],
    springs: [{ id: 's7_spring_1', x: 96, y: 1.5, hidden: true }],
    winds: [],
    seesaws: [{ id: 's7_seesaw_1', x: 48, y: 1.5, length: 11 }],
  },
  {
    id: 'w1-s8', index: 8, world: 1, name: 'Wind Tunnel Sprint',
    startX: 0, startY: 0.9, finishX: 132, fallY: -5.5, parTimeSeconds: 18.0,
    segments: [
      seg(-6, 20, 0), seg(20, 30, 0, 1.8), seg(30, 58, 1.8), seg(58, 70, 1.8, 0.8),
      seg(70, 98, 0.8), seg(98, 110, 0.8, 2.0), seg(110, 140, 2.0),
    ],
    bridges: [], springs: [],
    winds: [
      { id: 's8_wind_1', xStart: 32, xEnd: 54, y: 1.8, direction: 1 },
      { id: 's8_wind_2', xStart: 72, xEnd: 94, y: 0.8, direction: -1 },
    ],
    seesaws: [],
  },
  {
    id: 'w1-s9', index: 9, world: 1, name: 'Spring Canyon Run',
    startX: 0, startY: 0.9, finishX: 136, fallY: -5.5, parTimeSeconds: 18.5,
    segments: [seg(-6, 38, 0), seg(42, 64, 1.2), seg(68, 92, 2.0), seg(96, 144, 1.4)],
    bridges: [],
    springs: [
      { id: 's9_spring_1', x: 30, y: 0, hidden: false },
      { id: 's9_spring_2', x: 54, y: 1.2, hidden: true },
      { id: 's9_spring_3', x: 82, y: 2.0, hidden: false },
    ],
    winds: [], seesaws: [],
  },
  {
    id: 'w1-s10', index: 10, world: 1, name: 'Canyon Finale',
    startX: 0, startY: 0.9, finishX: 158, fallY: -5.5, parTimeSeconds: 22.0,
    segments: [
      seg(-6, 18, 0), seg(18, 28, 0, 1.6), seg(28, 44, 1.6), seg(56, 78, 1.6),
      seg(90, 118, 1.6), seg(118, 130, 1.6, 2.8), seg(130, 140, 2.8, 1.8), seg(140, 168, 1.8),
    ],
    bridges: [{ id: 's10_bridge_1', startX: 44, y: 1.6, planks: 6 }],
    springs: [{ id: 's10_spring_1', x: 106, y: 1.6, hidden: true }],
    winds: [{ id: 's10_wind_1', xStart: 58, xEnd: 76, y: 1.6, direction: -1 }],
    seesaws: [{ id: 's10_seesaw_1', x: 84, y: 1.6, length: 11 }],
  },
];

/**
 * Returns the clamped World 1 stage definition for 1-based stage index (1..10).
 */
export function getWorld1Stage(index: number): StageDefinition {
  const safe = Number.isFinite(index) ? Math.round(index) : 1;
  const clamped = Math.max(1, Math.min(WORLD1_STAGES.length, safe));
  return WORLD1_STAGES[clamped - 1];
}
