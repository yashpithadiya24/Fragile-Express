export const DRAW_CALL_BUDGET = 60;
export const PERF_WINDOW_FRAMES = 60;
export const SLOW_FRAME_MS = 22.0;
export const FAST_FRAME_MS = 14.0;

const MAX_VALID_FRAME_MS = 100.0;

export type PerfQualityTier = 'high' | 'medium' | 'low';

export interface PerfSnapshot {
  avgFrameMs: number;
  fps: number;
  peakFrameMs: number;
  lastDrawCalls: number;
  overDrawCallBudget: boolean;
  currentDpr: number;
  tier: PerfQualityTier;
  sampleCount: number;
}

export interface PerfGuardOptions {
  initialDpr?: number;
  onDprChange?: (dpr: number) => void;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function defaultInitialDpr(): number {
  if (typeof window !== 'undefined' && Number.isFinite(window.devicePixelRatio)) {
    return window.devicePixelRatio || 1;
  }
  return 1;
}

/**
 * Zero-allocation rolling frame-time profiler, draw-call budget guard,
 * and automatic DPR scaler targeting 60 FPS on Chromebook-class GPUs.
 */
export class PerfGuard {
  private readonly ring = new Float32Array(PERF_WINDOW_FRAMES);
  private readonly ladder: number[];
  private readonly onDprChange?: (dpr: number) => void;

  private ladderIdx = 0;
  private writeIdx = 0;
  private filled = 0;
  private ringSum = 0;
  private sampleCount = 0;
  private windowFrames = 0;
  private slowWindows = 0;
  private fastWindows = 0;
  private lastDrawCalls = 0;

  constructor(options: PerfGuardOptions = {}) {
    const rawInit = options.initialDpr ?? defaultInitialDpr();
    const base = clamp(Number.isFinite(rawInit) ? rawInit : 1, 0.75, 2);
    const roundedBase = Math.round(base * 100) / 100;
    const candidates = [roundedBase, 1.5, 1.0, 0.85].filter((v) => v <= roundedBase + 1e-6);
    this.ladder = [...new Set(candidates)].sort((a, b) => b - a);
    this.onDprChange = options.onDprChange;
  }

  sampleFrame(rawDtMs: number, drawCalls = 0): void {
    if (Number.isFinite(drawCalls) && drawCalls >= 0) {
      this.lastDrawCalls = Math.floor(drawCalls);
    }
    if (!Number.isFinite(rawDtMs) || rawDtMs <= 0 || rawDtMs > MAX_VALID_FRAME_MS) {
      return;
    }

    const prev = this.filled === PERF_WINDOW_FRAMES ? this.ring[this.writeIdx] : 0;
    this.ring[this.writeIdx] = rawDtMs;
    this.ringSum += rawDtMs - prev;
    this.writeIdx = (this.writeIdx + 1) % PERF_WINDOW_FRAMES;
    if (this.filled < PERF_WINDOW_FRAMES) {
      this.filled += 1;
    }
    this.sampleCount += 1;
    this.windowFrames += 1;

    if (this.windowFrames < PERF_WINDOW_FRAMES) {
      return;
    }
    this.windowFrames = 0;

    const avgFrameMs = this.ringSum / this.filled;
    if (avgFrameMs > SLOW_FRAME_MS) {
      this.slowWindows += 1;
      this.fastWindows = 0;
      if (this.slowWindows >= 2) {
        this.slowWindows = 0;
        if (this.ladderIdx < this.ladder.length - 1) {
          this.ladderIdx += 1;
          this.onDprChange?.(this.ladder[this.ladderIdx]);
        }
      }
    } else if (avgFrameMs < FAST_FRAME_MS) {
      this.fastWindows += 1;
      this.slowWindows = 0;
      if (this.fastWindows >= 3) {
        this.fastWindows = 0;
        if (this.ladderIdx > 0) {
          this.ladderIdx -= 1;
          this.onDprChange?.(this.ladder[this.ladderIdx]);
        }
      }
    } else {
      this.slowWindows = 0;
      this.fastWindows = 0;
    }
  }

  getMetrics(): PerfSnapshot {
    const avgFrameMs = this.filled > 0 ? this.ringSum / this.filled : 0;
    const fps = avgFrameMs > 0 ? 1000 / avgFrameMs : 0;
    let peakFrameMs = 0;
    for (let i = 0; i < this.filled; i += 1) {
      if (this.ring[i] > peakFrameMs) peakFrameMs = this.ring[i];
    }
    const tier: PerfQualityTier =
      this.ladderIdx === 0
        ? 'high'
        : this.ladderIdx >= this.ladder.length - 1
          ? 'low'
          : 'medium';

    return {
      avgFrameMs,
      fps,
      peakFrameMs,
      lastDrawCalls: this.lastDrawCalls,
      overDrawCallBudget: this.lastDrawCalls > DRAW_CALL_BUDGET,
      currentDpr: this.ladder[this.ladderIdx],
      tier,
      sampleCount: this.sampleCount,
    };
  }

  reset(): void {
    this.ring.fill(0);
    this.ladderIdx = 0;
    this.writeIdx = 0;
    this.filled = 0;
    this.ringSum = 0;
    this.sampleCount = 0;
    this.windowFrames = 0;
    this.slowWindows = 0;
    this.fastWindows = 0;
    this.lastDrawCalls = 0;
  }
}
