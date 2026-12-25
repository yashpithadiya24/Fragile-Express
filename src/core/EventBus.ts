import type { VehicleId } from '../data/vehicleCatalog';
import type { StageDefinition } from '../data/world1Stages';
import type { GameSettingsSnapshot } from '../systems/SettingsStore';

export type GamePhase = 'BOOT' | 'READY' | 'PLAY' | 'WIN' | 'FAIL' | 'GARAGE';

export interface CustomStageSelection {
  source: 'daily' | 'code';
  stage: StageDefinition;
  code?: string;
  dailyDateKey?: string;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface RunResult {
  stageId: string;
  vehicleId: string;
  timeSeconds: number;
  parTimeSeconds: number;
  cargoRemaining: number;
  cargoTotal: number;
  stars: 0 | 1 | 2 | 3;
  reason?: string;
  coinsEarned?: number;
  stageIndex?: number;
  hasNextStage?: boolean;
  unlockedVehicleName?: string;
}

export interface EventMap {
  GAME_STATE_CHANGED: { prev: GamePhase; next: GamePhase };
  INPUT_CHANGED: { gas: boolean; brake: boolean; throttle: number };
  RESTART_REQUESTED: { immediate?: boolean };
  STAGE_SELECT_REQUESTED: { stageIndex: number };
  STAGE_MENU_TOGGLED: Record<string, never>;
  TRACK_MODAL_TOGGLED: { open?: boolean };
  GARAGE_MODAL_TOGGLED: { open?: boolean };
  VEHICLE_SELECTED: { vehicleId: VehicleId; paint?: number; stabilizerTier: number };
  WORLD_STAGE_SELECTED: { world: number; stageIndex: number; stage: StageDefinition };
  CUSTOM_STAGE_SELECTED: CustomStageSelection;
  NEXT_STAGE_REQUESTED: Record<string, never>;
  RUN_STARTED: { stageId: string; vehicleId: string };
  RUN_WIN: RunResult;
  RUN_FAIL: RunResult;
  CARGO_HIT: {
    remaining: number;
    total: number;
    worldPos: Vec3;
    reason: 'tilt' | 'impact';
  };
  CARGO_SHATTERED: { worldPos: Vec3 };
  TRAP_TRIGGERED: {
    trapId: string;
    trapType: string;
    worldPos: Vec3;
    label?: string;
  };
  CAMERA_SHAKE: { trauma: number };
  HITSTOP_REQUEST: { durationMs: number };
  AUDIO_MUTE_TOGGLED: { muted: boolean };
  GHOST_UPDATE: { progress: number; mode: 'pb' | 'par' | 'none'; active: boolean };
  SETTINGS_CHANGED: { settings: GameSettingsSnapshot; changedKey: keyof GameSettingsSnapshot | 'all' };
  SETTINGS_MODAL_TOGGLED: { open: boolean };
  TRACK_CREATOR_TOGGLED: { open: boolean };
  CLOSE_CALL: { peakRatio: number };
  VEHICLE_LANDED: { intensity: number; worldPos?: Vec3 };
}

export type EventHandler<K extends keyof EventMap> = (payload: EventMap[K]) => void;

interface ListenerEntry<K extends keyof EventMap> {
  handler: EventHandler<K>;
  once: boolean;
}

/**
 * Typed publish/subscribe event bus decoupling core game systems.
 */
export class EventBus {
  private readonly listeners = new Map<
    keyof EventMap,
    Set<ListenerEntry<keyof EventMap>>
  >();

  on<K extends keyof EventMap>(event: K, handler: EventHandler<K>): () => void {
    return this.addListener(event, handler, false);
  }

  once<K extends keyof EventMap>(event: K, handler: EventHandler<K>): () => void {
    return this.addListener(event, handler, true);
  }

  off<K extends keyof EventMap>(event: K, handler: EventHandler<K>): void {
    const bucket = this.listeners.get(event);
    if (!bucket) {
      return;
    }

    for (const entry of bucket) {
      if (entry.handler === handler) {
        bucket.delete(entry);
      }
    }

    if (bucket.size === 0) {
      this.listeners.delete(event);
    }
  }

  emit<K extends keyof EventMap>(event: K, payload: EventMap[K]): void {
    const bucket = this.listeners.get(event);
    if (!bucket || bucket.size === 0) {
      return;
    }

    const snapshot = [...bucket] as ListenerEntry<K>[];
    for (const entry of snapshot) {
      if (!bucket.has(entry as ListenerEntry<keyof EventMap>)) {
        continue;
      }
      if (entry.once) {
        bucket.delete(entry as ListenerEntry<keyof EventMap>);
      }
      entry.handler(payload);
    }

    if (bucket.size === 0) {
      this.listeners.delete(event);
    }
  }

  listenerCount(event?: keyof EventMap): number {
    if (event !== undefined) {
      return this.listeners.get(event)?.size ?? 0;
    }

    let total = 0;
    for (const bucket of this.listeners.values()) {
      total += bucket.size;
    }
    return total;
  }

  clear(event?: keyof EventMap): void {
    if (event !== undefined) {
      this.listeners.delete(event);
      return;
    }
    this.listeners.clear();
  }

  private addListener<K extends keyof EventMap>(
    event: K,
    handler: EventHandler<K>,
    once: boolean,
  ): () => void {
    let bucket = this.listeners.get(event);
    if (!bucket) {
      bucket = new Set();
      this.listeners.set(event, bucket);
    }

    const entry: ListenerEntry<K> = { handler, once };
    bucket.add(entry as ListenerEntry<keyof EventMap>);

    return () => {
      this.off(event, handler);
    };
  }
}
