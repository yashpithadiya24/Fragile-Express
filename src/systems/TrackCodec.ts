import { base64ToBytes, bytesToBase64 } from './GhostRecorder';

export const TRACK_CODE_PREFIX = 'FE1-';
export const TRACK_CODE_MAX_CHARS = 8192;

export const TRACK_BIOMES = [
  'canyon',
  'rooftop',
  'harbor',
  'construction',
  'glacier',
  'volcano',
] as const;
export type TrackBiome = (typeof TRACK_BIOMES)[number];

export const TRACK_TRAP_TYPES = [
  'bridge',
  'spring',
  'wind',
  'seesaw',
  'conveyor',
  'ice',
] as const;
export type TrackTrapType = (typeof TRACK_TRAP_TYPES)[number];

export interface TrackBumpV1 {
  x: number;
  w: number;
  h: number;
}

export interface TrackTrapV1 {
  type: TrackTrapType;
  x: number;
  w?: number;
  planks?: number;
  power?: number;
  force?: number;
  hidden?: boolean;
}

export interface TrackCodeV1 {
  n: string;
  t: TrackBiome;
  l: number;
  p?: number;
  b?: TrackBumpV1[];
  tr: TrackTrapV1[];
}

export type TrackValidationResult =
  | { valid: true; track: TrackCodeV1 }
  | { valid: false; error: string };

export type TrackDecodeResult =
  | { ok: true; track: TrackCodeV1 }
  | { ok: false; error: string };

const BIOME_SET = new Set<string>(TRACK_BIOMES);
const TRAP_SET = new Set<string>(TRACK_TRAP_TYPES);
const B64URL_RE = /^[A-Za-z0-9_-]+$/;
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true });

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function fail(error: string): TrackValidationResult {
  return { valid: false, error };
}

function validateBump(item: unknown, idx: number): string | null {
  if (!isPlainObject(item)) return `b[${idx}] must be an object`;
  if (!isFiniteNum(item.x) || !isFiniteNum(item.w) || !isFiniteNum(item.h)) {
    return `b[${idx}] requires finite x, w, h`;
  }
  if (item.w <= 0) return `b[${idx}].w must be > 0`;
  return null;
}

function validateTrap(item: unknown, idx: number): string | null {
  if (!isPlainObject(item)) return `tr[${idx}] must be an object`;
  if (typeof item.type !== 'string' || !TRAP_SET.has(item.type)) {
    return `tr[${idx}].type is invalid`;
  }
  if (!isFiniteNum(item.x)) return `tr[${idx}].x must be a finite number`;
  if (item.w !== undefined && (!isFiniteNum(item.w) || item.w <= 0)) {
    return `tr[${idx}].w must be > 0`;
  }
  if (
    item.planks !== undefined &&
    (typeof item.planks !== 'number' || !Number.isInteger(item.planks) || item.planks < 3 || item.planks > 16)
  ) {
    return `tr[${idx}].planks must be an integer between 3 and 16`;
  }
  if (item.power !== undefined && !isFiniteNum(item.power)) return `tr[${idx}].power must be finite`;
  if (item.force !== undefined && !isFiniteNum(item.force)) return `tr[${idx}].force must be finite`;
  if (item.hidden !== undefined && typeof item.hidden !== 'boolean') return `tr[${idx}].hidden must be boolean`;
  return null;
}

/**
 * Validates any parsed JSON value against schemas/track_code_v1.schema.json.
 */
export function validateTrackCodeV1(input: unknown): TrackValidationResult {
  if (!isPlainObject(input)) return fail('Track must be a plain object');
  if (typeof input.n !== 'string' || input.n.trim().length < 1 || input.n.length > 24) {
    return fail('n must be a non-empty string up to 24 characters');
  }
  if (typeof input.t !== 'string' || !BIOME_SET.has(input.t)) {
    return fail(`t must be one of: ${TRACK_BIOMES.join(', ')}`);
  }
  if (!isFiniteNum(input.l) || input.l < 1600 || input.l > 5000) {
    return fail('l must be a finite number in [1600, 5000]');
  }
  if (input.p !== undefined && (!isFiniteNum(input.p) || input.p < 5 || input.p > 90)) {
    return fail('p must be a finite number in [5, 90]');
  }
  if (input.b !== undefined) {
    if (!Array.isArray(input.b) || input.b.length > 20) {
      return fail('b must be an array of at most 20 bumps');
    }
    for (let i = 0; i < input.b.length; i += 1) {
      const err = validateBump(input.b[i], i);
      if (err) return fail(err);
    }
  }
  if (!Array.isArray(input.tr) || input.tr.length > 40) {
    return fail('tr must be an array of at most 40 traps');
  }
  for (let i = 0; i < input.tr.length; i += 1) {
    const err = validateTrap(input.tr[i], i);
    if (err) return fail(err);
  }
  return { valid: true, track: input as unknown as TrackCodeV1 };
}

/**
 * Validates and encodes a TrackCodeV1 object into an FE1- URL-safe Base64 string.
 */
export function encodeTrackCode(track: TrackCodeV1): string {
  const check = validateTrackCodeV1(track);
  if (!check.valid) throw new Error(`Invalid TrackCodeV1: ${check.error}`);
  const bytes = textEncoder.encode(JSON.stringify(check.track));
  const b64url = bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${TRACK_CODE_PREFIX}${b64url}`;
}

/**
 * Decodes and strictly validates an FE1- track code without throwing on malformed inputs.
 */
export function decodeTrackCode(code: string): TrackDecodeResult {
  if (typeof code !== 'string') return { ok: false, error: 'Track code must be a string' };
  const trimmed = code.trim();
  if (!trimmed) return { ok: false, error: 'Track code is empty' };
  if (trimmed.length > TRACK_CODE_MAX_CHARS) {
    return { ok: false, error: `Track code exceeds ${TRACK_CODE_MAX_CHARS} characters` };
  }
  if (!trimmed.startsWith(TRACK_CODE_PREFIX)) {
    return { ok: false, error: `Track code must start with ${TRACK_CODE_PREFIX}` };
  }

  const payload = trimmed.slice(TRACK_CODE_PREFIX.length);
  if (!payload || payload.length % 4 === 1 || !B64URL_RE.test(payload)) {
    return { ok: false, error: 'Malformed Base64URL payload' };
  }

  const std = payload.replace(/-/g, '+').replace(/_/g, '/');
  const padded = std + '='.repeat((4 - (std.length % 4)) % 4);
  const bytes = base64ToBytes(padded);
  if (!bytes) return { ok: false, error: 'Invalid Base64URL encoding' };

  let parsed: unknown;
  try {
    parsed = JSON.parse(textDecoder.decode(bytes));
  } catch {
    return { ok: false, error: 'Invalid UTF-8 or JSON payload' };
  }

  const validated = validateTrackCodeV1(parsed);
  return validated.valid
    ? { ok: true, track: validated.track }
    : { ok: false, error: validated.error };
}
