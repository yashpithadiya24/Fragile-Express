import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../src/core/EventBus';
import {
  AudioEngine,
  type AudioContextLike,
  type AudioParamLike,
} from '../src/systems/AudioEngine';

type GainNodeLike = ReturnType<AudioContextLike['createGain']>;
type OscillatorNodeLike = ReturnType<AudioContextLike['createOscillator']>;
type BiquadFilterNodeLike = ReturnType<AudioContextLike['createBiquadFilter']>;
type AudioBufferLike = ReturnType<AudioContextLike['createBuffer']>;
type AudioBufferSourceNodeLike = ReturnType<AudioContextLike['createBufferSource']>;

interface MockAudioParam extends AudioParamLike {
  setValueAtTime: ReturnType<typeof vi.fn>;
  linearRampToValueAtTime: ReturnType<typeof vi.fn>;
  exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
  setTargetAtTime: ReturnType<typeof vi.fn>;
  cancelScheduledValues: ReturnType<typeof vi.fn>;
}

function createMockParam(initial = 0): MockAudioParam {
  const param: MockAudioParam = {
    value: initial,
    setValueAtTime: vi.fn((v: number) => {
      param.value = v;
    }),
    linearRampToValueAtTime: vi.fn((v: number) => {
      param.value = v;
    }),
    exponentialRampToValueAtTime: vi.fn((v: number) => {
      param.value = v;
    }),
    setTargetAtTime: vi.fn((v: number) => {
      param.value = v;
    }),
    cancelScheduledValues: vi.fn(),
  };
  return param;
}

interface MockOscillator extends OscillatorNodeLike {
  frequency: MockAudioParam;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
}

interface MockGain extends GainNodeLike {
  gain: MockAudioParam;
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
}

interface MockFilter extends BiquadFilterNodeLike {
  frequency: MockAudioParam;
  Q: MockAudioParam;
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
}

interface MockBufferSource extends AudioBufferSourceNodeLike {
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  connect: ReturnType<typeof vi.fn>;
}

function createMockAudioContext() {
  const gains: MockGain[] = [];
  const oscillators: MockOscillator[] = [];
  const filters: MockFilter[] = [];
  const bufferSources: MockBufferSource[] = [];

  const ctx: AudioContextLike & {
    state: string;
    resume: ReturnType<typeof vi.fn>;
    suspend: ReturnType<typeof vi.fn>;
    close: ReturnType<typeof vi.fn>;
  } = {
    currentTime: 10,
    sampleRate: 44100,
    state: 'suspended',
    destination: {},
    createGain: vi.fn(() => {
      const node: MockGain = {
        gain: createMockParam(1),
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
      gains.push(node);
      return node;
    }),
    createOscillator: vi.fn(() => {
      const node: MockOscillator = {
        type: 'sine',
        frequency: createMockParam(440),
        start: vi.fn(),
        stop: vi.fn(),
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
      oscillators.push(node);
      return node;
    }),
    createBiquadFilter: vi.fn(() => {
      const node: MockFilter = {
        type: 'lowpass',
        frequency: createMockParam(350),
        Q: createMockParam(1),
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
      filters.push(node);
      return node;
    }),
    createBuffer: vi.fn((_channels: number, length: number): AudioBufferLike => {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    }),
    createBufferSource: vi.fn(() => {
      const node: MockBufferSource = {
        buffer: null,
        start: vi.fn(),
        stop: vi.fn(),
        connect: vi.fn(),
      };
      bufferSources.push(node);
      return node;
    }),
    resume: vi.fn(async () => {
      ctx.state = 'running';
    }),
    suspend: vi.fn(async () => {
      ctx.state = 'suspended';
    }),
    close: vi.fn(async () => {
      ctx.state = 'closed';
    }),
  };

  return { ctx, gains, oscillators, filters, bufferSources };
}

describe('AudioEngine', () => {
  it('operates as a safe no-op in Node when no AudioContext exists', () => {
    const bus = new EventBus();
    const audio = new AudioEngine(bus);

    expect(audio.isMuted()).toBe(false);
    expect(() => {
      audio.unlock();
      audio.updateEngine(0.5, 1, true);
      bus.emit('TRAP_TRIGGERED', {
        trapId: 'bridge_1',
        trapType: 'bridge',
        worldPos: { x: 10, y: 0, z: 0 },
      });
      bus.emit('CARGO_HIT', {
        remaining: 2,
        total: 3,
        worldPos: { x: 12, y: 1, z: 0 },
        reason: 'impact',
      });
      bus.emit('RUN_WIN', {
        stageId: 'w1_s1',
        vehicleId: 'tea_moped',
        timeSeconds: 11.5,
        parTimeSeconds: 15,
        cargoRemaining: 3,
        cargoTotal: 3,
        stars: 3,
      });
      bus.emit('AUDIO_MUTE_TOGGLED', { muted: true });
      audio.setHidden(true);
      audio.setHidden(false);
      audio.dispose();
    }).not.toThrow();

    expect(audio.isMuted()).toBe(true);
    expect(bus.listenerCount()).toBe(0);
  });

  it('handles AUDIO_MUTE_TOGGLED and ramps master gain to 0 when muted', () => {
    const bus = new EventBus();
    const mock = createMockAudioContext();
    const audio = new AudioEngine(bus, { createContext: () => mock.ctx });

    audio.unlock();
    const masterGain = mock.gains[0];
    expect(masterGain.gain.value).toBeGreaterThan(0);

    bus.emit('AUDIO_MUTE_TOGGLED', { muted: true });
    expect(audio.isMuted()).toBe(true);
    expect(masterGain.gain.value).toBe(0);
    expect(masterGain.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(
      0,
      expect.any(Number),
    );

    bus.emit('AUDIO_MUTE_TOGGLED', { muted: false });
    expect(audio.isMuted()).toBe(false);
    expect(masterGain.gain.value).toBeGreaterThan(0);

    audio.dispose();
  });

  it('suspends/mutes on setHidden(true) and restores on setHidden(false) unless user-muted', () => {
    const bus = new EventBus();
    const mock = createMockAudioContext();
    const audio = new AudioEngine(bus, { createContext: () => mock.ctx });

    audio.unlock();
    const masterGain = mock.gains[0];
    const engineGain = mock.gains[1];
    expect(mock.ctx.resume).toHaveBeenCalledTimes(1);

    audio.setHidden(true);
    expect(mock.ctx.suspend).toHaveBeenCalledTimes(1);
    expect(masterGain.gain.value).toBe(0);
    expect(engineGain.gain.value).toBe(0);

    audio.setHidden(false);
    expect(mock.ctx.resume).toHaveBeenCalledTimes(2);
    expect(masterGain.gain.value).toBeGreaterThan(0);

    audio.setMuted(true);
    audio.setHidden(true);
    audio.setHidden(false);
    expect(masterGain.gain.value).toBe(0);

    audio.dispose();
    expect(mock.ctx.close).toHaveBeenCalledTimes(1);
  });

  it('synthesizes bridge, spring, cargo hit, win arpeggio, and engine pitch when unlocked', () => {
    const bus = new EventBus();
    const mock = createMockAudioContext();
    const audio = new AudioEngine(bus, { createContext: () => mock.ctx });

    // Before unlock, context is not created lazily by game events.
    bus.emit('CARGO_HIT', {
      remaining: 2,
      total: 3,
      worldPos: { x: 4, y: 1, z: 0 },
      reason: 'tilt',
    });
    expect(mock.oscillators).toHaveLength(0);

    audio.unlock();
    // Engine oscillator + lowpass filter initialized on unlock.
    expect(mock.oscillators).toHaveLength(1);
    expect(mock.oscillators[0].type).toBe('sawtooth');
    expect(mock.filters[0].type).toBe('lowpass');

    audio.updateEngine(0.8, 1, true);
    expect(mock.oscillators[0].frequency.value).toBeGreaterThan(100);
    expect(mock.gains[1].gain.value).toBeGreaterThan(0);

    // Bridge trap: filtered noise burst + 240 -> 85 Hz snap.
    const oscBeforeBridge = mock.oscillators.length;
    const srcBeforeBridge = mock.bufferSources.length;
    bus.emit('TRAP_TRIGGERED', {
      trapId: 'bridge_1',
      trapType: 'bridge',
      worldPos: { x: 20, y: 0, z: 0 },
    });
    expect(mock.bufferSources.length).toBe(srcBeforeBridge + 1);
    expect(mock.oscillators.length).toBe(oscBeforeBridge + 1);
    expect(mock.oscillators[oscBeforeBridge].frequency.setValueAtTime).toHaveBeenCalledWith(
      240,
      expect.any(Number),
    );
    expect(
      mock.oscillators[oscBeforeBridge].frequency.exponentialRampToValueAtTime,
    ).toHaveBeenCalledWith(85, expect.any(Number));

    // Spring trap: dual-oscillator 180 -> 680 Hz chirp.
    const oscBeforeSpring = mock.oscillators.length;
    bus.emit('TRAP_TRIGGERED', {
      trapId: 'spring_1',
      trapType: 'spring',
      worldPos: { x: 40, y: 0, z: 0 },
    });
    expect(mock.oscillators.length).toBe(oscBeforeSpring + 2);
    expect(mock.oscillators[oscBeforeSpring].frequency.setValueAtTime).toHaveBeenCalledWith(
      180,
      expect.any(Number),
    );
    expect(
      mock.oscillators[oscBeforeSpring].frequency.exponentialRampToValueAtTime,
    ).toHaveBeenCalledWith(680, expect.any(Number));

    // Cargo hit: FM chime (2 oscillators) + highpass noise burst.
    const oscBeforeCargo = mock.oscillators.length;
    const srcBeforeCargo = mock.bufferSources.length;
    bus.emit('CARGO_HIT', {
      remaining: 1,
      total: 3,
      worldPos: { x: 50, y: 2, z: 0 },
      reason: 'impact',
    });
    expect(mock.bufferSources.length).toBe(srcBeforeCargo + 1);
    expect(mock.oscillators.length).toBe(oscBeforeCargo + 2);

    // Run win: 4-note C-major arpeggio (523, 659, 784, 1046 Hz).
    const oscBeforeWin = mock.oscillators.length;
    bus.emit('RUN_WIN', {
      stageId: 'w1_s1',
      vehicleId: 'tea_moped',
      timeSeconds: 10,
      parTimeSeconds: 15,
      cargoRemaining: 3,
      cargoTotal: 3,
      stars: 3,
    });
    const winOscs = mock.oscillators.slice(oscBeforeWin);
    expect(winOscs).toHaveLength(4);
    expect(winOscs.map((o) => o.frequency.value)).toEqual([523, 659, 784, 1046]);

    audio.dispose();
  });
});
