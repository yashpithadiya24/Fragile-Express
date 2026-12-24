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
    startX: 0, startY: 0.9, finishX: 100, fallY: -5.5, parTimeSeconds: 13.5,
    segments: [seg(-6, 20, 0), seg(20, 28, 0, 1.4), seg(28, 56, 1.4), seg(64, 108, 1.4)],
    bridges: [{ id: 'w2_s1_bridge_1', startX: 56, y: 1.4, planks: 4 }],
    springs: [], winds: [], seesaws: [],
    extendedTraps: [{ type: 'ac_updraft', x: 38, width: 6, force: 11.0 }],
  },
  {
    id: 'w2-s2', index: 12, world: 2, biome: 'rooftop', name: 'Decoy Banner',
    startX: 0, startY: 0.9, finishX: 108, fallY: -5.5, parTimeSeconds: 14.5,
    segments: [seg(-6, 24, 0), seg(24, 32, 0, 1.5), seg(32, 46, 1.5), seg(58, 116, 1.5)],
    bridges: [{ id: 'w2_s2_bridge_1', startX: 46, y: 1.5, planks: 6 }],
    springs: [{ id: 'w2_s2_spring_1', x: 74, y: 1.5, hidden: false }],
    winds: [], seesaws: [],
    extendedTraps: [{ type: 'fake_finish', x: 98, width: 2.5, force: 13.0 }],
  },
  {
    id: 'w2-s3', index: 13, world: 2, biome: 'rooftop', name: 'HVAC Hop',
    startX: 0, startY: 0.9, finishX: 116, fallY: -5.5, parTimeSeconds: 15.5,
    segments: [seg(-6, 22, 0), seg(22, 30, 0, 1.6), seg(30, 52, 1.6), seg(56, 86, 2.2), seg(94, 124, 2.2)],
    bridges: [{ id: 'w2_s3_bridge_1', startX: 86, y: 2.2, planks: 4 }],
    springs: [{ id: 'w2_s3_spring_1', x: 48, y: 1.6, hidden: true }],
    winds: [], seesaws: [],
    extendedTraps: [{ type: 'ac_updraft', x: 68, width: 7, force: 11.0 }],
  },
  {
    id: 'w2-s4', index: 14, world: 2, biome: 'rooftop', name: 'Penthouse Rollers',
    startX: 0, startY: 0.9, finishX: 122, fallY: -5.5, parTimeSeconds: 16.5,
    segments: [
      seg(-6, 18, 0), seg(18, 28, 0, 2.0), seg(28, 44, 2.0),
      seg(44, 54, 2.0, 0.8), seg(54, 72, 0.8), seg(72, 82, 0.8, 2.2), seg(82, 130, 2.2),
    ],
    bridges: [],
    springs: [{ id: 'w2_s4_spring_1', x: 63, y: 0.8, hidden: true }],
    winds: [], seesaws: [],
    extendedTraps: [
      { type: 'ac_updraft', x: 36, width: 6, force: 11.0 },
      { type: 'ac_updraft', x: 96, width: 6, force: 11.0 },
    ],
  },
  {
    id: 'w2-s5', index: 15, world: 2, biome: 'rooftop', name: 'Billboard Bluff',
    startX: 0, startY: 0.9, finishX: 128, fallY: -5.5, parTimeSeconds: 17.5,
    segments: [seg(-6, 24, 0), seg(24, 34, 0, 1.4), seg(34, 48, 1.4), seg(60, 88, 1.4), seg(96, 136, 1.4)],
    bridges: [
      { id: 'w2_s5_bridge_1', startX: 48, y: 1.4, planks: 6 },
      { id: 'w2_s5_bridge_2', startX: 88, y: 1.4, planks: 4 },
    ],
    springs: [], winds: [], seesaws: [],
    extendedTraps: [{ type: 'fake_finish', x: 118, width: 2.5, force: 13.0 }],
  },
  {
    id: 'w2-s6', index: 16, world: 2, biome: 'rooftop', name: 'Twin Vent Deck',
    startX: 0, startY: 0.9, finishX: 136, fallY: -5.5, parTimeSeconds: 18.5,
    segments: [
      seg(-6, 20, 0), seg(20, 30, 0, 1.8), seg(30, 56, 1.8),
      seg(68, 100, 1.8), seg(100, 110, 1.8, 2.8), seg(110, 144, 2.8),
    ],
    bridges: [{ id: 'w2_s6_bridge_1', startX: 56, y: 1.8, planks: 6 }],
    springs: [{ id: 'w2_s6_spring_1', x: 88, y: 1.8, hidden: false }],
    winds: [], seesaws: [],
    extendedTraps: [
      { type: 'ac_updraft', x: 42, width: 7, force: 11.0 },
      { type: 'ac_updraft', x: 76, width: 6, force: 11.0 },
    ],
  },
  {
    id: 'w2-s7', index: 17, world: 2, biome: 'rooftop', name: 'Helipad Mirage',
    startX: 0, startY: 0.9, finishX: 144, fallY: -5.5, parTimeSeconds: 20.0,
    segments: [seg(-6, 22, 0), seg(22, 32, 0, 1.5), seg(32, 54, 1.5), seg(62, 92, 1.5), seg(104, 152, 1.5)],
    bridges: [
      { id: 'w2_s7_bridge_1', startX: 54, y: 1.5, planks: 4 },
      { id: 'w2_s7_bridge_2', startX: 92, y: 1.5, planks: 6 },
    ],
    springs: [{ id: 'w2_s7_spring_1', x: 114, y: 1.5, hidden: true }],
    winds: [], seesaws: [],
    extendedTraps: [
      { type: 'ac_updraft', x: 42, width: 6, force: 11.0 },
      { type: 'fake_finish', x: 134, width: 2.5, force: 13.0 },
    ],
  },
  {
    id: 'w2-s8', index: 18, world: 2, biome: 'rooftop', name: 'Rooftop Alley',
    startX: 0, startY: 0.9, finishX: 152, fallY: -5.5, parTimeSeconds: 21.0,
    segments: [
      seg(-6, 20, 0), seg(20, 30, 0, 1.8), seg(30, 50, 1.8), seg(50, 62, 1.8, 0.8),
      seg(62, 86, 0.8), seg(98, 124, 0.8), seg(124, 134, 0.8, 2.0), seg(134, 160, 2.0),
    ],
    bridges: [{ id: 'w2_s8_bridge_1', startX: 86, y: 0.8, planks: 6 }],
    springs: [{ id: 'w2_s8_spring_1', x: 74, y: 0.8, hidden: true }],
    winds: [], seesaws: [],
    extendedTraps: [
      { type: 'ac_updraft', x: 38, width: 7, force: 11.0 },
      { type: 'fake_finish', x: 142, width: 2.5, force: 13.0 },
    ],
  },
  {
    id: 'w2-s9', index: 19, world: 2, biome: 'rooftop', name: 'Skybridge Gauntlet',
    startX: 0, startY: 0.9, finishX: 162, fallY: -5.5, parTimeSeconds: 22.5,
    segments: [seg(-6, 20, 0), seg(20, 30, 0, 1.6), seg(30, 52, 1.6), seg(64, 92, 1.6), seg(104, 170, 1.6)],
    bridges: [{ id: 'w2_s9_bridge_1', startX: 52, y: 1.6, planks: 6 }],
    springs: [{ id: 'w2_s9_spring_1', x: 122, y: 1.6, hidden: false }],
    winds: [],
    seesaws: [{ id: 'w2_s9_seesaw_1', x: 98, y: 1.6, length: 11 }],
    extendedTraps: [
      { type: 'ac_updraft', x: 40, width: 6, force: 11.0 },
      { type: 'ac_updraft', x: 78, width: 7, force: 11.0 },
    ],
  },
  {
    id: 'w2-s10', index: 20, world: 2, biome: 'rooftop', name: 'Rooftop Finale',
    startX: 0, startY: 0.9, finishX: 172, fallY: -5.5, parTimeSeconds: 24.5,
    segments: [
      seg(-6, 18, 0), seg(18, 28, 0, 1.6), seg(28, 48, 1.6), seg(60, 86, 1.6),
      seg(98, 126, 1.6), seg(126, 138, 1.6, 2.8), seg(138, 180, 2.8),
    ],
    bridges: [{ id: 'w2_s10_bridge_1', startX: 48, y: 1.6, planks: 6 }],
    springs: [{ id: 'w2_s10_spring_1', x: 114, y: 1.6, hidden: true }],
    winds: [],
    seesaws: [{ id: 'w2_s10_seesaw_1', x: 92, y: 1.6, length: 11 }],
    extendedTraps: [
      { type: 'ac_updraft', x: 38, width: 6, force: 11.0 },
      { type: 'ac_updraft', x: 73, width: 7, force: 11.0 },
      { type: 'fake_finish', x: 162, width: 2.5, force: 13.0 },
    ],
  },
];
