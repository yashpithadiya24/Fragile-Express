import type { RoadSegmentSpec, StageDefinition } from '../world1Stages';

const seg = (xStart: number, xEnd: number, yStart: number, yEnd = yStart): RoadSegmentSpec => ({
  xStart,
  xEnd,
  yStart,
  yEnd,
});

/**
 * World 3 — Gusty Harbor (Stages 21-30, ids 'w3-s1'..'w3-s10').
 * Features crosswind gusts, dynamic seesaws, dock bridges, and late updraft/decoy combos.
 */
export const WORLD3_STAGES: readonly StageDefinition[] = [
  {
    id: 'w3-s1', index: 21, world: 3, biome: 'harbor', name: 'Pier Breeze',
    startX: 0, startY: 0.9, finishX: 112, fallY: -5.5, parTimeSeconds: 15.5,
    segments: [seg(-6, 20, 0), seg(20, 30, 0, 1.4), seg(30, 62, 1.4), seg(74, 120, 1.4)],
    bridges: [{ id: 'w3_s1_bridge_1', startX: 62, y: 1.4, planks: 6 }],
    springs: [],
    winds: [{ id: 'w3_s1_wind_1', xStart: 34, xEnd: 56, y: 1.4, direction: -1 }],
    seesaws: [],
  },
  {
    id: 'w3-s2', index: 22, world: 3, biome: 'harbor', name: 'Ferry Seesaw',
    startX: 0, startY: 0.9, finishX: 120, fallY: -5.5, parTimeSeconds: 16.5,
    segments: [seg(-6, 22, 0), seg(22, 32, 0, 1.5), seg(32, 52, 1.5), seg(64, 128, 1.5)],
    bridges: [],
    springs: [{ id: 'w3_s2_spring_1', x: 86, y: 1.5, hidden: true }],
    winds: [{ id: 'w3_s2_wind_1', xStart: 34, xEnd: 48, y: 1.5, direction: 1 }],
    seesaws: [{ id: 'w3_s2_seesaw_1', x: 58, y: 1.5, length: 11 }],
  },
  {
    id: 'w3-s3', index: 23, world: 3, biome: 'harbor', name: 'Crosswind Quay',
    startX: 0, startY: 0.9, finishX: 128, fallY: -5.5, parTimeSeconds: 17.5,
    segments: [
      seg(-6, 20, 0), seg(20, 30, 0, 1.6), seg(30, 58, 1.6),
      seg(58, 68, 1.6, 0.8), seg(68, 96, 0.8), seg(108, 136, 0.8),
    ],
    bridges: [{ id: 'w3_s3_bridge_1', startX: 96, y: 0.8, planks: 6 }],
    springs: [],
    winds: [
      { id: 'w3_s3_wind_1', xStart: 32, xEnd: 54, y: 1.6, direction: 1 },
      { id: 'w3_s3_wind_2', xStart: 70, xEnd: 92, y: 0.8, direction: -1 },
    ],
    seesaws: [],
  },
  {
    id: 'w3-s4', index: 24, world: 3, biome: 'harbor', name: 'Dockyard Balance',
    startX: 0, startY: 0.9, finishX: 136, fallY: -5.5, parTimeSeconds: 18.5,
    segments: [seg(-6, 20, 0), seg(20, 30, 0, 1.5), seg(30, 46, 1.5), seg(58, 80, 1.5), seg(92, 144, 1.5)],
    bridges: [{ id: 'w3_s4_bridge_1', startX: 80, y: 1.5, planks: 6 }],
    springs: [{ id: 'w3_s4_spring_1', x: 108, y: 1.5, hidden: false }],
    winds: [],
    seesaws: [{ id: 'w3_s4_seesaw_1', x: 52, y: 1.5, length: 11 }],
  },
  {
    id: 'w3-s5', index: 25, world: 3, biome: 'harbor', name: 'Lighthouse Gusts',
    startX: 0, startY: 0.9, finishX: 144, fallY: -5.5, parTimeSeconds: 19.5,
    segments: [
      seg(-6, 22, 0), seg(22, 32, 0, 1.8), seg(32, 60, 1.8),
      seg(72, 102, 1.8), seg(102, 114, 1.8, 2.8), seg(114, 152, 2.8),
    ],
    bridges: [{ id: 'w3_s5_bridge_1', startX: 60, y: 1.8, planks: 6 }],
    springs: [{ id: 'w3_s5_spring_1', x: 92, y: 1.8, hidden: true }],
    winds: [
      { id: 'w3_s5_wind_1', xStart: 34, xEnd: 56, y: 1.8, direction: -1 },
      { id: 'w3_s5_wind_2', xStart: 116, xEnd: 134, y: 2.8, direction: -1 },
    ],
    seesaws: [],
  },
  {
    id: 'w3-s6', index: 26, world: 3, biome: 'harbor', name: 'Twin Barges',
    startX: 0, startY: 0.9, finishX: 152, fallY: -5.5, parTimeSeconds: 20.5,
    segments: [
      seg(-6, 20, 0), seg(20, 30, 0, 1.5), seg(30, 44, 1.5),
      seg(56, 82, 1.5), seg(94, 118, 1.5), seg(126, 160, 1.5),
    ],
    bridges: [{ id: 'w3_s6_bridge_1', startX: 118, y: 1.5, planks: 4 }],
    springs: [],
    winds: [{ id: 'w3_s6_wind_1', xStart: 60, xEnd: 78, y: 1.5, direction: 1 }],
    seesaws: [
      { id: 'w3_s6_seesaw_1', x: 50, y: 1.5, length: 11 },
      { id: 'w3_s6_seesaw_2', x: 88, y: 1.5, length: 11 },
    ],
  },
  {
    id: 'w3-s7', index: 27, world: 3, biome: 'harbor', name: 'Harbor Updraft',
    startX: 0, startY: 0.9, finishX: 160, fallY: -5.5, parTimeSeconds: 22.0,
    segments: [seg(-6, 20, 0), seg(20, 30, 0, 1.6), seg(30, 56, 1.6), seg(68, 96, 1.6), seg(108, 168, 1.6)],
    bridges: [{ id: 'w3_s7_bridge_1', startX: 56, y: 1.6, planks: 6 }],
    springs: [],
    winds: [{ id: 'w3_s7_wind_1', xStart: 70, xEnd: 92, y: 1.6, direction: -1 }],
    seesaws: [{ id: 'w3_s7_seesaw_1', x: 102, y: 1.6, length: 11 }],
    extendedTraps: [{ type: 'ac_updraft', x: 42, width: 6, force: 11.0 }],
  },
  {
    id: 'w3-s8', index: 28, world: 3, biome: 'harbor', name: 'Squall Wharf',
    startX: 0, startY: 0.9, finishX: 168, fallY: -5.5, parTimeSeconds: 23.0,
    segments: [
      seg(-6, 20, 0), seg(20, 30, 0, 1.6), seg(30, 56, 1.6),
      seg(68, 96, 1.6), seg(96, 108, 1.6, 2.4), seg(108, 176, 2.4),
    ],
    bridges: [{ id: 'w3_s8_bridge_1', startX: 56, y: 1.6, planks: 6 }],
    springs: [{ id: 'w3_s8_spring_1', x: 126, y: 2.4, hidden: true }],
    winds: [
      { id: 'w3_s8_wind_1', xStart: 32, xEnd: 52, y: 1.6, direction: 1 },
      { id: 'w3_s8_wind_2', xStart: 72, xEnd: 92, y: 1.6, direction: -1 },
    ],
    seesaws: [],
    extendedTraps: [{ type: 'fake_finish', x: 158, width: 2.5, force: 13.0 }],
  },
  {
    id: 'w3-s9', index: 29, world: 3, biome: 'harbor', name: 'Breakwater Sprint',
    startX: 0, startY: 0.9, finishX: 176, fallY: -5.5, parTimeSeconds: 24.5,
    segments: [
      seg(-6, 20, 0), seg(20, 30, 0, 1.8), seg(30, 48, 1.8),
      seg(60, 88, 1.8), seg(100, 128, 1.8), seg(140, 184, 1.8),
    ],
    bridges: [{ id: 'w3_s9_bridge_1', startX: 88, y: 1.8, planks: 6 }],
    springs: [],
    winds: [{ id: 'w3_s9_wind_1', xStart: 64, xEnd: 84, y: 1.8, direction: -1 }],
    seesaws: [
      { id: 'w3_s9_seesaw_1', x: 54, y: 1.8, length: 11 },
      { id: 'w3_s9_seesaw_2', x: 134, y: 1.8, length: 11 },
    ],
    extendedTraps: [{ type: 'ac_updraft', x: 114, width: 7, force: 11.0 }],
  },
  {
    id: 'w3-s10', index: 30, world: 3, biome: 'harbor', name: 'Harbor Finale',
    startX: 0, startY: 0.9, finishX: 188, fallY: -5.5, parTimeSeconds: 27.0,
    segments: [
      seg(-6, 18, 0), seg(18, 28, 0, 1.6), seg(28, 52, 1.6),
      seg(64, 92, 1.6), seg(104, 134, 1.6), seg(146, 196, 1.6),
    ],
    bridges: [
      { id: 'w3_s10_bridge_1', startX: 52, y: 1.6, planks: 6 },
      { id: 'w3_s10_bridge_2', startX: 134, y: 1.6, planks: 6 },
    ],
    springs: [{ id: 'w3_s10_spring_1', x: 118, y: 1.6, hidden: false }],
    winds: [
      { id: 'w3_s10_wind_1', xStart: 30, xEnd: 48, y: 1.6, direction: 1 },
      { id: 'w3_s10_wind_2', xStart: 68, xEnd: 88, y: 1.6, direction: -1 },
    ],
    seesaws: [{ id: 'w3_s10_seesaw_1', x: 98, y: 1.6, length: 11 }],
    extendedTraps: [
      { type: 'ac_updraft', x: 156, width: 6, force: 11.0 },
      { type: 'fake_finish', x: 178, width: 2.5, force: 13.0 },
    ],
  },
];
