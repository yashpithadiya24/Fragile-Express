import type { RoadSegmentSpec, StageDefinition } from '../world1Stages';

const seg = (xStart: number, xEnd: number, yStart: number, yEnd = yStart): RoadSegmentSpec => ({
  xStart,
  xEnd,
  yStart,
  yEnd,
});

/**
 * World 2 — Rooftop Highway (Stages 11-20, ids 'w2-s1'..'w2-s10').
 * Introduces AC Updraft vents ('ac_updraft') and Decoy Finish banners ('fake_finish').
 */
export const WORLD2_STAGES: readonly StageDefinition[] = [
  {
    id: 'w2-s1', index: 11, world: 2, biome: 'rooftop', name: 'Skyline Launch',
    startX: 0, startY: 0.9, finishX: 112, fallY: -5.5, parTimeSeconds: 15.0,
    segments: [
      seg(-6, 16, 0), seg(16, 26, 0, 1.6), seg(26, 46, 1.6),
      seg(50, 62, 1.6), seg(70, 90, 1.6, 2.2), seg(90, 120, 2.2),
    ],
    bridges: [{ id: 'w2_s1_bridge_1', startX: 62, y: 1.6, planks: 4 }],
    springs: [], winds: [], seesaws: [],
    extendedTraps: [{ type: 'ac_updraft', x: 40, width: 7, force: 11.5 }],
  },
  {
    id: 'w2-s2', index: 12, world: 2, biome: 'rooftop', name: 'Decoy Banner',
    startX: 0, startY: 0.9, finishX: 120, fallY: -5.5, parTimeSeconds: 16.0,
    segments: [
      seg(-6, 18, 0), seg(18, 28, 0, 1.6), seg(28, 44, 1.6),
      seg(56, 76, 1.6), seg(80, 96, 2.0), seg(96, 128, 2.0, 1.5),
    ],
    bridges: [{ id: 'w2_s2_bridge_1', startX: 44, y: 1.6, planks: 6 }],
    springs: [{ id: 'w2_s2_spring_1', x: 71, y: 1.6, hidden: false }],
    winds: [], seesaws: [],
    extendedTraps: [{ type: 'fake_finish', x: 108, width: 2.5, force: 13.0 }],
  },
  {
    id: 'w2-s3', index: 13, world: 2, biome: 'rooftop', name: 'HVAC Hop',
    startX: 0, startY: 0.9, finishX: 128, fallY: -5.5, parTimeSeconds: 17.0,
    segments: [
      seg(-6, 18, 0), seg(18, 28, 0, 1.6), seg(28, 52, 1.6),
      seg(56, 74, 2.1), seg(78, 94, 2.4), seg(102, 136, 2.4),
    ],
    bridges: [{ id: 'w2_s3_bridge_1', startX: 94, y: 2.4, planks: 4 }],
    springs: [{ id: 'w2_s3_spring_1', x: 47, y: 1.6, hidden: true }],
    winds: [], seesaws: [],
    extendedTraps: [{ type: 'ac_updraft', x: 69, width: 7, force: 11.5 }],
  },
  {
    id: 'w2-s4', index: 14, world: 2, biome: 'rooftop', name: 'Penthouse Rollers',
    startX: 0, startY: 0.9, finishX: 136, fallY: -5.5, parTimeSeconds: 18.0,
    segments: [
      seg(-6, 16, 0), seg(16, 28, 0, 2.2), seg(28, 46, 2.2),
      seg(46, 58, 2.2, 0.8), seg(58, 76, 0.8), seg(76, 88, 0.8, 2.4),
      seg(88, 112, 2.4), seg(112, 124, 2.4, 1.6), seg(124, 144, 1.6),
    ],
    bridges: [],
    springs: [{ id: 'w2_s4_spring_1', x: 67, y: 0.8, hidden: true }],
    winds: [], seesaws: [],
    extendedTraps: [
      { type: 'ac_updraft', x: 38, width: 6.5, force: 11.0 },
      { type: 'ac_updraft', x: 102, width: 6.5, force: 11.0 },
    ],
  },
  {
    id: 'w2-s5', index: 15, world: 2, biome: 'rooftop', name: 'Billboard Bluff',
    startX: 0, startY: 0.9, finishX: 142, fallY: -5.5, parTimeSeconds: 19.0,
    segments: [
      seg(-6, 18, 0), seg(18, 28, 0, 1.5), seg(28, 46, 1.5),
      seg(58, 72, 1.5, 2.3), seg(72, 92, 2.3), seg(100, 118, 2.3, 1.5), seg(118, 150, 1.5),
    ],
    bridges: [
      { id: 'w2_s5_bridge_1', startX: 46, y: 1.5, planks: 6 },
      { id: 'w2_s5_bridge_2', startX: 92, y: 2.3, planks: 4 },
    ],
    springs: [], winds: [], seesaws: [],
    extendedTraps: [{ type: 'fake_finish', x: 130, width: 2.5, force: 13.0 }],
  },
  {
    id: 'w2-s6', index: 16, world: 2, biome: 'rooftop', name: 'Twin Vent Deck',
    startX: 0, startY: 0.9, finishX: 148, fallY: -5.5, parTimeSeconds: 20.0,
    segments: [
      seg(-6, 16, 0), seg(16, 28, 0, 1.8), seg(28, 48, 1.8),
      seg(52, 62, 1.8), seg(74, 96, 1.8), seg(96, 112, 1.8, 2.8), seg(112, 156, 2.8),
    ],
    bridges: [{ id: 'w2_s6_bridge_1', startX: 62, y: 1.8, planks: 6 }],
    springs: [{ id: 'w2_s6_spring_1', x: 92, y: 1.8, hidden: false }],
    winds: [], seesaws: [],
    extendedTraps: [
      { type: 'ac_updraft', x: 43, width: 7, force: 11.5 },
      { type: 'ac_updraft', x: 80, width: 6.5, force: 11.0 },
    ],
  },
  {
    id: 'w2-s7', index: 17, world: 2, biome: 'rooftop', name: 'Helipad Mirage',
    startX: 0, startY: 0.9, finishX: 156, fallY: -5.5, parTimeSeconds: 21.5,
    segments: [
      seg(-6, 18, 0), seg(18, 28, 0, 1.6), seg(28, 52, 1.6),
      seg(60, 74, 1.6, 2.2), seg(74, 92, 2.2), seg(104, 164, 2.2),
    ],
    bridges: [
      { id: 'w2_s7_bridge_1', startX: 52, y: 1.6, planks: 4 },
      { id: 'w2_s7_bridge_2', startX: 92, y: 2.2, planks: 6 },
    ],
    springs: [{ id: 'w2_s7_spring_1', x: 118, y: 2.2, hidden: true }],
    winds: [], seesaws: [],
    extendedTraps: [
      { type: 'ac_updraft', x: 41, width: 6.5, force: 11.0 },
      { type: 'fake_finish', x: 144, width: 2.5, force: 13.0 },
    ],
  },
  {
    id: 'w2-s8', index: 18, world: 2, biome: 'rooftop', name: 'Rooftop Alley',
    startX: 0, startY: 0.9, finishX: 164, fallY: -5.5, parTimeSeconds: 22.5,
    segments: [
      seg(-6, 16, 0), seg(16, 28, 0, 2.0), seg(28, 48, 2.0),
      seg(48, 60, 2.0, 0.7), seg(60, 86, 0.7), seg(98, 120, 0.7),
      seg(120, 134, 0.7, 2.2), seg(134, 172, 2.2),
    ],
    bridges: [{ id: 'w2_s8_bridge_1', startX: 86, y: 0.7, planks: 6 }],
    springs: [{ id: 'w2_s8_spring_1', x: 74, y: 0.7, hidden: true }],
    winds: [], seesaws: [],
    extendedTraps: [
      { type: 'ac_updraft', x: 39, width: 7, force: 11.5 },
      { type: 'fake_finish', x: 152, width: 2.5, force: 13.0 },
    ],
  },
  {
    id: 'w2-s9', index: 19, world: 2, biome: 'rooftop', name: 'Skybridge Gauntlet',
    startX: 0, startY: 0.9, finishX: 174, fallY: -5.5, parTimeSeconds: 24.0,
    segments: [
      seg(-6, 16, 0), seg(16, 28, 0, 1.8), seg(28, 46, 1.8),
      seg(50, 58, 1.8), seg(70, 98, 1.8), seg(110, 134, 1.8),
      seg(134, 148, 1.8, 2.6), seg(148, 182, 2.6),
    ],
    bridges: [{ id: 'w2_s9_bridge_1', startX: 58, y: 1.8, planks: 6 }],
    springs: [{ id: 'w2_s9_spring_1', x: 124, y: 1.8, hidden: false }],
    winds: [],
    seesaws: [{ id: 'w2_s9_seesaw_1', x: 104, y: 1.8, length: 11 }],
    extendedTraps: [
      { type: 'ac_updraft', x: 41, width: 6.5, force: 11.5 },
      { type: 'ac_updraft', x: 82, width: 7, force: 11.5 },
    ],
  },
  {
    id: 'w2-s10', index: 20, world: 2, biome: 'rooftop', name: 'Rooftop Finale',
    startX: 0, startY: 0.9, finishX: 188, fallY: -5.5, parTimeSeconds: 26.5,
    segments: [
      seg(-6, 16, 0), seg(16, 28, 0, 1.8), seg(28, 48, 1.8),
      seg(52, 60, 1.8), seg(72, 98, 1.8), seg(110, 126, 1.8, 1.2),
      seg(126, 142, 1.2), seg(142, 156, 1.2, 3.0), seg(156, 196, 3.0),
    ],
    bridges: [{ id: 'w2_s10_bridge_1', startX: 60, y: 1.8, planks: 6 }],
    springs: [{ id: 'w2_s10_spring_1', x: 134, y: 1.2, hidden: true }],
    winds: [],
    seesaws: [{ id: 'w2_s10_seesaw_1', x: 104, y: 1.8, length: 11 }],
    extendedTraps: [
      { type: 'ac_updraft', x: 42, width: 6.5, force: 11.5 },
      { type: 'ac_updraft', x: 84, width: 7, force: 11.5 },
      { type: 'fake_finish', x: 176, width: 2.5, force: 13.0 },
    ],
  },
];
