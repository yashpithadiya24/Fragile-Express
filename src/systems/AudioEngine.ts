import type { EventBus } from '../core/EventBus';

export interface AudioParamLike {
  value: number;
  setValueAtTime(v: number, t: number): unknown;
  linearRampToValueAtTime(v: number, t: number): unknown;
  exponentialRampToValueAtTime(v: number, t: number): unknown;
  setTargetAtTime(v: number, t: number, tc: number): unknown;
  cancelScheduledValues?(t: number): unknown;
}

export interface AudioNodeLike { connect(dest: unknown): unknown; disconnect?(): void; }

export interface AudioContextLike {
  readonly currentTime: number;
  readonly sampleRate: number;
  readonly state: string;
  readonly destination: unknown;
  createGain(): AudioNodeLike & { gain: AudioParamLike };
  createOscillator(): AudioNodeLike & { type: OscillatorType; frequency: AudioParamLike; start(w?: number): void; stop(w?: number): void };
  createBiquadFilter(): AudioNodeLike & { type: BiquadFilterType; frequency: AudioParamLike; Q: AudioParamLike };
  createBuffer(channels: number, length: number, sampleRate: number): { getChannelData(ch: number): Float32Array };
  createBufferSource(): AudioNodeLike & { buffer: { getChannelData(ch: number): Float32Array } | null; start(w?: number): void; stop(w?: number): void };
  resume(): Promise<void>;
  suspend(): Promise<void>;
  close(): Promise<void>;
}

export interface AudioEngineOptions { createContext?: () => AudioContextLike | null; }

const MASTER_VOLUME = 0.45;
const WIN_ARPEGGIO_HZ = [523, 659, 784, 1046] as const;

function defaultCreateContext(): AudioContextLike | null {
  if (typeof globalThis === 'undefined') return null;
  const host = globalThis as { AudioContext?: new () => AudioContextLike; webkitAudioContext?: new () => AudioContextLike };
  const Ctor = host.AudioContext ?? host.webkitAudioContext;
  try { return Ctor ? new Ctor() : null; } catch { return null; }
}

/** Pure Web Audio API procedural sound synthesizer driven by EventBus and vehicle telemetry. */
export class AudioEngine {
  private readonly createContext: () => AudioContextLike | null;
  private readonly unsubs: Array<() => void> = [];
  private ctx: AudioContextLike | null = null;
  private masterGain: ReturnType<AudioContextLike['createGain']> | null = null;
  private engineOsc: ReturnType<AudioContextLike['createOscillator']> | null = null;
  private engineFilter: ReturnType<AudioContextLike['createBiquadFilter']> | null = null;
  private engineGain: ReturnType<AudioContextLike['createGain']> | null = null;
  private noiseBuffer: ReturnType<AudioContextLike['createBuffer']> | null = null;
  private muted = false;
  private hidden = false;
  private disposed = false;

  constructor(bus: EventBus, options?: AudioEngineOptions) {
    this.createContext = options?.createContext ?? defaultCreateContext;
    this.unsubs.push(
      bus.on('TRAP_TRIGGERED', ({ trapType }) => {
        if (trapType === 'bridge') this.playBridgeSnap();
        else if (trapType === 'spring') this.playSpringBoing();
      }),
      bus.on('CARGO_HIT', () => this.playCargoHit()),
      bus.on('RUN_WIN', () => this.playWinArpeggio()),
      bus.on('AUDIO_MUTE_TOGGLED', ({ muted }) => this.setMuted(muted)),
    );
    if (typeof window !== 'undefined') {
      window.addEventListener('pointerdown', this.onUnlockGesture, true);
      window.addEventListener('keydown', this.onUnlockGesture, true);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
      if (document.hidden) this.hidden = true;
    }
  }

  unlock(): void {
    if (this.disposed) return;
    if (!this.ctx) {
      this.ctx = this.createContext();
      if (!this.ctx) return;
      this.initGraph(this.ctx);
      this.removeUnlockListeners();
    }
    if (!this.hidden && this.ctx.state !== 'running' && this.ctx.state !== 'closed') {
      void Promise.resolve(this.ctx.resume()).catch(() => {});
    }
    this.syncMasterGain();
  }

  setMuted(muted: boolean): void { this.muted = muted; this.syncMasterGain(); }
  isMuted(): boolean { return this.muted; }

  setHidden(hidden: boolean): void {
    if (this.disposed) return;
    this.hidden = hidden;
    this.syncMasterGain();
    if (!this.ctx || this.ctx.state === 'closed') return;
    if (hidden) {
      this.engineGain?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.01);
      void Promise.resolve(this.ctx.suspend()).catch(() => {});
    } else {
      void Promise.resolve(this.ctx.resume()).catch(() => {});
    }
  }

  updateEngine(speedRatio: number, throttle: number, active: boolean): void {
    if (this.disposed || !this.ctx || !this.engineOsc || !this.engineFilter || !this.engineGain) return;
    const now = this.ctx.currentTime;
    if (!active || this.muted || this.hidden) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.03);
      return;
    }
    const speed = Math.max(0, Math.min(1, Number.isFinite(speedRatio) ? speedRatio : 0));
    const rev = Math.max(0, Math.min(1, Number.isFinite(throttle) ? Math.abs(throttle) : 0));
    this.engineOsc.frequency.setTargetAtTime(52 + speed * 96 + rev * 24, now, 0.04);
    this.engineFilter.frequency.setTargetAtTime(210 + speed * 520 + rev * 180, now, 0.04);
    this.engineGain.gain.setTargetAtTime(0.06 + speed * 0.05 + rev * 0.03, now, 0.04);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const unsub of this.unsubs) unsub();
    this.unsubs.length = 0;
    this.removeUnlockListeners();
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onVisibilityChange);
    try { this.engineOsc?.stop(); } catch { /* Ignore stopped node. */ }
    [this.engineOsc, this.engineFilter, this.engineGain, this.masterGain].forEach((n) => n?.disconnect?.());
    if (this.ctx && this.ctx.state !== 'closed') void Promise.resolve(this.ctx.close()).catch(() => {});
    this.ctx = this.masterGain = this.engineOsc = this.engineFilter = this.engineGain = this.noiseBuffer = null;
  }

  private readonly onUnlockGesture = (): void => this.unlock();
  private readonly onVisibilityChange = (): void => { if (typeof document !== 'undefined') this.setHidden(document.hidden); };

  private removeUnlockListeners(): void {
    if (typeof window === 'undefined') return;
    window.removeEventListener('pointerdown', this.onUnlockGesture, true);
    window.removeEventListener('keydown', this.onUnlockGesture, true);
  }

  private initGraph(ctx: AudioContextLike): void {
    const master = ctx.createGain();
    master.gain.value = this.muted || this.hidden ? 0 : MASTER_VOLUME;
    master.connect(ctx.destination);
    this.masterGain = master;
    const buffer = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * 0.25)), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
    const osc = this.createOsc('sawtooth', 52, ctx.currentTime);
    const filter = this.createFilter('lowpass', 210, 2.2, ctx.currentTime);
    const gain = ctx.createGain();
    gain.gain.value = 0;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    osc.start(ctx.currentTime);
    [this.engineOsc, this.engineFilter, this.engineGain] = [osc, filter, gain];
  }

  private syncMasterGain(): void {
    if (!this.ctx || !this.masterGain || this.disposed) return;
    const target = this.muted || this.hidden ? 0 : MASTER_VOLUME;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues?.(now);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.linearRampToValueAtTime(target, now + 0.02);
  }

  private canPlaySfx(): boolean {
    return !this.disposed && !!this.ctx && !!this.masterGain && !this.muted && !this.hidden && this.ctx.state !== 'closed';
  }

  private createEnvGain(peak: number, start: number, dur: number): ReturnType<AudioContextLike['createGain']> {
    const gain = this.ctx!.createGain();
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(peak, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    gain.connect(this.masterGain!);
    return gain;
  }

  private createOsc(type: OscillatorType, freq: number, start: number) {
    const osc = this.ctx!.createOscillator();
    osc.type = type; osc.frequency.setValueAtTime(freq, start);
    return osc;
  }

  private createFilter(type: BiquadFilterType, freq: number, q: number, start: number) {
    const f = this.ctx!.createBiquadFilter();
    f.type = type; f.frequency.setValueAtTime(freq, start); f.Q.setValueAtTime(q, start);
    return f;
  }

  private triggerNoise(filterType: BiquadFilterType, freq: number, q: number, peak: number, dur: number): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.createFilter(filterType, freq, q, now);
    src.connect(filter);
    filter.connect(this.createEnvGain(peak, now, dur));
    src.start(now);
    src.stop(now + dur + 0.01);
  }

  private triggerTone(type: OscillatorType, f0: number, f1: number, peak: number, dur: number, offset = 0): void {
    if (!this.ctx) return;
    const start = this.ctx.currentTime + offset;
    const osc = this.createOsc(type, f0, start);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, start + dur * 0.92);
    osc.connect(this.createEnvGain(peak, start, dur));
    osc.start(start);
    osc.stop(start + dur + 0.01);
  }

  private playBridgeSnap(): void {
    if (!this.canPlaySfx()) return;
    this.triggerNoise('bandpass', 900, 1.8, 0.22, 0.09);
    this.triggerTone('triangle', 240, 85, 0.25, 0.16);
  }

  private playSpringBoing(): void {
    if (!this.canPlaySfx()) return;
    this.triggerTone('sine', 180, 680, 0.18, 0.23);
    this.triggerTone('triangle', 184, 688, 0.12, 0.23);
  }

  private playCargoHit(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.triggerNoise('highpass', 2200, 1.0, 0.18, 0.055);
    const mod = this.createOsc('sine', 1980, now);
    const modGain = this.ctx.createGain();
    modGain.gain.setValueAtTime(540, now);
    modGain.gain.exponentialRampToValueAtTime(15, now + 0.22);
    const carrier = this.createOsc('sine', 1320, now);
    mod.connect(modGain); modGain.connect(carrier.frequency);
    carrier.connect(this.createEnvGain(0.24, now, 0.26));
    mod.start(now); carrier.start(now);
    mod.stop(now + 0.27); carrier.stop(now + 0.27);
  }

  private playWinArpeggio(): void {
    if (!this.canPlaySfx()) return;
    WIN_ARPEGGIO_HZ.forEach((f, i) => this.triggerTone('triangle', f, f, 0.2, i === 3 ? 0.42 : 0.22, i * 0.085));
  }
}
