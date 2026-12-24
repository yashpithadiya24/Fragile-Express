import { describe, expect, it } from 'vitest';
import { SaveManager, type StorageLike } from '../src/core/SaveManager';
import {
  base64ToBytes,
  bytesToBase64,
  decodeGhost,
  encodeGhost,
  GHOST_MAGIC,
  GHOST_MAX_FRAMES,
  GHOST_SAMPLE_HZ,
  GHOST_VERSION,
  GhostRecorder,
  sampleGhostAtTime,
  type GhostRecording,
} from '../src/systems/GhostRecorder';

function createMemoryStorage(): StorageLike {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
}

describe('GhostRecorder & Binary Codec', () => {
  it('encodes a 15-second run (188 frames) within <= 1200 raw bytes and <= 1600 Base64 chars', () => {
    const recorder = new GhostRecorder();
    recorder.start();
    expect(recorder.isRecording()).toBe(true);

    const stepDt = 1 / 60;
    for (let i = 0; i < 900; i += 1) {
      const t = i * stepDt;
      recorder.record(stepDt, {
        x: t * 6.0,
        y: 1.0 + Math.sin(t) * 0.4,
        pitch: Math.cos(t * 2) * 0.25,
      });
    }

    const rec = recorder.stop(15.0, 3);
    expect(recorder.isRecording()).toBe(false);
    expect(rec.frames.length).toBe(188);

    const encoded = encodeGhost(rec);
    const raw = base64ToBytes(encoded);
    expect(raw).not.toBeNull();
    expect(raw!.byteLength).toBe(12 + rec.frames.length * 6);
    expect(raw!.byteLength).toBeLessThanOrEqual(1200);
    expect(encoded.length).toBeLessThanOrEqual(1600);
  });

  it('round-trips multi-second stunt motion with <= 0.015m position and <= 0.002 rad pitch error', () => {
    const frames = Array.from({ length: 120 }, (_, i) => {
      const t = i / GHOST_SAMPLE_HZ;
      return {
        x: 0.5 * 1.4 * t * t + 2.5 * t,
        y: 1.2 + Math.sin(t * 1.7) * 1.8,
        pitch: Math.sin(t * 2.3) * 0.55,
      };
    });

    const original: GhostRecording = {
      version: GHOST_VERSION,
      sampleHz: GHOST_SAMPLE_HZ,
      duration: 9.52,
      cargoRemaining: 2,
      frames,
    };

    const encoded = encodeGhost(original);
    const decoded = decodeGhost(encoded);
    expect(decoded).not.toBeNull();
    expect(decoded!.version).toBe(GHOST_VERSION);
    expect(decoded!.sampleHz).toBe(GHOST_SAMPLE_HZ);
    expect(decoded!.duration).toBeCloseTo(9.52, 3);
    expect(decoded!.cargoRemaining).toBe(2);
    expect(decoded!.frames).toHaveLength(frames.length);

    for (let i = 0; i < frames.length; i += 1) {
      expect(Math.abs(decoded!.frames[i].x - frames[i].x)).toBeLessThanOrEqual(0.015);
      expect(Math.abs(decoded!.frames[i].y - frames[i].y)).toBeLessThanOrEqual(0.015);
      expect(Math.abs(decoded!.frames[i].pitch - frames[i].pitch)).toBeLessThanOrEqual(0.002);
    }
  });

  it('clamps out-of-range times and interpolates mid-interval samples in sampleGhostAtTime', () => {
    const recording: GhostRecording = {
      version: GHOST_VERSION,
      sampleHz: GHOST_SAMPLE_HZ,
      duration: 0.16,
      cargoRemaining: 3,
      frames: [
        { x: 0, y: 1, pitch: 0 },
        { x: 2, y: 3, pitch: 0.2 },
        { x: 6, y: 5, pitch: -0.2 },
      ],
    };

    expect(sampleGhostAtTime({ ...recording, frames: [] }, 0.05)).toBeNull();
    expect(sampleGhostAtTime(recording, -1)).toEqual({ x: 0, y: 1, pitch: 0 });
    expect(sampleGhostAtTime(recording, 0)).toEqual({ x: 0, y: 1, pitch: 0 });
    expect(sampleGhostAtTime(recording, 0.5)).toEqual({ x: 6, y: 5, pitch: -0.2 });

    const mid0 = sampleGhostAtTime(recording, 0.04)!;
    expect(mid0.x).toBeCloseTo(1, 5);
    expect(mid0.y).toBeCloseTo(2, 5);
    expect(mid0.pitch).toBeCloseTo(0.1, 5);

    const mid1 = sampleGhostAtTime(recording, 0.12)!;
    expect(mid1.x).toBeCloseTo(4, 5);
    expect(mid1.y).toBeCloseTo(4, 5);
    expect(mid1.pitch).toBeCloseTo(0, 5);
  });

  it('returns null safely from decodeGhost on malformed, corrupted, or oversized payloads', () => {
    expect(decodeGhost('')).toBeNull();
    expect(decodeGhost('!@#$%^&*')).toBeNull();
    expect(decodeGhost('ABC')).toBeNull();

    // Wrong magic
    const badMagic = new Uint8Array(12);
    new DataView(badMagic.buffer).setUint16(0, 0x1234, true);
    new DataView(badMagic.buffer).setUint8(2, GHOST_VERSION);
    expect(decodeGhost(bytesToBase64(badMagic))).toBeNull();

    // Unsupported version
    const badVer = new Uint8Array(12);
    new DataView(badVer.buffer).setUint16(0, GHOST_MAGIC, true);
    new DataView(badVer.buffer).setUint8(2, 99);
    expect(decodeGhost(bytesToBase64(badVer))).toBeNull();

    // Truncated payload (claims 2 frames = 24 bytes, provides 18 bytes)
    const truncated = new Uint8Array(18);
    const tView = new DataView(truncated.buffer);
    tView.setUint16(0, GHOST_MAGIC, true);
    tView.setUint8(2, GHOST_VERSION);
    tView.setUint16(8, 2, true);
    expect(decodeGhost(bytesToBase64(truncated))).toBeNull();

    // Oversized frame count (> GHOST_MAX_FRAMES)
    const oversized = new Uint8Array(12);
    const oView = new DataView(oversized.buffer);
    oView.setUint16(0, GHOST_MAGIC, true);
    oView.setUint8(2, GHOST_VERSION);
    oView.setUint16(8, GHOST_MAX_FRAMES + 1, true);
    expect(decodeGhost(bytesToBase64(oversized))).toBeNull();
  });

  it('enforces GHOST_MAX_FRAMES cap and supports reset()', () => {
    const recorder = new GhostRecorder();
    recorder.start();
    recorder.record(500, { x: 100, y: 5, pitch: 0.1 });
    expect(recorder.getFrameCount()).toBe(GHOST_MAX_FRAMES);

    recorder.record(10, { x: 200, y: 5, pitch: 0.1 });
    expect(recorder.getFrameCount()).toBe(GHOST_MAX_FRAMES);

    recorder.reset();
    expect(recorder.isRecording()).toBe(false);
    expect(recorder.getFrameCount()).toBe(0);
  });
});

describe('SaveManager ghost persistence', () => {
  it('persists and loads ghosts, stays backward-compatible, and handles QuotaExceededError', () => {
    const storage = createMemoryStorage();
    // Pre-seed legacy save without ghosts field
    storage.setItem(
      'fragile_express_save_v1',
      JSON.stringify({
        highestUnlockedStage: 2,
        coins: 175,
        stages: { 'w1-s1': { stars: 3, bestTime: 10.5 } },
        unlockedVehicles: ['tea_moped'],
      }),
    );

    const legacyLoaded = new SaveManager(storage);
    expect(legacyLoaded.getGhost('w1-s1')).toBeNull();

    const encoded = encodeGhost({
      version: GHOST_VERSION,
      sampleHz: GHOST_SAMPLE_HZ,
      duration: 10.5,
      cargoRemaining: 3,
      frames: [{ x: 0, y: 0.9, pitch: 0 }, { x: 10, y: 1.4, pitch: 0.05 }],
    });

    expect(legacyLoaded.saveGhost('w1-s1', encoded)).toBe(true);
    expect(legacyLoaded.getGhost('w1-s1')).toBe(encoded);

    const reloaded = new SaveManager(storage);
    expect(reloaded.getGhost('w1-s1')).toBe(encoded);
    expect(decodeGhost(reloaded.getGhost('w1-s1')!)?.frames).toHaveLength(2);

    // QuotaExceededError degrades gracefully without crashing
    const quotaStorage: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      },
    };
    const quotaSave = new SaveManager(quotaStorage);
    expect(quotaSave.saveGhost('w1-s1', encoded)).toBe(false);
    expect(quotaSave.getGhost('w1-s1')).toBeNull();
  });
});
