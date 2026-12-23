import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../src/core/EventBus';
import { computeStarRating, GameState } from '../src/core/GameState';
import {
  getTrapSpec,
  getVehicleSpec,
  PHYSICS_CONSTANTS,
  TRAPS,
  VEHICLES,
} from '../src/data/gameConfig';

describe('EventBus', () => {
  it('subscribes with on, emits payloads, and tracks listenerCount', () => {
    const bus = new EventBus();
    const handler = vi.fn();

    expect(bus.listenerCount('INPUT_CHANGED')).toBe(0);
    const unsub = bus.on('INPUT_CHANGED', handler);
    expect(bus.listenerCount('INPUT_CHANGED')).toBe(1);

    bus.emit('INPUT_CHANGED', { gas: true, brake: false, throttle: 1 });
    bus.emit('INPUT_CHANGED', { gas: false, brake: true, throttle: -1 });

    expect(handler).toHaveBeenCalledTimes(2);
    expect(handler).toHaveBeenNthCalledWith(1, {
      gas: true,
      brake: false,
      throttle: 1,
    });
    expect(handler).toHaveBeenNthCalledWith(2, {
      gas: false,
      brake: true,
      throttle: -1,
    });

    unsub();
    expect(bus.listenerCount('INPUT_CHANGED')).toBe(0);
  });

  it('invokes once listeners a single time and removes them', () => {
    const bus = new EventBus();
    const handler = vi.fn();

    bus.once('CAMERA_SHAKE', handler);
    expect(bus.listenerCount('CAMERA_SHAKE')).toBe(1);

    bus.emit('CAMERA_SHAKE', { trauma: 0.75 });
    bus.emit('CAMERA_SHAKE', { trauma: 0.25 });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith({ trauma: 0.75 });
    expect(bus.listenerCount('CAMERA_SHAKE')).toBe(0);
  });

  it('unsubscribes specific handlers with off (including un-fired once handlers)', () => {
    const bus = new EventBus();
    const kept = vi.fn();
    const removed = vi.fn();
    const cancelledOnce = vi.fn();

    bus.on('HITSTOP_REQUEST', kept);
    bus.on('HITSTOP_REQUEST', removed);
    bus.once('HITSTOP_REQUEST', cancelledOnce);
    expect(bus.listenerCount('HITSTOP_REQUEST')).toBe(3);

    bus.off('HITSTOP_REQUEST', removed);
    bus.off('HITSTOP_REQUEST', cancelledOnce);
    expect(bus.listenerCount('HITSTOP_REQUEST')).toBe(1);

    bus.emit('HITSTOP_REQUEST', { durationMs: 55 });
    expect(kept).toHaveBeenCalledTimes(1);
    expect(removed).not.toHaveBeenCalled();
    expect(cancelledOnce).not.toHaveBeenCalled();
  });

  it('clears listeners by event or across the entire bus', () => {
    const bus = new EventBus();
    const a = vi.fn();
    const b = vi.fn();

    bus.on('AUDIO_MUTE_TOGGLED', a);
    bus.on('CARGO_SHATTERED', b);
    expect(bus.listenerCount()).toBe(2);

    bus.clear('AUDIO_MUTE_TOGGLED');
    expect(bus.listenerCount('AUDIO_MUTE_TOGGLED')).toBe(0);
    expect(bus.listenerCount('CARGO_SHATTERED')).toBe(1);

    bus.clear();
    expect(bus.listenerCount()).toBe(0);
    bus.emit('CARGO_SHATTERED', { worldPos: { x: 1, y: 2, z: 3 } });
    expect(b).not.toHaveBeenCalled();
  });
});

describe('GameState', () => {
  it('starts in BOOT and emits GAME_STATE_CHANGED on valid transitions', () => {
    const bus = new EventBus();
    const state = new GameState(bus);
    const changes: Array<{ prev: string; next: string }> = [];

    bus.on('GAME_STATE_CHANGED', (payload) => changes.push(payload));

    expect(state.phase).toBe('BOOT');
    expect(state.is('BOOT')).toBe(true);

    expect(state.transition('READY')).toBe(true);
    expect(state.transition('PLAY')).toBe(true);
    expect(state.transition('WIN')).toBe(true);
    expect(state.transition('GARAGE')).toBe(true);
    expect(state.transition('READY')).toBe(true);

    expect(changes).toEqual([
      { prev: 'BOOT', next: 'READY' },
      { prev: 'READY', next: 'PLAY' },
      { prev: 'PLAY', next: 'WIN' },
      { prev: 'WIN', next: 'GARAGE' },
      { prev: 'GARAGE', next: 'READY' },
    ]);
  });

  it('rejects invalid and same-phase transitions without emitting events', () => {
    const bus = new EventBus();
    const state = new GameState(bus);
    const handler = vi.fn();

    bus.on('GAME_STATE_CHANGED', handler);

    expect(state.transition('BOOT')).toBe(false);
    expect(state.transition('PLAY')).toBe(false);
    expect(state.transition('WIN')).toBe(false);
    expect(state.phase).toBe('BOOT');
    expect(handler).not.toHaveBeenCalled();

    state.transition('READY');
    expect(state.transition('READY')).toBe(false);
    expect(handler).toHaveBeenCalledTimes(1);
  });
});

describe('computeStarRating', () => {
  it('returns 0 stars when no cargo remains or cargoTotal is invalid', () => {
    expect(computeStarRating(0, 3, 8, 12)).toBe(0);
    expect(computeStarRating(-1, 3, 8, 12)).toBe(0);
    expect(computeStarRating(2, 0, 8, 12)).toBe(0);
  });

  it('returns 1 star when at least one cargo remains but not all', () => {
    expect(computeStarRating(1, 3, 5, 12)).toBe(1);
    expect(computeStarRating(2, 3, 10, 12)).toBe(1);
  });

  it('returns 2 stars when all cargo remains over par time', () => {
    expect(computeStarRating(3, 3, 12.01, 12)).toBe(2);
    expect(computeStarRating(4, 4, 25, 15)).toBe(2);
  });

  it('returns 3 stars when all cargo remains at or under par time', () => {
    expect(computeStarRating(3, 3, 12, 12)).toBe(3);
    expect(computeStarRating(3, 3, 9.5, 12)).toBe(3);
  });
});

describe('gameConfig', () => {
  it('exposes exact physics constants and full roster counts', () => {
    expect(PHYSICS_CONSTANTS).toEqual({
      fixed_dt: 0.0083333,
      max_frame_dt: 0.05,
      gravity_y: -19.6,
      instant_restart_ms: 200,
      cargo_hitstop_ms: 55,
      cargo_invuln_s: 0.65,
    });
    expect(VEHICLES.length).toBe(8);
    expect(TRAPS.length).toBe(12);
  });

  it('looks up tea_moped, bridge, and spring accurately', () => {
    const moped = getVehicleSpec('tea_moped');
    expect(moped).toEqual({
      id: 'tea_moped',
      name: 'Tea Moped',
      unlock_stage: 1,
      coin_cost: 0,
      wheelbase: 1.6,
      max_speed: 18.0,
      accel: 24.0,
      pitch_torque: 9.5,
      cargo_slots: 3,
      cargo_tilt_limit_rad: 0.72,
      trait: 'agile_air_pitch',
    });

    const bridge = getTrapSpec('bridge');
    expect(bridge).toEqual({
      id: 'bridge',
      world_intro: 1,
      drop_delay_s: 0.24,
      tell: 'creak_and_amber_flash',
    });

    const spring = getTrapSpec('spring');
    expect(spring).toEqual({
      id: 'spring',
      world_intro: 1,
      launch_impulse: 14.5,
      tell: 'caution_stripe_seam',
    });

    expect(getVehicleSpec('unknown_vehicle')).toBeUndefined();
    expect(getTrapSpec('unknown_trap')).toBeUndefined();
  });
});
