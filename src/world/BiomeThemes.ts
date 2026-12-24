import * as THREE from 'three';
import type { TrackBiome } from '../systems/TrackCodec';

export interface BiomeTheme {
  id: TrackBiome;
  name: string;
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  fogNear: number;
  fogFar: number;
  sunColor: number;
  sunIntensity: number;
  ambientColor: number;
  roadColor: number;
  roadAccentColor: number;
  propColor: number;
}

/**
 * Daylight stylized Toy-Craft 3D color & lighting presets for all 6 worlds.
 */
export const BIOME_THEMES: Record<TrackBiome, BiomeTheme> = {
  canyon: {
    id: 'canyon',
    name: 'Sunlit Canyon',
    skyTop: 0x38bdf8,
    skyHorizon: 0xfef3c7,
    fogColor: 0xfef3c7,
    fogNear: 45,
    fogFar: 150,
    sunColor: 0xfffbeb,
    sunIntensity: 1.35,
    ambientColor: 0xd97706,
    roadColor: 0xf59e0b,
    roadAccentColor: 0xd97706,
    propColor: 0xc26d3a,
  },
  rooftop: {
    id: 'rooftop',
    name: 'Rooftop Highway',
    skyTop: 0x0284c7,
    skyHorizon: 0xbae6fd,
    fogColor: 0xbae6fd,
    fogNear: 48,
    fogFar: 160,
    sunColor: 0xf8fafc,
    sunIntensity: 1.3,
    ambientColor: 0x64748b,
    roadColor: 0x94a3b8,
    roadAccentColor: 0xfacc15,
    propColor: 0x475569,
  },
  harbor: {
    id: 'harbor',
    name: 'Gusty Harbor',
    skyTop: 0x0ea5e9,
    skyHorizon: 0xe0f2fe,
    fogColor: 0xe0f2fe,
    fogNear: 42,
    fogFar: 155,
    sunColor: 0xfff7ed,
    sunIntensity: 1.25,
    ambientColor: 0x0284c7,
    roadColor: 0xb45309,
    roadAccentColor: 0xf97316,
    propColor: 0x1d4ed8,
  },
  construction: {
    id: 'construction',
    name: 'Neon Construction Site',
    skyTop: 0x1e3a8a,
    skyHorizon: 0x93c5fd,
    fogColor: 0x93c5fd,
    fogNear: 40,
    fogFar: 145,
    sunColor: 0xfef08a,
    sunIntensity: 1.2,
    ambientColor: 0x1e40af,
    roadColor: 0x475569,
    roadAccentColor: 0xf59e0b,
    propColor: 0xf97316,
  },
  glacier: {
    id: 'glacier',
    name: 'Glacier Ridge',
    skyTop: 0x0369a1,
    skyHorizon: 0xe0f2fe,
    fogColor: 0xe0f2fe,
    fogNear: 45,
    fogFar: 160,
    sunColor: 0xf0f9ff,
    sunIntensity: 1.4,
    ambientColor: 0x38bdf8,
    roadColor: 0xe0f2fe,
    roadAccentColor: 0x38bdf8,
    propColor: 0x0284c7,
  },
  volcano: {
    id: 'volcano',
    name: 'Volcano Express',
    skyTop: 0x7c2d12,
    skyHorizon: 0xfdba74,
    fogColor: 0xfdba74,
    fogNear: 38,
    fogFar: 140,
    sunColor: 0xffedd5,
    sunIntensity: 1.3,
    ambientColor: 0x9a3412,
    roadColor: 0x292524,
    roadAccentColor: 0xf97316,
    propColor: 0xea580c,
  },
};

/**
 * Returns the BiomeTheme for the given biome, defaulting to Sunlit Canyon.
 */
export function getBiomeTheme(biome?: TrackBiome): BiomeTheme {
  if (biome && Object.prototype.hasOwnProperty.call(BIOME_THEMES, biome)) {
    return BIOME_THEMES[biome];
  }
  return BIOME_THEMES.canyon;
}

/**
 * Applies background, fog, and direct child light colors for the selected biome theme.
 */
export function applyBiomeTheme(scene: THREE.Scene, biome?: TrackBiome): BiomeTheme {
  const theme = getBiomeTheme(biome);
  scene.background = new THREE.Color(theme.skyHorizon);
  scene.fog = new THREE.Fog(theme.fogColor, theme.fogNear, theme.fogFar);

  for (const child of scene.children) {
    if (child instanceof THREE.DirectionalLight) {
      child.color.setHex(theme.sunColor);
      child.intensity = theme.sunIntensity;
    } else if (child instanceof THREE.HemisphereLight) {
      child.color.setHex(theme.skyTop);
      child.groundColor.setHex(theme.ambientColor);
    }
  }

  return theme;
}
