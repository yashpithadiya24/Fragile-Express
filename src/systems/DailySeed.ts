import type { StageDefinition } from '../data/world1Stages';
import {
  encodeTrackCode,
  validateTrackCodeV1,
  type TrackBumpV1,
  type TrackCodeV1,
  type TrackTrapV1,
} from './TrackCodec';
import { trackCodeToStageDefinition } from './TrackStageAdapter';

export const DAILY_EPOCH_UTC = '2026-01-01';
export const DAILY_RANKED_ATTEMPTS = 3;

export interface DailyTrackBundle {
  dateKey: string;
  challengeNumber: number;
  seed: number;
  track: TrackCodeV1;
  code: string;
  stage: StageDefinition;
}

export interface EmojiSummaryInput {
  challengeNumber: number;
  timeSec: number;
  cargoRemaining: number;
  maxCargo: number;
  stars: number;
  attemptNumber: number;
  ranked: boolean;
  streak: number;
}

interface PlacedSpan {
  start: number;
  end: number;
}

const MS_PER_DAY = 86_400_000;
const TRAP_POOL = ['bridge', 'spring', 'wind', 'seesaw'] as const;

export function getUtcDateKey(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseUtcDayMs(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    return Date.UTC(2026, 0, 1);
  }
  return Date.UTC(y, m - 1, d);
}

export function getDailyChallengeNumber(dateKey: string): number {
  const delta = Math.floor((parseUtcDayMs(dateKey) - parseUtcDayMs(DAILY_EPOCH_UTC)) / MS_PER_DAY);
  return Math.max(1, delta + 1);
}

export function hashDateKeyToSeed(dateKey: string): number {
  let hash = 0x811c9dc5;
  const input = `FE-DAILY:${dateKey}`;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return (): number => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildDailyTrap(
  type: (typeof TRAP_POOL)[number],
  cursor: number,
  rng: () => number,
): { trap: TrackTrapV1; span: PlacedSpan } {
  if (type === 'bridge') {
    const planks = 4 + Math.floor(rng() * 5); // 4..8
    const w = planks * 38;
    const adapterSpan = Math.max(w, planks * 50);
    return { trap: { type: 'bridge', x: cursor, w, planks }, span: { start: cursor, end: cursor + adapterSpan } };
  }
  if (type === 'wind') {
    const w = 180 + Math.floor(rng() * 101); // 180..280
    const mag = Number((2.0 + rng() * 0.8).toFixed(2));
    const dir = rng() < 0.5 ? -1 : 1;
    return { trap: { type: 'wind', x: cursor, w, force: dir * mag }, span: { start: cursor, end: cursor + w } };
  }
  if (type === 'seesaw') {
    const w = 150 + Math.floor(rng() * 51); // 150..200
    const center = cursor + Math.ceil(w * 0.5) + 15;
    return { trap: { type: 'seesaw', x: center, w }, span: { start: cursor, end: center + Math.ceil(w * 0.5) + 15 } };
  }
  const power = Number((13 + rng() * 2.5).toFixed(2));
  const hidden = rng() < 0.5;
  return { trap: { type: 'spring', x: cursor + 20, power, hidden }, span: { start: cursor, end: cursor + 40 } };
}

export function generateDailyTrack(dateKey = getUtcDateKey()): DailyTrackBundle {
  const challengeNumber = getDailyChallengeNumber(dateKey);
  const seed = hashDateKeyToSeed(dateKey);
  const rng = mulberry32(seed);

  const trapCount = 4 + Math.floor(rng() * 4); // 4..7
  const minLen = 2000 + (trapCount - 4) * 440;
  const maxLen = 3600;
  const l = Math.min(maxLen, minLen + Math.floor(rng() * (maxLen - minLen + 1)));
  const p = Math.max(12, Math.min(32, Math.round(l / 112)));

  const tr: TrackTrapV1[] = [];
  const spans: PlacedSpan[] = [];
  const minGap = 260;
  const maxEnd = l - 400;
  let cursor = 400 + Math.floor(rng() * 40);

  for (let i = 0; i < trapCount; i += 1) {
    const remaining = trapCount - 1 - i;
    const maxAllowedEnd = maxEnd - remaining * (minGap + 60);
    let picked = TRAP_POOL[Math.floor(rng() * TRAP_POOL.length)];
    let built = buildDailyTrap(picked, cursor, rng);
    if (built.span.end > maxAllowedEnd) {
      picked = 'spring';
      built = buildDailyTrap(picked, cursor, rng);
    }
    tr.push(built.trap);
    spans.push(built.span);
    const slack = Math.max(0, Math.floor((maxAllowedEnd - built.span.end) / Math.max(1, remaining + 1) * 0.45));
    cursor = built.span.end + minGap + (slack > 0 ? Math.floor(rng() * slack) : 0);
  }

  const clearZones: PlacedSpan[] = [];
  for (let i = 0; i < spans.length - 1; i += 1) {
    if (spans[i + 1].start - spans[i].end >= 200) {
      clearZones.push({ start: spans[i].end + 30, end: spans[i + 1].start - 30 });
    }
  }

  const b: TrackBumpV1[] = [];
  const targetBumps = Math.min(clearZones.length, 2 + Math.floor(rng() * 3));
  for (let i = 0; i < targetBumps; i += 1) {
    const zone = clearZones[i];
    const w = Math.min(140, Math.max(80, Math.floor(80 + rng() * 61)));
    if (zone.end - zone.start < w) continue;
    const x = Math.round(zone.start + w * 0.5 + rng() * (zone.end - zone.start - w));
    const h = 18 + Math.floor(rng() * 25); // 18..42
    b.push({ x, w, h });
  }

  const track: TrackCodeV1 = { n: `Daily #${challengeNumber}`.slice(0, 24), t: 'canyon', l, p, b, tr };
  const validation = validateTrackCodeV1(track);
  if (!validation.valid) {
    throw new Error(`Daily track validation failed: ${validation.error}`);
  }

  const code = encodeTrackCode(track);
  const stage = trackCodeToStageDefinition(track, `daily-${dateKey}`);
  return { dateKey, challengeNumber, seed, track, code, stage };
}

export function formatTimeMMSS(timeSec: number): string {
  const safe = Math.max(0, Number.isFinite(timeSec) ? timeSec : 0);
  const totalCentis = Math.round(safe * 100);
  const mins = Math.floor(totalCentis / 6000);
  const secs = Math.floor((totalCentis % 6000) / 100);
  const centis = totalCentis % 100;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

export function formatDailyEmojiSummary(input: EmojiSummaryInput): string {
  const maxCargo = Math.max(1, Math.floor(input.maxCargo));
  const clampedCargo = Math.max(0, Math.min(maxCargo, Math.floor(input.cargoRemaining)));
  const hearts = `${'❤️'.repeat(clampedCargo)}${'💔'.repeat(maxCargo - clampedCargo)}`;
  const stars = Math.max(0, Math.min(3, Math.floor(input.stars)));
  const starsDisplay = stars > 0 ? '⭐'.repeat(stars) : '💥 DNF';
  const modeLabel = input.ranked ? `Attempt ${input.attemptNumber}/${DAILY_RANKED_ATTEMPTS}` : 'Practice';
  const streakPart = input.streak > 0 ? ` | 🔥 ${input.streak}` : '';
  return `🚚 Fragile Express #${input.challengeNumber} | ⏱️ ${formatTimeMMSS(input.timeSec)} | ${hearts}\n${starsDisplay} | ${modeLabel}${streakPart}`;
}
