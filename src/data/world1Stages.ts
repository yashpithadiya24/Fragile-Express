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
    startX: 0, startY: 0.9, finishX: 112, fallY: -5.5, parTimeSeconds: 14.5,
    segments: [
      seg(-6, 14, 0), seg(14, 21, 0, 0.9), seg(21, 29, 0.9), seg(29, 38, 0.9, 1.6),
      seg(38, 46, 1.6, 1.2), seg(46, 54, 1.2), seg(62, 74, 1.2, 2.0), seg(74, 88, 2.0),
      seg(88, 98, 2.0, 1.3), seg(98, 120, 1.3),
    ],
    bridges: [{ id: 's2_bridge_1', startX: 54, y: 1.2, planks: 4 }],
    springs: [
      { id: 's2_spring_1', x: 25, y: 0.9, hidden: false },
      { id: 's2_spring_2', x: 81, y: 2.0, hidden: true },
    ],
    winds: [], seesaws: [],
  },
  {
    id: 'w1-s3', index: 3, world: 1, name: 'Twin Bridges',
    startX: 0, startY: 0.9, finishX: 124, fallY: -5.5, parTimeSeconds: 16.0,
    segments: [
      seg(-6, 16, 0), seg(16, 26, 0, 1.8), seg(26, 34, 1.8),
      seg(46, 53, 1.8, 2.6), seg(53, 61, 2.6, 1.4), seg(61, 68, 1.4),
      seg(80, 96, 1.4), seg(96, 108, 1.4, 2.2), seg(108, 132, 2.2),
    ],
    bridges: [
      { id: 's3_bridge_1', startX: 34, y: 1.8, planks: 6 },
      { id: 's3_bridge_2', startX: 68, y: 1.4, planks: 6 },
    ],
    springs: [], winds: [], seesaws: [],
  },
  {
    id: 'w1-s4', index: 4, world: 1, name: 'Canyon Rollers',
    startX: 0, startY: 0.9, finishX: 130, fallY: -5.5, parTimeSeconds: 16.5,
    segments: [
      seg(-6, 16, 0), seg(16, 28, 0, 2.2), seg(28, 40, 2.2, 0.5),
      seg(40, 54, 0.5, 2.6), seg(54, 68, 2.6, 1.2), seg(68, 86, 1.2),
      seg(86, 98, 1.2, 2.3), seg(98, 110, 2.3, 1.4), seg(110, 138, 1.4),
    ],
    bridges: [], springs: [{ id: 's4_spring_1', x: 77, y: 1.2, hidden: true }], winds: [], seesaws: [],
  },
  {
    id: 'w1-s5', index: 5, world: 1, name: 'Gusty Gorge',
    startX: 0, startY: 0.9, finishX: 134, fallY: -5.5, parTimeSeconds: 17.5,
    segments: [
      seg(-6, 18, 0), seg(18, 30, 0, 2.0), seg(30, 60, 2.0),
      seg(72, 86, 2.0, 0.9), seg(86, 102, 0.9, 1.9), seg(102, 142, 1.9),
    ],
    bridges: [{ id: 's5_bridge_1', startX: 60, y: 2.0, planks: 6 }],
    springs: [],
    winds: [{ id: 's5_wind_1', xStart: 36, xEnd: 56, y: 2.0, direction: -1 }],
    seesaws: [],
  },
  {
    id: 'w1-s6', index: 6, world: 1, name: 'Seesaw Crossing',
    startX: 0, startY: 0.9, finishX: 138, fallY: -5.5, parTimeSeconds: 18.0,
    segments: [
      seg(-6, 16, 0), seg(16, 28, 0, 1.8), seg(28, 46, 1.8),
      seg(58, 72, 1.8, 0.7), seg(72, 88, 0.7, 2.6), seg(88, 104, 2.6, 1.8), seg(104, 146, 1.8),
    ],
    bridges: [], springs: [], winds: [],
    seesaws: [{ id: 's6_seesaw_1', x: 52, y: 1.8, length: 11 }],
  },
  {
    id: 'w1-s7', index: 7, world: 1, name: 'Double Trouble',
    startX: 0, startY: 0.9, finishX: 146, fallY: -5.5, parTimeSeconds: 19.0,
    segments: [
      seg(-6, 16, 0), seg(16, 28, 0, 1.6), seg(28, 44, 1.6),
      seg(56, 62, 1.6), seg(62, 68, 1.6, 2.2), seg(80, 92, 2.2, 1.1),
      seg(92, 110, 1.1), seg(110, 124, 1.1, 2.1), seg(124, 154, 2.1),
    ],
    bridges: [{ id: 's7_bridge_1', startX: 68, y: 2.2, planks: 6 }],
    springs: [{ id: 's7_spring_1', x: 102, y: 1.1, hidden: true }],
    winds: [],
    seesaws: [{ id: 's7_seesaw_1', x: 50, y: 1.6, length: 11 }],
  },
  {
    id: 'w1-s8', index: 8, world: 1, name: 'Wind Tunnel Sprint',
    startX: 0, startY: 0.9, finishX: 152, fallY: -5.5, parTimeSeconds: 20.0,
    segments: [
      seg(-6, 16, 0), seg(16, 28, 0, 2.2), seg(28, 59, 2.2),
      seg(63, 76, 1.4), seg(76, 94, 1.4, 2.4), seg(94, 116, 2.4),
      seg(116, 128, 2.4, 1.6), seg(128, 160, 1.6),
    ],
    bridges: [], springs: [],
    winds: [
      { id: 's8_wind_1', xStart: 32, xEnd: 56, y: 2.2, direction: 1 },
      { id: 's8_wind_2', xStart: 96, xEnd: 114, y: 2.4, direction: -1 },
    ],
    seesaws: [],
  },
  {
    id: 'w1-s9', index: 9, world: 1, name: 'Spring Canyon Run',
    startX: 0, startY: 0.9, finishX: 158, fallY: -5.5, parTimeSeconds: 21.0,
    segments: [
      seg(-6, 34, 0), seg(37.5, 58, 1.1), seg(58, 66, 1.1, 2.0),
      seg(66, 76, 2.0), seg(80, 102, 2.0), seg(106, 122, 1.4),
      seg(122, 134, 1.4, 2.2), seg(134, 166, 2.2),
    ],
    bridges: [],
    springs: [
      { id: 's9_spring_1', x: 28, y: 0, hidden: false },
      { id: 's9_spring_2', x: 71, y: 2.0, hidden: true },
      { id: 's9_spring_3', x: 96, y: 2.0, hidden: false },
    ],
    winds: [], seesaws: [],
  },
  {
    id: 'w1-s10', index: 10, world: 1, name: 'Canyon Finale',
    startX: 0, startY: 0.9, finishX: 168, fallY: -5.5, parTimeSeconds: 23.0,
    segments: [
      seg(-6, 16, 0), seg(16, 28, 0, 2.0), seg(28, 44, 2.0),
      seg(56, 86, 2.0), seg(98, 110, 2.0, 1.2), seg(110, 128, 1.2),
      seg(128, 142, 1.2, 2.8), seg(142, 152, 2.8, 2.0), seg(152, 176, 2.0),
    ],
    bridges: [{ id: 's10_bridge_1', startX: 44, y: 2.0, planks: 6 }],
    springs: [{ id: 's10_spring_1', x: 118, y: 1.2, hidden: true }],
    winds: [{ id: 's10_wind_1', xStart: 60, xEnd: 82, y: 2.0, direction: -1 }],
    seesaws: [{ id: 's10_seesaw_1', x: 92, y: 2.0, length: 11 }],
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
