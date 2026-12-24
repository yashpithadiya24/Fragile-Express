import { DAILY_RANKED_ATTEMPTS, getUtcDateKey } from './DailySeed';

export interface DailyStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface DailyStatus {
  dateKey: string;
  attemptsUsed: number;
  attemptsRemaining: number;
  isPracticeMode: boolean;
  bestTime: number | null;
  bestStars: number;
  bestCargo: number;
  streak: number;
  lastCompletedDate: string | null;
}

export interface DailyAttemptInput {
  won: boolean;
  timeSec: number;
  stars: number;
  cargoRemaining: number;
}

export interface DailyAttemptResult {
  ranked: boolean;
  attemptNumber: number;
  isNewBest: boolean;
  status: DailyStatus;
}

const DAILY_STORAGE_KEY = 'fragile_express_daily_v1';
const MS_PER_DAY = 86_400_000;

function previousUtcDay(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const prev = new Date(Date.UTC(y, m - 1, d) - MS_PER_DAY);
  return getUtcDateKey(prev);
}

function defaultDailyStatus(dateKey: string): DailyStatus {
  return {
    dateKey,
    attemptsUsed: 0,
    attemptsRemaining: DAILY_RANKED_ATTEMPTS,
    isPracticeMode: false,
    bestTime: null,
    bestStars: 0,
    bestCargo: 0,
    streak: 0,
    lastCompletedDate: null,
  };
}

function getDefaultStorage(): DailyStorageLike | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeDailyStatus(raw: unknown, fallbackDate: string): DailyStatus {
  const base = defaultDailyStatus(fallbackDate);
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<DailyStatus>;

  if (typeof obj.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.dateKey)) {
    base.dateKey = obj.dateKey;
  }
  if (typeof obj.attemptsUsed === 'number' && Number.isFinite(obj.attemptsUsed)) {
    base.attemptsUsed = Math.max(0, Math.min(DAILY_RANKED_ATTEMPTS, Math.floor(obj.attemptsUsed)));
  }
  base.attemptsRemaining = Math.max(0, DAILY_RANKED_ATTEMPTS - base.attemptsUsed);
  base.isPracticeMode = base.attemptsRemaining === 0;
  if (typeof obj.bestTime === 'number' && Number.isFinite(obj.bestTime) && obj.bestTime >= 0) {
    base.bestTime = obj.bestTime;
  }
  if (typeof obj.bestStars === 'number' && Number.isFinite(obj.bestStars)) {
    base.bestStars = Math.max(0, Math.min(3, Math.floor(obj.bestStars)));
  }
  if (typeof obj.bestCargo === 'number' && Number.isFinite(obj.bestCargo)) {
    base.bestCargo = Math.max(0, Math.floor(obj.bestCargo));
  }
  if (typeof obj.streak === 'number' && Number.isFinite(obj.streak) && obj.streak >= 0) {
    base.streak = Math.floor(obj.streak);
  }
  if (typeof obj.lastCompletedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.lastCompletedDate)) {
    base.lastCompletedDate = obj.lastCompletedDate;
  }
  return base;
}

/**
 * Persists daily ranked attempt counts (3/day), practice mode state, and UTC win streaks.
 */
export class DailyProgressStore {
  private readonly storage: DailyStorageLike | null;
  private state: DailyStatus;

  constructor(storage?: DailyStorageLike | null) {
    this.storage = storage === undefined ? getDefaultStorage() : storage;
    this.state = this.load(getUtcDateKey());
  }

  getStatus(dateKey = getUtcDateKey()): DailyStatus {
    if (this.state.dateKey === dateKey) {
      return { ...this.state };
    }
    const prevDay = previousUtcDay(dateKey);
    const keepStreak =
      this.state.lastCompletedDate === dateKey || this.state.lastCompletedDate === prevDay;
    const fresh = defaultDailyStatus(dateKey);
    fresh.streak = keepStreak ? this.state.streak : 0;
    fresh.lastCompletedDate = this.state.lastCompletedDate;
    return fresh;
  }

  recordAttempt(dateKey: string, input: DailyAttemptInput): DailyAttemptResult {
    const status = this.getStatus(dateKey);

    if (status.attemptsUsed >= DAILY_RANKED_ATTEMPTS) {
      return {
        ranked: false,
        attemptNumber: DAILY_RANKED_ATTEMPTS + 1,
        isNewBest: false,
        status,
      };
    }

    status.attemptsUsed += 1;
    const attemptNumber = status.attemptsUsed;
    status.attemptsRemaining = Math.max(0, DAILY_RANKED_ATTEMPTS - status.attemptsUsed);
    status.isPracticeMode = status.attemptsRemaining === 0;

    let isNewBest = false;
    if (input.won) {
      const safeTime = Math.max(0, Number.isFinite(input.timeSec) ? input.timeSec : 0);
      const safeStars = Math.max(0, Math.min(3, Math.floor(input.stars)));
      const safeCargo = Math.max(0, Math.floor(input.cargoRemaining));

      if (status.bestTime === null || safeTime < status.bestTime) {
        status.bestTime = safeTime;
        isNewBest = true;
      }
      status.bestStars = Math.max(status.bestStars, safeStars);
      status.bestCargo = Math.max(status.bestCargo, safeCargo);

      if (status.lastCompletedDate !== dateKey) {
        status.streak =
          status.lastCompletedDate === previousUtcDay(dateKey) ? status.streak + 1 : 1;
        status.lastCompletedDate = dateKey;
      }
    }

    this.state = status;
    this.persist();
    return { ranked: true, attemptNumber, isNewBest, status: { ...status } };
  }

  reset(): void {
    this.state = defaultDailyStatus(getUtcDateKey());
    try {
      this.storage?.removeItem?.(DAILY_STORAGE_KEY);
    } catch {
      // Ignore blocked storage in Safari private/iframe contexts.
    }
  }

  private load(fallbackDate: string): DailyStatus {
    try {
      const raw = this.storage?.getItem(DAILY_STORAGE_KEY);
      if (!raw) return defaultDailyStatus(fallbackDate);
      return sanitizeDailyStatus(JSON.parse(raw), fallbackDate);
    } catch {
      return defaultDailyStatus(fallbackDate);
    }
  }

  private persist(): void {
    try {
      this.storage?.setItem(DAILY_STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore QuotaExceededError / SecurityError gracefully.
    }
  }
}
