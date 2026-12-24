import type { RoadSegmentSpec, StageDefinition } from '../world1Stages';

const seg = (xStart: number, xEnd: number, yStart: number, yEnd = yStart): RoadSegmentSpec => ({
  xStart,
  xEnd,
  yStart,
  yEnd,
});

/**
 * World 4 — Neon Construction Site (Stages 31-40, ids 'w4-s1'..'w4-s10').
 * Introduces conveyor belts ('conveyor'), breakable glass ('glass_panel'), and wrecking balls ('wrecking_ball').
 */
export const WORLD4_STAGES: readonly StageDefinition[] = [
  {
    id: 'w4-s1', index: 31, world: 4, biome: 'construction', name: 'Reverse Belt Alley',
    startX: 0, startY: 0.9, finishX: 120, fallY: -5.5, parTimeSeconds: 17.0,
    segments: [seg(-6, 20, 0), seg(20, 30, 0, 1.5), seg(30, 66, 1.5), seg(78, 128, 1.5)],
    bridges: [{ id: 'w4_s1_bridge_1', startX: 66, y: 1.5, planks: 6 }],
    springs: [], winds: [], seesaws: [],
    extendedTraps: [{ type: 'conveyor', x: 44, width: 10, beltSpeed: -7.5 }],
  },
  {
    id: 'w4-s2', index: 32, world: 4, biome: 'construction', name: 'Shatter Deck',
    startX: 0, startY: 0.9, finishX: 128, fallY: -5.5, parTimeSeconds: 18.0,
    segments: [seg(-6, 22, 0), seg(22, 32, 0, 1.6), seg(32, 60, 1.6), seg(72, 136, 1.6)],
    bridges: [],
    springs: [{ id: 'w4_s2_spring_1', x: 96, y: 1.6, hidden: false }],
    winds: [],
    seesaws: [{ id: 'w4_s2_seesaw_1', x: 66, y: 1.6, length: 11 }],
    extendedTraps: [{ type: 'glass_panel', x: 44, width: 8, maxTouches: 1 }],
  },
  {
    id: 'w4-s3', index: 33, world: 4, biome: 'construction', name: 'Pendulum Girder',
    startX: 0, startY: 0.9, finishX: 136, fallY: -5.5, parTimeSeconds: 19.0,
    segments: [seg(-6, 20, 0), seg(20, 30, 0, 1.6), seg(30, 64, 1.6), seg(76, 144, 1.6)],
    bridges: [{ id: 'w4_s3_bridge_1', startX: 64, y: 1.6, planks: 6 }],
    springs: [], winds: [], seesaws: [],
    extendedTraps: [
      { type: 'wrecking_ball', x: 46, width: 5, periodSec: 2.4 },
      { type: 'conveyor', x: 98, width: 10, beltSpeed: 6.5 },
    ],
  },
  {
    id: 'w4-s4', index: 34, world: 4, biome: 'construction', name: 'Boost Conveyor Ramp',
    startX: 0, startY: 0.9, finishX: 144, fallY: -5.5, parTimeSeconds: 19.5,
    segments: [
      seg(-6, 20, 0), seg(20, 30, 0, 1.4), seg(30, 68, 1.4),
      seg(68, 80, 1.4, 2.8), seg(80, 152, 2.8),
    ],
    bridges: [],
    springs: [{ id: 'w4_s4_spring_1', x: 104, y: 2.8, hidden: true }],
    winds: [], seesaws: [],
    extendedTraps: [
      { type: 'conveyor', x: 46, width: 10, beltSpeed: 6.5 },
      { type: 'glass_panel', x: 120, width: 8, maxTouches: 1 },
    ],
  },
  {
    id: 'w4-s5', index: 35, world: 4, biome: 'construction', name: 'Steel Crane Crossing',
    startX: 0, startY: 0.9, finishX: 152, fallY: -5.5, parTimeSeconds: 21.0,
    segments: [seg(-6, 20, 0), seg(20, 30, 0, 1.6), seg(30, 56, 1.6), seg(68, 98, 1.6), seg(110, 160, 1.6)],
    bridges: [{ id: 'w4_s5_bridge_1', startX: 56, y: 1.6, planks: 6 }],
    springs: [], winds: [],
    seesaws: [{ id: 'w4_s5_seesaw_1', x: 104, y: 1.6, length: 11 }],
    extendedTraps: [
      { type: 'wrecking_ball', x: 42, width: 5, periodSec: 2.4 },
      { type: 'conveyor', x: 82, width: 10, beltSpeed: -7.5 },
    ],
  },
  {
    id: 'w4-s6', index: 36, world: 4, biome: 'construction', name: 'Fragile Scaffolding',
    startX: 0, startY: 0.9, finishX: 160, fallY: -5.5, parTimeSeconds: 22.0,
    segments: [
      seg(-6, 20, 0), seg(20, 30, 0, 1.8), seg(30, 62, 1.8),
      seg(74, 112, 1.8), seg(112, 124, 1.8, 0.8), seg(124, 168, 0.8),
    ],
    bridges: [{ id: 'w4_s6_bridge_1', startX: 62, y: 1.8, planks: 6 }],
    springs: [{ id: 'w4_s6_spring_1', x: 136, y: 0.8, hidden: false }],
    winds: [], seesaws: [],
    extendedTraps: [
      { type: 'glass_panel', x: 44, width: 8, maxTouches: 1 },
      { type: 'glass_panel', x: 92, width: 8, maxTouches: 1 },
    ],
  },
  {
    id: 'w4-s7', index: 37, world: 4, biome: 'construction', name: 'Double Wrecking Span',
    startX: 0, startY: 0.9, finishX: 168, fallY: -5.5, parTimeSeconds: 23.0,
    segments: [seg(-6, 20, 0), seg(20, 30, 0, 1.6), seg(30, 64, 1.6), seg(76, 116, 1.6), seg(128, 176, 1.6)],
    bridges: [{ id: 'w4_s7_bridge_1', startX: 116, y: 1.6, planks: 6 }],
    springs: [], winds: [],
    seesaws: [{ id: 'w4_s7_seesaw_1', x: 70, y: 1.6, length: 11 }],
    extendedTraps: [
      { type: 'wrecking_ball', x: 46, width: 5, periodSec: 2.4 },
      { type: 'wrecking_ball', x: 96, width: 5, periodSec: 2.4 },
    ],
  },
  {
    id: 'w4-s8', index: 38, world: 4, biome: 'construction', name: 'Hazard Belt Run',
    startX: 0, startY: 0.9, finishX: 176, fallY: -5.5, parTimeSeconds: 24.5,
    segments: [
      seg(-6, 20, 0), seg(20, 30, 0, 1.6), seg(30, 62, 1.6),
      seg(74, 118, 1.6), seg(118, 130, 1.6, 2.6), seg(130, 184, 2.6),
    ],
    bridges: [{ id: 'w4_s8_bridge_1', startX: 62, y: 1.6, planks: 6 }],
    springs: [{ id: 'w4_s8_spring_1', x: 146, y: 2.6, hidden: true }],
    winds: [], seesaws: [],
    extendedTraps: [
      { type: 'conveyor', x: 42, width: 10, beltSpeed: -7.5 },
      { type: 'conveyor', x: 88, width: 10, beltSpeed: 6.5 },
      { type: 'glass_panel', x: 106, width: 8, maxTouches: 1 },
    ],
  },
  {
    id: 'w4-s9', index: 39, world: 4, biome: 'construction', name: 'Neon Tower Climb',
    startX: 0, startY: 0.9, finishX: 184, fallY: -5.5, parTimeSeconds: 25.5,
    segments: [seg(-6, 20, 0), seg(20, 30, 0, 1.6), seg(30, 62, 1.6), seg(74, 114, 1.6), seg(126, 192, 1.6)],
    bridges: [{ id: 'w4_s9_bridge_1', startX: 114, y: 1.6, planks: 6 }],
    springs: [{ id: 'w4_s9_spring_1', x: 142, y: 1.6, hidden: false }],
    winds: [],
    seesaws: [{ id: 'w4_s9_seesaw_1', x: 68, y: 1.6, length: 11 }],
    extendedTraps: [
      { type: 'wrecking_ball', x: 44, width: 5, periodSec: 2.4 },
      { type: 'glass_panel', x: 92, width: 8, maxTouches: 1 },
      { type: 'conveyor', x: 162, width: 10, beltSpeed: -7.5 },
    ],
  },
  {
    id: 'w4-s10', index: 40, world: 4, biome: 'construction', name: 'Construction Finale',
    startX: 0, startY: 0.9, finishX: 196, fallY: -5.5, parTimeSeconds: 27.5,
    segments: [
      seg(-6, 18, 0), seg(18, 28, 0, 1.6), seg(28, 60, 1.6),
      seg(72, 108, 1.6), seg(120, 152, 1.6), seg(164, 204, 1.6),
    ],
    bridges: [
      { id: 'w4_s10_bridge_1', startX: 60, y: 1.6, planks: 6 },
      { id: 'w4_s10_bridge_2', startX: 152, y: 1.6, planks: 6 },
    ],
    springs: [{ id: 'w4_s10_spring_1', x: 136, y: 1.6, hidden: true }],
    winds: [],
    seesaws: [{ id: 'w4_s10_seesaw_1', x: 114, y: 1.6, length: 11 }],
    extendedTraps: [
      { type: 'conveyor', x: 40, width: 10, beltSpeed: -7.5 },
      { type: 'wrecking_ball', x: 88, width: 5, periodSec: 2.4 },
      { type: 'glass_panel', x: 178, width: 8, maxTouches: 1 },
    ],
  },
];
