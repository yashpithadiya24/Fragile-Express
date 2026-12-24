import type { RoadSegmentSpec, StageDefinition } from '../world1Stages';

const seg = (xStart: number, xEnd: number, yStart: number, yEnd = yStart): RoadSegmentSpec => ({
  xStart,
  xEnd,
  yStart,
  yEnd,
});

/**
 * World 5 — Glacier Ridge (Stages 41-50, ids 'w5-s1'..'w5-s10').
 * Introduces slick ice patches ('ice_patch') and falling icicles ('falling_icicle').
 */
export const WORLD5_STAGES: readonly StageDefinition[] = [
  {
    id: 'w5-s1', index: 41, world: 5, biome: 'glacier', name: 'Black Ice Straight',
    startX: 0, startY: 0.9, finishX: 124, fallY: -5.5, parTimeSeconds: 17.5,
    segments: [seg(-6, 20, 0), seg(20, 30, 0, 1.4), seg(30, 72, 1.4), seg(84, 132, 1.4)],
    bridges: [{ id: 'w5_s1_bridge_1', startX: 72, y: 1.4, planks: 6 }],
    springs: [], winds: [], seesaws: [],
    extendedTraps: [{ type: 'ice_patch', x: 48, width: 14, frictionMult: 0.18 }],
  },
  {
    id: 'w5-s2', index: 42, world: 5, biome: 'glacier', name: 'Icicle Cavern',
    startX: 0, startY: 0.9, finishX: 132, fallY: -5.5, parTimeSeconds: 18.5,
    segments: [seg(-6, 20, 0), seg(20, 30, 0, 1.6), seg(30, 74, 1.6), seg(86, 140, 1.6)],
    bridges: [{ id: 'w5_s2_bridge_1', startX: 74, y: 1.6, planks: 6 }],
    springs: [],
    winds: [{ id: 'w5_s2_wind_1', xStart: 94, xEnd: 114, y: 1.6, direction: -1 }],
    seesaws: [],
    extendedTraps: [
      { type: 'falling_icicle', x: 44, width: 4, tellDelaySec: 0.6 },
      { type: 'falling_icicle', x: 60, width: 4, tellDelaySec: 0.6 },
    ],
  },
  {
    id: 'w5-s3', index: 43, world: 5, biome: 'glacier', name: 'Frozen Crevasse',
    startX: 0, startY: 0.9, finishX: 140, fallY: -5.5, parTimeSeconds: 19.5,
    segments: [seg(-6, 20, 0), seg(20, 30, 0, 1.6), seg(30, 68, 1.6), seg(80, 148, 1.6)],
    bridges: [{ id: 'w5_s3_bridge_1', startX: 68, y: 1.6, planks: 6 }],
    springs: [{ id: 'w5_s3_spring_1', x: 102, y: 1.6, hidden: false }],
    winds: [], seesaws: [],
    extendedTraps: [
      { type: 'ice_patch', x: 46, width: 12, frictionMult: 0.18 },
      { type: 'glass_panel', x: 118, width: 8, maxTouches: 1 },
    ],
  },
  {
    id: 'w5-s4', index: 44, world: 5, biome: 'glacier', name: 'Glacier Gusts',
    startX: 0, startY: 0.9, finishX: 148, fallY: -5.5, parTimeSeconds: 20.5,
    segments: [
      seg(-6, 20, 0), seg(20, 30, 0, 1.5), seg(30, 68, 1.5),
      seg(68, 80, 1.5, 2.6), seg(80, 156, 2.6),
    ],
    bridges: [], springs: [],
    winds: [
      { id: 'w5_s4_wind_1', xStart: 32, xEnd: 52, y: 1.5, direction: 1 },
      { id: 'w5_s4_wind_2', xStart: 108, xEnd: 128, y: 2.6, direction: -1 },
    ],
    seesaws: [],
    extendedTraps: [
      { type: 'falling_icicle', x: 60, width: 4, tellDelaySec: 0.6 },
      { type: 'ice_patch', x: 92, width: 12, frictionMult: 0.18 },
    ],
  },
  {
    id: 'w5-s5', index: 45, world: 5, biome: 'glacier', name: 'Shattered Ice Shelf',
    startX: 0, startY: 0.9, finishX: 156, fallY: -5.5, parTimeSeconds: 21.5,
    segments: [seg(-6, 20, 0), seg(20, 30, 0, 1.6), seg(30, 62, 1.6), seg(74, 114, 1.6), seg(126, 164, 1.6)],
    bridges: [
      { id: 'w5_s5_bridge_1', startX: 62, y: 1.6, planks: 6 },
      { id: 'w5_s5_bridge_2', startX: 114, y: 1.6, planks: 6 },
    ],
    springs: [], winds: [], seesaws: [],
    extendedTraps: [
      { type: 'glass_panel', x: 46, width: 8, maxTouches: 1 },
      { type: 'falling_icicle', x: 92, width: 4, tellDelaySec: 0.6 },
      { type: 'ac_updraft', x: 138, width: 6, force: 11.0 },
    ],
  },
  {
    id: 'w5-s6', index: 46, world: 5, biome: 'glacier', name: 'Snowdrift Thermal',
    startX: 0, startY: 0.9, finishX: 164, fallY: -5.5, parTimeSeconds: 22.5,
    segments: [
      seg(-6, 20, 0), seg(20, 30, 0, 1.8), seg(30, 70, 1.8),
      seg(82, 124, 1.8), seg(124, 136, 1.8, 0.8), seg(136, 172, 0.8),
    ],
    bridges: [{ id: 'w5_s6_bridge_1', startX: 70, y: 1.8, planks: 6 }],
    springs: [],
    winds: [{ id: 'w5_s6_wind_1', xStart: 34, xEnd: 52, y: 1.8, direction: -1 }],
    seesaws: [],
    extendedTraps: [
      { type: 'ac_updraft', x: 60, width: 6, force: 11.0 },
      { type: 'ice_patch', x: 98, width: 12, frictionMult: 0.18 },
      { type: 'falling_icicle', x: 148, width: 4, tellDelaySec: 0.6 },
    ],
  },
  {
    id: 'w5-s7', index: 47, world: 5, biome: 'glacier', name: 'Permafrost Plunge',
    startX: 0, startY: 0.9, finishX: 172, fallY: -5.5, parTimeSeconds: 24.0,
    segments: [
      seg(-6, 20, 0), seg(20, 30, 0, 2.0), seg(30, 64, 2.0),
      seg(64, 78, 2.0, 0.8), seg(78, 114, 0.8), seg(126, 180, 0.8),
    ],
    bridges: [{ id: 'w5_s7_bridge_1', startX: 114, y: 0.8, planks: 6 }],
    springs: [{ id: 'w5_s7_spring_1', x: 140, y: 0.8, hidden: true }],
    winds: [], seesaws: [],
    extendedTraps: [
      { type: 'ice_patch', x: 44, width: 12, frictionMult: 0.18 },
      { type: 'falling_icicle', x: 92, width: 4, tellDelaySec: 0.6 },
      { type: 'glass_panel', x: 154, width: 8, maxTouches: 1 },
    ],
  },
  {
    id: 'w5-s8', index: 48, world: 5, biome: 'glacier', name: 'Blizzard Ridge',
    startX: 0, startY: 0.9, finishX: 180, fallY: -5.5, parTimeSeconds: 25.0,
    segments: [seg(-6, 20, 0), seg(20, 30, 0, 1.6), seg(30, 62, 1.6), seg(74, 118, 1.6), seg(130, 188, 1.6)],
    bridges: [{ id: 'w5_s8_bridge_1', startX: 62, y: 1.6, planks: 6 }],
    springs: [],
    winds: [
      { id: 'w5_s8_wind_1', xStart: 32, xEnd: 52, y: 1.6, direction: 1 },
      { id: 'w5_s8_wind_2', xStart: 140, xEnd: 162, y: 1.6, direction: -1 },
    ],
    seesaws: [{ id: 'w5_s8_seesaw_1', x: 124, y: 1.6, length: 11 }],
    extendedTraps: [
      { type: 'ice_patch', x: 88, width: 12, frictionMult: 0.18 },
      { type: 'falling_icicle', x: 106, width: 4, tellDelaySec: 0.6 },
    ],
  },
  {
    id: 'w5-s9', index: 49, world: 5, biome: 'glacier', name: 'Aurora Overpass',
    startX: 0, startY: 0.9, finishX: 188, fallY: -5.5, parTimeSeconds: 26.0,
    segments: [seg(-6, 20, 0), seg(20, 30, 0, 1.8), seg(30, 64, 1.8), seg(76, 122, 1.8), seg(134, 196, 1.8)],
    bridges: [
      { id: 'w5_s9_bridge_1', startX: 64, y: 1.8, planks: 6 },
      { id: 'w5_s9_bridge_2', startX: 122, y: 1.8, planks: 6 },
    ],
    springs: [],
    winds: [{ id: 'w5_s9_wind_1', xStart: 82, xEnd: 102, y: 1.8, direction: -1 }],
    seesaws: [],
    extendedTraps: [
      { type: 'falling_icicle', x: 42, width: 4, tellDelaySec: 0.6 },
      { type: 'ac_updraft', x: 112, width: 6, force: 11.0 },
      { type: 'ice_patch', x: 152, width: 12, frictionMult: 0.18 },
      { type: 'glass_panel', x: 170, width: 8, maxTouches: 1 },
    ],
  },
  {
    id: 'w5-s10', index: 50, world: 5, biome: 'glacier', name: 'Glacier Finale',
    startX: 0, startY: 0.9, finishX: 200, fallY: -5.5, parTimeSeconds: 28.0,
    segments: [
      seg(-6, 18, 0), seg(18, 28, 0, 1.6), seg(28, 62, 1.6),
      seg(74, 114, 1.6), seg(126, 162, 1.6), seg(174, 208, 1.6),
    ],
    bridges: [
      { id: 'w5_s10_bridge_1', startX: 62, y: 1.6, planks: 6 },
      { id: 'w5_s10_bridge_2', startX: 162, y: 1.6, planks: 6 },
    ],
    springs: [],
    winds: [{ id: 'w5_s10_wind_1', xStart: 80, xEnd: 100, y: 1.6, direction: 1 }],
    seesaws: [{ id: 'w5_s10_seesaw_1', x: 120, y: 1.6, length: 11 }],
    extendedTraps: [
      { type: 'ice_patch', x: 42, width: 12, frictionMult: 0.18 },
      { type: 'falling_icicle', x: 138, width: 4, tellDelaySec: 0.6 },
      { type: 'glass_panel', x: 150, width: 8, maxTouches: 1 },
      { type: 'ac_updraft', x: 184, width: 6, force: 11.0 },
    ],
  },
];
