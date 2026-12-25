import type * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import type { SaveManager } from '../core/SaveManager';
import { GhostVisual, type GhostSkin } from '../world/GhostVisual';
import {
  decodeGhost,
  encodeGhost,
  GHOST_SAMPLE_HZ,
  GHOST_SAMPLE_INTERVAL,
  GHOST_VERSION,
  GhostRecorder,
  sampleGhostAtTime,
  type GhostRecording,
  type GhostSample,
} from './GhostRecorder';

export interface GhostTickResult {
  ghostX: number | null;
  ghostProgress: number;
  mode: 'pb' | 'par' | 'none';
}

/**
 * Builds a smooth 12.5Hz Par Ghost recording pacing from startX to finishX over parTime seconds.
 */
export function createParGhostRecording(
  startX: number,
  finishX: number,
  baseY: number,
  parTime: number,
): GhostRecording {
  const duration = Math.max(0.5, Number.isFinite(parTime) ? parTime : 12);
  const frameCount = Math.max(2, Math.ceil(duration * GHOST_SAMPLE_HZ) + 1);
  const easeDur = Math.min(1.2, duration * 0.4);
  const vSteady = 1 / (duration - 0.5 * easeDur);
  const span = finishX - startX;
  const frames: GhostSample[] = new Array(frameCount);

  for (let i = 0; i < frameCount; i += 1) {
    const t = Math.min(duration, i * GHOST_SAMPLE_INTERVAL);
    const frac =
      t <= easeDur
        ? 0.5 * vSteady * ((t * t) / easeDur)
        : 0.5 * vSteady * easeDur + vSteady * (t - easeDur);
    const pitch = t < easeDur ? 0.06 * (1 - t / easeDur) : 0;
    frames[i] = { x: startX + span * frac, y: baseY, pitch };
  }

  return {
    version: GHOST_VERSION,
    sampleHz: GHOST_SAMPLE_HZ,
    duration,
    cargoRemaining: 3,
    frames,
  };
}

/**
 * Coordinates GhostRecorder, PB/Par ghost playback, GhostVisual, SaveManager persistence, and HUD sync.
 */
export class GhostRaceController {
  private readonly saveManager: SaveManager;
  private readonly bus: EventBus;
  private readonly recorder = new GhostRecorder();
  private readonly visual: GhostVisual;

  private stageId = '';
  private startX = 0;
  private finishX = 90;
  private mode: 'pb' | 'par' | 'none' = 'none';
  private activeGhost: GhostRecording | null = null;
  private pbDuration: number | null = null;
  private disposed = false;

  constructor(scene: THREE.Scene, saveManager: SaveManager, eventBus: EventBus) {
    this.saveManager = saveManager;
    this.bus = eventBus;
    this.visual = new GhostVisual(scene);
    this.visual.setVisible(false);
  }

  startStage(stageId: string, startX: number, finishX: number, startY: number, parTime: number): void {
    if (this.disposed) return;
    this.stageId = stageId;
    this.startX = startX;
    this.finishX = finishX;

    const saved = this.saveManager.getGhost(stageId);
    const pb = saved ? decodeGhost(saved) : null;
    if (pb && pb.frames.length > 0) {
      this.activeGhost = pb;
      this.mode = 'pb';
      this.pbDuration = pb.duration;
    } else {
      this.activeGhost = createParGhostRecording(startX, finishX, startY, parTime);
      this.mode = 'par';
      this.pbDuration = null;
    }

    this.restartRun();
  }

  restartRun(): void {
    if (this.disposed) return;
    this.recorder.reset();
    this.recorder.start();

    const first = this.activeGhost ? sampleGhostAtTime(this.activeGhost, 0) : null;
    if (first) {
      this.visual.setPose(first.x, first.y, first.pitch);
      this.visual.setVisible(true);
    } else {
      this.visual.setVisible(false);
    }
    this.bus.emit('GHOST_UPDATE', { progress: 0, mode: this.mode, active: this.mode !== 'none' });
  }

  update(dt: number, elapsedSec: number, playerPose: GhostSample): GhostTickResult {
    if (this.disposed || !this.activeGhost) {
      return { ghostX: null, ghostProgress: 0, mode: 'none' };
    }

    this.recorder.record(dt, playerPose);
    const sample = sampleGhostAtTime(this.activeGhost, elapsedSec);
    if (!sample) {
      return { ghostX: null, ghostProgress: 0, mode: this.mode };
    }

    this.visual.setPose(sample.x, sample.y, sample.pitch);
    this.visual.setVisible(true);

    const span = Math.max(1, this.finishX - this.startX);
    const ghostProgress = Math.max(0, Math.min(1, (sample.x - this.startX) / span));
    this.bus.emit('GHOST_UPDATE', { progress: ghostProgress, mode: this.mode, active: true });
    return { ghostX: sample.x, ghostProgress, mode: this.mode };
  }

  onRunWin(finishTime: number, cargoRemaining: number, finalPose: GhostSample): boolean {
    if (this.disposed) return false;
    const recording = this.recorder.stop(finishTime, cargoRemaining, finalPose);
    const isFaster = this.mode !== 'pb' || this.pbDuration === null || finishTime < this.pbDuration;
    if (!isFaster || !this.stageId) return false;

    const encoded = encodeGhost(recording);
    if (!this.saveManager.saveGhost(this.stageId, encoded)) return false;

    this.activeGhost = recording;
    this.mode = 'pb';
    this.pbDuration = recording.duration;
    return true;
  }

  setVisible(visible: boolean): void {
    this.visual.setVisible(visible);
  }

  setGhostSkin(skin: GhostSkin): void {
    if (!this.disposed) this.visual.setSkin(skin);
  }

  getMode(): 'pb' | 'par' | 'none' {
    return this.mode;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.recorder.reset();
    this.visual.dispose();
    this.activeGhost = null;
    this.mode = 'none';
  }
}
