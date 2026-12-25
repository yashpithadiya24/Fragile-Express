import type { ExtendedTrapConfig, StageDefinition } from '../data/world1Stages';
import { decodeTrackCode, encodeTrackCode, TRACK_BIOMES, type TrackBiome, type TrackBumpV1, type TrackCodeV1, type TrackTrapV1 } from './TrackCodec';
import { TRACK_UNITS_PER_METER, trackCodeToStageDefinition } from './TrackStageAdapter';

export const MAX_CREATOR_PIECES = 40;
export const MAX_CREATOR_BUMPS = 20;
export const MIN_TRACK_LENGTH = 1600;
export const MAX_TRACK_LENGTH = 5000;
export const GRID_SNAP_UNITS = 25;
export const SAFE_SPAWN_UNITS = 350;
export const SAFE_FINISH_MARGIN_UNITS = 250;

export type CreatorPieceKind = 'bump' | 'bridge' | 'spring' | 'wind' | 'seesaw' | 'conveyor' | 'ice';
export type CreatorPresetId = 'starter' | 'stunt' | 'troll';

export interface CreatorPiece {
  id: string; kind: CreatorPieceKind; x: number;
  w?: number; h?: number; planks?: number; power?: number; force?: number; hidden?: boolean;
}
export interface CreatorStats { totalPieces: number; bumpCount: number; trapCount: number; remainingPieces: number; }

const DEFAULT_NAME = 'Custom Express';
const BIOME_SET = new Set<string>(TRACK_BIOMES);
const KIND_DEFAULTS: Record<CreatorPieceKind, Omit<CreatorPiece, 'id' | 'kind' | 'x'>> = {
  bump: { w: 180, h: 45 }, bridge: { planks: 6 }, spring: { power: 14.5, hidden: false },
  wind: { w: 240, force: 2.6 }, seesaw: { w: 220 }, conveyor: { w: 220, force: -7.5 }, ice: { w: 240 },
};
const PRESETS: Record<CreatorPresetId, { name: string; biome: TrackBiome; length: number; parTime: number; pieces: Array<Omit<CreatorPiece, 'id'>> }> = {
  starter: { name: 'Canyon Warmup', biome: 'canyon', length: 2400, parTime: 18, pieces: [
    { kind: 'bump', x: 650, w: 180, h: 45 }, { kind: 'bridge', x: 1050, planks: 6 },
    { kind: 'spring', x: 1550, power: 14.5, hidden: false }, { kind: 'wind', x: 1900, w: 240, force: 2.6 },
  ] },
  stunt: { name: 'Rooftop Stunt Run', biome: 'rooftop', length: 3200, parTime: 24, pieces: [
    { kind: 'bump', x: 550, w: 180, h: 50 }, { kind: 'spring', x: 900, power: 14.5, hidden: false },
    { kind: 'seesaw', x: 1350, w: 220 }, { kind: 'bump', x: 1800, w: 200, h: 55 },
    { kind: 'bridge', x: 2200, planks: 6 }, { kind: 'spring', x: 2650, power: 14.5, hidden: true },
  ] },
  troll: { name: 'Volcano Troll Gauntlet', biome: 'volcano', length: 4000, parTime: 32, pieces: [
    { kind: 'conveyor', x: 550, w: 220, force: -7.5 }, { kind: 'ice', x: 1000, w: 240 },
    { kind: 'bridge', x: 1450, planks: 6 }, { kind: 'wind', x: 1950, w: 240, force: -2.6 },
    { kind: 'seesaw', x: 2500, w: 220 }, { kind: 'spring', x: 3000, power: 14.5, hidden: true },
    { kind: 'bump', x: 3400, w: 180, h: 45 },
  ] },
};

const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));
const pickTrapOpts = (src: Pick<CreatorPiece, 'w' | 'planks' | 'power' | 'force' | 'hidden'>) => ({
  ...(src.w !== undefined ? { w: src.w } : {}), ...(src.planks !== undefined ? { planks: src.planks } : {}),
  ...(src.power !== undefined ? { power: src.power } : {}), ...(src.force !== undefined ? { force: src.force } : {}),
  ...(src.hidden !== undefined ? { hidden: src.hidden } : {}),
});

/** Pure-data Track Creator state model enforcing TrackCodeV1 schema limits and round-trips. */
export class TrackCreatorModel {
  private name = DEFAULT_NAME;
  private biome: TrackBiome = 'canyon';
  private length = 2400;
  private parTime = 18;
  private pieces: CreatorPiece[] = [];
  private nextId = 1;

  constructor(loadStarter = true) { if (loadStarter) this.loadPreset('starter'); }

  getName(): string { return this.name; }
  setName(name: string): void { this.name = String(name ?? '').trim().slice(0, 24) || DEFAULT_NAME; }
  getBiome(): TrackBiome { return this.biome; }
  setBiome(biome: TrackBiome): void { if (BIOME_SET.has(biome)) this.biome = biome; }
  getLength(): number { return this.length; }
  setLength(length: number): void {
    if (!Number.isFinite(length)) return;
    this.length = Math.round(clamp(length, MIN_TRACK_LENGTH, MAX_TRACK_LENGTH));
    for (const p of this.pieces) p.x = this.snapAndClampX(p.x);
    this.sortPieces();
  }
  getParTime(): number { return this.parTime; }
  setParTime(seconds: number): void {
    if (Number.isFinite(seconds)) this.parTime = Math.round(clamp(seconds, 5, 90) * 10) / 10;
  }
  getPieces(): readonly CreatorPiece[] { return this.pieces.map((p) => ({ ...p })); }

  getStats(): CreatorStats {
    const bumpCount = this.pieces.filter((p) => p.kind === 'bump').length;
    const totalPieces = this.pieces.length;
    return { totalPieces, bumpCount, trapCount: totalPieces - bumpCount, remainingPieces: Math.max(0, MAX_CREATOR_PIECES - totalPieces) };
  }

  addPiece(kind: CreatorPieceKind, x?: number): CreatorPiece | null {
    const stats = this.getStats();
    if (stats.totalPieces >= MAX_CREATOR_PIECES || (kind === 'bump' && stats.bumpCount >= MAX_CREATOR_BUMPS)) return null;
    const targetX = x !== undefined && Number.isFinite(x) ? this.snapAndClampX(x) : this.findOpenSpot();
    const piece: CreatorPiece = { id: `piece_${this.nextId++}`, kind, x: targetX, ...KIND_DEFAULTS[kind] };
    this.pieces.push(piece);
    this.sortPieces();
    return { ...piece };
  }

  movePiece(id: string, newX: number): boolean {
    const piece = Number.isFinite(newX) ? this.pieces.find((p) => p.id === id) : undefined;
    if (!piece) return false;
    piece.x = this.snapAndClampX(newX);
    this.sortPieces();
    return true;
  }

  removePiece(id: string): boolean {
    const idx = this.pieces.findIndex((p) => p.id === id);
    if (idx < 0) return false;
    this.pieces.splice(idx, 1);
    return true;
  }

  clearPieces(): void { this.pieces = []; }

  loadPreset(preset: CreatorPresetId): void {
    const spec = PRESETS[preset];
    this.setName(spec.name);
    this.setBiome(spec.biome);
    this.length = spec.length;
    this.setParTime(spec.parTime);
    this.pieces = spec.pieces.map((p) => ({ ...p, id: `piece_${this.nextId++}`, x: this.snapAndClampX(p.x) }));
    this.sortPieces();
  }

  toTrackCodeObject(): TrackCodeV1 {
    const sorted = [...this.pieces].sort((a, b) => a.x - b.x);
    const b: TrackBumpV1[] = [];
    const tr: TrackTrapV1[] = [];
    for (const p of sorted) {
      if (p.kind === 'bump') b.push({ x: p.x, w: p.w ?? 180, h: p.h ?? 45 });
      else tr.push({ type: p.kind, x: p.x, ...pickTrapOpts(p) });
    }
    return { n: this.name, t: this.biome, l: this.length, p: this.parTime, ...(b.length > 0 ? { b } : {}), tr };
  }

  exportCode(): string { return encodeTrackCode(this.toTrackCodeObject()); }

  loadFromTrackCode(code: string): { ok: boolean; error?: string } {
    const decoded = decodeTrackCode(code);
    if (!decoded.ok) return { ok: false, error: decoded.error };
    const t = decoded.track;
    const bumps = t.b ?? [];
    if (bumps.length > MAX_CREATOR_BUMPS) return { ok: false, error: `Max ${MAX_CREATOR_BUMPS} bumps allowed` };
    if (bumps.length + t.tr.length > MAX_CREATOR_PIECES) return { ok: false, error: `Max ${MAX_CREATOR_PIECES} total pieces allowed` };
    this.setName(t.n);
    this.setBiome(t.t);
    this.length = Math.round(clamp(t.l, MIN_TRACK_LENGTH, MAX_TRACK_LENGTH));
    this.setParTime(t.p ?? clamp(Math.round(this.length / 180), 5, 90));
    this.pieces = [
      ...bumps.map((bmp) => ({ id: `piece_${this.nextId++}`, kind: 'bump' as const, x: clamp(bmp.x, 0, this.length), w: bmp.w, h: bmp.h })),
      ...t.tr.map((trap) => ({ id: `piece_${this.nextId++}`, kind: trap.type as CreatorPieceKind, x: clamp(trap.x, 0, this.length), ...pickTrapOpts(trap) })),
    ];
    this.sortPieces();
    return { ok: true };
  }

  toStageDefinition(stageId = 'custom-creator'): StageDefinition {
    const codeObj = this.toTrackCodeObject();
    const stage = trackCodeToStageDefinition(codeObj, stageId);
    const extendedTraps: ExtendedTrapConfig[] = [];
    for (const trap of codeObj.tr) {
      const x = trap.x / TRACK_UNITS_PER_METER;
      const width = trap.w !== undefined ? trap.w / TRACK_UNITS_PER_METER : undefined;
      if (trap.type === 'conveyor') {
        extendedTraps.push({ type: 'conveyor', x, width: width ?? 8.8, beltSpeed: trap.force && trap.force !== 0 ? trap.force : -7.5 });
      } else if (trap.type === 'ice') {
        extendedTraps.push({ type: 'ice_patch', x, width: width ?? 9.6, frictionMult: 0.18 });
      }
    }
    return { ...stage, biome: codeObj.t, ...(extendedTraps.length > 0 ? { extendedTraps } : {}) };
  }

  private snapAndClampX(x: number): number {
    const maxX = Math.max(SAFE_SPAWN_UNITS, this.length - SAFE_FINISH_MARGIN_UNITS);
    return clamp(Math.round(x / GRID_SNAP_UNITS) * GRID_SNAP_UNITS, SAFE_SPAWN_UNITS, maxX);
  }

  private findOpenSpot(): number {
    const maxX = Math.max(SAFE_SPAWN_UNITS, this.length - SAFE_FINISH_MARGIN_UNITS);
    for (const step of [150, 75]) {
      for (let x = SAFE_SPAWN_UNITS + 150; x <= maxX; x += step) {
        const candidate = this.snapAndClampX(x);
        if (this.pieces.every((p) => Math.abs(p.x - candidate) >= step * 0.6)) return candidate;
      }
    }
    return this.snapAndClampX((SAFE_SPAWN_UNITS + maxX) * 0.5);
  }

  private sortPieces(): void { this.pieces.sort((a, b) => a.x - b.x); }
}
