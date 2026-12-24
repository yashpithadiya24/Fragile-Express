import { describe, expect, it } from 'vitest';
import { DailyProgressStore, type DailyStorageLike } from '../src/systems/DailyProgressStore';
import {
  formatDailyEmojiSummary,
  formatTimeMMSS,
  generateDailyTrack,
  getDailyChallengeNumber,
  getUtcDateKey,
  hashDateKeyToSeed,
  mulberry32,
} from '../src/systems/DailySeed';
import { decodeTrackCode, validateTrackCodeV1 } from '../src/systems/TrackCodec';

function createMemoryStorage(): DailyStorageLike {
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

describe('DailySeed', () => {
  it('produces bit-identical deterministic tracks for the same UTC date and distinct tracks for different dates', () => {
    const a = generateDailyTrack('2026-12-24');
    const b = generateDailyTrack('2026-12-24');
    const next = generateDailyTrack('2026-12-25');

    expect(a.seed).toBe(b.seed);
    expect(a.code).toBe(b.code);
    expect(a.track).toEqual(b.track);
    expect(a.stage).toEqual(b.stage);

    expect(a.seed).not.toBe(next.seed);
    expect(a.code).not.toBe(next.code);
    expect(getDailyChallengeNumber('2026-01-01')).toBe(1);
    expect(getDailyChallengeNumber('2026-01-02')).toBe(2);
    expect(getUtcDateKey(new Date(Date.UTC(2026, 11, 24, 23, 59)))).toBe('2026-12-24');

    const rng1 = mulberry32(hashDateKeyToSeed('2026-12-24'));
    const rng2 = mulberry32(hashDateKeyToSeed('2026-12-24'));
    expect([rng1(), rng1(), rng1()]).toEqual([rng2(), rng2(), rng2()]);
  });

  it('generates valid, non-overlapping tracks across 30 consecutive UTC days', () => {
    for (let day = 1; day <= 30; day += 1) {
      const dateKey = `2026-12-${String(day).padStart(2, '0')}`;
      const bundle = generateDailyTrack(dateKey);

      expect(validateTrackCodeV1(bundle.track).valid).toBe(true);
      const decoded = decodeTrackCode(bundle.code);
      expect(decoded.ok).toBe(true);

      expect(bundle.track.l).toBeGreaterThanOrEqual(2000);
      expect(bundle.track.l).toBeLessThanOrEqual(3600);
      expect(bundle.track.tr.length).toBeGreaterThanOrEqual(4);
      expect(bundle.track.tr.length).toBeLessThanOrEqual(7);

      // Verify safe start/finish zones and non-overlapping trap spacing
      const traps = bundle.track.tr;
      expect(traps[0].x).toBeGreaterThanOrEqual(400);
      for (let i = 0; i < traps.length; i += 1) {
        const cur = traps[i];
        const curSpan = cur.type === 'bridge' ? Math.max(cur.w ?? 0, (cur.planks ?? 6) * 50) : cur.w ?? 40;
        const curEnd = cur.type === 'seesaw' ? cur.x + curSpan * 0.5 : cur.x + curSpan;
        expect(curEnd).toBeLessThanOrEqual(bundle.track.l - 380);
        if (i + 1 < traps.length) {
          const nxt = traps[i + 1];
          const nxtStart = nxt.type === 'seesaw' ? nxt.x - (nxt.w ?? 160) * 0.5 : nxt.x;
          expect(nxtStart - curEnd).toBeGreaterThanOrEqual(200);
        }
      }

      expect(bundle.stage.id).toBe(`daily-${dateKey}`);
      expect(bundle.stage.segments.length).toBeGreaterThan(0);
      for (const seg of bundle.stage.segments) {
        expect(seg.xEnd).toBeGreaterThan(seg.xStart);
      }
    }
  });

  it('formats MM:SS.cc times and spoiler-free emoji summaries across win, partial, DNF, and practice', () => {
    expect(formatTimeMMSS(11.84)).toBe('00:11.84');
    expect(formatTimeMMSS(65.5)).toBe('01:05.50');

    const win = formatDailyEmojiSummary({
      challengeNumber: 142,
      timeSec: 11.84,
      cargoRemaining: 3,
      maxCargo: 3,
      stars: 3,
      attemptNumber: 1,
      ranked: true,
      streak: 4,
    });
    expect(win).toBe('🚚 Fragile Express #142 | ⏱️ 00:11.84 | ❤️❤️❤️\n⭐⭐⭐ | Attempt 1/3 | 🔥 4');

    const partial = formatDailyEmojiSummary({
      challengeNumber: 142,
      timeSec: 14.2,
      cargoRemaining: 2,
      maxCargo: 3,
      stars: 1,
      attemptNumber: 2,
      ranked: true,
      streak: 0,
    });
    expect(partial).toBe('🚚 Fragile Express #142 | ⏱️ 00:14.20 | ❤️❤️💔\n⭐ | Attempt 2/3');

    const dnfPractice = formatDailyEmojiSummary({
      challengeNumber: 142,
      timeSec: 9.5,
      cargoRemaining: 0,
      maxCargo: 3,
      stars: 0,
      attemptNumber: 4,
      ranked: false,
      streak: 2,
    });
    expect(dnfPractice).toBe('🚚 Fragile Express #142 | ⏱️ 00:09.50 | 💔💔💔\n💥 DNF | Practice | 🔥 2');
    expect(dnfPractice).not.toMatch(/bridge|spring|wind|seesaw/i);
  });
});

describe('DailyProgressStore', () => {
  it('enforces 3 ranked attempts before switching to Practice Mode without overwriting bestTime', () => {
    const storage = createMemoryStorage();
    const store = new DailyProgressStore(storage);
    const day = '2026-12-24';

    const a1 = store.recordAttempt(day, { won: true, timeSec: 14.5, stars: 2, cargoRemaining: 3 });
    expect(a1.ranked).toBe(true);
    expect(a1.attemptNumber).toBe(1);
    expect(a1.isNewBest).toBe(true);
    expect(a1.status.attemptsRemaining).toBe(2);
    expect(a1.status.bestTime).toBe(14.5);

    const a2 = store.recordAttempt(day, { won: true, timeSec: 11.8, stars: 3, cargoRemaining: 3 });
    expect(a2.ranked).toBe(true);
    expect(a2.attemptNumber).toBe(2);
    expect(a2.isNewBest).toBe(true);
    expect(a2.status.attemptsRemaining).toBe(1);
    expect(a2.status.bestTime).toBe(11.8);

    const a3 = store.recordAttempt(day, { won: true, timeSec: 13.0, stars: 2, cargoRemaining: 3 });
    expect(a3.ranked).toBe(true);
    expect(a3.attemptNumber).toBe(3);
    expect(a3.isNewBest).toBe(false);
    expect(a3.status.attemptsRemaining).toBe(0);
    expect(a3.status.isPracticeMode).toBe(true);
    expect(a3.status.bestTime).toBe(11.8);

    // Attempt 4+ enters Practice Mode and never overwrites ranked bestTime
    const a4 = store.recordAttempt(day, { won: true, timeSec: 8.2, stars: 3, cargoRemaining: 3 });
    expect(a4.ranked).toBe(false);
    expect(a4.attemptNumber).toBeGreaterThan(3);
    expect(a4.status.attemptsUsed).toBe(3);
    expect(a4.status.bestTime).toBe(11.8);
  });

  it('tracks consecutive UTC win streaks and resets streak when skipping a day', () => {
    const store = new DailyProgressStore(createMemoryStorage());

    const d1a = store.recordAttempt('2026-12-20', { won: true, timeSec: 12, stars: 3, cargoRemaining: 3 });
    expect(d1a.status.streak).toBe(1);

    // Winning again on same UTC day keeps streak at 1
    const d1b = store.recordAttempt('2026-12-20', { won: true, timeSec: 11, stars: 3, cargoRemaining: 3 });
    expect(d1b.status.streak).toBe(1);

    // Next UTC day increments streak to 2
    expect(store.getStatus('2026-12-21').streak).toBe(1);
    const d2 = store.recordAttempt('2026-12-21', { won: true, timeSec: 12, stars: 2, cargoRemaining: 3 });
    expect(d2.status.streak).toBe(2);

    // Skipping 2026-12-22 resets streak when checking or winning on 2026-12-23
    expect(store.getStatus('2026-12-23').streak).toBe(0);
    const d4 = store.recordAttempt('2026-12-23', { won: true, timeSec: 12, stars: 3, cargoRemaining: 3 });
    expect(d4.status.streak).toBe(1);

    // QuotaExceededError storage degrades safely
    const throwingStore = new DailyProgressStore({
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('quota'); },
    });
    expect(() => throwingStore.recordAttempt('2026-12-24', { won: true, timeSec: 10, stars: 3, cargoRemaining: 3 })).not.toThrow();
  });
});
