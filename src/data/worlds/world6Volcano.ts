import type { RoadSegmentSpec, StageDefinition } from '../world1Stages';

const seg = (xStart: number, xEnd: number, yStart: number, yEnd = yStart): RoadSegmentSpec => ({
  xStart,
  xEnd,
  yStart,
  yEnd,
});

/**
 * World 6 — Volcano Express (Stages 51-60, ids 'w6-s1'..'w6-s10').
 * Introduces timed lava geysers ('lava_geyser') and culminates in Stage 60: The Royal Banquet Gauntlet.
 */
export const WORLD6_STAGES: readonly StageDefinition[] = [
  {
    id: 'w6-s1', index: 51, world: 6, biome: 'volcano', name: 'Basalt Vent',
    startX: 0, startY: 0.9, finishX: 130, fallY: -5.5, parTimeSeconds: 18.0,
    segments: [seg(-6, 20, 0), seg(20, 30, 0, 1.6), seg(30, 74, 1.6), seg(86, 138, 1.6)],
    bridges: [{ id: 'w6_s1_bridge_1', startX: 74, y: 1.6, planks: 6 }],
    springs: [], winds: [], seesaws: [],
    extendedTraps: [
      { type: 'lava_geyser', x: 48, width: 5, periodSec: 3.0 },
      { type: 'lava_geyser', x: 104, width: 5, periodSec: 3.0 },
    ],
  },
  {
    id: 'w6-s2', index: 52, world: 6, biome: 'volcano', name: 'Magma Conveyor',
    startX: 0, startY: 0.9, finishX: 138, fallY: -5.5, parTimeSeconds: 19.0,
    segments: [seg(-6, 20, 0), seg(20, 30, 0, 1.6), seg(30, 68, 1.6), seg(80, 146, 1.6)],
    bridges: [{ id: 'w6_s2_bridge_1', startX: 68, y: 1.6, planks: 6 }],
    springs: [{ id: 'w6_s2_spring_1', x: 112, y: 1.6, hidden: false }],
    winds: [], seesaws: [],
    extendedTraps: [
      { type: 'conveyor', x: 44, width: 10, beltSpeed: -7.5 },
      { type: 'lava_geyser', x: 94, width: 5, periodSec: 3.0 },
    ],
  },
  {
    id: 'w6-s3', index: 53, world: 6, biome: 'volcano', name: 'Obsidian Swing',
    startX: 0, startY: 0.9, finishX: 146, fallY: -5.5, parTimeSeconds: 20.5,
    segments: [seg(-6, 20, 0), seg(20, 30, 0, 1.8), seg(30, 64, 1.8), seg(76, 154, 1.8)],
    bridges: [], springs: [],
    winds: [{ id: 'w6_s3_wind_1', xStart: 84, xEnd: 104, y: 1.8, direction: -1 }],
    seesaws: [{ id: 'w6_s3_seesaw_1', x: 70, y: 1.8, length: 11 }],
    extendedTraps: [
      { type: 'wrecking_ball', x: 44, width: 5, periodSec: 2.4 },
      { type: 'lava_geyser', x: 122, width: 5, periodSec: 3.0 },
    ],
  },
  {
    id: 'w6-s4', index: 54, world: 6, biome: 'volcano', name: 'Thermal Crater',
    startX: 0, startY: 0.9, finishX: 154, fallY: -5.5, parTimeSeconds: 21.5,
    segments: [
      seg(-6, 20, 0), seg(20, 30, 0, 1.6), seg(30, 66, 1.6),
      seg(78, 114, 1.6), seg(114, 126, 1.6, 2.8), seg(126, 162, 2.8),
    ],
    bridges: [{ id: 'w6_s4_bridge_1', startX: 66, y: 1.6, planks: 6 }],
    springs: [], winds: [], seesaws: [],
    extendedTraps: [
      { type: 'ac_updraft', x: 44, width: 6, force: 11.0 },
      { type: 'lava_geyser', x: 96, width: 5, periodSec: 3.0 },
      { type: 'glass_panel', x: 138, width: 8, maxTouches: 1 },
    ],
  },
  {
    id: 'w6-s5', index: 55, world: 6, biome: 'volcano', name: 'Ashen Mirage',
    startX: 0, startY: 0.9, finishX: 162, fallY: -5.5, parTimeSeconds: 22.5,
    segments: [seg(-6, 20, 0), seg(20, 30, 0, 1.6), seg(30, 62, 1.6), seg(74, 116, 1.6), seg(128, 170, 1.6)],
    bridges: [
      { id: 'w6_s5_bridge_1', startX: 62, y: 1.6, planks: 6 },
      { id: 'w6_s5_bridge_2', startX: 116, y: 1.6, planks: 6 },
    ],
    springs: [],
    winds: [{ id: 'w6_s5_wind_1', xStart: 80, xEnd: 100, y: 1.6, direction: 1 }],
    seesaws: [],
    extendedTraps: [
      { type: 'lava_geyser', x: 44, width: 5, periodSec: 3.0 },
      { type: 'fake_finish', x: 152, width: 2.5, force: 13.0 },
    ],
  },
  {
    id: 'w6-s6', index: 56, world: 6, biome: 'volcano', name: 'Caldera Rush',
    startX: 0, startY: 0.9, finishX: 170, fallY: -5.5, parTimeSeconds: 23.5,
    segments: [seg(-6, 20, 0), seg(20, 30, 0, 1.8), seg(30, 68, 1.8), seg(80, 122, 1.8), seg(134, 178, 1.8)],
    bridges: [{ id: 'w6_s6_bridge_1', startX: 122, y: 1.8, planks: 6 }],
    springs: [{ id: 'w6_s6_spring_1', x: 146, y: 1.8, hidden: true }],
    winds: [],
    seesaws: [{ id: 'w6_s6_seesaw_1', x: 74, y: 1.8, length: 11 }],
    extendedTraps: [
      { type: 'conveyor', x: 44, width: 10, beltSpeed: 6.5 },
      { type: 'lava_geyser', x: 96, width: 5, periodSec: 3.0 },
      { type: 'wrecking_ball', x: 110, width: 5, periodSec: 2.4 },
    ],
  },
  {
    id: 'w6-s7', index: 57, world: 6, biome: 'volcano', name: 'Fire & Frost Rift',
    startX: 0, startY: 0.9, finishX: 178, fallY: -5.5, parTimeSeconds: 24.5,
    segments: [seg(-6, 20, 0), seg(20, 30, 0, 1.6), seg(30, 68, 1.6), seg(80, 126, 1.6), seg(138, 186, 1.6)],
    bridges: [
      { id: 'w6_s7_bridge_1', startX: 68, y: 1.6, planks: 6 },
      { id: 'w6_s7_bridge_2', startX: 126, y: 1.6, planks: 6 },
    ],
    springs: [], winds: [], seesaws: [],
    extendedTraps: [
      { type: 'ice_patch', x: 44, width: 12, frictionMult: 0.18 },
      { type: 'lava_geyser', x: 94, width: 5, periodSec: 3.0 },
      { type: 'falling_icicle', x: 112, width: 4, tellDelaySec: 0.6 },
      { type: 'glass_panel', x: 156, width: 8, maxTouches: 1 },
    ],
  },
  {
    id: 'w6-s8', index: 58, world: 6, biome: 'volcano', name: 'Molten Viaduct',
    startX: 0, startY: 0.9, finishX: 186, fallY: -5.5, parTimeSeconds: 26.0,
    segments: [seg(-6, 20, 0), seg(20, 30, 0, 1.8), seg(30, 62, 1.8), seg(74, 118, 1.8), seg(130, 194, 1.8)],
    bridges: [{ id: 'w6_s8_bridge_1', startX: 62, y: 1.8, planks: 6 }],
    springs: [],
    winds: [{ id: 'w6_s8_wind_1', xStart: 80, xEnd: 100, y: 1.8, direction: -1 }],
    seesaws: [{ id: 'w6_s8_seesaw_1', x: 124, y: 1.8, length: 11 }],
    extendedTraps: [
      { type: 'lava_geyser', x: 44, width: 5, periodSec: 3.0 },
      { type: 'conveyor', x: 146, width: 10, beltSpeed: -7.5 },
      { type: 'wrecking_ball', x: 164, width: 5, periodSec: 2.4 },
    ],
  },
  {
    id: 'w6-s9', index: 59, world: 6, biome: 'volcano', name: 'Inferno Ascent',
    startX: 0, startY: 0.9, finishX: 196, fallY: -5.5, parTimeSeconds: 27.5,
    segments: [
      seg(-6, 20, 0), seg(20, 30, 0, 1.8), seg(30, 62, 1.8),
      seg(74, 114, 1.8), seg(126, 158, 1.8), seg(158, 170, 1.8, 3.0), seg(170, 204, 3.0),
    ],
    bridges: [
      { id: 'w6_s9_bridge_1', startX: 62, y: 1.8, planks: 6 },
      { id: 'w6_s9_bridge_2', startX: 114, y: 1.8, planks: 6 },
    ],
    springs: [{ id: 'w6_s9_spring_1', x: 146, y: 1.8, hidden: false }],
    winds: [{ id: 'w6_s9_wind_1', xStart: 80, xEnd: 98, y: 1.8, direction: 1 }],
    seesaws: [],
    extendedTraps: [
      { type: 'lava_geyser', x: 44, width: 5, periodSec: 3.0 },
      { type: 'ac_updraft', x: 106, width: 6, force: 11.0 },
      { type: 'lava_geyser', x: 180, width: 5, periodSec: 3.0 },
    ],
  },
  {
    id: 'w6-s10', index: 60, world: 6, biome: 'volcano', name: 'The Royal Banquet Gauntlet',
    startX: 0, startY: 0.9, finishX: 350, fallY: -5.5, parTimeSeconds: 60,
    segments: [
      seg(-6, 18, 0), seg(18, 28, 0, 1.6), seg(28, 84, 1.6),
      seg(96, 156, 1.6), seg(168, 232, 1.6), seg(244, 300, 1.6),
      seg(300, 312, 1.6, 2.8), seg(312, 360, 2.8),
    ],
    bridges: [
      { id: 'w6_s10_bridge_1', startX: 84, y: 1.6, planks: 6 },
      { id: 'w6_s10_bridge_2', startX: 232, y: 1.6, planks: 6 },
    ],
    springs: [{ id: 'w6_s10_spring_1', x: 196, y: 1.6, hidden: true }],
    winds: [{ id: 'w6_s10_wind_1', xStart: 104, xEnd: 124, y: 1.6, direction: -1 }],
    seesaws: [{ id: 'w6_s10_seesaw_1', x: 162, y: 1.6, length: 11 }],
    extendedTraps: [
      { type: 'conveyor', x: 38, width: 10, beltSpeed: -7.5 },
      { type: 'ac_updraft', x: 56, width: 6, force: 11.0 },
      { type: 'lava_geyser', x: 72, width: 5, periodSec: 3.0 },
      { type: 'wrecking_ball', x: 138, width: 5, periodSec: 2.4 },
      { type: 'ice_patch', x: 180, width: 10, frictionMult: 0.18 },
      { type: 'falling_icicle', x: 214, width: 4, tellDelaySec: 0.6 },
      { type: 'glass_panel', x: 264, width: 8, maxTouches: 1 },
      { type: 'lava_geyser', x: 286, width: 5, periodSec: 3.0 },
      { type: 'fake_finish', x: 338, width: 2.5, force: 13.0 },
    ],
  },
];
